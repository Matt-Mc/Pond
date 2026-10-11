// Remove responses/images cached by releases before private requests were excluded.
// Only known legacy Pond caches are affected; drafts, sessions and preferences stay.
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.delete('pond-api-cache'),
    caches.delete('pond-images'),
  ]));
});
