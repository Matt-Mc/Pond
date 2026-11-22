-- Keep the existing project's cron identity in Vault. Never put its JWT in Git
-- or in the replacement job command. Local projects without a hosted schedule
-- can install the function without enabling a production timer.
do $migration$
declare
  old_job record;
  endpoint text;
  credential text;
  secret_name constant text := 'pond_nightly_photo_service_key';
  command_sql text;
begin
  if to_regclass('cron.job') is null then return; end if;
  select jobid,command into old_job from cron.job where jobname='run-daily-image-deletion';
  if not found then return; end if;

  endpoint := substring(old_job.command from '(https://[a-z0-9]+\.supabase\.co/functions/v1/delete-old-images)');
  if endpoint is null then raise exception 'Unexpected photo worker endpoint'; end if;
  if not exists (select 1 from vault.secrets where name=secret_name) then
    credential := substring(old_job.command from 'Bearer ([A-Za-z0-9_.-]+)');
    if credential is null then raise exception 'Photo worker credential missing'; end if;
    perform vault.create_secret(credential, secret_name, 'Nightly Pond post photo worker');
  end if;

  command_sql := format($job$
    select net.http_post(
      url := %L,
      headers := jsonb_build_object(
        'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name=%L),
        'Content-Type','application/json'),
      body := '{}'::jsonb, timeout_milliseconds := 140000
    );
  $job$, endpoint, secret_name);
  perform cron.alter_job(old_job.jobid, schedule := '10 2 * * *', command := command_sql);

  -- One legacy image-named job accidentally invoked post expiry a second time.
  perform cron.unschedule(jobid) from cron.job where jobname='delete-old-images-daily'
    and position('/functions/v1/delete-old-posts' in command)>0;
end
$migration$;
