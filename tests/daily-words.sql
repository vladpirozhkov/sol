-- No HTTP, cron invocation or real delivery. Use a single snapshot, reserve a
-- future window disjoint from existing jobs, and roll back every fixture.
begin isolation level repeatable read;
set local time zone 'UTC';

do $$
declare
  actor name;
  fn text;
begin
  foreach actor in array array['anon','authenticated'] loop
    foreach fn in array array[
      'public.sol_word_ticket_v1(uuid)', 'public.sol_word_claim_v1()',
      'public.sol_word_result_v1(jsonb)', 'sol_private.word_tick(text,boolean)',
      'sol_private.word_claim(timestamptz)',
      'public.sol_reminder_pref_v1(text,bigint,text,boolean,boolean)'
    ] loop
      if has_function_privilege(actor,fn,'execute') then raise exception 'unexpected access to %',fn; end if;
    end loop;
    if has_table_privilege(actor,'sol_private.daily_words','select,insert,update,delete')
    or has_table_privilege(actor,'sol_private.word_jobs','select,insert,update,delete')
    then raise exception 'public queue access'; end if;
  end loop;
  if has_function_privilege('service_role','sol_private.word_tick(text,boolean)','execute')
  or has_table_privilege('service_role','sol_private.word_jobs','insert')
  or exists(select from pg_class where oid in ('sol_private.daily_words'::regclass,
    'sol_private.word_jobs'::regclass) and not relrowsecurity)
  then raise exception 'job creation or RLS'; end if;

  if exists(select from sol_private.profiles where profile_key in(repeat('1a',32),repeat('2b',32)))
  then raise exception 'test profiles already exist'; end if;
  insert into sol_private.word_jobs(ticket,probe,expires_at) values
    ('00000000-0000-4000-8000-000000000101',true,now()+interval '1 minute'),
    ('00000000-0000-4000-8000-000000000102',false,now()-interval '1 minute');
end
$$;

set local role service_role;
do $$
declare
  k1 text:=repeat('1a',32);
  k2 text:=repeat('2b',32);
  c1 bigint:=8000000000000101;
  c2 bigint:=8000000000000102;
  t timestamptz:=greatest(current_date+35,date '2027-01-10')+time '20:00';
  local_day date:=(t at time zone 'Pacific/Kiritimati')::date;
  v_probe uuid:='00000000-0000-4000-8000-000000000101';
  expired uuid:='00000000-0000-4000-8000-000000000102';
  j jsonb;
  result jsonb;
  progress jsonb:='{"courseVersion":2,"seen":{"m0-1":true},"locale":"private","lex":[{"es":"sol"}]}';
