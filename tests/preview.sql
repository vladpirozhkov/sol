-- Only synthetic keys, no network requests and no dispatch functions.
begin;
do $$
declare
  actor name;
  owner_key text:=repeat('1d',32);
  other_key text:=repeat('2e',32);
begin
  foreach actor in array array['anon','authenticated'] loop
    if has_function_privilege(actor,'public.sol_preview_v1(text,boolean)','execute')
       or has_function_privilege(actor,'public.sol_bind_preview_v1(text,text)','execute')
       or has_table_privilege(actor,'sol_private.preview_owner','select,update,insert,delete')
    then raise exception 'untrusted access';end if;
  end loop;
  if has_table_privilege('service_role','sol_private.preview_owner','update,insert,delete')
    then raise exception 'worker can reassign owner';end if;
  if exists(select from sol_private.preview_owner)
     or exists(select from sol_private.profiles where profile_key in(owner_key,other_key))
     or exists(select from sol_private.daily_words where profile_key in(owner_key,other_key)
          or chat_id in(8000000000000331,8000000000000332))
    then raise exception 'run before binding and with unused fixtures';end if;
  insert into sol_private.preview_owner(invite_digest,expires_at) values(repeat('a',64),now()-interval '1 minute');
  insert into sol_private.daily_words(profile_key,chat_id,zone,next_at,recent)
   values(owner_key,8000000000000331,'Pacific/Kiritimati','2027-01-21 20:00Z',array['m0-14']),
         (other_key,8000000000000332,'Asia/Yekaterinburg','2027-01-22 05:00Z','{}');
  if public.sol_bind_preview_v1(owner_key,repeat('a',64)) then raise exception 'expired link accepted'; end if;
  update sol_private.preview_owner set expires_at=now()+interval '5 minutes';
end
$$;
set local role service_role;
do $$
declare
  k text:=repeat('1d',32);
  other_key text:=repeat('2e',32);
  code text:=repeat('a',64);
  card jsonb;
  morning jsonb;
  profile jsonb:='{"courseVersion":2,"seen":{"m0-118":true},"lex":[{"es":"private"}]}';
begin
  perform public.sol_sync_v1(k,0,profile);
  select to_jsonb(d) into morning from sol_private.daily_words d where profile_key=k;
  if public.sol_preview_v1(k,true) is not null or public.sol_bind_preview_v1(k,repeat('b',64))
     or public.sol_bind_preview_v1(repeat('7',64),code) then raise exception 'unverified binding'; end if;
  if public.sol_bind_preview_v1(k,code) is distinct from true then raise exception 'valid invite rejected'; end if;
  if exists(select from sol_private.preview_owner where invite_digest is not null or expires_at is not null)
    then raise exception 'invite was kept'; end if;
  if public.sol_bind_preview_v1(other_key,code) or public.sol_bind_preview_v1(k,code)
    or public.sol_preview_v1(other_key,false) is not null or public.sol_preview_v1(other_key,true) is not null
    then raise exception 'unauthorized preview';end if;
  if public.sol_preview_v1(k,false) is distinct from '{"authorized":true}'::jsonb then raise exception 'help';end if;
  card:=public.sol_preview_v1(k,true);
  if card is distinct from '{"authorized":true,"day":"2027-01-22","progress":{"seen":{"m0-118":true},"courseVersion":2},"recent":["m0-14"]}'::jsonb
    or public.sol_preview_v1(k,true) is distinct from card then raise exception 'wrong preview'; end if;
  if (select to_jsonb(d) from sol_private.daily_words d where profile_key=k) is distinct from morning
    or (public.sol_sync_v1(k,null,null)->'state') is distinct from profile
    or exists(select from sol_private.reminders where profile_key=k)
    then raise exception 'test changed learning or schedule'; end if;
end
$$;
reset role;
select 'ok' as private_previews;
rollback;
