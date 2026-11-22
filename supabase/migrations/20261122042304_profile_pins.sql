alter table public.posts add column is_pinned boolean not null default false;

-- Keep the age and pin predicates on the DELETE so a concurrent, successful
-- pin is respected even when expiry was already waiting for the row lock.
create function public.expire_unpinned_posts() returns void
language sql security invoker set search_path = '' as $$
  delete from public.posts
  where not is_pinned and created_at <= now() - interval '30 days';
$$;
revoke all on function public.expire_unpinned_posts() from public, anon, authenticated;
grant execute on function public.expire_unpinned_posts() to service_role;

-- Replace both legacy HTTP schedules in the same transaction that enables pins.
-- The separate orphan-photo sweep runs after the post expiry job.
do $$
declare legacy_job bigint;
begin
  if to_regclass('cron.job') is null then return; end if;
  for legacy_job in select jobid from cron.job
    where database = current_database()
      and jobname in ('delete-old-posts-daily', 'run-daily-post-deletion', 'delete-old-images-daily')
      and command like '%/functions/v1/delete-old-posts%'
  loop
    perform cron.unschedule(legacy_job);
  end loop;
  perform cron.schedule('pond-expire-unpinned-posts', '0 2 * * *',
    'select public.expire_unpinned_posts()');
end;
$$;
