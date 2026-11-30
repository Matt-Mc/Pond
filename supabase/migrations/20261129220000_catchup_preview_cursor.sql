create index if not exists posts_catchup_order on public.posts (created_at desc, id desc);

create function public.get_catchup_preview_page(
  p_account_id uuid,
  p_after timestamptz,
  p_through timestamptz,
  p_cursor_at timestamptz,
  p_cursor_id uuid,
  p_include_cursor boolean
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_account_id then
    raise exception 'Account changed' using errcode = '42501';
  end if;

  return (
    with friend_ids as (
      select case when f.user_id_1 = p_account_id then f.user_id_2 else f.user_id_1 end as id
      from public.friendships f
      where f.status = 'accepted' and p_account_id in (f.user_id_1, f.user_id_2)
    ), allowed_users as (
      select id from friend_ids
      union
      select p_account_id where not exists (select 1 from friend_ids) or exists (
        select 1 from public.profile_settings s where s.user_id = p_account_id and s.show_own_posts_in_feed
      )
    ), eligible as not materialized (
      select p.id, p.user_id, p.content, p.image_url, p.created_at, p.updated_at,
        p.recipient_ids, p.event_title, p.event_starts_at, p.event_ends_at,
        p.event_location, p.event_timezone, p.event_cancelled,
        pr.id as profile_id, pr.display_name as profile_display_name,
        pr.avatar_url as profile_avatar_url, pr.bio as profile_bio,
        pr.created_at as profile_created_at, pr.updated_at as profile_updated_at
      from public.posts p
      join allowed_users a on a.id = p.user_id
      join public.profiles pr on pr.id = p.user_id
      where p_after is null or p.created_at > p_after
    ), snapshot as (
      select coalesce(p_through, (
        select e.created_at from eligible e
        where e.created_at <= statement_timestamp()
        order by e.created_at desc, e.id desc limit 1
      )) as through
    ), page as (
      select e.* from eligible e cross join snapshot s
      where e.created_at <= s.through
        and (p_cursor_at is null or (e.created_at, e.id) < (p_cursor_at, p_cursor_id)
          or (p_include_cursor and (e.created_at, e.id) = (p_cursor_at, p_cursor_id)))
      order by e.created_at desc, e.id desc
      limit 11
    )
    select jsonb_build_object(
      'through', s.through,
      'has_more', (select count(*) > 10 from page),
      'rows', coalesce((
        select jsonb_agg(to_jsonb(batch) order by batch.created_at desc, batch.id desc)
        from (select * from page order by created_at desc, id desc limit 10) batch
      ), '[]'::jsonb)
    )
    from snapshot s
  );
end;
$$;

revoke all on function public.get_catchup_preview_page(uuid,timestamptz,timestamptz,timestamptz,uuid,boolean) from public, anon;
grant execute on function public.get_catchup_preview_page(uuid,timestamptz,timestamptz,timestamptz,uuid,boolean) to authenticated;
