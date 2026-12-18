-- A single test account, independent of both subscription preferences.
-- No chat IDs or activation codes are shipped in migrations or in the client.
create table sol_private.preview_owner (
  singleton boolean primary key default true check(singleton),
  profile_key text check (profile_key ~ '^[0-9a-f]{64}$'),
  invite_digest text check (invite_digest ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz,
  check ((profile_key is null and invite_digest is not null and expires_at is not null)
      or (profile_key is not null and invite_digest is null and expires_at is null))
);
alter table sol_private.preview_owner enable row level security;
revoke all on sol_private.preview_owner from public,anon,authenticated,service_role;
grant select on sol_private.preview_owner to service_role;

-- The only transition available through the bot is an atomic, one-time
-- claim. A new invite can only be issued by the database administrator.
create function public.sol_bind_preview_v1(p_key text,p_digest text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update sol_private.preview_owner
     set profile_key=p_key,invite_digest=null,expires_at=null
   where singleton and profile_key is null and invite_digest=p_digest
     and expires_at>clock_timestamp() and p_key ~ '^[0-9a-f]{64}$'
     and exists (select from sol_private.daily_words where profile_key=p_key and chat_id is not null);
  return found;
end
$$;

-- The preview reads the next morning's local date and word context. Never
-- reserve deliveries, record practice, or return chat IDs or the user's lexicon.
create function public.sol_preview_v1(p_key text,p_word boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  snapshot jsonb;
  local_day date;
  history text[];
begin
  if not exists (select from sol_private.preview_owner where singleton and profile_key=p_key)
    then return null; end if;
  if p_word is not true then return jsonb_build_object('authorized',true); end if;
  select (next_at at time zone zone)::date,recent into local_day,history
    from sol_private.daily_words where profile_key=p_key;
  snapshot:=public.sol_sync_v1(p_key,null,null)->'state';
  return jsonb_build_object(
    'authorized',true,
    'day',coalesce(local_day,(sol_private.word_next('Asia/Yekaterinburg',now(),null) at time zone 'Asia/Yekaterinburg')::date),
    'recent',coalesce(history,'{}'::text[]),
    'progress',jsonb_strip_nulls(jsonb_build_object(
      'seen',snapshot->'seen','legacy',snapshot->'legacy','solved',snapshot->'solved',
      'quiz',snapshot->'quiz','courseVersion',snapshot->'courseVersion'
    ))
  );
end
$$;
revoke all on function public.sol_bind_preview_v1(text,text),public.sol_preview_v1(text,boolean)
  from public,anon,authenticated;
grant execute on function public.sol_bind_preview_v1(text,text),public.sol_preview_v1(text,boolean)
  to service_role;
notify pgrst,'reload schema';
