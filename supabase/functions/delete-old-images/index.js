import postgres from 'npm:postgres@3.4.7';

const bucket = 'post-images';
const batchSize = 32;

// Pond stores object paths and historical public URLs. Some early upload names
// themselves contain URL fragments. Their immutable upload stem survives encoding.
function referenceForms(name) {
  const parts = name.split('/');
  const stem = parts[1]?.match(/^([0-9]{13}_[a-z0-9]+)\./i)?.[1];
  return [...new Set([name, parts.map(encodeURIComponent).join('/'), encodeURIComponent(name), stem]
    .filter(Boolean).map(value => value.toLowerCase()))];
}

async function unreferenced(tx, candidates, cutoff) {
  // Read only the Storage catalog. All removals go through the Storage API.
  const batch = candidates.map(({ id, name, version }) => ({ id, name, version, needles: referenceForms(name) }));
  return await tx`
    with live_refs as materialized (
      select lower(unnest(image_url)) ref from public.posts
      union all select lower(to_jsonb(p)::text) from public.posts p
      union all select lower(to_jsonb(p)::text) from public.profiles p
      union all select lower(content) from public.post_comments
      union all select lower(to_jsonb(n)::text) from public.notifications n
      union all select lower(raw_user_meta_data::text) from auth.users
    )
    select o.name from jsonb_to_recordset(${tx.json(batch)}::jsonb)
      as b(id uuid, name text, version text, needles text[])
    join pond_private.nightly_post_photo_inventory o on o.id=b.id and o.name=b.name and o.version is not distinct from b.version
    where o.created_at < ${cutoff} and o.updated_at < ${cutoff}
      and not exists (
        select 1 from live_refs r cross join lateral unnest(b.needles) needle
        where strpos(r.ref, needle)>0
      )
    order by o.id`;
}

async function removePhotos(names, url, key) {
  const response = await fetch(url + '/storage/v1/object/' + bucket, {
    method: 'DELETE',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: names }),
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw Error('Storage delete returned HTTP ' + response.status);
  const receipts = await response.json();
  const removed = new Set(receipts.map(row => row.name));
  if (removed.size !== names.length || !names.every(name => removed.has(name))) {
    throw Error('Storage did not confirm every requested path');
  }
  return removed.size;
}

async function sweep(sql, url, key) {
  // A fixed DB cutoff and a stable ID cursor avoid skipping rows during removal.
  const [{ cutoff }] = await sql`select (now() - interval '30 days')::text as cutoff`;
  let after = '00000000-0000-0000-0000-000000000000';
  let examined = 0, deleted = 0;
  for (;;) {
    const batch = await sql`
      select id,name,version from pond_private.nightly_post_photo_inventory where
        created_at < ${cutoff} and updated_at < ${cutoff} and id > ${after}
      order by id limit ${batchSize}`;
    if (!batch.length) break;
    after = batch[batch.length-1].id;
    examined += batch.length;
    if (!(await unreferenced(sql, batch, cutoff)).length) continue;

    deleted += await sql.begin(async tx => {
      // Only hold write locks for a pending deletion batch. Concurrent readers
      // continue normally. A busy database or Storage failure leaves a retryable run.
      await tx`set local lock_timeout='500ms'`;
      await tx`set local statement_timeout='5s'`;
      await tx`set local idle_in_transaction_session_timeout='7s'`;
      await tx`lock table public.posts, public.profiles, public.post_comments,
        public.notifications, auth.users in share mode`;
      const eligible = await unreferenced(tx, batch, cutoff);
      if (!eligible.length) return 0;
      return await removePhotos(eligible.map(row => row.name), url, key);
    });
  }
  return { cutoff, examined, deleted, retained: examined - deleted };
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('POST required', { status: 405 });
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!key || request.headers.get('authorization') !== 'Bearer ' + key) {
    return new Response('Forbidden', { status: 403 });
  }

  const sql = postgres(Deno.env.get('SUPABASE_DB_URL'), {
    max: 1, prepare: false, connect_timeout: 5, idle_timeout: 5,
  });
  try {
    const result = await sweep(sql, Deno.env.get('SUPABASE_URL'), key);
    return Response.json(result);
  } catch (error) {
    console.error('Nightly photo cleanup failed', error.code ?? error.name);
    return Response.json({ error: 'Photo cleanup did not finish' }, { status: 500 });
  } finally {
    await sql.end({ timeout: 1 });
  }
});