begin
  if exists(select from sol_private.reminders where profile_key in(k1,k2) or chat_id in(c1,c2))
  or exists(select from sol_private.daily_words where profile_key in(k1,k2) or chat_id in(c1,c2)
    or next_at between t-interval '1 day' and t+interval '4 days')
  or exists(select from sol_private.reminder_jobs where ticket=v_probe)
  then raise exception 'synthetic keys or clock range already occupied'; end if;
  if public.sol_reminder_ticket_v1(v_probe) is not null
  or public.sol_word_ticket_v1(expired) is not null
  then raise exception 'cross-channel or expired ticket'; end if;
  if public.sol_word_ticket_v1(v_probe) is distinct from 'probe' then raise exception 'probe'; end if;
  if public.sol_word_ticket_v1(v_probe) is not null then raise exception 'ticket replay'; end if;

  -- UTC+14 local release date, quarter-hour offset, spring and autumn DST changes.
  if sol_private.word_next('Pacific/Kiritimati','2026-12-17 19:59Z',null) is distinct from '2026-12-18 20:00Z'::timestamptz
  or sol_private.word_next('Asia/Kathmandu','2027-01-10 04:14Z',null) is distinct from '2027-01-10 04:15Z'::timestamptz
  or sol_private.word_next('Europe/Madrid','2027-03-27 09:00Z','2027-03-27') is distinct from '2027-03-28 08:00Z'::timestamptz
  or sol_private.word_next('Europe/Madrid','2027-10-30 08:00Z','2027-10-30') is distinct from '2027-10-31 09:00Z'::timestamptz
  or sol_private.word_next('Pacific/Kiritimati',t,null) is distinct from t
  or sol_private.word_next('Pacific/Kiritimati',t+interval '1 second',null) is distinct from t+interval '1 day'
  then raise exception 'local clock'; end if;

  perform public.sol_sync_v1(k1,0,progress);
  perform public.sol_reminder_pref_v1(k1,c1,'Asia/Yekaterinburg',false,null);
  j:=public.sol_reminder_pref_v1(k1,c1,'Invalid/Clock',true,null);
  if j->>'error' is distinct from 'invalid_time_zone' or exists(select from sol_private.daily_words where profile_key=k1)
  then raise exception 'write permission and time zone required'; end if;
  perform public.sol_reminder_pref_v1(k1,c1,'Asia/Yekaterinburg',true,null);
  if not exists(select from sol_private.reminders where profile_key=k1 and (next_at at time zone zone)::time=time '19:00')
  or not exists(select from sol_private.daily_words where profile_key=k1 and (next_at at time zone zone)::time=time '10:00')
  then raise exception 'independent schedules'; end if;
  perform public.sol_reminder_pref_v1(k1,c1,'Asia/Yekaterinburg',true,false);
  if not exists(select from sol_private.daily_words where profile_key=k1 and chat_id=c1 and next_at is not null)
  then raise exception 'evening switch stopped daily word'; end if;
  j:=public.sol_reminder_pref_v1(k1,c1,'Pacific/Kiritimati',true,null);
  if j->>'enabled' is distinct from 'false'
  or exists(select from sol_private.reminders where profile_key=k1 and next_at is not null)
  or not exists(select from sol_private.daily_words where profile_key=k1 and zone='Pacific/Kiritimati'
    and (next_at at time zone zone)::time=time '10:00')
  then raise exception 'zone change or evening opt-out'; end if;
  perform public.sol_reminder_pref_v1(k2,c2,'Asia/Yekaterinburg',false,true);
  update sol_private.daily_words set next_at=sol_private.word_next(zone,t-interval '1 hour',null)
    where profile_key in(k1,k2);

  if sol_private.word_claim(t-interval '1 second') is distinct from '[]'::jsonb then raise exception 'too early'; end if;
  j:=sol_private.word_claim(t);
  if jsonb_array_length(j) is distinct from 1 or j#>>'{0,chatId}' is distinct from c1::text
    or j#>>'{0,day}' is distinct from to_char(local_day,'YYYY-MM-DD') or j#>>'{0,attempt}' is null
  then raise exception 'wrong recipient or local day'; end if;
  if j#>>'{0,progress,courseVersion}' is distinct from '2'
  or j#>'{0,progress,seen}' is distinct from progress->'seen'
  or (j#>'{0,progress}') - array['seen','courseVersion','legacy','solved','quiz'] is distinct from '{}'::jsonb
  or j#>'{0,recent}' is distinct from '[]'::jsonb
  then raise exception 'missing or excessive profile data'; end if;
  if sol_private.word_claim(t+interval '20 seconds') is distinct from '[]'::jsonb then raise exception 'duplicate'; end if;
  result:=jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','sent','cardId','m0-3'));
  if public.sol_word_result_v1(result) is distinct from 1 then raise exception 'report'; end if;
  if public.sol_word_result_v1(result) is distinct from 0 then raise exception 'report replay'; end if;
  if not exists(select from sol_private.daily_words where profile_key=k1 and last_day=local_day
    and recent=array['m0-3'] and last_result='sent' and next_at=t+interval '1 day')
  then raise exception 'tomorrow'; end if;

  -- 19:00 for k1, but 10:00 only for k2.
  j:=sol_private.word_claim(t+interval '9 hours');
  if jsonb_array_length(j) is distinct from 1 or j#>>'{0,chatId}' is distinct from c2::text
    or j#>'{0,progress}' is distinct from '{}'::jsonb or j#>'{0,recent}' is distinct from '[]'::jsonb
  then raise exception 'second time zone or empty profile'; end if;
  perform public.sol_word_result_v1(jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','blocked','cardId','m0-6')));
  perform public.sol_reminder_pref_v1(k2,c2,'Asia/Yekaterinburg',true,null);
  if exists(select from sol_private.daily_words where profile_key=k2 and
    (chat_id is not null or zone is not null or next_at is not null or cardinality(recent)>0))
  then raise exception 'stale launch revived blocked recipient'; end if;
  j:=sol_private.word_claim(t+interval '1 day');
  if j#>'{0,recent}' is distinct from '["m0-3"]'::jsonb then raise exception 'history lost'; end if;
  perform public.sol_word_result_v1(jsonb_build_array(jsonb_build_object(
    'attempt',j#>>'{0,attempt}','status','unknown','cardId','m0-4')));
  if sol_private.word_claim(t+interval '1 day 1 minute') is distinct from '[]'::jsonb
  then raise exception 'duplicate after unknown outcome'; end if;
  j:=sol_private.word_claim(t+interval '2 days');
  if j#>'{0,recent}' is distinct from '["m0-4","m0-3"]'::jsonb then raise exception 'history order'; end if;
  -- The simulated day lies well outside now() + delay. No retry is eligible.
  perform public.sol_word_result_v1(jsonb_build_array(jsonb_build_object(
    'attempt',j#>>'{0,attempt}','status','retry','delay',3600,'cardId','m0-5')));
  if not exists(select from sol_private.daily_words where profile_key=k1 and next_at=t+interval '3 days'
    and recent=array['m0-4','m0-3']) then raise exception 'out-of-window retry'; end if;
  j:=public.sol_sync_v1(k1,null,null);
  if j->>'rev' is distinct from '1' or j->'state' is distinct from progress
  then raise exception 'study profile changed'; end if;
  if sol_private.word_claim(t+interval '3 days 5 minutes') is distinct from '[]'::jsonb
  then raise exception 'late delivery'; end if;
end
$$;
reset role;
select 'ok' as daily_word_checks;
rollback;
