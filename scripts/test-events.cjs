const fs = require('node:fs'), ts = require('typescript'), assert = require('node:assert/strict');
const { test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { eventFields, eventInstant, eventToDraft, eventCalendar } = require('../src/lib/eventDetails.ts');
const { emptyDraftBook, updateActiveDraft, parseDraftBook, startDraft } = require('../src/lib/drafts.ts');
const draft = { title: 'Dinner with friends', date: '2099-09-15', time: '18:30', durationMinutes: 90, location: 'By the water', timezone: 'America/Toronto' };

test('event dates preserve the host timezone and handle DST gaps and repeated hours', () => {
  assert.equal(eventInstant('2027-03-13', '18:30', 'America/Toronto'), '2027-03-13T23:30:00.000Z');
  assert.equal(eventInstant('2027-03-14', '18:30', 'America/Toronto'), '2027-03-14T22:30:00.000Z');
  assert.throws(() => eventInstant('2027-03-14', '02:30', 'America/Toronto'), /doesn’t exist/);
  assert.equal(eventInstant('2027-11-07', '01:30', 'America/Toronto'), '2027-11-07T05:30:00.000Z');
  assert.throws(() => eventInstant('2027-02-30', '18:30', 'UTC'));
  assert.deepEqual(eventToDraft(eventFields(draft)), draft);
  for (const changes of [{ title: '' }, { durationMinutes: 0 }, { date: '2000-01-01' }, { timezone: 'Invalid/Zone' }]) assert.throws(() => eventFields({ ...draft, ...changes }));
});
test('event-only and incomplete event drafts survive save-for-later and reload', () => {
  let book = updateActiveDraft(emptyDraftBook(), { event: { ...draft, title: '', date: '' } });
  book = startDraft(book);
  const restored = parseDraftBook(JSON.stringify(book));
  assert.equal(restored.drafts.length, 2);
  assert.deepEqual(restored.drafts.find(d => d.event).event, { ...draft, title: '', date: '' });
});
test('calendar exports escape injected properties, fold UTF-8 lines and use UTC', () => {
  const event = { ...eventFields(draft), id: 'test', event_title: '🌿'.repeat(60) + '\nATTENDEE:someone', event_location: 'Park, west; gate\\bench' };
  const ics = eventCalendar(event);
  assert.ok(ics.includes('DTSTART:20990915T223000Z\r\n'));
  assert.ok(ics.includes('LOCATION:Park\\, west\\; gate\\\\bench'));
  assert.ok(!ics.includes('\r\nATTENDEE:'));
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  assert.throws(() => eventCalendar({ ...event, event_cancelled: true }));
});

test('database enforces event privacy, host ownership, RSVP identity and lifecycle', async () => {
  const db = new PGlite();
  const host = '11111111-1111-4111-8111-111111111111', friend = '22222222-2222-4222-8222-222222222222', stranger = '33333333-3333-4333-8333-333333333333';
  const eventId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', noteId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema public, auth to anon, authenticated;
      create table public.posts(id uuid primary key, user_id uuid not null references auth.users, content text not null);
      create table public.friendships(user_id_1 uuid, user_id_2 uuid, status text);
      create table public.post_comments(id uuid primary key, post_id uuid references posts on delete cascade, user_id uuid, content text);
      create table public.post_reactions(post_id uuid references posts on delete cascade, user_id uuid, emoji text);
      grant select,insert,update,delete on all tables in schema public to authenticated;
      grant select on all tables in schema public to anon;
      alter table posts enable row level security;
      create policy read_posts on posts for select using (true);
      create policy own_insert on posts for insert with check (auth.uid()=user_id);
      create policy own_update on posts for update using(auth.uid()=user_id) with check(auth.uid()=user_id);
      create policy own_delete on posts for delete using(auth.uid()=user_id);
      alter table friendships enable row level security;
      create policy read_friendships on friendships for select using(auth.uid() in (user_id_1,user_id_2));
      alter table post_comments enable row level security; alter table post_reactions enable row level security;
      create policy read_comments on post_comments for select to authenticated using(true);
      create policy insert_comments on post_comments for insert to authenticated with check(auth.uid()=user_id);
      create policy read_reactions on post_reactions for select using(true);
      create policy insert_reactions on post_reactions for insert with check(auth.uid()=user_id);
      create function get_post_comments_batch(uuid[],integer) returns setof post_comments language sql security definer as $$ select * from post_comments where post_id=any($1) $$;
      create function get_post_reaction_summaries(uuid[]) returns setof post_reactions language sql security definer as $$ select * from post_reactions where post_id=any($1) $$;
      insert into auth.users values ('${host}'),('${friend}'),('${stranger}');
      insert into friendships values ('${host}','${friend}','accepted');
    `);
    await db.exec(fs.readFileSync('supabase/migrations/20260905142439_lightweight_events.sql', 'utf8'));
    const as = async (id, sql) => {
      await db.exec('begin');
      try { await db.exec(`set local role ${id ? 'authenticated' : 'anon'}`); await db.query("select set_config('request.jwt.claim.sub',$1,true)", [id || '']);
        const result = await db.query(sql); await db.exec('commit'); return result.rows;
      } catch (error) { await db.exec('rollback'); throw error; }
    };
    const insertEvent = (id, extra = '') => `insert into posts(id,user_id,content,event_title,event_starts_at,event_ends_at,event_timezone) values('${id}','${host}','','Dinner',now()+interval '2 days',now()+interval '2 days 1 hour','America/Toronto') ${extra}`;
    await as(host, insertEvent(eventId));
    await as(host, `insert into posts(id,user_id,content) values('${noteId}','${host}','Ordinary note')`);
    assert.equal((await as(friend, 'select * from posts')).length, 2);
    assert.equal((await as(stranger, 'select * from posts')).length, 1);
    assert.equal((await as(null, 'select * from posts')).length, 1);
    await assert.rejects(as(stranger, `insert into event_rsvps values('${eventId}','${stranger}','going')`), /row-level security/);
    await assert.rejects(as(friend, `insert into event_rsvps values('${eventId}','${host}','going')`), /row-level security/);
    await assert.rejects(as(host, `insert into event_rsvps values('${eventId}','${host}','going')`), /row-level security/);
    await assert.rejects(as(friend, `insert into event_rsvps values('${noteId}','${friend}','going')`), /row-level security/);
    await as(friend, `insert into event_rsvps values('${eventId}','${friend}','going')`);
    await assert.rejects(as(friend, `insert into event_rsvps values('${eventId}','${friend}','going')`), /duplicate key/);
    await as(friend, `insert into event_rsvps values('${eventId}','${friend}','maybe') on conflict(post_id,user_id) do update set status=excluded.status`);
    assert.equal((await as(host, 'select * from event_rsvps'))[0].status, 'maybe');
    assert.equal((await as(stranger, 'select * from event_rsvps')).length, 0);
    assert.equal((await as(friend, `update posts set event_location='Hijacked' where id='${eventId}' returning *`)).length, 0);
    await as(friend, `insert into post_comments values('${friend}','${eventId}','${friend}','See you there')`);
    await as(friend, `insert into post_reactions values('${eventId}','${friend}','🌿')`);
    assert.equal((await as(stranger, `select * from get_post_comments_batch(array['${eventId}'::uuid],3)`)).length, 0);
    assert.equal((await as(stranger, `select * from get_post_reaction_summaries(array['${eventId}'::uuid])`)).length, 0);
    await assert.rejects(as(stranger, `insert into post_reactions values('${eventId}','${stranger}','🌿')`), /row-level security/);
    await assert.rejects(as(host, `update posts set event_ends_at=event_starts_at where id='${eventId}'`), /check constraint/);
    await assert.rejects(as(host, `update posts set event_timezone='Invalid/Zone' where id='${eventId}'`), /valid event timezone/);
    await assert.rejects(as(host, `update posts set event_starts_at=now()-interval '1 day' where id='${eventId}'`), /future/);
    await assert.rejects(as(host, `update posts set event_title=null where id='${eventId}'`), /converted/);
    await as(host, `update posts set event_cancelled=true where id='${eventId}'`);
    await assert.rejects(as(friend, `update event_rsvps set status='going' where post_id='${eventId}'`), /row-level security/);
    await db.exec("update friendships set status='pending'");
    assert.equal((await as(friend, `select * from posts where id='${eventId}'`)).length, 0);
    assert.equal((await as(friend, 'select * from event_rsvps')).length, 0);
    await as(host, `delete from posts where id='${eventId}'`);
    assert.equal((await db.query('select * from event_rsvps')).rows.length, 0);
  } finally { await db.close(); }
});
