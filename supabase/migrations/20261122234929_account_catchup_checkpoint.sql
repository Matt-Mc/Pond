create table public.catchup_checkpoints (
  user_id uuid primary key references auth.users(id) on delete cascade,
  read_through timestamptz not null check (isfinite(read_through))
);
alter table public.catchup_checkpoints enable row level security;
revoke all on public.catchup_checkpoints from public, anon, authenticated;
grant select, insert, update (read_through) on public.catchup_checkpoints to authenticated;
create policy "Read own catch-up" on public.catchup_checkpoints for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Create own catch-up" on public.catchup_checkpoints for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Advance own catch-up" on public.catchup_checkpoints for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.sync_catchup(p_user_id uuid, p_through timestamptz default null)
returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare saved timestamptz;
begin
  if auth.uid() is null or auth.uid() is distinct from p_user_id then
    raise exception 'Account changed' using errcode = '42501';
  end if;
  if p_through is null then
    select read_through into saved from public.catchup_checkpoints where user_id = p_user_id;
  else
    insert into public.catchup_checkpoints as c (user_id, read_through) values (p_user_id, p_through)
      on conflict (user_id) do update set read_through = greatest(c.read_through, excluded.read_through)
      returning read_through into saved;
  end if;
  return saved;
end;
$$;
revoke all on function public.sync_catchup(uuid,timestamptz) from public, anon;
grant execute on function public.sync_catchup(uuid,timestamptz) to authenticated;
