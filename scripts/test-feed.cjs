const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), Module = require('node:module');
const row = { id: 'post-1', user_id: 'friend-1', content: 'A quiet moment', created_at: '2026-09-05T12:00:00Z', profile_id: 'friend-1', profile_display_name: 'Jamie' };
function loadTs(file, dependencies = {}) {
  const filename = path.resolve(file), loaded = new Module(filename);
  loaded.require = name => {
    assert.ok(name in dependencies, 'Unexpected import ' + name);
    return dependencies[name];
  };
  loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
  return loaded.exports;
}

function feedWith(result, rpcError = null, data = [row]) {
  const calls = [];
  const supabase = {
    rpc: async (name, args) => { calls.push({ name, args }); return { data, error: rpcError }; },
    from: () => ({ select: () => ({ in: async () => result }) }),
  };
  return {
    ...loadTs('src/lib/feed.ts', { './supabase': { supabase }, './catchup': loadTs('src/lib/catchup.ts') }),
    calls,
  };
}
test('ordinary feed and pagination work before the event migration is installed', async () => {
  for (const code of ['42703', 'PGRST204']) {
    const feed = feedWith({ data: null, error: { code, message: 'column posts.event_title does not exist' } });
    const posts = await feed.getFeedPage(10, 10);
    assert.equal(posts[0].content, row.content); assert.equal(posts[0].profiles.display_name, 'Jamie');
    assert.deepEqual(feed.calls[0].args, { p_offset: 10, p_limit: 10 });
  }
});
test('event details are retained when the migration is available', async () => {
  const { getFeedPage } = feedWith({ data: [{ id: row.id, event_title: 'Dinner', event_cancelled: true }], error: null });
  const posts = await getFeedPage(0, 10);
  assert.equal(posts[0].event_title, 'Dinner'); assert.equal(posts[0].event_cancelled, true);
});
test('network, permission, unrelated column, and feed RPC failures remain visible', async () => {
  for (const error of [{ code: '503', message: 'Offline' }, { code: '42501', message: 'Denied event_title' }, { code: '42703', message: 'column posts.id does not exist' }]) {
    await assert.rejects(feedWith({ data: null, error }).getFeedPage(0, 10), reason => reason === error);
  }
  const error = { message: 'RPC failed' };
  await assert.rejects(feedWith({}, error).getFeedPage(0, 10), reason => reason === error);
});

test('catch-up pages offer the next batch only when the server has more moments', async () => {
  const account = '11111111-1111-4111-8111-111111111111';
  const through = row.created_at;
  const rows = Array.from({ length: 10 }, (_, index) => ({ ...row, id: 'id-' + index }));
  const feed = feedWith({}, null, { through, rows, has_more: true });
  const first = await feed.getCatchupPreviewPage(account, { kind: 'start', after: null });
  assert.equal(first.through, through);
  assert.equal(first.posts.length, 10);
  assert.deepEqual(first.next, { at: through, id: 'id-9' });
  assert.deepEqual(feed.calls[0], {
    name: 'get_catchup_preview_page',
    args: { p_account_id: account, p_after: null, p_through: null, p_cursor_at: null, p_cursor_id: null, p_include_cursor: false },
  });
  const exact = feedWith({}, null, { through, rows, has_more: false });
  assert.equal((await exact.getCatchupPreviewPage(account, { kind: 'start', after: null })).next, null);
});

test('resume storage keeps only a valid anchor inside its original interval', () => {
  const { parseCatchupResume } = loadTs('src/lib/catchup.ts');
  const resume = {
    after: '2020-01-02T00:00:00.000001Z',
    through: '2020-01-02T00:00:00.000003Z',
    anchor: { at: '2020-01-02T00:00:00.000002Z', id: '11111111-1111-4111-8111-111111111111' },
    offeredIds: ['11111111-1111-4111-8111-111111111111'],
  };
  assert.deepEqual(parseCatchupResume(JSON.stringify(resume)), resume);
  assert.deepEqual(parseCatchupResume(JSON.stringify({ ...resume, offeredIds: undefined })), { ...resume, offeredIds: [] });
  assert.deepEqual(parseCatchupResume(JSON.stringify({ ...resume, offeredIds: [null] })), { ...resume, offeredIds: [] });
  assert.equal(parseCatchupResume('{'), null);
  assert.equal(parseCatchupResume(JSON.stringify({ ...resume, after: resume.anchor.at })), null);
  assert.equal(parseCatchupResume(JSON.stringify({ ...resume, through: resume.after })), null);
  assert.equal(parseCatchupResume(JSON.stringify({ ...resume, anchor: { ...resume.anchor, id: 'wrong' } })), null);
});

