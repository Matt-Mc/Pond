import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const runtimeRoot = resolve(root, 'tests/.runtime');
const AUTH_RELATIONS = new Set([
  'audit_log_entries', 'flow_state', 'identities', 'instances', 'mfa_amr_claims',
  'mfa_challenges', 'mfa_factors', 'one_time_tokens', 'refresh_tokens',
  'saml_providers', 'schema_migrations', 'sessions', 'sso_domains', 'sso_providers', 'users',
]);
const RELATIONS_BY_SCHEMA = new Map([
  ['auth', AUTH_RELATIONS],
  ['public', new Set([
    'admin_users', 'catchup_checkpoints', 'event_rsvps', 'friendships', 'invite_codes',
    'notifications', 'personal_invites', 'personal_pond_choices', 'personal_ponds',
    'post_comments', 'post_reactions', 'posting_history', 'posts', 'profile_settings',
    'profiles', 'user_referrals',
  ])],
  ['storage', new Set(['buckets', 'objects'])],
  ['pond_private', new Set(['catchup_preview_posts', 'nightly_post_photo_inventory'])],
  ['cron', new Set(['job'])],
  ['vault', new Set(['decrypted_secrets', 'secrets'])],
]);
const ALLOWED_SCHEMAS = new Set(['auth', 'cron', 'extensions', 'graphql_public', 'net', 'pond_private', 'public', 'storage', 'vault']);
const ALLOWED_RELATION_IDENTIFIERS = new Set([...RELATIONS_BY_SCHEMA].flatMap(([schema, names]) => [...names].map(name => `${schema}.${name}`)));
const SEARCH_PATH_SCHEMAS = new Set(['$user', 'auth', 'extensions', 'pg_catalog', 'pg_temp', 'public']);
const SAFE_ERROR_CODES = new Set([
  'unexpected_failure', 'validation_failed', 'user_already_exists', 'email_address_invalid',
  'weak_password', 'bad_jwt', 'no_authorization', 'invalid_credentials', 'unclassified',
]);
const SAFE_OPERATIONS = new Set([
  'stack-start', 'stack-stop', 'auth-list-users', 'auth-create-user', 'password-sign-in',
  'auth-delete-user', 'apply-sql', 'catalog-snapshot',
]);
const SAFE_CHECKS = new Set(['admin-list-users', 'admin-create-user', 'password-sign-in', 'admin-delete-user']);
const SAFE_FAILURE_CATEGORIES = new Set([
  'auth-database-error', 'auth-database-connection-failure', 'postgres-missing-relation',
  'postgres-missing-schema', 'postgres-permission-denied', 'postgres-constraint-violation',
]);
const childEnvironment = { ...process.env };
for (const name of Object.keys(childEnvironment)) if (/^SUPABASE_/i.test(name)) delete childEnvironment[name];

export function safeAuthCode(body) {
  for (const candidate of [body?.error_code, body?.code]) {
    if (typeof candidate === 'string' && SAFE_ERROR_CODES.has(candidate)) return candidate;
  }
  return 'unclassified';
}

function safeSearchPath(value) {
  return String(value || '').split(',').map(value => value.trim().replace(/^"|"$/g, ''))
    .map(value => SEARCH_PATH_SCHEMAS.has(value) ? value : 'other')
    .filter((value, index, values) => values.indexOf(value) === index);
}

export function safeCatalogSnapshot(raw) {
  const rows = String(raw || '').split(/\r?\n/);
  const relationLine = rows.find(line => line.startsWith('auth_relations=')) || '';
  const sessionPathLine = rows.find(line => line.startsWith('postgres_search_path=')) || '';
  const rolePathLine = rows.find(line => line.startsWith('auth_role_search_path=')) || '';
  return normalizeCatalog({
    auth_relations: relationLine.slice('auth_relations='.length).split(','),
    postgres_search_path: sessionPathLine.slice('postgres_search_path='.length),
    auth_role_search_path: rolePathLine.endsWith('=<default>') ? '<default>' : rolePathLine.slice('auth_role_search_path='.length),
  });
}

