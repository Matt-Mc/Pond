const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');

test('only a current, verified session can delete its own account and media', async () => {
  const db = new PGlite();
  const [me, friend, session, ownPost, otherPost] = Array.from({ length: 5 }, () => randomUUID());
  const runAs = (role, claims, sql, params = []) => db.transaction(async tx => {
    await tx.exec('set local role ' + role);
    await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]);
    return (await tx.query(sql, params)).rows;
  });
  const claims = { sub: me, session_id: session, aal: 'aal2' };
  const remove = async (jwt = claims, expected = me) =>
    (await runAs('authenticated', jwt, 'select public.delete_my_account($1) as result', [expected]))[0].result;
  try {
    await db.exec(`
      create role anon; create role authenticated; create schema auth; create schema storage;
      create function auth.jwt() returns jsonb language sql stable as $$ select current_setting('request.jwt.claims')::jsonb $$;
      create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
      create table auth.users(id uuid primary key);
      create table auth.sessions(id uuid primary key, user_id uuid references auth.users on delete cascade);
      create table auth.mfa_factors(user_id uuid references auth.users on delete cascade, status text);
      create table storage.objects(bucket_id text, name text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated;
      grant insert on storage.objects to authenticated;
      create policy upload on storage.objects for insert to authenticated with check (true);
    `);
    const schema = fs.readFileSync('schema.sql', 'utf8');
    // The snapshot lists reactions ahead of their parent posts.
    const tables = schema.match(/CREATE TABLE public\.\w+ \([\s\S]*?\n\);/g);
    const reactions = tables.find(sql => sql.startsWith('CREATE TABLE public.post_reactions '));
    for (const sql of [...tables.filter(sql => sql !== reactions), reactions]) await db.exec(sql);
    await db.exec(fs.readFileSync('supabase/migrations/20261122032413_delete_own_account.sql', 'utf8'));
    await db.exec(`
      insert into auth.users values ('${me}'), ('${friend}');
      insert into auth.sessions values ('${session}', '${me}');
      insert into auth.mfa_factors values ('${me}', 'verified');
      insert into profiles(id) values ('${me}'), ('${friend}');
      insert into profile_settings(user_id) values ('${me}');
      insert into admin_users(user_id,email,granted_by) values ('${friend}','friend@example.test','${me}');
      insert into friendships(user_id_1,user_id_2,status,requester_id) values ('${me}','${friend}','accepted','${friend}');
      insert into posts(id,user_id,content) values ('${ownPost}','${me}','own'), ('${otherPost}','${friend}','other');
      insert into post_reactions(post_id,user_id,emoji) values ('${ownPost}','${friend}','+1'), ('${otherPost}','${me}','+1');
      insert into post_comments(post_id,user_id,content) values ('${otherPost}','${me}','hello');
      insert into notifications(user_id,type,title,data) values
        ('${friend}','comment','deleted comment','{"commenter_id":"${me}"}'),
        ('${friend}','comment','keep','{}');
      insert into storage.objects values ('profile-pictures','${friend}/keep.jpg');
    `);
    const upload = () => runAs('authenticated', claims,
      "insert into storage.objects values ('post-images', $1)", [me + '/old/orphan.jpg']);
    await upload();
    await assert.rejects(runAs('anon', {}, 'select public.delete_my_account($1)', [me]), /permission denied/);
    await assert.rejects(remove(claims, friend), /Sign in to the account/);
    await assert.rejects(remove({ ...claims, session_id: randomUUID() }), /sign in again/);
    await assert.rejects(remove({ ...claims, aal: 'aal1' }), /authenticator code/);
    assert.deepEqual(await remove(), { bucket: 'post-images', paths: [me + '/old/orphan.jpg'] });
    await db.query('delete from storage.objects where name=$1', [me + '/old/orphan.jpg']);
    // An unexpected dependency must roll back the whole relational cleanup.
    await db.exec(`create table blocker(id uuid references auth.users); insert into blocker values ('${me}')`);
    await assert.rejects(remove(), /foreign key/);
    assert.equal((await db.query('select * from posts')).rows.length, 2);
    await db.exec('drop table blocker');
    assert.deepEqual(await remove(), { deleted: true });
    assert.deepEqual(await remove(), { deleted: true });
    await assert.rejects(upload(), /row-level security/);
    for (const table of ['auth.sessions', 'auth.mfa_factors', 'post_reactions', 'post_comments', 'profile_settings', 'friendships']) {
      assert.deepEqual((await db.query('select * from ' + table)).rows, [], table);
    }
    for (const table of ['auth.users', 'profiles']) {
      assert.deepEqual((await db.query('select id from ' + table)).rows, [{ id: friend }]);
    }
    assert.deepEqual((await db.query('select id from posts')).rows, [{ id: otherPost }]);
    assert.deepEqual((await db.query('select title from notifications')).rows, [{ title: 'keep' }]);
    assert.deepEqual((await db.query('select granted_by from admin_users')).rows, [{ granted_by: null }]);
    assert.deepEqual((await db.query('select name from storage.objects')).rows, [{ name: friend + '/keep.jpg' }]);
  } finally {
    await db.close();
  }
});
