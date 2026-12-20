-- One additional reminder per absence, sharing the existing permission.
-- Only the next due slot is retained. No changes to profiles or usage history.
alter table sol_private.reminders
  add column comeback_at timestamptz,
  add column comeback_attempt uuid;
create index sol_comeback_due on sol_private.reminders(comeback_at) where comeback_at is not null;
create unique index sol_comeback_pending on sol_private.reminders(comeback_attempt) where comeback_attempt is not null;

create table sol_private.comeback_jobs (like sol_private.reminder_jobs including all);
alter table sol_private.comeback_jobs enable row level security;
revoke all on sol_private.comeback_jobs from public,anon,authenticated,service_role;
grant select,delete on sol_private.comeback_jobs to service_role;

-- First local 15:00 at or after 48 elapsed hours, including DST changes.
create function sol_private.comeback_next(p_zone text,p_from timestamptz)
returns timestamptz language sql stable strict security invoker set search_path='' as $$
  with local_clock as (select (p_from + interval '48 hours') at time zone p_zone as t)
  select ((t::date + (t::time > time '15:00')::int) + time '15:00') at time zone p_zone from local_clock
$$;

-- No reliable historical visit timestamp. Start a full grace period at rollout.
update sol_private.reminders set comeback_at=sol_private.comeback_next(zone,now())
  where chat_id is not null;

