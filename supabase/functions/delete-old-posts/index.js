// Compatibility entry point for deployments still invoking the old HTTP job.
// The nightly database job uses the same atomic expiry rule.
Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('POST required', { status: 405 });
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!key || request.headers.get('authorization') !== 'Bearer ' + key) {
    return new Response('Forbidden', { status: 403 });
  }
  const response = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/expire_unpinned_posts', {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return response.ok ? new Response(null, { status: 204 })
    : new Response('Post expiry failed', { status: 500 });
});
