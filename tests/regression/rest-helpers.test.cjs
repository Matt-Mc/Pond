const assert = require('node:assert/strict');
const test = require('node:test');
const { deleteOwnedRows } = require('./rest-helpers.cjs');

const config = {
  supabaseUrl: 'http://127.0.0.1:54321',
  anonKey: 'test-anon-key',
};

test('deleteOwnedRows sends a narrowly filtered owner-authenticated cleanup request', async () => {
  let actual;
  await deleteOwnedRows(config, 'owner-jwt', 'posts', {
    id: 'eq.123', user_id: 'eq.account-1',
  }, async (url, options) => {
    actual = { url: new URL(url), options };
    return { status: 204 };
  });

  assert.equal(actual.url.origin, config.supabaseUrl);
  assert.equal(actual.url.pathname, '/rest/v1/posts');
  assert.equal(actual.url.searchParams.get('id'), 'eq.123');
  assert.equal(actual.url.searchParams.get('user_id'), 'eq.account-1');
  assert.equal(actual.url.searchParams.get('select'), 'id');
  assert.equal(actual.options.method, 'DELETE');
  assert.equal(actual.options.headers.apikey, config.anonKey);
  assert.equal(actual.options.headers.authorization, 'Bearer owner-jwt');
  assert.equal(actual.options.headers.prefer, 'return=minimal');
});

test('deleteOwnedRows rejects non-success responses without exposing response bodies', async () => {
  for (const status of [401, 403, 500]) {
    await assert.rejects(
      deleteOwnedRows(config, 'owner-jwt', 'posts', { id: 'eq.123', user_id: 'eq.account-1' }, async () => ({ status })),
      { message: 'An isolated test row could not be cleaned up.' },
    );
  }
});

test('deleteOwnedRows refuses broad or unowned cleanup requests before fetch', async () => {
  let fetchCalled = false;
  const fetchImpl = async () => { fetchCalled = true; return { status: 204 }; };
  await assert.rejects(deleteOwnedRows(config, 'owner-jwt', 'posts', { user_id: 'eq.account-1' }, fetchImpl), /specific row filter/);
  await assert.rejects(deleteOwnedRows(config, 'owner-jwt', 'posts', { id: 'eq.123' }, fetchImpl), /owner filter/);
  await assert.rejects(deleteOwnedRows(config, 'owner-jwt', 'profiles', { id: 'eq.123', user_id: 'eq.account-1' }, fetchImpl), /not allowed/);
  assert.equal(fetchCalled, false);
});
