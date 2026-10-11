-- Additive restrictions also protect deployments with older permissive policies.
-- Do not replace unrelated policies or reset any existing application data.
create policy "Pond posts require ownership or accepted friendship"
on public.posts as restrictive for select to public
using (
  (select auth.uid()) is not null and (
    user_id = (select auth.uid()) or exists (
      select 1 from public.friendships f
      where f.status = 'accepted' and (
        (f.user_id_1 = (select auth.uid()) and f.user_id_2 = posts.user_id) or
        (f.user_id_2 = (select auth.uid()) and f.user_id_1 = posts.user_id)
      )
    )
  )
);

create policy "Pond requests must start pending"
on public.friendships as restrictive for insert to public
with check (
  status = 'pending' and requester_id = (select auth.uid()) and
  (select auth.uid()) in (user_id_1, user_id_2) and user_id_1 <> user_id_2
);

create policy "Pond only recipients accept pending requests"
on public.friendships as restrictive for update to public
using (
  status = 'pending' and (select auth.uid()) in (user_id_1, user_id_2) and
  requester_id <> (select auth.uid())
)
with check (
  status = 'accepted' and (select auth.uid()) in (user_id_1, user_id_2) and
  requester_id <> (select auth.uid())
);

create function public.pond_guard_friendship_identity()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare first_id uuid;
begin
  if tg_op = 'UPDATE' and (
    new.id is distinct from old.id or
    new.user_id_1 is distinct from old.user_id_1 or
    new.user_id_2 is distinct from old.user_id_2 or
    new.requester_id is distinct from old.requester_id
  ) then
    raise exception 'Friendship participants and requester cannot be changed' using errcode = '23514';
  end if;
  -- Keep requests from older clients compatible with the ordered-pair constraint.
  if tg_op = 'INSERT' and new.user_id_1 > new.user_id_2 then
    first_id := new.user_id_1;
    new.user_id_1 := new.user_id_2;
    new.user_id_2 := first_id;
  end if;
  return new;
end;
$$;
revoke all on function public.pond_guard_friendship_identity() from public, anon, authenticated;
create trigger pond_guard_friendship_identity
before insert or update on public.friendships
for each row execute function public.pond_guard_friendship_identity();

alter table public.friendships add constraint pond_requester_is_participant
check (requester_id is not null and requester_id in (user_id_1, user_id_2));

-- Batch RPCs must observe the same policies as direct reads.
alter function public.get_feed_page(integer, integer) security invoker;
alter function public.get_post_comments_batch(uuid[], integer) security invoker;
alter function public.get_post_reaction_summaries(uuid[]) security invoker;

-- Buckets currently use public URLs. Private delivery needs a coordinated client
-- rollout; restrict new post-image uploads to the caller's folder immediately.
create policy "Pond post uploads require an owned folder"
on storage.objects as restrictive for insert to public
with check (
  bucket_id <> 'post-images' or
  ((select auth.uid()) is not null and (storage.foldername(name))[1] = (select auth.uid())::text)
);
