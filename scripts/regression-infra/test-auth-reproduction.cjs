const assert = require('node:assert/strict');
const { test } = require('node:test');

test('Auth errors expose only allowlisted error codes', async () => {
  const { safeAuthCode, makeSafeRecord } = await import('./auth-reproduction.mjs');
  const secret = 'private-key user@example.test';
  assert.equal(safeAuthCode({ error_code: 'unexpected_failure', message: secret }), 'unexpected_failure');
  assert.equal(safeAuthCode({ code: secret, message: secret }), 'unclassified');
  const record = makeSafeRecord({
    stage: 'auth-list-users', status: 'failed', operation: 'auth-list-users',
    httpStatus: 500, errorCode: secret,
  });
  assert.deepEqual(record, {
    stage: 'unknown', status: 'failed', operation: 'auth-list-users',
    http_status: 500, error_code: 'unclassified',
  });
  assert.equal(JSON.stringify(record).includes(secret), false);
});

test('catalog output allows only known Auth relations and search-path schemas', async () => {
  const { safeCatalogSnapshot, makeSafeRecord } = await import('./auth-reproduction.mjs');
  const secret = 'user@example.test';
  const catalog = safeCatalogSnapshot([
    'auth_relations=users,identities,private_' + secret,
    'postgres_search_path="$user", public, private_' + secret,
    'auth_role_search_path=auth, extensions',
  ].join('\n'));
  assert.deepEqual(catalog, {
    auth_relations: ['auth.identities', 'auth.users'],
    postgres_search_path: ['$user', 'public', 'other'],
    auth_role_search_path: ['auth', 'extensions'],
  });
  assert.equal(JSON.stringify(catalog).includes(secret), false);
  // Exercise the same two-step path as the runtime: raw psql output is
  // normalized into a catalog and normalized again before it is emitted.
  const emitted = makeSafeRecord({ stage: 'stock', status: 'passed', catalog });
  assert.deepEqual(emitted.catalog.auth_relations, ['auth.identities', 'auth.users']);
});

test('missing PostgreSQL relations are identified safely from JSON-escaped logs', async () => {
  const { safeFailureDetails, makeSafeRecord } = await import('./auth-reproduction.mjs');
  const logLine = JSON.stringify({ level: 'error', error: 'ERROR: relation "auth.users" does not exist' });
  const details = safeFailureDetails(logLine);
  assert.deepEqual(details, {
    categories: ['postgres-missing-relation'],
    missing_relations: ['auth.users'],
    missing_schemas: [],
  });
  const emitted = makeSafeRecord({ stage: 'stock', status: 'failed', diagnostics: details });
  assert.deepEqual(emitted.missing_relations, ['auth.users']);
  assert.equal(JSON.stringify(emitted).includes('ERROR:'), false);
});

test('unknown missing relation and schema identifiers are suppressed', async () => {
  const { safeFailureDetails, makeSafeRecord } = await import('./auth-reproduction.mjs');
  const secret = 'private_users_matt';
  const raw = JSON.stringify({ error: `relation "auth.${secret}" does not exist; schema "private_schema" does not exist; detail=${secret}@example.test` });
  const details = safeFailureDetails(raw);
  assert.deepEqual(details, {
    categories: ['postgres-missing-relation', 'postgres-missing-schema'],
    missing_relations: [],
    missing_schemas: [],
  });
  const emitted = makeSafeRecord({ stage: 'stock', status: 'failed', diagnostics: details });
  assert.equal(JSON.stringify(emitted).includes(secret), false);
});

test('only fixed reproduction stages and operations are emitted', async () => {
  const { makeSafeRecord } = await import('./auth-reproduction.mjs');
  const record = makeSafeRecord({
    stage: 'private user@example.test', status: 'passed', operation: 'raw error user@example.test',
    catalog: {
      auth_relations: ['users', 'private user@example.test'],
      postgres_search_path: ['public', 'secret-schema'],
      auth_role_search_path: ['auth'],
    },
  });
  assert.deepEqual(record, {
    stage: 'unknown', status: 'passed',
    catalog: { auth_relations: ['auth.users'], postgres_search_path: ['public', 'other'], auth_role_search_path: ['auth'] },
  });
  assert.equal(JSON.stringify(record).includes('user@example.test'), false);
  const passed = makeSafeRecord({ stage: 'stock', status: 'passed', checks: ['admin-list-users', 'private user@example.test'] });
  assert.deepEqual(passed, { stage: 'stock', status: 'passed', checks: ['admin-list-users'] });
  assert.deepEqual(makeSafeRecord({
    stage: '20261130020000_moment_invites.sql', status: 'failed', operation: 'apply-sql',
  }), { stage: 'migration', migration_version: '20261130020000', status: 'failed', operation: 'apply-sql' });
});