function normalizeCatalog(catalog) {
  const relations = Array.isArray(catalog?.auth_relations) ? catalog.auth_relations : [];
  const path = value => Array.isArray(value) ? safeSearchPath(value.join(',')) : safeSearchPath(value);
  return {
    auth_relations: [...new Set(relations.map(name => typeof name === 'string' && name.startsWith('auth.') ? name.slice(5) : name)
      .filter(name => AUTH_RELATIONS.has(name)).map(name => `auth.${name}`))].sort(),
    postgres_search_path: path(catalog?.postgres_search_path),
    auth_role_search_path: catalog?.auth_role_search_path === '<default>' || (Array.isArray(catalog?.auth_role_search_path) && catalog.auth_role_search_path.includes('default'))
      ? ['default']
      : path(catalog?.auth_role_search_path),
  };
}

function collectLogStrings(value, output, depth = 0) {
  if (output.length >= 100 || depth > 5) return;
  if (typeof value === 'string') { output.push(value); return; }
  if (Array.isArray(value)) { for (const item of value) collectLogStrings(item, output, depth + 1); return; }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectLogStrings(item, output, depth + 1);
  }
}

function relationIdentifier(schema, relation) {
  if (schema) return RELATIONS_BY_SCHEMA.get(schema)?.has(relation) ? `${schema}.${relation}` : null;
  const candidates = [...RELATIONS_BY_SCHEMA].filter(([, relations]) => relations.has(relation)).map(([name]) => `${name}.${relation}`);
  return candidates.length === 1 ? candidates[0] : null;
}

export function safeFailureDetails(rawText) {
  const lines = String(rawText || '').slice(-256 * 1024).split(/\r?\n/);
  const messages = [];
  for (const line of lines.slice(-1200)) {
    try { collectLogStrings(JSON.parse(line), messages); }
    catch { messages.push(line); }
  }

  const result = { categories: new Set(), missingRelations: new Set(), missingSchemas: new Set() };
  const relationPattern = /relation\s+(?:"((?:[^"\\]|\\.)+)"|([a-zA-Z_][a-zA-Z0-9_$.]*))\s+does not exist/gi;
  const qualifiedRelationPattern = /relation\s+"([a-zA-Z_][a-zA-Z0-9_]*)"\s*\.\s*"([a-zA-Z_][a-zA-Z0-9_]*)"\s+does not exist/gi;
  const schemaPattern = /schema\s+(?:"([a-zA-Z_][a-zA-Z0-9_]*)"|([a-zA-Z_][a-zA-Z0-9_]*))\s+does not exist/gi;
  for (const original of messages) {
    const message = original.replace(/\\"/g, '"');
    if (/database error listing users|error listing users/i.test(message)) result.categories.add('auth-database-error');
    if (/unexpected_failure|internal server error/i.test(message)) result.categories.add('auth-database-error');
    if (/permission denied for (?:table|relation|schema)/i.test(message)) result.categories.add('postgres-permission-denied');
    if (/foreign key constraint|duplicate key value|not-null constraint/i.test(message)) result.categories.add('postgres-constraint-violation');
    if (/connection refused|failed to connect to database|dial tcp/i.test(message)) result.categories.add('auth-database-connection-failure');
    for (const match of message.matchAll(qualifiedRelationPattern)) {
      const identifier = relationIdentifier(match[1], match[2]);
      if (identifier) result.missingRelations.add(identifier);
    }
    for (const match of message.matchAll(relationPattern)) {
      const identifierText = match[1] || match[2] || '';
      const parts = identifierText.split('.');
      const identifier = parts.length === 2
        ? relationIdentifier(parts[0], parts[1])
        : relationIdentifier(null, parts[0]);
      if (identifier) result.missingRelations.add(identifier);
      result.categories.add('postgres-missing-relation');
    }
    for (const match of message.matchAll(schemaPattern)) {
      const schema = match[1] || match[2];
      if (ALLOWED_SCHEMAS.has(schema)) result.missingSchemas.add(schema);
      result.categories.add('postgres-missing-schema');
    }
  }
  return {
    categories: [...result.categories].sort(),
    missing_relations: [...result.missingRelations].sort(),
    missing_schemas: [...result.missingSchemas].sort(),
  };
}

