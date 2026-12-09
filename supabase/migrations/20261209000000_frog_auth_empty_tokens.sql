-- Ensure Frog's manually inserted auth.users row has empty strings instead of NULL
-- for GoTrue's non-nullable string token columns so admin user listing does not return HTTP 500.
do $$
declare
  col text;
begin
  for col in
    select column_name
    from information_schema.columns
    where table_schema = 'auth'
      and table_name = 'users'
      and column_name in (
        'confirmation_token', 'recovery_token', 'email_change_token_new',
        'email_change', 'email_change_token_current', 'reauthentication_token',
        'phone_change', 'phone_change_token'
      )
  loop
    execute format(
      'update auth.users set %I = coalesce(%I, '''') where id = ''ad792795-cb5f-4fc9-8244-45d379db32f6'' and %I is null',
      col, col, col
    );
  end loop;
end;
$$;