-- Verified Mini App launch/resume or an explicit change of preference.
-- Neither bot commands nor dictionary saves in chat call this function.
-- A NULL preference refreshes the zone without changing an explicit choice.
-- A disabled row retains the opt-out, without the Telegram ID or time zone.
create or replace function sol_private.sol_reminder_pref_v1(p_key text,p_chat bigint,p_zone text,p_allowed boolean,p_enabled boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  v_chat bigint;
  v_zone text;
  v_start boolean := coalesce(p_enabled,p_allowed,false);
begin
  if p_key is null or p_key !~ '^[a-f0-9]{64}$' or p_chat is null or p_chat not between 1 and 9007199254740991 then
    raise exception 'invalid identity';
  end if;
  if p_enabled is distinct from false and (p_zone is null or length(p_zone)>80 or
     not exists (select from pg_catalog.pg_timezone_names where name=p_zone)) then
    return jsonb_build_object('error','invalid_time_zone');
  end if;
  if p_enabled is null and not v_start and not exists(select from sol_private.reminders where profile_key=p_key) then
    return jsonb_build_object('enabled',false,'timeZone',p_zone);
  end if;
  insert into sol_private.reminders as r(profile_key,chat_id,zone,next_at,comeback_at)
    values(p_key,case when v_start then p_chat end,case when v_start then p_zone end,
      case when v_start then sol_private.reminder_next(p_zone,now(),null) end,
      case when v_start then sol_private.comeback_next(p_zone,now()) end)
    on conflict(profile_key) do update set
      chat_id=case when coalesce(p_enabled,r.chat_id is not null) then p_chat end,
      zone=case when coalesce(p_enabled,r.chat_id is not null) then p_zone end,
      next_at=case when coalesce(p_enabled,r.chat_id is not null) then
        case when r.zone=p_zone then r.next_at else sol_private.reminder_next(p_zone,now(),r.last_day) end end,
      comeback_at=case when coalesce(p_enabled,r.chat_id is not null) then sol_private.comeback_next(p_zone,now()) end,
      comeback_attempt=null,
      attempt=case when p_enabled is distinct from false and r.zone=p_zone then r.attempt end
    returning chat_id,zone into v_chat,v_zone;
  return jsonb_build_object('enabled',v_chat is not null,'timeZone',coalesce(v_zone,p_zone));
end
$$;

create function public.sol_comeback_ticket_v1(p_ticket uuid)
returns text language sql volatile security invoker set search_path='' as $$
  delete from sol_private.comeback_jobs where ticket=p_ticket and expires_at>clock_timestamp()
   returning case when probe then 'probe' else 'send' end
$$;

-- Disarm before network I/O. A fresh visit cancels any old attempt.
create function sol_private.comeback_claim(p_at timestamptz)
returns jsonb language sql volatile security invoker set search_path='' as $$
  with due as (
    select profile_key from sol_private.reminders
      where chat_id is not null and comeback_at<=p_at and comeback_at>p_at-interval '5 minutes'
      and (p_at at time zone zone)::time >= time '15:00'
      and (p_at at time zone zone)::time < time '15:05'
      order by comeback_at,profile_key limit 12 for update skip locked
  ), claimed as (
    update sol_private.reminders r set comeback_at=null,comeback_attempt=gen_random_uuid()
     from due where r.profile_key=due.profile_key
     returning r.chat_id,r.comeback_attempt
  )
  select coalesce(jsonb_agg(jsonb_build_object('chatId',chat_id,'attempt',comeback_attempt)),'[]'::jsonb)
    from claimed
$$;

create function public.sol_comeback_claim_v1()
returns jsonb language sql volatile security invoker set search_path='' as $$
  select sol_private.comeback_claim(now())
$$;

-- Retry only after explicit rate limiting in the same afternoon window.
-- The evening schedule, last_day and daily word queue are independent.
create function public.sol_comeback_result_v1(p_results jsonb)
returns int language plpgsql security invoker set search_path='' as $$
declare
  affected int;
begin
  with reports as (
    select x.attempt,x.status,
      now()+make_interval(secs=>greatest(1,least(3600,coalesce(x.delay,60)))) as retry_at
    from jsonb_to_recordset(p_results) x(attempt uuid,status text,delay int)
    where x.status in ('sent','blocked','unknown','rejected','retry')
  )
  update sol_private.reminders r set
    comeback_attempt=null,
    comeback_at=case when rep.status='retry' and r.chat_id is not null
      and (now() at time zone r.zone)::time>=time '15:00'
      and (rep.retry_at at time zone r.zone)<(now() at time zone r.zone)::date + time '15:05'
      then rep.retry_at end
  from reports rep where r.comeback_attempt=rep.attempt;
  get diagnostics affected=row_count;
  return affected;
end
$$;

-- Invoked only by the database owner via Cron. The authenticated probe path
-- can check getMe but never claims or sends a message.
create function sol_private.comeback_tick(p_endpoint text,p_probe boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$
declare
  job uuid;
  request_id bigint;
begin
  if p_endpoint is null or p_endpoint !~ '^https://[a-z0-9]{20}[.]supabase[.]co/functions/v1/sol-api/comeback-job$' then
    raise exception 'invalid endpoint';
  end if;
  delete from sol_private.comeback_jobs where expires_at<=now();
  if not p_probe then
    -- A missed slot moves to the next local afternoon. Never send at night.
    update sol_private.reminders set comeback_at=sol_private.comeback_next(zone,now()-interval '48 hours')
      where comeback_at<=now() and (chat_id is null or comeback_at<=now()-interval '5 minutes'
        or (now() at time zone zone)::time>=time '15:05');
    if not exists(select from sol_private.reminders where chat_id is not null and comeback_at<=now())
      then return null; end if;
  end if;
  insert into sol_private.comeback_jobs(probe) values(p_probe) returning ticket into job;
  select net.http_post(url:=p_endpoint,headers:=jsonb_build_object('Content-Type','application/json',
     'X-Sol-Job',job::text),body:='{}'::jsonb,timeout_milliseconds:=55000) into request_id;
  return request_id;
end
$$;
revoke all on function sol_private.comeback_tick(text,boolean) from public,anon,authenticated,service_role;
revoke all on function sol_private.comeback_next(text,timestamptz),sol_private.comeback_claim(timestamptz),
  public.sol_comeback_ticket_v1(uuid),public.sol_comeback_claim_v1(),public.sol_comeback_result_v1(jsonb)
  from public,anon,authenticated;
grant execute on function sol_private.comeback_next(text,timestamptz),sol_private.comeback_claim(timestamptz),
  public.sol_comeback_ticket_v1(uuid),public.sol_comeback_claim_v1(),public.sol_comeback_result_v1(jsonb)
  to service_role;

select cron.schedule(
  'sol-comeback',
  '* * * * *',
  $job$select sol_private.comeback_tick('https://ysknwyqhnbvfsrzqryry.supabase.co/functions/v1/sol-api/comeback-job');$job$
);
notify pgrst,'reload schema';
