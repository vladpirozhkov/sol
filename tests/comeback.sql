-- Simulated delivery only. No cron, HTTP, live-clock claims or profile writes.
begin isolation level repeatable read;
set local time zone 'UTC';

do $$
declare
  actor name;
  fn text;
begin
  foreach actor in array array['anon','authenticated'] loop
    foreach fn in array array[
      'public.sol_comeback_ticket_v1(uuid)', 'public.sol_comeback_claim_v1()',
      'public.sol_comeback_result_v1(jsonb)', 'sol_private.comeback_tick(text,boolean)',
      'sol_private.comeback_claim(timestamptz)', 'sol_private.comeback_next(text,timestamptz)'
    ] loop
      if has_function_privilege(actor,fn,'execute') then raise exception 'unexpected access to %',fn; end if;
    end loop;
    if has_table_privilege(actor,'sol_private.reminders','select,insert,update,delete')
    or has_table_privilege(actor,'sol_private.comeback_jobs','select,insert,update,delete')
    then raise exception 'public queue access'; end if;
  end loop;
  if has_function_privilege('service_role','sol_private.comeback_tick(text,boolean)','execute')
  or not has_function_privilege('service_role','public.sol_comeback_claim_v1()','execute')
  or has_table_privilege('service_role','sol_private.comeback_jobs','insert,update')
  or exists(select from pg_class where oid in ('sol_private.reminders'::regclass,
    'sol_private.comeback_jobs'::regclass) and not relrowsecurity)
  then raise exception 'job creation or RLS'; end if;

  if exists(select from sol_private.profiles where profile_key=repeat('4e',32))
  or exists(select from sol_private.reminders where profile_key=repeat('4e',32) or chat_id=8000000000000567
    or comeback_at between '2087-01-09 00:00Z' and '2087-01-20 00:00Z')
  or exists(select from sol_private.daily_words where profile_key=repeat('4e',32) or chat_id=8000000000000567)
  then raise exception 'synthetic key or future clock range already occupied'; end if;
  if exists(select from sol_private.reminder_jobs where ticket='00000000-0000-4000-8000-000000000567')
  or exists(select from sol_private.word_jobs where ticket='00000000-0000-4000-8000-000000000567')
  then raise exception 'cross-channel test ticket already in use'; end if;
  insert into sol_private.comeback_jobs(ticket,probe,expires_at) values
    ('00000000-0000-4000-8000-000000000567',true,now()+interval '1 minute'),
    ('00000000-0000-4000-8000-000000000568',false,now()-interval '1 minute');
end
$$;

set local role service_role;
do $$
declare
  k text:=repeat('4e',32);
  c bigint:=8000000000000567;
  z text:='Asia/Yekaterinburg';
  t timestamptz:='2087-01-10 10:00Z'; -- 15:00 UTC+5
  probe uuid:='00000000-0000-4000-8000-000000000567';
  j jsonb;
  report jsonb;
  morning jsonb;
  evening jsonb;
