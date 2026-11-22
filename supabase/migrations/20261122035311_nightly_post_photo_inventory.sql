-- The worker only reads this catalog. File deletion goes through Storage.
create view pond_private.nightly_post_photo_inventory with (security_invoker=true) as
select id, name, version, created_at, updated_at
from storage.objects
where bucket_id='post-images' and name not like '%/'
  and split_part(name,'/',-1) <> '.emptyFolderPlaceholder';
revoke all on pond_private.nightly_post_photo_inventory from public, anon, authenticated;
