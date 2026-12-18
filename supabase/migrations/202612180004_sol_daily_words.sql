-- Independent queues, with the same constraints and indexes as the reminder
-- queues. Neither the delivery attempts nor the one-use tickets are shared.
create table sol_private.daily_words (
  like sol_private.reminders including all,
  recent text[] not null default '{}' check (cardinality(recent)<=45)
);
create table sol_private.word_jobs (like sol_private.reminder_jobs including all);
alter table sol_private.daily_words enable row level security;
alter table sol_private.word_jobs enable row level security;
revoke all on sol_private.daily_words,sol_private.word_jobs from public,anon,authenticated,service_role;
grant select,insert,update on sol_private.daily_words to service_role;
grant select,delete on sol_private.word_jobs to service_role;

-- Recompute from the local calendar across DST. A trip west must not repeat
-- a date that was already reserved in a different time zone.
create function sol_private.word_next(p_zone text,p_from timestamptz,p_last date)
returns timestamptz language sql stable security invoker set search_path='' as $$
  with local_clock as (select p_from at time zone p_zone as t)
  select (greatest(date '2026-12-19', t::date + (t::time > time '10:00')::int, p_last+1)
          + time '10:00') at time zone p_zone from local_clock
$$;

-- Keep the existing evening preference implementation and API response.
-- The verified launch already supplies the identity, write access and zone.
alter function public.sol_reminder_pref_v1(text,bigint,text,boolean,boolean) set schema sol_private;
create function public.sol_reminder_pref_v1(p_key text,p_chat bigint,p_zone text,p_allowed boolean,p_enabled boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  pref jsonb;
begin
  pref:=sol_private.sol_reminder_pref_v1(p_key,p_chat,p_zone,p_allowed,p_enabled);
  -- The evening opt-out can succeed even without a valid zone.
  if pref ? 'error' or (p_enabled is false and not exists
      (select from pg_catalog.pg_timezone_names where name=p_zone)) then
    return pref;
  end if;
  -- A verified permission or a newly granted write request enrolls the chat.
  -- With no fresh grant we can still refresh the zone of an active chat.
  -- A blocked chat needs explicit renewed access, never a stale auto-refresh.
  insert into sol_private.daily_words as w(profile_key,chat_id,zone,next_at)
    select p_key,p_chat,p_zone,sol_private.word_next(p_zone,now(),null)
     where p_enabled is true or p_allowed is true or exists
       (select from sol_private.daily_words where profile_key=p_key and chat_id=p_chat)
    on conflict(profile_key) do update set
      chat_id=p_chat,zone=p_zone,next_at=sol_private.word_next(p_zone,now(),w.last_day),
      last_result=case when w.chat_id is not null then w.last_result end
     where (w.chat_id is not null or p_enabled is true) and w.zone is distinct from p_zone;
  return pref;
end
$$;

-- Seed currently reachable users only. No profile JSON or evening state changes.
insert into sol_private.daily_words(profile_key,chat_id,zone,next_at)
  select profile_key,chat_id,zone,sol_private.word_next(zone,now(),null)
    from sol_private.reminders where chat_id is not null;

create function public.sol_word_ticket_v1(p_ticket uuid)
returns text language sql volatile security invoker set search_path='' as $$
  delete from sol_private.word_jobs where ticket=p_ticket and expires_at>clock_timestamp()
    returning case when probe then 'probe' else 'send' end
$$;

-- Reserve before sending. Use the recipient's local date to choose the word.
create function sol_private.word_claim(p_at timestamptz)
returns jsonb language sql volatile security invoker set search_path='' as $$
  with due as (
    select profile_key,(p_at at time zone zone)::date as local_day
      from sol_private.daily_words
     where next_at<=p_at and next_at>p_at-interval '5 minutes'
       and (p_at at time zone zone)::time>=time '10:00'
       and (p_at at time zone zone)::time<time '10:05'
       and (p_at at time zone zone)::date>=date '2026-12-19'
       and (last_day is null or last_day<(p_at at time zone zone)::date)
     order by next_at,profile_key limit 12 for update skip locked
  ), claimed as (
    update sol_private.daily_words w set
      last_day=due.local_day,next_at=sol_private.word_next(w.zone,p_at,due.local_day),
      attempt=gen_random_uuid(),last_result='unknown'
      from due where w.profile_key=due.profile_key
      returning w.profile_key,w.chat_id,w.attempt,w.last_day,w.recent
  )
  -- Read only through the existing profile RPC. Never return private lexicon
  -- entries or other unrelated fields to the worker.
  select coalesce(jsonb_agg(jsonb_build_object(
    'chatId',c.chat_id,'attempt',c.attempt,'day',c.last_day,'recent',c.recent,
    'progress',jsonb_strip_nulls(jsonb_build_object(
      'seen',p.payload#>'{state,seen}', 'legacy',p.payload#>'{state,legacy}',
      'solved',p.payload#>'{state,solved}', 'quiz',p.payload#>'{state,quiz}',
      'courseVersion',p.payload#>'{state,courseVersion}'
    ))
  )),'[]'::jsonb)
  from claimed c cross join lateral public.sol_sync_v1(c.profile_key,null,null) as p(payload)
$$;

create function public.sol_word_claim_v1()
returns jsonb language sql volatile security invoker set search_path='' as $$
  select sol_private.word_claim(now())
$$;

-- Only an explicit Telegram retry_after inside this morning's window can
-- release a reservation. Unknown outcomes never cause a duplicate send.
create function public.sol_word_result_v1(p_results jsonb)
returns int language plpgsql security invoker set search_path='' as $$
declare
  affected int;
begin
  with reports as (
    select x.attempt,x.status,x."cardId" as card_id,
      now()+make_interval(secs=>greatest(1,least(3600,coalesce(x.delay,60)))) as retry_at
    from jsonb_to_recordset(p_results) x(attempt uuid,status text,delay int,"cardId" text)
    where x.status in ('sent','blocked','unknown','rejected','retry')
  ), results as (
    select rep.*,rep.status='retry' and
      (rep.retry_at at time zone w.zone)>=w.last_day + time '10:00' and
      (rep.retry_at at time zone w.zone)<w.last_day + time '10:05' as can_retry
    from reports rep join sol_private.daily_words w using(attempt)
  )
  update sol_private.daily_words w set
    attempt=null,last_result=rep.status,
    recent=case when rep.status in ('sent','unknown') and rep.card_id ~ '^m[0-9]-[0-9]{1,4}$'
      then array_prepend(rep.card_id,w.recent[1:44]) else w.recent end,
    chat_id=case when rep.status<>'blocked' then w.chat_id end,
    zone=case when rep.status<>'blocked' then w.zone end,
    last_day=case when not rep.can_retry then w.last_day end,
    next_at=case when rep.status='blocked' then null when rep.can_retry then rep.retry_at else w.next_at end
  from results rep where w.attempt=rep.attempt;
  get diagnostics affected=row_count;
  return affected;
end
$$;

create function sol_private.word_tick(p_endpoint text,p_probe boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$
declare
  job uuid;
  request_id bigint;
begin
  if p_endpoint is null or p_endpoint !~ '^https://[a-z0-9]{20}[.]supabase[.]co/functions/v1/sol-api/word-job$' then
    raise exception 'invalid endpoint';
  end if;
  delete from sol_private.word_jobs where expires_at<=now();
  if not p_probe then
    update sol_private.daily_words set next_at=sol_private.word_next(zone,now(),last_day)
      where next_at<=now()-interval '5 minutes' or (next_at<=now() and (now() at time zone zone)::time>=time '10:05');
    if not exists(select from sol_private.daily_words where next_at<=now()) then return null; end if;
  end if;
  insert into sol_private.word_jobs(probe) values(p_probe) returning ticket into job;
  select net.http_post(url:=p_endpoint,headers:=jsonb_build_object('Content-Type','application/json',
     'X-Sol-Job',job::text),body:='{}'::jsonb,timeout_milliseconds:=55000) into request_id;
  return request_id;
end
$$;

revoke all on function sol_private.word_tick(text,boolean) from public,anon,authenticated,service_role;
revoke all on function sol_private.word_next(text,timestamptz,date),sol_private.word_claim(timestamptz),
  public.sol_reminder_pref_v1(text,bigint,text,boolean,boolean),public.sol_word_ticket_v1(uuid),
  public.sol_word_claim_v1(),public.sol_word_result_v1(jsonb) from public,anon,authenticated;
grant execute on function sol_private.word_next(text,timestamptz,date),sol_private.word_claim(timestamptz),
  public.sol_reminder_pref_v1(text,bigint,text,boolean,boolean),public.sol_word_ticket_v1(uuid),
  public.sol_word_claim_v1(),public.sol_word_result_v1(jsonb) to service_role;

select cron.schedule(
  'sol-daily-words',
  '* * * * *',
  $job$select sol_private.word_tick('https://ysknwyqhnbvfsrzqryry.supabase.co/functions/v1/sol-api/word-job');$job$
);
notify pgrst,'reload schema';
