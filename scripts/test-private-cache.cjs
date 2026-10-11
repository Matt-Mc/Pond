const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const config = require('../workbox-config');
test('Supabase auth, API and media requests bypass shared caches', () => {
  for (const path of ['/auth/v1/user', '/rest/v1/posts?select=*', '/storage/v1/object/public/post-images/user/photo.jpg']) {
    const url = new URL('https://pond-preview.supabase.co' + path);
    const rule = config.runtimeCaching.find(rule => typeof rule.urlPattern === 'function'
      ? rule.urlPattern({ url, sameOrigin: false }) : rule.urlPattern.test(url.href));
    assert.equal(rule.handler, 'NetworkOnly');
  }
});
test('service worker activation removes legacy private caches only', async () => {
  const removed = []; let activation, pending;
  vm.runInNewContext(fs.readFileSync('public/privacy-cache-cleanup.js', 'utf8'), {
    self: { addEventListener: (event, callback) => { assert.equal(event, 'activate'); activation = callback; } },
    caches: { delete: async name => { removed.push(name); } },
  });
  activation({ waitUntil: promise => { pending = promise; } }); await pending;
  assert.deepEqual(removed, ['pond-api-cache', 'pond-images']);
  assert.ok(config.importScripts.includes('privacy-cache-cleanup.js'));
});
