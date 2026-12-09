insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('post-images', 'post-images', false, 5242880, array['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  ('profile-pictures', 'profile-pictures', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if to_regclass('public.profiles') is null
    or to_regclass('public.profile_settings') is null
    or to_regclass('public.posts') is null
    or to_regclass('public.friendships') is null
    or to_regclass('public.personal_ponds') is null
    or to_regclass('public.post_reactions') is null
    or to_regclass('public.post_comments') is null then
    raise exception 'Pond base schema or migrations did not create every required regression table';
  end if;
  if to_regprocedure('public.get_feed_page(integer,integer)') is null
    or to_regprocedure('public.delete_my_account(uuid)') is null
    or to_regprocedure('public.validate_post_audience()') is null then
    raise exception 'Pond regression feed or account/audience RPC migrations are missing';
  end if;
  if not exists (select 1 from storage.buckets where id = 'post-images' and public = false)
    or not exists (select 1 from storage.buckets where id = 'profile-pictures' and public = false) then
    raise exception 'Private Pond media buckets were not initialized';
  end if;
end;
$$;
