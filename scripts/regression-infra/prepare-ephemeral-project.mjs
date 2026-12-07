import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const runtime = resolve(root, 'tests/.runtime');
const workdir = resolve(runtime, 'supabase-local');
if (!workdir.startsWith(`${runtime}/`)) throw new Error('Refusing to create the ephemeral Supabase project outside tests/.runtime.');
await rm(workdir, { recursive: true, force: true });
const supabase = join(workdir, 'supabase');
const migrations = join(supabase, 'migrations');
await mkdir(migrations, { recursive: true, mode: 0o700 });
await mkdir(join(supabase, 'functions'), { recursive: true, mode: 0o700 });

const sourceMigrations = (await readdir(join(root, 'supabase/migrations'))).filter((name) => /^\d{14}_.+\.sql$/.test(name)).sort();
if (!sourceMigrations.length) throw new Error('No timestamped Pond Supabase migrations were found.');
const baselineVersion = '20260901000000';
if (sourceMigrations.some((name) => name.slice(0, 14) <= baselineVersion)) throw new Error('Pond baseline migration timestamp must sort before every existing migration.');
await copyFile(join(root, 'schema.sql'), join(migrations, `${baselineVersion}_pond_schema_baseline.sql`));
for (const name of sourceMigrations) await copyFile(join(root, 'supabase/migrations', name), join(migrations, name));
for (const name of await readdir(join(root, 'supabase/functions'))) {
  const source = join(root, 'supabase/functions', name);
  const target = join(supabase, 'functions', name);
  await mkdir(target, { recursive: true, mode: 0o700 });
  for (const entry of await readdir(source)) await copyFile(join(source, entry), join(target, entry));
}
await copyFile(join(root, 'scripts/regression-infra/ephemeral-bootstrap.sql'), join(supabase, 'bootstrap-ephemeral.sql'));
const jwtSecret = randomBytes(48).toString('base64url');
const config = `project_id = "pond-regression-local"\n\n[api]\nport = 54321\nschemas = ["public", "graphql_public"]\nextra_search_path = ["public", "extensions"]\nmax_rows = 1000\n\n[db]\nport = 54322\nmajor_version = 17\n\n[db.seed]\nenabled = true\nsql_paths = ["./bootstrap-ephemeral.sql"]\n\n[storage]\nfile_size_limit = "5MiB"\n\n[auth]\nenabled = true\nsite_url = "http://127.0.0.1:4173"\nadditional_redirect_urls = ["http://127.0.0.1:4173"]\njwt_expiry = 3600\njwt_secret = "${jwtSecret}"\nenable_signup = true\n\n[auth.email]\nenabled = true\nenable_confirmations = false\nsecure_password_change = false\n\n[functions.delete-old-posts]\nentrypoint = "./functions/delete-old-posts/index.js"\nverify_jwt = true\n\n[functions.delete-old-images]\nentrypoint = "./functions/delete-old-images/index.js"\nverify_jwt = true\n`;
await writeFile(join(supabase, 'config.toml'), config, { mode: 0o600 });
await writeFile(join(runtime, 'ephemeral-project.json'), `${JSON.stringify({ projectRef: 'pond-regression-local', supabaseUrl: 'http://127.0.0.1:54321', appUrl: 'http://127.0.0.1:4173', baselineVersion, appliedSourceMigrations: sourceMigrations }, null, 2)}\n`, { mode: 0o600 });
console.log(`Prepared a disposable Supabase workspace with schema baseline and ${sourceMigrations.length} timestamped migrations.`);
