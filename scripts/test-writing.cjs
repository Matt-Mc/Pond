const fs = require('node:fs');
const ts = require('typescript');
const { test } = require('node:test');
const assert = require('node:assert/strict');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { emptyDraftBook, updateActiveDraft, startDraft, removeDraft, parseDraftBook } = require('../src/lib/drafts.ts');
const { catchupPosts, reachedCheckpoint, parseCheckpoint } = require('../src/lib/catchup.ts');
const { PGlite } = require('@electric-sql/pglite');

test('setting aside writing retains text, formatting and photo bytes after serialization', () => {
  let book = emptyDraftBook();
  const firstId = book.activeId;
  book = updateActiveDraft(book, { content: '**A thought**\n\n- One\n- Two', imageUris: ['data:image/jpeg;base64,aGVsbG8='] });
  book = startDraft(book);
  book = updateActiveDraft(book, { content: 'Another day' });
  const restored = parseDraftBook(JSON.stringify(book));
  assert.equal(restored.drafts.find(d => d.id === firstId).content, '**A thought**\n\n- One\n- Two');
  assert.equal(restored.drafts.find(d => d.id === firstId).imageUris.length, 1);
  assert.equal(restored.drafts.length, 2);
  const published = removeDraft(restored, restored.activeId);
  assert.equal(published.drafts.find(d => d.id === firstId).content, '**A thought**\n\n- One\n- Two');
  assert.equal(published.drafts.find(d => d.id === published.activeId).content, '');
});
test('an unreadable draft book fails closed rather than erasing recoverable writing', () => {
  for (const raw of ['{', 'null', '{"activeId":"lost","drafts":[]}']) assert.throws(() => parseDraftBook(raw));
  assert.equal(parseDraftBook(null).drafts.length, 1);
});
test('the selected audience stays with its draft and fresh writing starts with all friends', () => {
  const audience = { pondId: 'wow', recipientIds: ['friend'] };
  const book = updateActiveDraft(emptyDraftBook(), { content: 'Raid night', audience });
  const restored = parseDraftBook(JSON.stringify(startDraft(book)));
  assert.deepEqual(restored.drafts.find(d => d.id === book.activeId).audience, audience);
  assert.equal(restored.drafts.find(d => d.id === restored.activeId).audience, undefined);
  assert.throws(() => parseDraftBook(JSON.stringify(updateActiveDraft(book, { audience: {} }))));
});
test('empty writing spaces do not accumulate in the draft shelf', () => {
  let book = emptyDraftBook();
  for (let i = 0; i < 20; i++) book = startDraft(book);
  assert.equal(book.drafts.length, 1);
});
test('catch-up stops at the saved boundary while preserving older moments', () => {
  const posts = ['2026-09-05T12:00:00Z', '2026-09-04T12:00:00Z', '2026-09-03T12:00:00Z'].map((created_at, id) => ({ id, created_at }));
  assert.deepEqual(catchupPosts(posts, '2026-09-04T12:00:00Z').map(p => p.id), [0]);
  assert.equal(reachedCheckpoint(posts, '2026-09-04T12:00:00Z', true), true);
  assert.equal(reachedCheckpoint(posts.slice(0, 1), '2026-09-04T12:00:00Z', true), false);
  assert.equal(reachedCheckpoint(posts, null, true), false);
  assert.equal(reachedCheckpoint(posts, null, false), true);
  assert.equal(catchupPosts(posts, null).length, 3);
});
test('posts arriving after the fetched snapshot remain new when that snapshot is marked read', () => {
  const checkpoint = '2026-09-05T12:00:00Z';
  const arriving = { id: 'new', created_at: '2026-09-05T12:00:01Z' };
  assert.deepEqual(catchupPosts([arriving, { id: 'read', created_at: checkpoint }], checkpoint), [arriving]);
  const close = { created_at: '2026-09-05T12:00:00.000002Z' };
  assert.deepEqual(catchupPosts([close], '2026-09-05T12:00:00.000001Z'), [close]);
  assert.throws(() => parseCheckpoint('invalid'));
});

