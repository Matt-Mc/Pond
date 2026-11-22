const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

test('personal invites connect exactly once; old signup links retain mutual approval', async () => {
  const db = new PGlite();
  const host = '10000000-0000-4000-8000-000000000001';
  const friend = '20000000-0000-4000-8000-000000000002';
  const other = '30000000-0000-4000-8000-000000000003';
  const codeId = '40000000-0000-4000-8000-000000000004';
  const as = async (id, sql, params = []) => db.transaction(async tx => {
    await tx.exec('set local role ' + (id ? 'authenticated' : 'anon'));
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id || '']);
    return (await tx.query(sql, params)).rows;
  });
  const accept = (id, key) => as(id, 'select * from accept_connection_invite($1)', [key]);
  const preview = (id, key) => as(id, 'select * from preview_connection_invite($1)', [key]);
  const issue = async () => (await as(host, 'select create_personal_invite($1) as key', [codeId]))[0].key;
  try {
    await db.exec(`
      create role anon; create role authenticated; create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create table auth.users(id uuid primary key, created_at timestamptz default now());
      create table profiles(id uuid primary key, display_name text);
      create table invite_codes(id uuid primary key, user_id uuid, code text unique, is_active boolean,
        max_uses integer, uses_count integer default 0, expires_at timestamptz, created_at timestamptz default now());
      create table friendships(id uuid primary key default gen_random_uuid(), user_id_1 uuid, user_id_2 uuid,
        requester_id uuid, status text, unique(user_id_1,user_id_2), check(user_id_1 < user_id_2));
      create table user_referrals(inviter_id uuid, invitee_id uuid unique, invite_code_id uuid, signup_completed_at timestamptz);
      insert into profiles values ('${host}','Jamie'),('${friend}','Alex'),('${other}','Sam');
      insert into invite_codes(id,user_id,code,is_active) values ('${codeId}','${host}','HELLO123',true);
    `);
    await db.exec(fs.readFileSync('supabase/migrations/20261122022117_personal_connection_invites.sql', 'utf8'));
    const token = await issue();
    await db.query("insert into auth.users values ($1,now()),($2,now()-interval '1 year')", [friend, other]);
    assert.deepEqual(await preview(null, token), [{ inviter_name: 'Jamie', personal: true, own_invite: false }]);
    await assert.rejects(as(friend, 'select * from personal_invites'), /permission denied/);
    await assert.rejects(accept(null, token), /permission denied/);
    await assert.rejects(as(other, 'select create_personal_invite($1)', [codeId]), /unavailable/);
    await assert.rejects(accept(host, token), /unavailable/);
    assert.deepEqual(await preview(null, 'unknown'), []);
    assert.equal((await accept(friend, 'hello123'))[0].connection_status, 'pending');
    assert.equal((await accept(friend, 'hello123'))[0].connection_status, 'pending');
    assert.equal((await accept(friend, token))[0].connection_status, 'accepted');
    assert.equal((await accept(friend, token))[0].connection_status, 'accepted');
    assert.deepEqual(await preview(other, token), []);
    await assert.rejects(accept(other, token), /unavailable/);
    assert.equal((await db.query('select * from friendships')).rows.length, 1);
    assert.equal((await db.query('select * from user_referrals')).rows.length, 1);
    await db.exec('delete from friendships');
    await assert.rejects(accept(friend, token), /unavailable/);
    const fresh = await issue();
    assert.equal((await accept(other, fresh))[0].connection_status, 'accepted');
    assert.equal((await db.query('select * from user_referrals')).rows.length, 1);
    const expired = await issue();
    await db.query("update personal_invites set expires_at = now() - interval '1 minute' where token=$1", [expired]);
    await assert.rejects(accept(friend, expired), /unavailable/);
    const limited = await issue();
    await db.exec('update invite_codes set max_uses=uses_count');
    await assert.rejects(accept(friend, limited), /unavailable/);
  } finally { await db.close(); }
});
