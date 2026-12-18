-- Sol has a closed schema. The only exposed operation is a service_role-only RPC.
create schema if not exists sol_private;
revoke all on schema sol_private from public, anon, authenticated;
create table sol_private.profiles (
  profile_key text primary key check (profile_key ~ '^[a-f0-9]{64}$'),
  revision bigint not null default 1 check (revision>0),
  state jsonb not null check (jsonb_typeof(state)='object' and octet_length(state::text)<=2150000),
  updated_at timestamptz not null default now()
);
alter table sol_private.profiles enable row level security;
revoke all on table sol_private.profiles from public, anon, authenticated;
-- p_expected NULL is a read, 0 creates a profile. A stale writer receives the current snapshot.
create function public.sol_sync_v1(p_key text, p_expected bigint, p_state jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $sol$
declare
  v_rev bigint;
  v_state jsonb;
begin
  if p_key is null or p_key !~ '^[a-f0-9]{64}$' or p_expected < 0
     or ((p_expected is null) <> (p_state is null)) then
    raise exception 'invalid input';
  end if;
  if p_expected = 0 then
    insert into sol_private.profiles(profile_key, state) values (p_key,p_state)
    on conflict(profile_key) do nothing returning revision into v_rev;
  elsif p_expected > 0 then
    update sol_private.profiles set state=p_state,revision=revision+1,updated_at=now()
    where profile_key=p_key and revision=p_expected returning revision into v_rev;
  end if;
  if v_rev is not null then
    return jsonb_build_object('rev',v_rev,'saved',true);
  end if;
  select revision,state into v_rev,v_state from sol_private.profiles where profile_key=p_key;
  return jsonb_build_object('rev',coalesce(v_rev,0),'state',v_state,'conflict',p_expected is not null);
end;
$sol$;
revoke execute on function public.sol_sync_v1(text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.sol_sync_v1(text,bigint,jsonb) to service_role;
notify pgrst, 'reload schema';
