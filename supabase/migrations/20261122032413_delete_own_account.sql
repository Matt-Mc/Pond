create schema if not exists pond_private;
grant usage on schema pond_private to authenticated;

-- Coordinate uploads with deletion. A token can outlive its auth.users row.
create function pond_private.can_upload_media() returns boolean
language sql volatile security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid() for key share)
$$;
revoke all on function pond_private.can_upload_media() from public, anon;
grant execute on function pond_private.can_upload_media() to authenticated;

create policy "Pond uploads require a current account" on storage.objects
as restrictive for insert to authenticated with check (
  bucket_id not in ('profile-pictures', 'post-images') or (select pond_private.can_upload_media())
);

-- Return one batch of actual object names for removal through the Storage API.
-- Once storage is empty, commit the relational cleanup and identity deletion together.
create function pond_private.delete_my_account(expected_user_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  batch jsonb;
begin
  if me is null or me is distinct from expected_user_id then
    raise exception 'Sign in to the account you want to delete.' using errcode = '42501';
  end if;
  perform 1 from auth.users where id = me for update;
  if not found then
    return '{"deleted":true}'::jsonb; -- A previous request may have lost its response.
  end if;
  if not exists (select 1 from auth.sessions where user_id = me
    and id::text = (auth.jwt()->>'session_id')) then
    raise exception 'Please sign in again before deleting your account.' using errcode = '42501';
  end if;
  if (auth.jwt()->>'aal') is distinct from 'aal2' and exists (
    select 1 from auth.mfa_factors where user_id = me and status = 'verified'
  ) then
    raise exception 'Enter your authenticator code to continue.' using errcode = 'P0MFA';
  end if;

  select jsonb_build_object('bucket', bucket_id, 'paths', jsonb_agg(name order by name))
    into batch from (
      select bucket_id, name from storage.objects
      where bucket_id in ('post-images', 'profile-pictures') and name like me::text || '/%'
      order by bucket_id, name limit 100
    ) files group by bucket_id order by bucket_id limit 1;
  if batch is not null then return batch; end if;

  -- These notifications also live in friends' inboxes and have no foreign key to their actor.
  delete from public.notifications where user_id = me or data->>'requester_id' = me::text
    or data->>'friend_id' = me::text or data->>'commenter_id' = me::text
    or data->>'post_id' in (select id::text from public.posts where user_id = me);
  update public.admin_users set granted_by = null where granted_by = me;
  -- Handle both the original schema's restrictive keys and newer cascading keys.
  delete from public.admin_users where user_id = me;
  delete from public.friendships where me in (user_id_1, user_id_2, requester_id);
  delete from public.post_reactions where user_id = me or post_id in
    (select id from public.posts where user_id = me);
  delete from public.posts where user_id = me;
  delete from public.profile_settings where user_id = me;
  delete from public.profiles where id = me;
  delete from auth.users where id = me;
  return '{"deleted":true}'::jsonb;
end;
$$;
revoke all on function pond_private.delete_my_account(uuid) from public, anon;
grant execute on function pond_private.delete_my_account(uuid) to authenticated;

create function public.delete_my_account(expected_user_id uuid) returns jsonb
language sql volatile security invoker set search_path = '' as $$
  select pond_private.delete_my_account(expected_user_id)
$$;
revoke all on function public.delete_my_account(uuid) from public, anon;
grant execute on function public.delete_my_account(uuid) to authenticated;
