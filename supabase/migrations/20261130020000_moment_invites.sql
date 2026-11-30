alter table public.personal_invites
  add column is_targeted boolean not null default false,
  add column target_post_id uuid references public.posts(id) on delete set null,
  add constraint personal_invites_target_kind check (is_targeted or target_post_id is null);

create index personal_invites_target_post on public.personal_invites (target_post_id)
  where target_post_id is not null;

create function public.create_moment_invite(p_code_id uuid, p_post_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  sender uuid := auth.uid();
  invite_token uuid;
begin
  perform 1 from public.posts where id = p_post_id and user_id = sender
    and pond_id is null and recipient_ids is null for key share;
  if not found then raise exception 'Moment unavailable'; end if;

  -- Serialize creation and acceptance for this invite code. A retry after a lost
  -- response returns the same unused link while it is active.
  perform 1 from public.invite_codes where id = p_code_id and user_id = sender
    and is_active and (expires_at is null or expires_at > now())
    and (max_uses is null or uses_count < max_uses) for update;
  if not found then raise exception 'Invite unavailable'; end if;

  select i.token into invite_token from public.personal_invites i
    where i.target_post_id = p_post_id and i.invite_code_id = p_code_id
      and i.inviter_id = sender and i.accepted_by is null and i.expires_at > now();
  if invite_token is null then
    insert into public.personal_invites(invite_code_id, inviter_id, is_targeted, target_post_id)
    values(p_code_id, sender, true, p_post_id) returning token into invite_token;
  end if;
  return invite_token;
end;
$$;

create function public.accept_connection_invite_with_target(p_key text)
returns table(inviter_id uuid, connection_status text, is_targeted boolean, target_post_id uuid)
language plpgsql security definer set search_path = '' as $$
declare
  connection record;
begin
  select * into strict connection from public.accept_connection_invite(p_key);
  return query
    select connection.inviter_id, connection.connection_status, coalesce(i.is_targeted, false), i.target_post_id
    from (values (case when length(p_key) = 36 then p_key::uuid end)) as invite(token)
    left join public.personal_invites i on i.token = invite.token
      and i.inviter_id = connection.inviter_id and i.accepted_by = auth.uid();
end;
$$;

revoke all on function public.create_moment_invite(uuid, uuid),
  public.accept_connection_invite_with_target(text) from public, anon, authenticated;
grant execute on function public.create_moment_invite(uuid, uuid),
  public.accept_connection_invite_with_target(text) to authenticated;