test('Frog accepts only its own requests and account reading progress advances across sessions', async () => {
  const db = new PGlite();
  const frog = 'ad792795-cb5f-4fc9-8244-45d379db32f6';
  const member = '11111111-1111-4111-8111-111111111111';
  const friend = '22222222-2222-4222-8222-222222222222';
  const migration = name => fs.readFileSync('supabase/migrations/' + name + '.sql', 'utf8');
  const schema = fs.readFileSync('schema.sql', 'utf8');
  const login = async id => {
    await db.exec('reset role; set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  };
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create table auth.users(id uuid primary key, instance_id uuid, aud text, role text,
        email text, banned_until timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
        created_at timestamptz, updated_at timestamptz);
      grant usage on schema auth, public to authenticated;
    `);
    for (const table of ['profiles','profile_settings','friendships','notifications']) {
      const ddl = schema.match(new RegExp('CREATE TABLE (?:public\\.)?' + table + ' \\([\\s\\S]*?\\);', 'i'))[0];
      await db.exec(ddl);
    }
    await db.exec(migration('20261122023002_fix_signup_profile_display_name'));
    await db.exec(migration('20261122023110_qualify_signup_profile_settings'));
    await db.exec(`create trigger profile_signup after insert on auth.users for each row execute function handle_new_user();
      create trigger settings_signup after insert on profiles for each row execute function create_profile_settings_for_new_profile();
      grant select, insert, delete on friendships to authenticated;
      alter table friendships enable row level security;
      create policy read_pair on friendships for select using (auth.uid() in (user_id_1,user_id_2));
      create policy request_pair on friendships for insert with check (requester_id=auth.uid() and status='pending');
      create policy remove_pair on friendships for delete using (auth.uid() in (user_id_1,user_id_2));
      insert into auth.users (id) values ('${member}'),('${friend}');`);
    const triggers = schema.slice(schema.indexOf('CREATE OR REPLACE FUNCTION notify_friend_request_received()'),
      schema.indexOf('EXECUTE FUNCTION notify_friend_request_accepted();') + 'EXECUTE FUNCTION notify_friend_request_accepted();'.length);
    await db.exec(triggers);
    await db.exec(migration('20261122234929_account_catchup_checkpoint'));
    await db.exec(migration('20261122234934_frog_mascot'));
    assert.equal((await db.query('select display_name from profiles where id=$1', [frog])).rows[0].display_name, 'Frog');
    assert.equal((await db.query('select count(*)::int as n from friendships')).rows[0].n, 0);
    await login(member);
    const request = id => db.query("insert into friendships (user_id_1,user_id_2,requester_id,status) values ($1,$2,$1,'pending')", [member,id]);
    await request(frog);
    await request(friend);
    const status = async id => (await db.query('select status from friendships where user_id_2=$1', [id])).rows[0].status;
    assert.equal(await status(frog), 'accepted');
    assert.equal(await status(friend), 'pending');
    await db.query('delete from friendships where user_id_2=$1', [frog]);
    await request(frog);
    assert.equal(await status(frog), 'accepted');
    const sync = async (id, through = null) =>
      (await db.query('select public.sync_catchup($1,$2)::text as saved', [id,through])).rows[0].saved;
    assert.equal(await sync(member), null);
    const newest = await sync(member, '2026-11-22T15:01:00Z');
    assert.equal(await sync(member, '2026-11-10T15:01:00Z'), newest);
    await login(friend);
    assert.equal(await sync(friend), null);
    assert.equal((await db.query('select * from catchup_checkpoints')).rows.length, 0);
    await assert.rejects(sync(member), /Account changed/);
    await login(member);
    assert.equal(await sync(member), newest);
  } finally { await db.close(); }
});

const { weeklyQuestion, appendWeeklyQuestion, weeklyQuestionPreview } = require('../src/lib/weeklyQuestion.ts');

test('weekly questions rotate at local Monday midnight, including a DST transition and a new year', () => {
  const timezone = process.env.TZ;
  process.env.TZ = 'America/Toronto';
  try {
    const sunday = weeklyQuestion(new Date('2026-03-09T03:59:59.999Z'));
    const monday = weeklyQuestion(new Date('2026-03-09T04:00:00Z'));
    assert.deepEqual(sunday, weeklyQuestion(new Date('2026-03-02T05:00:00Z')));
    assert.equal(sunday.nextMonday, Date.parse('2026-03-09T04:00:00Z'));
    assert.equal(monday.week, sunday.week + 1);
    assert.notEqual(monday.text, sunday.text);

    assert.deepEqual(weeklyQuestion(new Date(2026, 11, 31)), weeklyQuestion(new Date(2027, 0, 1)));
    assert.equal(weeklyQuestion(new Date(2027, 0, 4)).week, weeklyQuestion(new Date(2027, 0, 3)).week + 1);
  } finally {
    if (timezone === undefined) delete process.env.TZ;
    else process.env.TZ = timezone;
  }
});

test('weekly question preview requires the explicit loopback URL and appends without rewriting Markdown', () => {
  assert.equal(weeklyQuestionPreview(new URL('http://localhost:8182/?weekly-question=1')), true);
  assert.equal(weeklyQuestionPreview(new URL('http://localhost:8182/')), false);
  assert.equal(weeklyQuestionPreview(new URL('https://pond.example/?weekly-question=1')), false);
  assert.equal(appendWeeklyQuestion('', 'A question?'), 'A question?');
  assert.equal(appendWeeklyQuestion('**Keep this.**\n\n- And this.', 'A question?'), '**Keep this.**\n\n- And this.\n\nA question?');
});
