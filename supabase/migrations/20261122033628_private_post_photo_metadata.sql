-- The hosted Storage CDN authorizes object metadata before returning image bytes.
alter policy "Pond private post photo audience" on storage.objects
using (
  bucket_id <> 'post-images' or (
    (select auth.uid()) is not null and (
      (
        (storage.foldername(name))[1] = (select auth.uid())::text and
        storage.allow_any_operation(array['object.get_authenticated', 'object.get_authenticated_info', 'object.head_authenticated_info', 'object.info_authenticated', 'object.delete',
          'object.delete_many', 'object.upload_update', 'object.upload', 'object.list', 'object.list_v2'])
      ) or (
        storage.allow_any_operation(array['object.get_authenticated', 'object.get_authenticated_info', 'object.head_authenticated_info', 'object.info_authenticated']) and exists (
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