begin
  if public.sol_reminder_ticket_v1(probe) is not null or public.sol_word_ticket_v1(probe) is not null
  or public.sol_comeback_ticket_v1('00000000-0000-4000-8000-000000000568') is not null
  then raise exception 'cross-channel or expired ticket'; end if;
  if public.sol_comeback_ticket_v1(probe) is distinct from 'probe' then raise exception 'probe'; end if;
  if public.sol_comeback_ticket_v1(probe) is not null then raise exception 'ticket replay'; end if;

  -- Measure 48 elapsed hours before rounding up to 15:00 on the local calendar.
  if sol_private.comeback_next(z,t) is distinct from t+interval '48 hours'
  or sol_private.comeback_next(z,t+interval '1 second') is distinct from t+interval '72 hours'
  or sol_private.comeback_next('Asia/Kathmandu','2027-01-10 09:14Z') is distinct from '2027-01-12 09:15Z'::timestamptz
  or sol_private.comeback_next('Europe/Madrid','2027-03-26 14:00Z') is distinct from '2027-03-29 13:00Z'::timestamptz
  or sol_private.comeback_next('Europe/Madrid','2027-10-29 13:30Z') is distinct from '2027-10-31 14:00Z'::timestamptz
  then raise exception '48 hours, offset or DST'; end if;

  perform public.sol_reminder_pref_v1(k,c,z,false,null);
  if exists(select from sol_private.reminders where profile_key=k and comeback_at is not null)
  then raise exception 'missing write permission'; end if;
  perform public.sol_reminder_pref_v1(k,c,z,true,null);
  if not exists(select from sol_private.reminders where profile_key=k and chat_id=c
    and comeback_at=sol_private.comeback_next(z,now()) and (next_at at time zone z)::time=time '19:00')
  or not exists(select from sol_private.daily_words where profile_key=k and chat_id=c
    and (next_at at time zone z)::time=time '10:00')
  then raise exception 'enrollment or daily schedules'; end if;
  perform public.sol_reminder_pref_v1(k,c,'Asia/Kathmandu',true,null);
  if not exists(select from sol_private.reminders where profile_key=k and zone='Asia/Kathmandu'
    and comeback_at=sol_private.comeback_next('Asia/Kathmandu',now()))
  then raise exception 'timezone change'; end if;
  perform public.sol_reminder_pref_v1(k,c,z,true,null);
  select to_jsonb(w) into strict morning from sol_private.daily_words w where profile_key=k;
  select to_jsonb(r)-array['comeback_at','comeback_attempt'] into strict evening
    from sol_private.reminders r where profile_key=k;

  update sol_private.reminders set comeback_at=t where profile_key=k;
  if sol_private.comeback_claim(t-interval '1 second') is distinct from '[]'::jsonb then raise exception 'early'; end if;
  j:=sol_private.comeback_claim(t);
  if jsonb_array_length(j) is distinct from 1 or j#>>'{0,chatId}' is distinct from c::text
  or j#>>'{0,attempt}' is null or not exists(select from sol_private.reminders where profile_key=k
    and comeback_at is null and comeback_attempt=(j#>>'{0,attempt}')::uuid)
  then raise exception 'missing or incorrect reservation'; end if;
  if sol_private.comeback_claim(t+interval '1 minute') is distinct from '[]'::jsonb then raise exception 'duplicate reservation'; end if;
  report:=jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','sent'));
  if public.sol_comeback_result_v1(report) is distinct from 1 then raise exception 'delivery'; end if;
  if public.sol_comeback_result_v1(report) is distinct from 0 then raise exception 'report replay'; end if;
  if sol_private.comeback_claim(t+interval '1 day') is distinct from '[]'::jsonb
  or not exists(select from sol_private.reminders r where profile_key=k and comeback_at is null
    and comeback_attempt is null and to_jsonb(r)-array['comeback_at','comeback_attempt']=evening)
  or not exists(select from sol_private.daily_words w where profile_key=k and to_jsonb(w)=morning)
  then raise exception 'repeat without app launch or daily state changed'; end if;

  -- A fresh app launch starts a new period. A late report must not overwrite it.
  perform public.sol_reminder_pref_v1(k,c,z,true,null);
  if not exists(select from sol_private.reminders where profile_key=k and comeback_at=sol_private.comeback_next(z,now()))
  then raise exception 'launch did not rearm'; end if;
  update sol_private.reminders set comeback_at=t+interval '2 days' where profile_key=k;
  j:=sol_private.comeback_claim(t+interval '2 days 4 minutes 59 seconds');
  if j#>>'{0,attempt}' is null then raise exception 'valid slot missed'; end if;
  perform public.sol_reminder_pref_v1(k,c,z,true,null);
  report:=jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','blocked'));
  if public.sol_comeback_result_v1(report) is distinct from 0 then raise exception 'stale report applied'; end if;
  if not exists(select from sol_private.reminders where profile_key=k and chat_id=c
    and comeback_attempt is null and comeback_at=sol_private.comeback_next(z,now()))
  then raise exception 'new visit lost'; end if;

  update sol_private.reminders set comeback_at=t+interval '3 days' where profile_key=k;
  if sol_private.comeback_claim(t+interval '3 days 5 minutes') is distinct from '[]'::jsonb
  then raise exception 'late delivery'; end if;
  update sol_private.reminders set comeback_at=t+interval '4 days' where profile_key=k;
  j:=sol_private.comeback_claim(t+interval '4 days');
  report:=jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','unknown'));
  if public.sol_comeback_result_v1(report) is distinct from 1 then raise exception 'unknown report'; end if;
  if sol_private.comeback_claim(t+interval '4 days 1 minute') is distinct from '[]'::jsonb
  or exists(select from sol_private.reminders where profile_key=k and comeback_at is not null)
  then raise exception 'retry after uncertain delivery'; end if;

  -- An hour-long Telegram rate limit can never fit into the five-minute slot.
  update sol_private.reminders set comeback_at=t+interval '5 days' where profile_key=k;
  j:=sol_private.comeback_claim(t+interval '5 days');
  report:=jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','retry','delay',3600));
  if public.sol_comeback_result_v1(report) is distinct from 1 then raise exception 'retry report'; end if;
  if exists(select from sol_private.reminders where profile_key=k and
    (comeback_at is not null or comeback_attempt is not null))
  then raise exception 'retry outside slot'; end if;

  update sol_private.reminders set comeback_at=t+interval '6 days' where profile_key=k;
  j:=sol_private.comeback_claim(t+interval '6 days');
  if j#>>'{0,attempt}' is null then raise exception 'missing opt-out fixture'; end if;
  perform public.sol_reminder_pref_v1(k,c,z,true,false);
  perform public.sol_reminder_pref_v1(k,c,z,true,null);
  if not exists(select from sol_private.reminders where profile_key=k and chat_id is null
    and comeback_at is null and comeback_attempt is null and next_at is null)
  or not exists(select from sol_private.daily_words w where profile_key=k and to_jsonb(w)=morning)
  then raise exception 'opt-out ignored or daily word changed'; end if;

  perform public.sol_reminder_pref_v1(k,c,z,true,true);
  update sol_private.reminders set comeback_at=t+interval '7 days' where profile_key=k;
  j:=sol_private.comeback_claim(t+interval '7 days');
  report:=jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','blocked'));
  if public.sol_comeback_result_v1(report) is distinct from 1 then raise exception 'blocked report'; end if;
  if exists(select from sol_private.reminders where profile_key=k and
    (comeback_at is not null or comeback_attempt is not null))
  then raise exception 'blocked recipient rearmed'; end if;
end
$$;
reset role;
select 'ok' as comeback_checks;
rollback;