export function makeSafeRecord({ stage, status, operation, httpStatus, errorCode, catalog, checks, diagnostics }) {
  const migrationVersion = /^(\d{14})_[a-z0-9_-]+\.sql$/.exec(stage || '')?.[1];
  const safeStage = stage === 'stock' || stage === 'schema.sql' || stage === 'bootstrap-ephemeral.sql'
    ? stage : migrationVersion ? 'migration' : 'unknown';
  const result = { stage: safeStage, status: status === 'passed' ? 'passed' : 'failed' };
  if (migrationVersion) result.migration_version = migrationVersion;
  if (operation && SAFE_OPERATIONS.has(operation)) result.operation = operation;
  if (Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus <= 599) result.http_status = httpStatus;
  if (errorCode) result.error_code = SAFE_ERROR_CODES.has(errorCode) ? errorCode : 'unclassified';
  if (catalog) result.catalog = normalizeCatalog(catalog);
  if (Array.isArray(checks)) result.checks = checks.filter(check => SAFE_CHECKS.has(check));
  if (diagnostics) {
    result.categories = [...new Set(Array.isArray(diagnostics.categories) ? diagnostics.categories.filter(category => SAFE_FAILURE_CATEGORIES.has(category)) : [])].sort();
    result.missing_relations = [...new Set(Array.isArray(diagnostics.missing_relations) ? diagnostics.missing_relations.filter(name => ALLOWED_RELATION_IDENTIFIERS.has(name)) : [])].sort();
    result.missing_schemas = [...new Set(Array.isArray(diagnostics.missing_schemas) ? diagnostics.missing_schemas.filter(name => ALLOWED_SCHEMAS.has(name)) : [])].sort();
  }
  return result;
}

function report(record) {
  console.log(JSON.stringify(makeSafeRecord(record)));
}

function appendBounded(previous, chunk, maxChars) {
  const next = previous + chunk.toString('utf8');
  return next.length > maxChars ? next.slice(-maxChars) : next;
}

function run(command, args, { input, captureStdout = false, captureStderr = false, maxCaptureChars = 64 * 1024, timeoutMs = 120_000 } = {}) {
  return new Promise(resolveRun => {
    const child = spawn(command, args, { cwd: root, env: childEnvironment, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolveRun({ ...result, stdout, stderr });
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish({ code: null, signal: 'TIMEOUT' });
    }, timeoutMs);
    child.stdout.on('data', chunk => { if (captureStdout) stdout = appendBounded(stdout, chunk, maxCaptureChars); });
    child.stderr.on('data', chunk => { if (captureStderr) stderr = appendBounded(stderr, chunk, maxCaptureChars); });
    child.on('error', () => finish({ code: null, signal: 'SPAWN_ERROR' }));
    child.on('close', (code, signal) => finish({ code, signal }));
    child.stdin.on('error', () => {});
    child.stdin.end(input || '');
  });
}

function parseStatusEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.trim().match(/^(?:export\s+)?(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=(.*)$/);
    if (match) values[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
  if (values.API_URL !== 'http://127.0.0.1:54321' || !values.ANON_KEY || !values.SERVICE_ROLE_KEY || values.ANON_KEY === values.SERVICE_ROLE_KEY) return null;
  return { apiUrl: values.API_URL, anonKey: values.ANON_KEY, serviceKey: values.SERVICE_ROLE_KEY };
}

async function authRequest(apiUrl, path, { apiKey, bearer, method = 'GET', body, successShape }) {
  let response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: {
        apikey: apiKey,
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false, status: null, code: 'unclassified', data: null };
  }
  let parsed = null;
  if (!response.ok || successShape) {
    try { parsed = await response.json(); } catch { /* response content is never emitted */ }
  } else {
    await response.body?.cancel();
  }
  let data = null;
  if (response.ok && successShape === 'user') data = { userId: parsed?.id };
  if (response.ok && successShape === 'session') data = {
    userId: parsed?.user?.id,
    accessTokenPresent: typeof parsed?.access_token === 'string' && parsed.access_token.length > 0,
  };
  return { ok: response.ok, status: response.status, code: safeAuthCode(parsed), data };
}

async function localServiceDiagnostics(projectId) {
  const outputs = await Promise.all(['auth', 'db'].map(service => run('docker', [
    'logs', '--since', '5m', '--tail', '300', `supabase_${service}_${projectId}`,
  ], { captureStdout: true, captureStderr: true, maxCaptureChars: 128 * 1024, timeoutMs: 10_000 })));
  return safeFailureDetails(outputs.map(output => `${output.stdout}\n${output.stderr}`).join('\n'));
}

async function reportAuthFailure(stage, operation, result, projectId) {
  const diagnostics = await localServiceDiagnostics(projectId);
  report({ stage, status: 'failed', operation, httpStatus: result.status, errorCode: result.code, diagnostics });
}

