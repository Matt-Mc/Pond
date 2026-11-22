-- Every download of a published photo uses the same row visibility as its post.
-- Keep the object name stable so old links can be read by updated clients.
drop policy if exists "Anyone can view post images" on storage.objects;
drop policy if exists "Authenticated users can view post images" on storage.objects;

create policy "Pond post photo operations" on storage.objects
for select to authenticated using (bucket_id = 'post-images');

create policy "Pond private post photo audience" on storage.objects
as restrictive for select to public using (
  bucket_id <> 'post-images' or (
    (select auth.uid()) is not null and (
      (
        (storage.foldername(name))[1] = (select auth.uid())::text and
        storage.allow_any_operation(array['object.get_authenticated', 'object.delete',
          'object.delete_many', 'object.upload_update', 'object.upload', 'object.list', 'object.list_v2'])
      ) or (
        storage.allow_only_operation('object.get_authenticated') and exists (
          select 1 from public.posts p
          where p.user_id::text = (storage.foldername(storage.objects.name))[1]
            and exists (
              select 1 from unnest(p.image_url) as photo(ref)
              where photo.ref = storage.objects.name or
                split_part(photo.ref, '/storage/v1/object/public/post-images/', 2) = storage.objects.name
            )
        )
      )
    )
  )
);

update storage.buckets set public = false where id = 'post-images';
