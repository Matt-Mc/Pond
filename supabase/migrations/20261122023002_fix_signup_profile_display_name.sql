-- The existing auth.users insert trigger provisions the public profile.
-- Only copy explicitly provided profile names. A signup without one can set it later.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
                           nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                           nullif(trim(new.raw_user_meta_data->>'username'), '')))
  on conflict (id) do nothing;
  return new;
end;
$$;
