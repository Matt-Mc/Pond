-- A legacy referral code identifies a member. Only a newly issued, single-use
-- personal link carries the sender's consent to connect with its recipient.
create table public.personal_invites (
  token uuid primary key default gen_random_uuid(),
  invite_code_id uuid not null references public.invite_codes on delete cascade,
  inviter_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references public.profiles on delete cascade
);
alter table public.personal_invites enable row level security;
revoke all on public.personal_invites from public, anon, authenticated;

create function public.create_personal_invite(p_code_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_token uuid;
begin
  insert into public.personal_invites(invite_code_id, inviter_id)
  select id, user_id from public.invite_codes where id = p_code_id and user_id = auth.uid()
    and is_active and (expires_at is null or expires_at > now())
    and (max_uses is null or uses_count < max_uses)
  returning token into new_token;
  if new_token is null then raise exception 'Invite unavailable'; end if;
  return new_token;
end;
$$;

create function public.preview_connection_invite(p_key text)
returns table(inviter_name text, personal boolean, own_invite boolean)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(p.display_name), ''), 'A Pond member'), i.token is not null,
         coalesce(c.user_id = auth.uid(), false)
  from public.invite_codes c join public.profiles p on p.id = c.user_id
  left join public.personal_invites i on i.invite_code_id = c.id and i.inviter_id = c.user_id and i.token =
    case when length(p_key) = 36 and p_key ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then p_key::uuid end
  where (i.token is not null or (length(p_key) = 8 and c.code = upper(p_key)))
    and ((i.accepted_by = auth.uid()) or (
      c.is_active and (c.expires_at is null or c.expires_at > now())
      and (c.max_uses is null or c.uses_count < c.max_uses)
      and i.accepted_by is null and (i.token is null or i.expires_at > now())))
$$;

create function public.accept_connection_invite(p_key text)
returns table(inviter_id uuid, connection_status text)
language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  ticket public.personal_invites%rowtype;
  code public.invite_codes%rowtype;
  pair public.friendships%rowtype;
  desired_status text;
begin
  if viewer is null then raise exception 'Sign in to continue'; end if;
  if length(p_key) = 8 then
    select c.* into code from public.invite_codes c where c.code = upper(p_key) for update;
  elsif p_key ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    select * into ticket from public.personal_invites where token = p_key::uuid for update;
    select * into code from public.invite_codes where id = ticket.invite_code_id and user_id = ticket.inviter_id for update;
  end if;
  if code.id is null or viewer = code.user_id then raise exception 'Invite unavailable'; end if;

  -- Lock the two members in a stable order for simultaneous invite acceptances.
  perform id from public.profiles where id in (viewer, code.user_id) order by id for update;
  select * into pair from public.friendships
    where user_id_1 = least(viewer, code.user_id) and user_id_2 = greatest(viewer, code.user_id)
    for update;
  if ticket.accepted_by is not null then
    if ticket.accepted_by = viewer and pair.status = 'accepted' then
      return query select code.user_id, pair.status::text;
      return;
    end if;
    raise exception 'Invite unavailable';
  end if;
  if code.is_active is not true or code.expires_at <= now() or code.uses_count >= code.max_uses
    or ticket.expires_at <= now() then raise exception 'Invite unavailable'; end if;

  desired_status := case when ticket.token is not null or pair.requester_id = code.user_id
    or pair.status = 'accepted' then 'accepted' else 'pending' end;
  if desired_status = 'accepted' and pair.status is distinct from 'accepted' and exists (
    select member from (values (viewer), (code.user_id)) members(member)
    where (select count(*) from public.friendships f where f.status = 'accepted'
      and member in (f.user_id_1, f.user_id_2)) >= 100
  ) then raise exception 'Friend limit reached'; end if;

  if pair.id is null then
    insert into public.friendships(user_id_1,user_id_2,requester_id,status)
    values(least(viewer,code.user_id),greatest(viewer,code.user_id),
      case when ticket.token is null then viewer else code.user_id end,desired_status);
  elsif pair.status <> desired_status then
    update public.friendships set status = desired_status where id = pair.id;
  end if;
  if ticket.token is not null then
    update public.personal_invites set accepted_by = viewer where token = ticket.token;
    update public.invite_codes set uses_count = coalesce(uses_count,0) + 1 where id = code.id;
  end if;
  insert into public.user_referrals(inviter_id,invitee_id,invite_code_id,signup_completed_at)
    select code.user_id, viewer, code.id, now() from auth.users u
    where u.id = viewer and u.created_at >= coalesce(ticket.created_at, code.created_at)
    on conflict (invitee_id) do nothing;
  if found and ticket.token is null then
    update public.invite_codes set uses_count = coalesce(uses_count,0) + 1 where id = code.id;
  end if;
  return query select code.user_id, desired_status;
end;
$$;

revoke all on function public.create_personal_invite(uuid), public.preview_connection_invite(text),
  public.accept_connection_invite(text) from public, anon, authenticated;
grant execute on function public.preview_connection_invite(text) to anon, authenticated;
grant execute on function public.create_personal_invite(uuid), public.accept_connection_invite(text) to authenticated;
