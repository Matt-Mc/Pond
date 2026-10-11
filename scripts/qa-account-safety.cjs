const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { fixtures, uid } = require('./qa-writing.cjs');
const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await fixtures(context);
    const operations = [];
    let failDelete = true, failProfileSave = true, failSettingsLoad = false;
    const profile = { id: uid, display_name: 'Alex', bio: '', avatar_url: 'https://pond-preview.supabase.co/storage/v1/object/public/profile-pictures/' + uid + '/avatar.jpg' };
    const post = { id: 'own-post', user_id: uid, content: 'A post with a photo', created_at: new Date().toISOString(),
      image_url: ['https://pond-preview.supabase.co/storage/v1/object/public/post-images/' + uid + '/photo.jpg'] };
    await context.route('https://pond-preview.supabase.co/**', async route => {
      const request = route.request(), u = new URL(request.url()), name = u.pathname.split('/').pop();
      if (request.method() === 'OPTIONS') return route.fallback();
      let data, status = 200;
      if (u.pathname.startsWith('/storage/v1/object/') && request.method() === 'DELETE') {
        operations.push('remove-' + name); data = [];
      } else if (name === 'posts' && request.method() === 'DELETE') {
        operations.push('delete-post');
        if (failDelete) { status = 503; data = { message: 'Simulated delete failure' }; }
        else data = { id: post.id };
      } else if (name === 'posts' && request.method() === 'GET' && u.searchParams.get('user_id') === 'eq.' + uid) data = [post];
      else if (name === 'profiles' && request.method() === 'PATCH') {
        operations.push('save-profile');
        if (failProfileSave) { status = 503; data = { message: 'Simulated save failure' }; }
        else { Object.assign(profile, request.postDataJSON()); data = { id: uid }; }
      } else if (name === 'profiles' && !u.searchParams.get('id')?.startsWith('in.')) data = profile;
      else if (name === 'profile_settings' && request.method() === 'GET' && failSettingsLoad) { status = 503; data = { message: 'Simulated load failure' }; }
      else if (name === 'profile_settings' && request.method() === 'PATCH') data = { user_id: uid };
      else return route.fallback();
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    });
    const page = await context.newPage(); const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(url);
    await page.getByLabel('My profile', { exact: true }).click({ timeout: 90000 });
    await page.getByText('A post with a photo', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByText('Failed to delete post: Simulated delete failure', { exact: true }).waitFor();
    assert.deepEqual(operations, ['delete-post']);
    assert.equal(await page.getByText('A post with a photo', { exact: true }).count(), 1);
    failDelete = false;
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByText('Post deleted successfully', { exact: true }).waitFor();
    await page.waitForFunction(() => !document.body.textContent.includes('A post with a photo'));
    assert.deepEqual(operations, ['delete-post', 'delete-post', 'remove-post-images']);
    failSettingsLoad = true;
    await page.getByLabel('Settings', { exact: true }).click();
    await page.getByText('Your settings couldn’t be loaded. Please retry before editing.').waitFor();
    assert.equal(await page.getByPlaceholder('Your display name').count(), 0);
    failSettingsLoad = false;
    await page.getByRole('button', { name: 'Retry loading settings' }).click();
    await page.getByPlaceholder('Your display name').waitFor();
    await page.getByText('Remove Picture', { exact: true }).click();
    assert.equal(operations.filter(value => value === 'remove-profile-pictures').length, 0);
    await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
    await page.getByText(/Some changes could not be saved:/).waitFor();
    assert.equal(operations.filter(value => value === 'remove-profile-pictures').length, 0);
    failProfileSave = false;
    await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
    await page.getByText('Profile settings saved successfully!', { exact: true }).waitFor();
    assert.deepEqual(operations.slice(-2), ['save-profile', 'remove-profile-pictures']);

    // Observe storage from a second page: a reload fixture cannot hide a clear().
    const observer = await context.newPage(); await observer.goto(url);
    await observer.evaluate(() => {
      window.removedStorageKeys = [];
      addEventListener('storage', event => { if (event.newValue === null) window.removedStorageKeys.push(event.key); });
    });
    await page.evaluate(async () => {
      localStorage.setItem('pond.cache-test-sentinel', 'keep');
      await caches.open('pond-api-cache'); await caches.open('unrelated-app-cache');
    });
    await page.getByText('Clear Cache', { exact: true }).click();
    await page.getByText('Cache cleared! Reloading app...', { exact: true }).waitFor();
    assert.deepEqual(await observer.evaluate(() => window.removedStorageKeys), []);
    assert.equal(await observer.evaluate(() => localStorage.getItem('pond.cache-test-sentinel')), 'keep');
    assert.ok(await observer.evaluate(() => localStorage.getItem('sb-pond-preview-auth-token')));
    const keys = await observer.evaluate(() => caches.keys());
    assert.ok(!keys.includes('pond-api-cache')); assert.ok(keys.includes('unrelated-app-cache'));
    assert.deepEqual(errors, []);
    console.log('PASS: failed delete retains photos, successful delete commits first; settings load failure/retry, avatar survives failed save, cleanup follows successful save; cache clear preserves session and storage.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
