-- Disposable smoke test. All test changes remain inside a rolled-back transaction.
begin;
do $test$
declare
 a text := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
 b text := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
 snap jsonb;
begin
 if has_function_privilege('anon','public.sol_sync_v1(text,bigint,jsonb)','execute') or
    has_function_privilege('authenticated','public.sol_sync_v1(text,bigint,jsonb)','execute') or
    not has_function_privilege('service_role','public.sol_sync_v1(text,bigint,jsonb)','execute') or
    has_table_privilege('anon','sol_private.profiles','select') or
    has_table_privilege('authenticated','sol_private.profiles','update') then
  raise exception 'Bad access policy';
 end if;
 snap := public.sol_sync_v1(a,null,null);
 if (snap->>'rev')::bigint is distinct from 0 then raise exception 'Unexpected initial state'; end if;
 snap := public.sol_sync_v1(a,0,'{"xp":2,"lex":[{"es":"el sol"}]}');
 if (snap->>'rev')::bigint is distinct from 1 then raise exception 'Create failed'; end if;
 snap := public.sol_sync_v1(b,null,null);
 if (snap->>'rev')::bigint is distinct from 0 or snap->>'state' is not null then raise exception 'Profiles mixed'; end if;
 snap := public.sol_sync_v1(a,1,'{"xp":4,"lex":[{"es":"el sol"}]}');
 if (snap->>'rev')::bigint is distinct from 2 then raise exception 'Write failed'; end if;
 snap := public.sol_sync_v1(a,1,'{"xp":6}');
 if (snap->>'conflict')::boolean is distinct from true or snap#>>'{state,xp}' is distinct from '4'
    or snap#>>'{state,lex,0,es}' is distinct from 'el sol' then raise exception 'Stale write accepted'; end if;
end;
$test$;
select 'ok' as sol_profile_check;
rollback;
