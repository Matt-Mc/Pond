create index if not exists posts_catchup_order on public.posts (created_at desc, id desc);

create schema if not exists pond_private;
grant usage on schema pond_private to authenticated;

create view pond_private.catchup_preview_posts with (security_invoker = true) as
with viewer as (
  select auth.uid() as id
), friend_ids as (
  select case when f.user_id_1 = v.id then f.user_id_2 else f.user_id_1 end as id
  from public.friendships f cross join viewer v
  where f.status = 'accepted' and v.id in (f.user_id_1, f.user_id_2)
), allowed_users as (
  select id from friend_ids
  union
  select v.id from viewer v where not exists (select 1 from friend_ids) or exists (
    select 1 from public.profile_settings s where s.user_id = v.id and s.show_own_posts_in_feed
  )
)
select p.id, p.user_id, p.content, p.image_url, p.created_at, p.updated_at,
  p.recipient_ids, p.event_title, p.event_starts_at, p.event_ends_at,
  p.event_location, p.event_timezone, p.event_cancelled,
  pr.id as profile_id, pr.display_name as profile_display_name,
  pr.avatar_url as profile_avatar_url, pr.bio as profile_bio,
  pr.created_at as profile_created_at, pr.updated_at as profile_updated_at
from public.posts p
join allowed_users a on a.id = p.user_id
join public.profiles pr on pr.id = p.user_id;

revoke all on pond_private.catchup_preview_posts from public, anon;
grant select on pond_private.catchup_preview_posts to authenticated;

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
    with eligible as not materialized (
      select p.* from pond_private.catchup_preview_posts p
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

create function public.mark_catchup_preview(
  p_account_id uuid,
  p_through timestamptz,
  p_offered_ids uuid[]
) returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare saved timestamptz;
begin
  if auth.uid() is null or auth.uid() is distinct from p_account_id then
    raise exception 'Account changed' using errcode = '42501';
  end if;
  if p_through is null or not isfinite(p_through) or p_through > statement_timestamp() then
    raise exception 'Invalid catch-up bound' using errcode = '22023';
  end if;

  insert into public.catchup_checkpoints as c (user_id, read_through)
  select p_account_id, p_through
  where not exists (
    select 1 from pond_private.catchup_preview_posts p
    where p.created_at <= p_through
      and p.created_at > coalesce((
        select prior.read_through from public.catchup_checkpoints prior where prior.user_id = p_account_id
      ), '-infinity'::timestamptz)
      and not exists (select 1 from unnest(p_offered_ids) as offered(id) where offered.id = p.id)
  )
  on conflict (user_id) do update set read_through = greatest(c.read_through, excluded.read_through)
  returning read_through into saved;
  return saved;
end;
$$;

revoke all on function public.mark_catchup_preview(uuid,timestamptz,uuid[]) from public, anon;
grant execute on function public.mark_catchup_preview(uuid,timestamptz,uuid[]) to authenticated;