async function probeAuth(stage, stack, projectId) {
  const admin = { apiKey: stack.serviceKey, bearer: stack.serviceKey };
  const list = await authRequest(stack.apiUrl, '/auth/v1/admin/users?page=1&per_page=1000', admin);
  if (!list.ok) {
    await reportAuthFailure(stage, 'auth-list-users', list, projectId);
    return false;
  }

  const email = `auth-repro-${randomUUID()}@example.test`;
  const password = randomBytes(24).toString('base64url');
  const created = await authRequest(stack.apiUrl, '/auth/v1/admin/users', {
    ...admin,
    method: 'POST',
    body: { email, password, email_confirm: true, user_metadata: { auth_reproduction: true } },
    successShape: 'user',
  });
  const userId = created.data?.userId;
  if (!created.ok || typeof userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(userId)) {
    await reportAuthFailure(stage, 'auth-create-user', created, projectId);
    return false;
  }

  let signIn = { ok: false, status: null, code: 'unclassified', data: null };
  let cleanup = { ok: false, status: null, code: 'unclassified' };
  try {
    signIn = await authRequest(stack.apiUrl, '/auth/v1/token?grant_type=password', {
      apiKey: stack.anonKey,
      bearer: stack.anonKey,
      method: 'POST',
      body: { email, password },
      successShape: 'session',
    });
  } finally {
    cleanup = await authRequest(stack.apiUrl, `/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      ...admin,
      method: 'DELETE',
    });
  }
  const signInPassed = signIn.ok && signIn.data?.accessTokenPresent && signIn.data?.userId === userId;
  if (!signInPassed) await reportAuthFailure(stage, 'password-sign-in', signIn, projectId);
  if (!cleanup.ok) await reportAuthFailure(stage, 'auth-delete-user', cleanup, projectId);
  if (!signInPassed || !cleanup.ok) return false;
  report({ stage, status: 'passed', checks: ['admin-list-users', 'admin-create-user', 'password-sign-in', 'admin-delete-user'] });
  return true;
}

async function catalogSnapshot(dbContainer) {
  const sql = `
    select 'auth_relations=' || coalesce((
      select string_agg(c.relname, ',' order by c.relname)
      from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='auth' and c.relkind in ('r','p','v','m')
    ), '');
    select 'postgres_search_path=' || current_setting('search_path');
    select 'auth_role_search_path=' || coalesce((
      select substring(setting from 13)
      from pg_roles r cross join lateral unnest(r.rolconfig) setting
      where r.rolname='supabase_auth_admin' and setting like 'search_path=%'
      limit 1
    ), '<default>');
  `;
  const result = await run('docker', ['exec', '-i', dbContainer, 'psql', '-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: sql, captureStdout: true, captureStderr: true, maxCaptureChars: 64 * 1024 });
  if (result.code !== 0) return { catalog: null, diagnostics: safeFailureDetails(result.stderr) };
  const lines = result.stdout.trim().split(/\r?\n/);
  return { catalog: safeCatalogSnapshot(lines.join('\n')), diagnostics: { categories: [], missing_relations: [], missing_schemas: [] } };
}

async function applySql(dbContainer, sql) {
  return run('docker', ['exec', '-i', dbContainer, 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: sql, captureStderr: true, maxCaptureChars: 64 * 1024 });
}

function makeConfig(projectId, jwtSecret) {
  return `project_id = "${projectId}"

[api]
port = 54321
schemas = ["public", "graphql_public"]
extra_search_path = ["public", "extensions"]
max_rows = 1000

[db]
port = 54322
major_version = 17

[db.seed]
enabled = false

[storage]
file_size_limit = "5MiB"

[auth]
enabled = true
site_url = "http://127.0.0.1:4173"
additional_redirect_urls = ["http://127.0.0.1:4173"]
jwt_expiry = 3600
jwt_secret = "${jwtSecret}"
enable_signup = true

[auth.email]
enabled = true
enable_confirmations = false
secure_password_change = false
`;
}

export async function main() {
  const projectId = `pond-auth-repro-${randomUUID().slice(0, 8)}`;
  const workdir = resolve(runtimeRoot, projectId);
  const supabaseDir = resolve(workdir, 'supabase');
  const migrationsDir = resolve(supabaseDir, 'migrations');
  const dbContainer = `supabase_db_${projectId}`;
  const jwtSecret = randomBytes(48).toString('base64url');
  let stackMayBeRunning = false;
  let safeFailure = false;
  let exitCode = 1;
  try {
    await mkdir(migrationsDir, { recursive: true, mode: 0o700 });
    await writeFile(resolve(supabaseDir, 'config.toml'), makeConfig(projectId, jwtSecret), { mode: 0o600 });
    stackMayBeRunning = true;
    const start = await run('supabase', ['--workdir', workdir, 'start', '--exclude', 'studio,edge-runtime,logflare,vector,postgres-meta,supavisor'], { timeoutMs: 25 * 60_000 });
    if (start.code !== 0) {
      report({ stage: 'stock', status: 'failed', operation: 'stack-start' });
      safeFailure = true;
      throw new Error('safe-reproduction-failure');
    }

    const status = await run('supabase', ['--workdir', workdir, 'status', '--output', 'env', '--output-format', 'text'], { captureStdout: true });
    const stack = status.code === 0 ? parseStatusEnv(status.stdout) : null;
    if (!stack) {
      report({ stage: 'stock', status: 'failed', operation: 'stack-start' });
      safeFailure = true;
      throw new Error('safe-reproduction-failure');
    }

    const initialCatalogResult = await catalogSnapshot(dbContainer);
    const initialCatalog = initialCatalogResult.catalog;
    report({ stage: 'stock', status: initialCatalog ? 'passed' : 'failed', catalog: initialCatalog || undefined, diagnostics: initialCatalog ? undefined : initialCatalogResult.diagnostics, operation: initialCatalog ? undefined : 'catalog-snapshot' });
    if (!initialCatalog) { safeFailure = true; throw new Error('safe-reproduction-failure'); }
    if (!await probeAuth('stock', stack, projectId)) { safeFailure = true; throw new Error('safe-reproduction-failure'); }

    const sqlStages = [{ stage: 'schema.sql', path: resolve(root, 'schema.sql') }];
    const migrationFiles = (await readdir(resolve(root, 'supabase/migrations'))).filter(name => /^\d{14}_[a-z0-9_-]+\.sql$/.test(name)).sort();
    if (migrationFiles.length !== 18) {
      report({ stage: 'stock', status: 'failed', operation: 'catalog-snapshot' });
      safeFailure = true;
      throw new Error('safe-reproduction-failure');
    }
    for (const name of migrationFiles) sqlStages.push({ stage: name, path: resolve(root, 'supabase/migrations', name) });
    sqlStages.push({ stage: 'bootstrap-ephemeral.sql', path: resolve(root, 'scripts/regression-infra/ephemeral-bootstrap.sql') });

    for (const item of sqlStages) {
      const sql = await readFile(item.path, 'utf8');
      const applied = await applySql(dbContainer, sql);
      if (applied.code !== 0) {
        report({ stage: item.stage, status: 'failed', operation: 'apply-sql', diagnostics: safeFailureDetails(applied.stderr) });
        safeFailure = true;
        throw new Error('safe-reproduction-failure');
      }
      const catalogResult = await catalogSnapshot(dbContainer);
      const catalog = catalogResult.catalog;
      if (!catalog) {
        report({ stage: item.stage, status: 'failed', operation: 'catalog-snapshot', diagnostics: catalogResult.diagnostics });
        safeFailure = true;
        throw new Error('safe-reproduction-failure');
      }
      report({ stage: item.stage, status: 'passed', catalog });
      if (!await probeAuth(item.stage, stack, projectId)) { safeFailure = true; throw new Error('safe-reproduction-failure'); }
    }
    exitCode = 0;
  } catch {
    if (!safeFailure) report({ stage: 'stock', status: 'failed', operation: 'stack-start' });
    exitCode = 1;
  } finally {
    if (stackMayBeRunning) {
      const stopped = await run('supabase', ['--workdir', workdir, 'stop', '--no-backup', '--project-id', projectId], { timeoutMs: 30_000 });
      if (stopped.code !== 0) {
        report({ stage: 'stock', status: 'failed', operation: 'stack-stop' });
        exitCode = 1;
      }
    }
    await rm(workdir, { recursive: true, force: true });
  }
  return exitCode;
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (invokedPath === import.meta.url) {
  main().then(code => { process.exitCode = code; }).catch(() => {
    console.log(JSON.stringify(makeSafeRecord({ stage: 'stock', status: 'failed', operation: 'stack-start' })));
    process.exitCode = 1;
  });
}
