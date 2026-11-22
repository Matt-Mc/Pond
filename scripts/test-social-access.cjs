const fs = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const migration = fs.readFileSync('supabase/migrations/20261011185903_social_access_hardening.sql', 'utf8');

test('social access migration closes forgery and ordinary-post visibility gaps in deployed policies', async () => {
  const db = new PGlite();
  const a = '11111111-1111-4111-8111-111111111111';
  const b = '22222222-2222-4222-8222-222222222222';
  const c = '33333333-3333-4333-8333-333333333333';
  const post = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const friendship = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create table profiles(id uuid primary key, display_name text, avatar_url text, bio text, created_at timestamptz default now(), updated_at timestamptz default now());
      create table profile_settings(user_id uuid primary key, show_own_posts_in_feed boolean);
      create table posts(id uuid primary key, user_id uuid not null, content text, image_url text[], event_title text, created_at timestamptz default now(), updated_at timestamptz default now());
      create table friendships(id uuid primary key default gen_random_uuid(), user_id_1 uuid not null, user_id_2 uuid not null,
        requester_id uuid not null, status text not null, check(user_id_1 < user_id_2), unique(user_id_1,user_id_2));
      create table post_comments(id uuid primary key default gen_random_uuid(), post_id uuid references posts on delete cascade,
        user_id uuid, content text, created_at timestamptz default now());
      create table post_reactions(id uuid primary key default gen_random_uuid(), post_id uuid references posts on delete cascade,
        user_id uuid, emoji text, created_at timestamptz default now(), unique(post_id,user_id,emoji));
      create table storage.objects(bucket_id text, name text);
      create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1, '/') $$;
      alter table storage.objects enable row level security;
      create policy upload on storage.objects for insert to authenticated with check(bucket_id='post-images');
      grant usage on schema public, auth, storage to anon, authenticated;
      grant select, insert, update, delete on all tables in schema public to authenticated;
      grant select on all tables in schema public to anon;
      grant insert on storage.objects to authenticated;
      alter table posts enable row level security;
      alter table friendships enable row level security;
      alter table post_comments enable row level security;
      alter table post_reactions enable row level security;
      insert into profiles(id,display_name) values('${a}','Host'),('${b}','Friend'),('${c}','Stranger');
      insert into profile_settings values('${a}',true),('${b}',true),('${c}',true);
      insert into posts(id,user_id,content) values('${post}','${a}','Private note');
    `);
    await db.exec(fs.readFileSync('scripts/fixtures/social-access-before.sql', 'utf8'));
    const as = async (id, sql) => {
      await db.exec('begin');
      try {
        await db.exec(`set local role ${id ? 'authenticated' : 'anon'}`);
        await db.query("select set_config('request.jwt.claim.sub',$1,true)", [id || '']);
        const result = await db.query(sql); await db.exec('commit'); return result.rows;
      } catch (error) { await db.exec('rollback'); throw error; }
    };
    // Demonstrate the original ordinary-post disclosure before applying the fix.
    assert.equal((await as(null, 'select * from posts')).length, 1);
    await db.exec(migration);
    for (const viewer of [null, b, c]) assert.equal((await as(viewer, 'select * from posts')).length, 0);
    assert.equal((await as(a, 'select * from posts')).length, 1);
    await assert.rejects(as(a, `insert into friendships(user_id_1,user_id_2,requester_id,status) values('${a}','${b}','${a}','accepted')`), /row-level security/);
    await assert.rejects(as(a, `insert into friendships(user_id_1,user_id_2,requester_id,status) values('${a}','${b}','${c}','pending')`), /row-level security|check constraint/);
    await assert.rejects(as(a, `insert into friendships(user_id_1,user_id_2,requester_id,status) values('${a}','${a}','${a}','pending')`), /row-level security|check constraint/);
    // Reversed IDs from older clients are normalized without losing the requester.
    await as(b, `insert into friendships(id,user_id_1,user_id_2,requester_id,status) values('${friendship}','${b}','${a}','${b}','pending')`);
    const pair = (await as(b, 'select * from friendships'))[0];
    assert.equal(pair.user_id_1, a); assert.equal(pair.requester_id, b);
    assert.equal((await as(b, "update friendships set status='accepted' returning *")).length, 0);
    await assert.rejects(as(a, `update friendships set user_id_2='${c}',status='accepted'`), /cannot be changed/);
    await assert.rejects(as(a, `update friendships set requester_id='${a}',status='accepted'`), /cannot be changed/);
    await as(a, "update friendships set status='accepted'");
    assert.equal((await as(b, 'select * from posts')).length, 1);
    assert.equal((await as(b, 'select * from get_feed_page(0,10)')).length, 1);
    await as(b, `insert into post_comments(post_id,user_id,content) values('${post}','${b}','Hello')`);
    await as(b, `insert into post_reactions(post_id,user_id,emoji) values('${post}','${b}','🌿')`);
    for (const viewer of [c, null]) {
      assert.equal((await as(viewer, 'select * from post_comments')).length, 0);
      assert.equal((await as(viewer, 'select * from post_reactions')).length, 0);
      for (const query of [`select * from get_post_reaction_summaries(array['${post}'::uuid])`,
        `select * from get_post_comments_batch(array['${post}'::uuid],3)`]) {
        if (viewer) assert.equal((await as(viewer, query)).length, 0);
        else await assert.rejects(as(null, query), /Authentication required/);
      }
    }
    await assert.rejects(as(c, `insert into post_reactions(post_id,user_id,emoji) values('${post}','${c}','🌿')`), /row-level security/);
    await as(b, `insert into storage.objects values('post-images','${b}/photo.jpg')`);
    await assert.rejects(as(b, `insert into storage.objects values('post-images','${a}/photo.jpg')`), /row-level security/);
    await db.exec(`
      create table storage.buckets(id text primary key, public boolean);
      insert into storage.buckets values('post-images',true),('profile-pictures',true);
      grant select on storage.objects to authenticated, anon;
      create function storage.allow_only_operation(text) returns boolean language sql stable as
        $$ select current_setting('test.storage_operation',true) = $1 $$;
      create function storage.allow_any_operation(text[]) returns boolean language sql stable as
        $$ select current_setting('test.storage_operation',true) = any($1) $$;
      set test.storage_operation='object.get_authenticated';
    `);
    await db.exec(fs.readFileSync('supabase/migrations/20261122033033_private_post_photos.sql', 'utf8'));
    await db.exec(fs.readFileSync('supabase/migrations/20261122033628_private_post_photo_metadata.sql', 'utf8'));
    await db.exec(`
      insert into storage.objects values ('post-images','${a}/legacy.jpg'),('post-images','${a}/new.jpg'),
        ('post-images','${a}/unused.jpg');
      update posts set image_url=array['https://example.test/storage/v1/object/public/post-images/${a}/legacy.jpg','${a}/new.jpg']
        where id='${post}';
    `);
    const photoQuery = `select name from storage.objects where bucket_id='post-images' and split_part(name,'/',1)='${a}' order by name`;
    await db.exec('create role service_role bypassrls; grant select, delete on posts to service_role;');
    await db.exec(fs.readFileSync('supabase/migrations/20261122042304_profile_pins.sql', 'utf8'));
    assert.deepEqual(await as(a, 'select is_pinned from posts'), [{ is_pinned: false }]);
    await db.exec(`update posts set created_at=now()-interval '60 days';
      insert into posts(id,user_id,content,created_at) values
        (gen_random_uuid(),'${a}','Old unpinned',now()-interval '30 days'),
        (gen_random_uuid(),'${a}','New unpinned',now()-interval '29 days'),
        (gen_random_uuid(),'${a}','Old text pin',now()-interval '32 days');`);
    await as(a, "update posts set is_pinned=true where content in ('Old text pin','Private note')");
    assert.equal((await as(b, 'update posts set is_pinned=false returning id')).length, 0);
    await assert.rejects(as(a, 'select expire_unpinned_posts()'), /permission denied/);
    const expire = () => db.exec('set role service_role; select expire_unpinned_posts(); reset role;');
    await expire();
    assert.deepEqual(await as(b, 'select content from posts order by content'), [
      { content: 'New unpinned' }, { content: 'Old text pin' }, { content: 'Private note' },
    ]);
    assert.equal((await as(c, 'select * from posts where is_pinned')).length, 0);
    await as(a, "update posts set is_pinned=false where content='Old text pin'");
    await expire();
    assert.equal((await as(a, "select * from posts where content='Old text pin'")).length, 0);
    for (const operation of ['object.get_authenticated', 'object.get_authenticated_info']) {
      await db.query("select set_config('test.storage_operation',$1,false)", [operation]);
      assert.equal((await as(a, photoQuery)).length, 3);
      assert.deepEqual((await as(b, photoQuery)).map(row => row.name), [a+'/legacy.jpg', a+'/new.jpg']);
      for (const viewer of [c, null]) assert.equal((await as(viewer, photoQuery)).length, 0);
    }
    assert.deepEqual((await db.query('select public from storage.buckets order by id')).rows,
      [{public:false},{public:true}]);
    await db.exec(fs.readFileSync('supabase/migrations/20261122041624_personal_ponds.sql', 'utf8'));
    const otherFriendship = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const pondPost = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const [{ id: pondId }] = await as(a, `insert into personal_ponds(name,friendship_ids)
      values('WoW',array['${friendship}'::uuid]) returning id`);
    await as(a, `insert into friendships(id,user_id_1,user_id_2,requester_id,status)
      values('${otherFriendship}','${a}','${c}','${a}','pending')`);
    await assert.rejects(as(a, `update personal_ponds set friendship_ids=array['${otherFriendship}'::uuid]`), /current friends/);
    await as(c, "update friendships set status='accepted'");
    const publish = (id, viewer, recipient) => as(viewer, `insert into posts(id,user_id,pond_id,recipient_ids,content,image_url)
      values('${id}','${viewer}','${pondId}',array['${recipient}'::uuid],'Raid night',array['${a}/unused.jpg'])`);
    await publish(pondPost, a, b);
    await as(b, `insert into post_comments(post_id,user_id,content) values('${pondPost}','${b}','Ready')`);
    await as(b, `insert into post_reactions(post_id,user_id,emoji) values('${pondPost}','${b}','🌿')`);
    for (const viewer of [a, b, c]) {
      const included = viewer !== c;
      assert.equal((await as(viewer, `select * from posts where id='${pondPost}'`)).length, Number(included));
      assert.equal((await as(viewer, 'select * from get_feed_page(0,10)')).some(row => row.id === pondPost), included);
      assert.equal((await as(viewer, `select * from post_comments where post_id='${pondPost}'`)).length, Number(included));
      assert.equal((await as(viewer, `select * from post_reactions where post_id='${pondPost}'`)).length, Number(included));
      assert.equal((await as(viewer, photoQuery)).some(row => row.name.endsWith('/unused.jpg')), included);
      assert.equal((await as(viewer, 'select * from personal_pond_choices')).length, Number(viewer === a));
    }
    assert.equal((await as(c, `select * from posts where id='${post}'`)).length, 1, 'ordinary all-friends post');
    await assert.rejects(publish(otherFriendship, b, a), /Pond changed/);
    await assert.rejects(as(a, `update posts set recipient_ids=null, pond_id=null where id='${pondPost}'`), /cannot change/);
    await as(a, `update personal_ponds set friendship_ids=array['${friendship}'::uuid,'${otherFriendship}'::uuid]`);
    await assert.rejects(publish(otherFriendship, a, b), /Pond changed/, 'stale composer audience');
    assert.equal((await as(c, `select * from posts where id='${pondPost}'`)).length, 0);
    await as(a, 'delete from personal_ponds');
    assert.equal((await as(b, `select * from posts where id='${pondPost}'`)).length, 1);
    assert.equal((await as(c, `select * from posts where id='${pondPost}'`)).length, 0);
    await as(b, 'delete from friendships');
    assert.equal((await as(b, photoQuery)).length, 0);
    assert.equal((await as(a, photoQuery)).length, 3);
    assert.equal((await as(b, 'select * from posts')).length, 0);
    assert.equal((await as(b, 'select * from post_comments')).length, 0);
    await as(a, 'delete from posts');
    assert.equal((await db.query('select * from post_reactions')).rows.length, 0);
    assert.equal((await db.query('select * from post_comments')).rows.length, 0);
  } finally { await db.close(); }
});
