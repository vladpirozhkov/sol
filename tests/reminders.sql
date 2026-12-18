-- Only use before enabling the worker or on a fresh staging DB. No external requests.
begin;
do $$
begin
 if exists(select from sol_private.reminders) then raise exception 'use an empty test database'; end if;
 if has_function_privilege('anon','public.sol_reminder_claim_v1()','execute')
  or has_function_privilege('authenticated','public.sol_reminder_ticket_v1(uuid)','execute')
  or has_function_privilege('authenticated','public.sol_reminder_pref_v1(text,bigint,text,boolean,boolean)','execute')
  or has_function_privilege('service_role','sol_private.reminder_tick(text,boolean)','execute')
  or has_table_privilege('anon','sol_private.reminders','select') then raise exception 'permissions';end if;
 insert into sol_private.reminder_jobs(ticket,probe) values('11111111-1111-4111-8111-111111111111',true);
end
$$;
set local role service_role;
do $$
declare
 k text:=repeat('c',64);
 j jsonb;
 t timestamptz:='2027-01-10 14:00:00+00';
begin
 if public.sol_reminder_ticket_v1('11111111-1111-4111-8111-111111111111') is distinct from 'probe'
   or public.sol_reminder_ticket_v1('11111111-1111-4111-8111-111111111111') is not null then raise exception 'reused ticket';end if;
 if sol_private.reminder_next('Asia/Yekaterinburg',t-interval '1 minute',null)<>t
 or sol_private.reminder_next('Asia/Yekaterinburg',t+interval '1 second',null)<>t+interval '1 day'
 or sol_private.reminder_next('Asia/Yekaterinburg',t,'2027-01-10')<>t+interval '1 day'
 or sol_private.reminder_next('Asia/Kathmandu','2027-01-10 13:14Z',null)<>'2027-01-10 13:15Z'::timestamptz
 or sol_private.reminder_next('Europe/Madrid','2027-03-27 18:00Z','2027-03-27')<>'2027-03-28 17:00Z'::timestamptz
 or sol_private.reminder_next('Europe/Madrid','2027-10-30 17:00Z','2027-10-30')<>'2027-10-31 18:00Z'::timestamptz
 or sol_private.reminder_next('America/New_York','2027-03-14 20:00Z',null)<>'2027-03-14 23:00Z'::timestamptz then raise exception 'clock';end if;
 j:=public.sol_reminder_pref_v1(k,778899001,'Asia/Yekaterinburg',false,null);
 if j->>'enabled'<>'false' or exists(select from sol_private.reminders) then raise exception 'no write permission';end if;
 j:=public.sol_reminder_pref_v1(k,778899001,'Invalid/Clock',true,null);
 if j->>'error' is distinct from 'invalid_time_zone' then raise exception 'invalid zone';end if;
 j:=public.sol_reminder_pref_v1(k,778899001,'Asia/Yekaterinburg',true,null);
 if j->>'enabled' is distinct from 'true' then raise exception 'enroll';end if;
 perform public.sol_reminder_pref_v1(k,778899001,'Europe/Madrid',true,null);
 if not exists(select from sol_private.reminders where zone='Europe/Madrid' and (next_at at time zone zone)::time=time '19:00') then raise exception 'travel';end if;
 perform public.sol_reminder_pref_v1(k,778899001,'Europe/Madrid',true,false);
 j:=public.sol_reminder_pref_v1(k,778899001,'Europe/Madrid',true,null);
 if j->>'enabled'<>'false' or exists(select from sol_private.reminders where chat_id is not null or zone is not null or next_at is not null) then raise exception 'opt-out';end if;
 perform public.sol_reminder_pref_v1(k,778899001,'Asia/Yekaterinburg',false,true);
 perform public.sol_reminder_pref_v1(repeat('a',64),778899002,'Europe/Moscow',true,null);
 update sol_private.reminders set next_at=sol_private.reminder_next(zone,t-interval '1 hour',null);
 if sol_private.reminder_claim(t-interval '1 second')<>'[]'::jsonb then raise exception 'early';end if;
 j:=sol_private.reminder_claim(t);
 if jsonb_array_length(j)<>1 or j#>>'{0,chatId}' is distinct from '778899001' then raise exception 'wrong recipient';end if;
 if sol_private.reminder_claim(t+interval '20 seconds')<>'[]'::jsonb then raise exception 'duplicate';end if;
 if public.sol_reminder_result_v1(jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','sent')))<>1 then raise exception 'result';end if;
 if not exists(select from sol_private.reminders where profile_key=k and next_at=t+interval '1 day' and last_result='sent') then raise exception 'tomorrow';end if;
 j:=sol_private.reminder_claim(t+interval '2 hours');
 if j#>>'{0,chatId}' is distinct from '778899002' then raise exception 'second zone';end if;
 perform public.sol_reminder_result_v1(jsonb_build_array(jsonb_build_object('attempt',j#>>'{0,attempt}','status','blocked')));
 if exists (select from sol_private.reminders where profile_key=repeat('a',64) and chat_id is not null) then raise exception 'blocked';end if;
 if sol_private.reminder_claim(t+interval '1 day 10 minutes')<>'[]'::jsonb then raise exception 'late';end if;
end
$$;
reset role;
select 'ok' as reminder_checks;
rollback;
