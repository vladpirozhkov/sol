-- Registration never changes the revision or JSON of the learning profile.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table sol_private.reminders (
  profile_key text primary key check (profile_key ~ '^[a-f0-9]{64}$'),
  chat_id bigint unique check (chat_id between 1 and 9007199254740991),
  zone text,
  next_at timestamptz,
  last_day date,
  attempt uuid unique,
  last_result text,
  check ((chat_id is null) = (zone is null) and (zone is null) = (next_at is null))
);
create index sol_reminders_due on sol_private.reminders(next_at) where next_at is not null;
-- The queue carries only a short-lived, single-use random ticket.
create table sol_private.reminder_jobs (
  ticket uuid primary key default gen_random_uuid(),
  probe boolean not null,
  expires_at timestamptz not null default now() + interval '90 seconds'
);
alter table sol_private.reminders enable row level security;
alter table sol_private.reminder_jobs enable row level security;
revoke all on sol_private.reminders, sol_private.reminder_jobs from public,anon,authenticated;
grant usage on schema sol_private to service_role;
grant select,insert,update on sol_private.reminders to service_role;
grant select,delete on sol_private.reminder_jobs to service_role;

-- Resolve each date at 19:00 wall time, including DST and non-hour offsets.
create function sol_private.reminder_next(p_zone text,p_from timestamptz,p_last date)
returns timestamptz language sql stable security invoker set search_path='' as $$
  with local_clock as (select p_from at time zone p_zone as t)
  select ((t::date + case when t::time > time '19:00' or t::date=p_last then 1 else 0 end)
            + time '19:00') at time zone p_zone from local_clock
$$;

-- A NULL preference refreshes the zone without changing an explicit choice.
-- A disabled row retains the opt-out, without the Telegram ID or time zone.
create function public.sol_reminder_pref_v1(p_key text,p_chat bigint,p_zone text,p_allowed boolean,p_enabled boolean)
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
  insert into sol_private.reminders as r(profile_key,chat_id,zone,next_at)
    values(p_key,case when v_start then p_chat end,case when v_start then p_zone end,
      case when v_start then sol_private.reminder_next(p_zone,now(),null) end)
    on conflict(profile_key) do update set
      chat_id=case when coalesce(p_enabled,r.chat_id is not null) then p_chat end,
      zone=case when coalesce(p_enabled,r.chat_id is not null) then p_zone end,
      next_at=case when coalesce(p_enabled,r.chat_id is not null) then
        case when r.zone=p_zone then r.next_at else sol_private.reminder_next(p_zone,now(),r.last_day) end end,
      attempt=case when p_enabled is distinct from false and r.zone=p_zone then r.attempt end
    returning chat_id,zone into v_chat,v_zone;
  return jsonb_build_object('enabled',v_chat is not null,'timeZone',coalesce(v_zone,p_zone));
end
$$;

create function public.sol_reminder_ticket_v1(p_ticket uuid)
returns text language sql volatile security invoker set search_path='' as $$
  delete from sol_private.reminder_jobs where ticket=p_ticket and expires_at>clock_timestamp()
   returning case when probe then 'probe' else 'send' end
$$;

-- Reserve before network I/O. Interrupted requests and ambiguous timeouts
-- do not cause a second send. Only Telegram's explicit throttling can retry.
create function sol_private.reminder_claim(p_at timestamptz)
returns jsonb language sql volatile security invoker set search_path='' as $$
  with due as (
    select profile_key from sol_private.reminders where next_at<=p_at and next_at>p_at-interval '5 minutes'
      and (p_at at time zone zone)::time >= time '19:00'
      and (p_at at time zone zone)::time < time '19:05'
      and last_day is distinct from (p_at at time zone zone)::date
      order by next_at,profile_key limit 12 for update skip locked
  ), claimed as (
    update sol_private.reminders r set
      last_day=(p_at at time zone zone)::date,
      next_at=sol_private.reminder_next(zone,p_at,(p_at at time zone zone)::date),
      attempt=gen_random_uuid(),last_result='unknown'
     from due where r.profile_key=due.profile_key
     returning r.chat_id,r.attempt
  )
  select coalesce(jsonb_agg(jsonb_build_object('chatId',chat_id,'attempt',attempt)),'[]'::jsonb) from claimed
$$;

create function public.sol_reminder_claim_v1()
returns jsonb language sql volatile security invoker set search_path='' as $$
  select sol_private.reminder_claim(now())
$$;

create function public.sol_reminder_result_v1(p_results jsonb)
returns int language plpgsql security invoker set search_path='' as $$
declare
  affected int;
begin
  with reports as (
    select x.attempt,x.status,
      now()+make_interval(secs=>greatest(1,least(3600,coalesce(x.delay,60)))) as retry_at
    from jsonb_to_recordset(p_results) x(attempt uuid,status text,delay int)
    where x.status in ('sent','blocked','unknown','rejected','retry')
  ), results as (
    select rep.*,rep.status='retry' and
      (rep.retry_at at time zone r.zone)<r.last_day + time '19:05' as can_retry
    from reports rep join sol_private.reminders r using(attempt)
  )
  update sol_private.reminders r set
    attempt=null,last_result=rep.status,
    chat_id=case when rep.status<>'blocked' then r.chat_id end,
    zone=case when rep.status<>'blocked' then r.zone end,
    last_day=case when not rep.can_retry then r.last_day end,
    next_at=case when rep.status='blocked' then null when rep.can_retry then rep.retry_at else r.next_at end
  from results rep where r.attempt=rep.attempt;
  get diagnostics affected=row_count;
  return affected;
end
$$;

-- Invoked only by the database owner via Cron. The authenticated probe path
-- can check getMe but never claims or sends a message.
create function sol_private.reminder_tick(p_endpoint text,p_probe boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$
declare
  job uuid;
  request_id bigint;
begin
  if p_endpoint is null or p_endpoint !~ '^https://[a-z0-9]{20}[.]supabase[.]co/functions/v1/sol-api/reminder-job$' then
    raise exception 'invalid endpoint';
  end if;
  delete from sol_private.reminder_jobs where expires_at<=now();
  if not p_probe then
    update sol_private.reminders set next_at=sol_private.reminder_next(zone,now(),last_day)
      where next_at<=now()-interval '5 minutes' or (next_at<=now() and (now() at time zone zone)::time>=time '19:05');
    if not exists(select from sol_private.reminders where next_at<=now()) then return null; end if;
  end if;
  insert into sol_private.reminder_jobs(probe) values(p_probe) returning ticket into job;
  select net.http_post(url:=p_endpoint,headers:=jsonb_build_object('Content-Type','application/json',
     'X-Sol-Job',job::text),body:='{}'::jsonb,timeout_milliseconds:=55000) into request_id;
  return request_id;
end
$$;
revoke all on function sol_private.reminder_tick(text,boolean) from public,anon,authenticated,service_role;
revoke all on function sol_private.reminder_next(text,timestamptz,date),sol_private.reminder_claim(timestamptz),
  public.sol_reminder_pref_v1(text,bigint,text,boolean,boolean),public.sol_reminder_ticket_v1(uuid),
  public.sol_reminder_claim_v1(),public.sol_reminder_result_v1(jsonb) from public,anon,authenticated;
grant execute on function sol_private.reminder_next(text,timestamptz,date),sol_private.reminder_claim(timestamptz),
  public.sol_reminder_pref_v1(text,bigint,text,boolean,boolean),public.sol_reminder_ticket_v1(uuid),
  public.sol_reminder_claim_v1(),public.sol_reminder_result_v1(jsonb) to service_role;
notify pgrst,'reload schema';
