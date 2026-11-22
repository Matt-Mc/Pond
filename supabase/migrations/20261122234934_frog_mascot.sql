-- A fixed, non-interactive Auth user gives Frog an ordinary, removable friendship.
-- No identity, password, or deliverable email is provisioned.
insert into auth.users (id, instance_id, aud, role, email, banned_until,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('ad792795-cb5f-4fc9-8244-45d379db32f6', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'frog@mascot.invalid', '9999-12-31T00:00:00Z',
  '{}', '{"display_name":"Frog"}', now(), now());
update public.profiles set bio = 'Pond’s frog mascot. Add me to practice making a connection. I accept automatically.',
  avatar_url = 'https://pondsocial.ca/icon-192.png', hide_friend_count = true
  where id = 'ad792795-cb5f-4fc9-8244-45d379db32f6';
update public.profile_settings set notifications_enabled = false, show_email = false
  where user_id = 'ad792795-cb5f-4fc9-8244-45d379db32f6';

-- The acceptance notification trigger uses unqualified tables.
alter function public.notify_friend_request_accepted() set search_path = pg_catalog, public, pg_temp;
create schema if not exists pond_private;
create function pond_private.accept_frog_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from new.requester_id then
    raise exception 'Only the requester can add Frog' using errcode = '42501';
  end if;
  perform id from public.profiles where id = new.requester_id for update;
  if (select count(*) from public.friendships where status = 'accepted'
      and new.requester_id in (user_id_1, user_id_2)) >= 100 then
    raise exception 'Friend limit reached';
  end if;
  update public.friendships set status = 'accepted' where id = new.id and status = 'pending';
  return new;
end;
$$;
revoke all on function pond_private.accept_frog_request() from public, anon, authenticated;
create trigger accept_frog_request after insert on public.friendships for each row
  when (new.status = 'pending' and new.requester_id <> 'ad792795-cb5f-4fc9-8244-45d379db32f6'
    and 'ad792795-cb5f-4fc9-8244-45d379db32f6' in (new.user_id_1, new.user_id_2))
  execute function pond_private.accept_frog_request();
