create or replace function public.create_profile_settings_for_new_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profile_settings (user_id, show_own_posts_in_feed, show_email)
  values (new.id, true, false)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
