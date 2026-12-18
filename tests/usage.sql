-- No HTTP, production report or change of owner. All writes are fixtures.
-- Test the internal report in an empty future window and discard all changes.
begin isolation level repeatable read;
set local time zone 'Asia/Yekaterinburg';

do $$
declare
  actor name;
  obj regclass;
  t date:=current_date+120;
begin
  foreach obj in array array['sol_private.usage_people'::regclass,
    'sol_private.usage_daily'::regclass,'sol_private.usage_batches'::regclass] loop
    if not (select relrowsecurity from pg_class where oid=obj) then raise exception 'missing RLS'; end if;
    foreach actor in array array['anon','authenticated'] loop
      if has_table_privilege(actor,obj,'select,insert,update,delete')
        then raise exception 'public analytics table'; end if;
    end loop;
  end loop;
  foreach actor in array array['anon','authenticated'] loop
    if has_function_privilege(actor,'public.sol_usage_v1(text,uuid,jsonb)','execute')
       or has_function_privilege(actor,'public.sol_stats_v1(text,integer,integer)','execute')
       or has_function_privilege(actor,'sol_private.usage_report(integer,integer,date)','execute')
      then raise exception 'public analytics RPC'; end if;
  end loop;
  if has_function_privilege('service_role','sol_private.usage_report(integer,integer,date)','execute')
    then raise exception 'report can bypass owner check'; end if;
  if exists(select from sol_private.usage_people
       where left(subject,62)=repeat('f0',31) or left(code,7)='DA1AC00' or first_day>=t-31)
     or exists(select from sol_private.usage_daily where day>=t-31)
     or exists(select from sol_private.usage_batches
       where batch in ('00000000-0000-4000-8000-000000000311','00000000-0000-4000-8000-000000000312'))
    then raise exception 'test range occupied'; end if;
end
$$;

set local role service_role;
do $$
declare
  k text:=repeat('f0',31)||'00';
  a uuid:='00000000-0000-4000-8000-000000000311';
  b uuid:='00000000-0000-4000-8000-000000000312';
  bad jsonb;
begin
  if public.sol_stats_v1(k,30,1) is not null or public.sol_stats_v1(null,1,1) is not null
    then raise exception 'unauthorized report'; end if;
  if public.sol_usage_v1('invalid',gen_random_uuid(),'{"launch":1}') is distinct from false
    then raise exception 'invalid subject'; end if;
  foreach bad in array array[
    '{}'::jsonb,'[]','{"launch":0}','{"session":-1}','{"quiz_start":1.5}',
    '{"loop_card":101}','{"launch":"1"}','{"launch":true}','{"audio":null}',
    '{"launch":1,"name":"fixture"}','{"dictionary":{"word":"fixture"}}',
    '{"answers":1}','{"chat_id":1}','{"lesson_start":1,"lesson_finish":-1}'
  ] loop
    if public.sol_usage_v1(k,a,bad) is distinct from false
      then raise exception 'invalid event batch accepted'; end if;
  end loop;
  if public.sol_usage_v1(k,a,'{"launch":1,"session":1,"loop_card":100}') is distinct from true
    then raise exception 'first batch'; end if;
  if public.sol_usage_v1(k,a,'{"launch":1,"session":1,"loop_card":100}') is distinct from false
    then raise exception 'replay'; end if;
  if public.sol_usage_v1(k,b,'{"launch":2,"audio":1,"loop_card":1}') is distinct from true
    then raise exception 'second batch'; end if;
end
$$;
reset role;

do $$
declare
  t date:=current_date+120;
  prefix text:=repeat('f0',31)||'0';
  a jsonb;
  b jsonb;
  item jsonb;
  combined jsonb;
begin
  if not exists(select from sol_private.usage_people where subject=prefix||'0'
       and code ~ '^[A-Fa-f0-9]{8}$')
    or not exists(select from sol_private.usage_daily where subject=prefix||'0'
       and day=current_date and batches=2
       and counts='{"launch":3,"session":1,"loop_card":101,"audio":1}'::jsonb)
    then raise exception 'batch counters or anonymous code'; end if;

  a:=sol_private.usage_report(30,1,t);
  if a->>'active' is distinct from '0' or a->'rows' is distinct from '[]'::jsonb
    then raise exception 'empty window'; end if;

  -- Subject 1 is returning. Subject 7 is just outside the 30-day window.
  insert into sol_private.usage_people(subject,code,first_day)
    select prefix||n::text,'DA1AC00'||n::text,t-age
    from (values (1,35),(2,7),(3,6),(4,1),(5,0),(6,29),(7,30)) as f(n,age);
  insert into sol_private.usage_daily(subject,day,counts)
    select prefix||n::text,t-age,jsonb_build_object('launch',hits)
    from (values (1,30,55),(1,29,2),(1,6,3),(1,0,1),(2,7,1),
                 (3,6,1),(4,1,1),(5,0,1),(6,29,1),(7,30,50)) as f(n,age,hits);

  a:=sol_private.usage_report(30,1,t);
  b:=sol_private.usage_report(30,2,t);
  if (a - 'registered' - 'rows') is distinct from
     '{"days":30,"page":1,"active":6,"today":2,"week":4,"month":6,"newUsers":5,"totals":{"launch":11}}'::jsonb
    or (b - 'rows' - 'page') is distinct from (a - 'rows' - 'page')
    or b->>'page' is distinct from '2'
    or jsonb_array_length(a->'rows') is distinct from 5
    or jsonb_array_length(b->'rows') is distinct from 1
    or sol_private.usage_report(30,1,t) is distinct from a
    then raise exception 'report totals, period boundaries or pagination'; end if;
  combined:=(a->'rows')||(b->'rows');
  if (select count(distinct value->>'code') from jsonb_array_elements(combined))<>6
    then raise exception 'duplicate codes across pages'; end if;
  for item in select value from jsonb_array_elements(combined) loop
    if item->>'code' is null or item->>'code' !~ '^DA1AC00[1-6]$'
       or (item - 'code') is distinct from (case when item->>'code'='DA1AC001'
         then '{"activeDays":3,"counts":{"launch":6}}'::jsonb
         else '{"activeDays":1,"counts":{"launch":1}}'::jsonb end)
      then raise exception 'unexpected fields or per-code totals'; end if;
  end loop;
  a:=sol_private.usage_report(7,1,t);
  b:=sol_private.usage_report(1,1,t);
  if not (a @> '{"active":4,"newUsers":3,"totals":{"launch":7}}'::jsonb)
    or not (b @> '{"active":2,"newUsers":1,"totals":{"launch":2}}'::jsonb)
    then raise exception 'short windows'; end if;
end
$$;
select 'ok' as usage_checks;
rollback;
