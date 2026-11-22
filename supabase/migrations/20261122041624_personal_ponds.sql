create table public.personal_ponds (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 60),
  -- A new friendship after an unfriend is a distinct relationship.
  friendship_ids uuid[] not null check (cardinality(friendship_ids) between 1 and 100)
);
create unique index personal_ponds_owner_name on public.personal_ponds(owner_id, lower(name));
alter table public.personal_ponds enable row level security;
revoke all on public.personal_ponds from public, anon, authenticated;
grant select, delete on public.personal_ponds to authenticated;
grant insert(name, friendship_ids), update(name, friendship_ids) on public.personal_ponds to authenticated;
create policy "Manage your personal Ponds" on public.personal_ponds for all to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create function public.validate_pond_friends() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if cardinality(new.friendship_ids) <> (
    select count(*) from public.friendships f where f.id = any(new.friendship_ids)
    and f.status = 'accepted' and new.owner_id in (f.user_id_1, f.user_id_2)
  ) then
    raise exception 'Choose current friends for this Pond.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_pond_friends() from public, anon, authenticated;
create trigger validate_pond_friends before insert or update on public.personal_ponds
for each row execute function public.validate_pond_friends();

-- Both the composer and the publish check use the same live roster, in UUID order.
create view public.personal_pond_choices with (security_invoker = true) as
select p.id, p.name, p.owner_id,
  coalesce(array_agg(pr.id order by pr.id) filter (where pr.id is not null), '{}'::uuid[]) as recipient_ids,
  coalesce(array_agg(coalesce(pr.display_name, 'Unnamed friend') order by pr.id)
    filter (where pr.id is not null), '{}'::text[]) as recipient_names
from public.personal_ponds p
left join public.friendships f on f.id = any(p.friendship_ids) and f.status = 'accepted'
  and p.owner_id in (f.user_id_1, f.user_id_2)
left join public.profiles pr on pr.id = case when f.user_id_1 = p.owner_id then f.user_id_2 else f.user_id_1 end
group by p.id;
revoke all on public.personal_pond_choices from public, anon, authenticated;
grant select on public.personal_pond_choices to authenticated;

-- The source ID is historical. Deleting a Pond must never widen old posts.
alter table public.posts add column pond_id uuid, add column recipient_ids uuid[];
create function public.validate_post_audience() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare roster uuid[];
begin
  if tg_op = 'UPDATE' then
    if new.pond_id is distinct from old.pond_id or new.recipient_ids is distinct from old.recipient_ids then
      raise exception 'A published audience cannot change.' using errcode = '23514';
    end if;
  elsif new.pond_id is not null then
    select p.recipient_ids into roster from public.personal_pond_choices p
    where p.id = new.pond_id and p.owner_id = new.user_id and p.owner_id = auth.uid();
    if coalesce(cardinality(roster), 0) = 0 or roster is distinct from new.recipient_ids then
      raise exception 'This Pond changed. Choose its audience again.' using errcode = '23514';
    end if;
  elsif new.recipient_ids is not null then
    raise exception 'Choose a Pond for this audience.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_post_audience() from public, anon, authenticated;
create trigger validate_post_audience before insert or update on public.posts
for each row execute function public.validate_post_audience();

-- Intersects with the existing accepted-friend policy, including after unfriending.
create policy "Respect the published Pond audience" on public.posts as restrictive for select to public
using (recipient_ids is null or user_id = (select auth.uid()) or (select auth.uid()) = any(recipient_ids));
