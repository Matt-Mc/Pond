const assert = require('node:assert/strict');
const { test } = require('node:test');

test('HTTP failures show operation and allowlisted code without response details', async () => {
  const { formatHttpFailure, formatSdkFailure } = await import('./safe-diagnostics.mjs');
  const secret = 'local-service-role-secret';
  const body = { code: 'unexpected_failure', message: `database rejected ${secret}`, details: secret, hint: secret };
  const text = formatHttpFailure('auth-create-user', 500, body);
  assert.equal(text, 'auth-create-user failed (HTTP 500, code unexpected_failure); response details suppressed.');
  assert.equal(text.includes(secret), false);
  assert.equal(text.includes(body.message), false);
  assert.equal(formatSdkFailure('fixture-cleanup:delete-rpc', { status: 500, code: 'unexpected_failure', message: secret }),
    'fixture-cleanup:delete-rpc failed (HTTP 500, code unexpected_failure); response details suppressed.');
  assert.equal(formatHttpFailure('auth-list-users', 500, { error_code: 'unexpected_failure', error: secret }),
    'auth-list-users failed (HTTP 500, code unexpected_failure); response details suppressed.');
});

test('unrecognized body fields and unsafe operation names are never emitted', async () => {
  const { formatHttpFailure } = await import('./safe-diagnostics.mjs');
  const text = formatHttpFailure('secret=do-not-print', 500, {
    code: 'arbitrary-private-code', message: 'sensitive response message',
  });
  assert.equal(text, 'request failed (HTTP 500, code unclassified); response details suppressed.');
  assert.equal(text.includes('sensitive'), false);
});

test('Supabase startup failure cannot interpolate captured CLI output', async () => {
  const { formatSupabaseStartFailure } = await import('./safe-diagnostics.mjs');
  const secret = 'S3_ACCESS_KEY=do-not-print';
  const text = formatSupabaseStartFailure(1, secret);
  assert.equal(text, 'Supabase CLI start failed (exit 1); startup output was suppressed because it can contain generated credentials.');
  assert.equal(text.includes(secret), false);
});

test('local Auth and Postgres logs collapse to fixed categories only', async () => {
  const { classifyLocalAuthLogs } = await import('./local-auth-diagnostics.mjs');
  const secret = 'generated-service-key user@example.test';
  const categories = classifyLocalAuthLogs([
    `Auth: database error listing users with ${secret}`,
    `ERROR: permission denied for table users ${secret}`,
    `ERROR: relation "auth.identities" does not exist; ${secret}`,
    `ERROR: relation "auth.${secret}" does not exist`,
  ].join('\n'));
  assert.deepEqual(categories, [
    'auth-list-users-database-error',
    'postgres-auth-users-permission-denied',
    'postgres-missing-auth-relation:identities',
    'postgres-missing-relation',
  ]);
  assert.equal(categories.join(' ').includes(secret), false);
});

test('JSON Auth logs retain only allowlisted missing relation identifiers', async () => {
  const { classifyLocalAuthLogs } = await import('./local-auth-diagnostics.mjs');
  const input = JSON.stringify({error: 'relation "auth.users" does not exist', secret: 'private-value'});
  assert.deepEqual(classifyLocalAuthLogs(input), ['postgres-missing-auth-relation:users', 'postgres-missing-relation']);
});
