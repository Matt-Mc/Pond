const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const { uuid_ossp } = require('@electric-sql/pglite/contrib/uuid_ossp');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');

const root = path.resolve(__dirname, '../..');
const migrationsDir = path.join(root, 'supabase/migrations');
const migrations = fs.readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();
assert.ok(migrations.length >= 18, `Expected the complete migration chain, found ${migrations.length}`);

async function main() {
  const db = new PGlite({ extensions: { 'uuid-ossp': uuid_ossp, pgcrypto } });
  try {
    // PGlite does not ship Supabase Auth or Storage. These minimal catalog
    // stubs provide their SQL interfaces; application migrations remain exact.
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (
        id uuid primary key, instance_id uuid, aud text, role text, email text,
        banned_until timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
        created_at timestamptz, updated_at timestamptz
      );
      create table auth.sessions (id uuid primary key, user_id uuid references auth.users(id));
      create table auth.mfa_factors (user_id uuid references auth.users(id), status text);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
      create schema storage;
      create table storage.buckets (
        id text primary key, name text not null, public boolean not null default false,
        file_size_limit bigint, allowed_mime_types text[]
      );
      create table storage.objects (
        id uuid primary key default gen_random_uuid(), bucket_id text not null,
        name text not null, version text, created_at timestamptz default now(),
        updated_at timestamptz default now()
      );
      create function storage.foldername(text) returns text[] language sql immutable as
        $$ select string_to_array($1, '/') $$;
      create function storage.allow_only_operation(text) returns boolean language sql stable as
        $$ select false $$;
      create function storage.allow_any_operation(text[]) returns boolean language sql stable as
        $$ select false $$;
      create schema extensions;
      create extension if not exists "uuid-ossp" with schema extensions;
      create extension if not exists pgcrypto with schema extensions;
      grant usage on schema auth, storage, extensions to anon, authenticated, service_role;
      grant select, insert, update, delete on auth.users, auth.sessions, auth.mfa_factors to service_role;
      grant select, insert, update, delete on storage.buckets, storage.objects to service_role;
    `);

    const baseline = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
    try {
      await db.exec(baseline);
    } catch (error) {
      throw new Error(`schema.sql failed against empty Supabase-interface stubs: ${error.message}`, { cause: error });
    }
    for (const migration of migrations) {
      try {
        await db.exec(fs.readFileSync(path.join(migrationsDir, migration), 'utf8'));
      } catch (error) {
        throw new Error(`${migration} failed against empty baseline: ${error.message}`, { cause: error });
      }
    }
    try {
      await db.exec(fs.readFileSync(path.join(__dirname, 'ephemeral-bootstrap.sql'), 'utf8'));
    } catch (error) {
      throw new Error(`ephemeral-bootstrap.sql failed after the migration chain: ${error.message}`, { cause: error });
    }

    const requiredTables = [
      'profiles', 'profile_settings', 'posts', 'friendships', 'post_reactions',
      'post_comments', 'personal_ponds', 'posting_history',
    ];
    for (const table of requiredTables) {
      assert.ok((await db.query('select to_regclass($1) as relation', [`public.${table}`])).rows[0].relation,
        `required table missing: public.${table}`);
    }
    console.log(`PGlite applied schema.sql, ${migrations.length} migrations, and ephemeral-bootstrap.sql; required regression relations and bootstrap assertions passed.`);
    console.log('Scope: SQL ordering and syntax against minimal Auth/Storage interfaces; this is not a full Supabase runtime or browser E2E run.');
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