test('cursor RPC keeps a visible account snapshot across ties, inserts, deletion, and access changes', async () => {
  const { PGlite } = require('@electric-sql/pglite');
  const db = new PGlite();
  const viewer = '11111111-1111-4111-8111-111111111111';
  const author = '22222222-2222-4222-8222-222222222222';
  const other = '33333333-3333-4333-8333-333333333333';
  const id = n => 'aaaaaaaa-aaaa-4aaa-8aaa-' + String(n).padStart(12, '0');
  const tie = '2020-01-02T00:00:00.000005Z';
  const after = '2020-01-02T00:00:00.000004Z';
  const arrival = '2020-01-02T00:00:00.000006Z';
  const insert = (n, at, user = author, audience = null) =>
    db.query('insert into public.posts(id,user_id,created_at,recipient_ids) values($1,$2,$3,$4)', [id(n), user, at, audience]);
  const as = async (account, sql, args = [], commit = false) => {
    await db.exec('begin');
    let committed = false;
    try {
      await db.exec(`set local role ${account ? 'authenticated' : 'anon'}`);
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [account || '']);
      const { rows } = await db.query(sql, args);
      if (commit) {
        await db.exec('commit');
        committed = true;
      }
      return rows;
    } finally {
      if (!committed) await db.exec('rollback');
    }
  };
  const read = async (account, options = {}) => {
    const { through = null, cursorAt = null, cursorId = null, inclusive = false, accountId = account, boundary = after } = options;
    const [record] = await as(account, 'select get_catchup_preview_page($1,$2,$3,$4,$5,$6) as page', [
      accountId, boundary, through, cursorAt, cursorId, inclusive,
    ]);
    return record.page;
  };
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create table profiles(id uuid primary key, display_name text, avatar_url text, bio text, created_at timestamptz, updated_at timestamptz);
      create table profile_settings(user_id uuid primary key, show_own_posts_in_feed boolean);
      create table friendships(id uuid primary key default gen_random_uuid(), user_id_1 uuid, user_id_2 uuid, requester_id uuid, status text);
      create table posts(id uuid primary key, user_id uuid, content text, image_url text[], created_at timestamptz, updated_at timestamptz,
        event_title text, event_starts_at timestamptz, event_ends_at timestamptz, event_location text, event_timezone text, event_cancelled boolean);
      create table post_comments(id uuid, post_id uuid, user_id uuid, content text, created_at timestamptz);
      create table post_reactions(post_id uuid, user_id uuid, emoji text, created_at timestamptz);
      create table storage.objects(bucket_id text, name text);
      create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1, '/') $$;
      alter table posts enable row level security;
      alter table friendships enable row level security;
      grant usage on schema auth to authenticated;
      grant select on all tables in schema public to authenticated;
    `);
    for (const file of [
      'scripts/fixtures/social-access-before.sql',
      'supabase/migrations/20261011185903_social_access_hardening.sql',
      'supabase/migrations/20261122041624_personal_ponds.sql',
      'supabase/migrations/20261122234929_account_catchup_checkpoint.sql',
      'supabase/migrations/20261129220000_catchup_preview_cursor.sql',
    ]) await db.exec(fs.readFileSync(file, 'utf8'));
    await db.query('insert into auth.users values($1),($2),($3)', [viewer, author, other]);
    await db.query('insert into profiles(id) values($1),($2),($3)', [viewer, author, other]);
    await db.query('insert into profile_settings values($1,false)', [viewer]);
    await db.query("insert into friendships (user_id_1,user_id_2,requester_id,status) values($1,$2,$1,'accepted'),($2,$3,$3,'pending')", [viewer, author, other]);
    // Seed published audiences as the fixture owner, outside the composer insert trigger.
    await db.exec('alter table posts disable trigger validate_post_audience');
    for (let n = 1; n <= 12; n++) await insert(n, tie);
    await insert(13, tie, author, [other]);
    await insert(14, tie, viewer);
    await insert(15, after);
    await db.exec('alter table posts enable trigger validate_post_audience');
    await as(viewer, 'select sync_catchup($1,$2)', [viewer, after], true);

    const first = await read(viewer);
    assert.equal(loadTs('src/lib/catchup.ts').comparePostTimes(first.through, tie), 0);
    assert.equal(first.has_more, true);
    assert.deepEqual(first.rows.map(post => post.id), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map(id));
    await assert.rejects(read(null, { accountId: viewer }), { code: '42501' });
    await assert.rejects(read(other, { accountId: viewer }), { code: '42501' });
    assert.deepEqual((await read(other)).rows, []);
    await insert(16, arrival);
    const next = await read(viewer, { through: first.through, cursorAt: tie, cursorId: id(3) });
    assert.deepEqual(next.rows.map(post => post.id), [2, 1].map(id));
    assert.equal(next.has_more, false);

    const resume = { through: first.through, cursorAt: tie, cursorId: id(3), inclusive: true };
    assert.deepEqual((await read(viewer, resume)).rows.map(post => post.id), [3, 2, 1].map(id));
    await db.query('delete from posts where id = $1', [id(3)]);
    await insert(17, tie, other);
    await db.query("insert into friendships (user_id_1,user_id_2,requester_id,status) values($1,$2,$1,'accepted')", [viewer, other]);
    const resumed = await read(viewer, resume);
    assert.deepEqual(resumed.rows.map(post => post.id), [2, 1].map(id));
    assert.equal(resumed.has_more, false);
    assert.equal((await read(viewer)).rows[0].id, id(16));
    const compare = loadTs('src/lib/catchup.ts').comparePostTimes;
    const mark = async (account, offeredIds, accountId = account) => {
      const [{ saved }] = await as(account, 'select mark_catchup_preview($1,$2,$3)::text as saved', [
        accountId, first.through, offeredIds,
      ], true);
      return saved;
    };
    const checkpoint = async () => {
      const [{ saved }] = await as(viewer, 'select sync_catchup($1)::text as saved', [viewer]);
      return saved;
    };
    const review = async () => {
      const page = await read(viewer, { through: first.through });
      const last = page.rows.at(-1);
      const tail = await read(viewer, { through: first.through, cursorAt: last.created_at, cursorId: last.id });
      assert.equal(tail.has_more, false);
      return [...page.rows, ...tail.rows].map(post => post.id);
    };

    const offered = [...first.rows, ...resumed.rows].map(post => post.id);
    await assert.rejects(mark(null, offered, viewer), { code: '42501' });
    await assert.rejects(mark(other, offered, viewer), { code: '42501' });
    assert.equal(await mark(viewer, offered), null, 'Mark must refuse to skip a tie newly visible before resume');
    assert.equal(compare(await checkpoint(), after), 0);
    const reviewed = await review();
    assert.ok(reviewed.includes(id(17)));

    await db.query('update profile_settings set show_own_posts_in_feed = true where user_id = $1', [viewer]);
    assert.equal(await mark(viewer, [...reviewed, null]), null, 'Mark must refuse to skip a tie newly visible after resume and review');
    assert.equal(compare(await checkpoint(), after), 0);
    const current = await review();
    assert.ok(current.includes(id(14)));
    assert.ok(!current.includes(id(13)), 'Selected-audience moment remains hidden');
    assert.ok(!current.includes(id(16)), 'New arrival remains outside the snapshot');
    assert.equal(compare(await mark(viewer, current), tie), 0);
    assert.equal(compare(await checkpoint(), tie), 0);
    assert.deepEqual((await read(viewer, { boundary: await checkpoint() })).rows.map(post => post.id), [id(16)]);
    console.log('PASS: real checkpoint refused both newly visible ties, then advanced after review and kept the later arrival unread');
    await db.query('delete from friendships where user_id_1 = $1 and user_id_2 = $2', [viewer, author]);
    assert.deepEqual((await read(viewer, resume)).rows, []);
  } finally {
    await db.close();
  }
});
