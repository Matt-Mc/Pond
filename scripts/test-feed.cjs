const { test } = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), Module = require('node:module');
const row = { id: 'post-1', user_id: 'friend-1', content: 'A quiet moment', created_at: '2026-09-05T12:00:00Z', profile_id: 'friend-1', profile_display_name: 'Jamie' };
function feedWith(result, rpcError = null) {
  const calls = [];
  const supabase = {
    rpc: async (name, args) => { calls.push({ name, args }); return { data: [row], error: rpcError }; },
    from: () => ({ select: () => ({ in: async () => result }) }),
  };
  const filename = path.resolve('src/lib/feed.ts'), loaded = new Module(filename);
  loaded.require = name => { assert.equal(name, './supabase'); return { supabase }; };
  loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
  return { getFeedPage: loaded.exports.getFeedPage, calls };
}
test('ordinary feed and pagination work before the event migration is installed', async () => {
  for (const code of ['42703', 'PGRST204']) {
    const feed = feedWith({ data: null, error: { code, message: 'column posts.event_title does not exist' } });
    const posts = await feed.getFeedPage(10, 10);
    assert.equal(posts[0].content, row.content); assert.equal(posts[0].profiles.display_name, 'Jamie');
    assert.deepEqual(feed.calls[0].args, { p_offset: 10, p_limit: 10 });
  }
});
test('event details are retained when the migration is available', async () => {
  const { getFeedPage } = feedWith({ data: [{ id: row.id, event_title: 'Dinner', event_cancelled: true }], error: null });
  const posts = await getFeedPage(0, 10);
  assert.equal(posts[0].event_title, 'Dinner'); assert.equal(posts[0].event_cancelled, true);
});
test('network, permission, unrelated column, and feed RPC failures remain visible', async () => {
  for (const error of [{ code: '503', message: 'Offline' }, { code: '42501', message: 'Denied event_title' }, { code: '42703', message: 'column posts.id does not exist' }]) {
    await assert.rejects(feedWith({ data: null, error }).getFeedPage(0, 10), reason => reason === error);
  }
  const error = { message: 'RPC failed' };
  await assert.rejects(feedWith({}, error).getFeedPage(0, 10), reason => reason === error);
});
