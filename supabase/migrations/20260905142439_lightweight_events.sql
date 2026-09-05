-- Events share the existing post lifecycle; their fields are written atomically.
alter table public.posts
  add column event_title text,
  add column event_starts_at timestamptz,
  add column event_ends_at timestamptz,
  add column event_location text,
  add column event_timezone text,
  add column event_cancelled boolean not null default false,
  add constraint posts_event_details_check check (
    (event_title is null and event_starts_at is null and event_ends_at is null
      and event_location is null and event_timezone is null and not event_cancelled)
    or (event_title is not null and length(btrim(event_title)) between 1 and 100
      and event_starts_at is not null and isfinite(event_starts_at)
      and event_ends_at is not null and isfinite(event_ends_at)
      and event_ends_at - event_starts_at between interval '15 minutes' and interval '24 hours'
      and (event_location is null or length(event_location) <= 240)
      and event_timezone is not null)
  );

create function public.validate_post_event() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if TG_OP = 'UPDATE' and OLD.event_title is not null and NEW.event_title is null then
    raise exception 'Published events cannot be converted to ordinary posts';
  end if;
  if NEW.event_title is not null then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = NEW.event_timezone) then
      raise exception 'Choose a valid event timezone';
    end if;
    if TG_OP = 'INSERT' then
      if NEW.event_starts_at <= now() then raise exception 'Events must start in the future'; end if;
    elsif OLD.event_title is null or NEW.event_starts_at is distinct from OLD.event_starts_at then
      if NEW.event_starts_at <= now() then raise exception 'Events must start in the future'; end if;
    end if;
  end if;
  return NEW;
end;
$$;
revoke all on function public.validate_post_event() from public, anon, authenticated;
create trigger validate_post_event before insert or update on public.posts
for each row execute function public.validate_post_event();

-- Add a restriction to existing policies without changing ordinary post access.
create policy "Events are visible to hosts and accepted friends" on public.posts
as restrictive for select to public using (
  event_title is null or user_id = (select auth.uid()) or exists (
    select 1 from public.friendships f where f.status = 'accepted'
    and ((f.user_id_1 = (select auth.uid()) and f.user_id_2 = posts.user_id)
      or (f.user_id_2 = (select auth.uid()) and f.user_id_1 = posts.user_id))
  )
);
create policy "Comments follow post visibility" on public.post_comments
as restrictive for all to public
using (exists (select 1 from public.posts p where p.id = post_comments.post_id))
with check (exists (select 1 from public.posts p where p.id = post_comments.post_id));
create policy "Reactions follow post visibility" on public.post_reactions
as restrictive for all to public
using (exists (select 1 from public.posts p where p.id = post_reactions.post_id))
with check (exists (select 1 from public.posts p where p.id = post_reactions.post_id));
-- These readers need to honor parent-post RLS as direct reads do.
alter function public.get_post_comments_batch(uuid[], integer) security invoker;
alter function public.get_post_reaction_summaries(uuid[]) security invoker;

create table public.event_rsvps (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('going', 'maybe', 'not_going')),
  primary key (post_id, user_id)
);
create index event_rsvps_user_id_idx on public.event_rsvps(user_id);
alter table public.event_rsvps enable row level security;
revoke all on public.event_rsvps from public, anon, authenticated;
grant select, insert, update, delete on public.event_rsvps to authenticated;
create policy "Friends can read event responses" on public.event_rsvps
for select to authenticated using (
  exists (select 1 from public.posts p where p.id = event_rsvps.post_id and p.event_title is not null)
);
create policy "Friends can respond for themselves" on public.event_rsvps
for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (
    select 1 from public.posts p where p.id = event_rsvps.post_id and p.event_title is not null
    and p.user_id <> (select auth.uid()) and not p.event_cancelled and p.event_starts_at > now()
  )
);
create policy "Friends can change their own response" on public.event_rsvps
for update to authenticated using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid()) and exists (
    select 1 from public.posts p where p.id = event_rsvps.post_id and p.event_title is not null
    and p.user_id <> (select auth.uid()) and not p.event_cancelled and p.event_starts_at > now()
  )
);
create policy "Friends can remove their own response" on public.event_rsvps
for delete to authenticated using (user_id = (select auth.uid()));
