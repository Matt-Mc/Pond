const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
const out = path.resolve('.expo/qa-writing'); fs.mkdirSync(out, { recursive: true });
const uid = '11111111-1111-4111-8111-111111111111', friendId = '22222222-2222-4222-8222-222222222222';
const stamp = new Date().toISOString();
const user = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'alex@example.test', created_at: stamp, app_metadata: { provider: 'email' }, user_metadata: { display_name: 'Alex Reed' }, factors: [] };
const profile = { id: uid, display_name: 'Alex Reed', bio: '', avatar_url: null, created_at: stamp, updated_at: stamp };
const posts = Array.from({ length: 14 }, (_, i) => ({ id: 'post-' + i, user_id: friendId, content: 'A quiet moment ' + i,
  image_url: [], created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString(), updated_at: stamp,
  profile_id: friendId, profile_display_name: 'Jamie Park', profile_avatar_url: null, profile_bio: '', profile_created_at: stamp, profile_updated_at: stamp }));

async function fixtures(context, checkpoints = new Map(), { expiresAt } = {}) {
  const state = { failPost: false, dailyCount: 0, writes: [], offsets: [], friends: 0, legacySchema: false, legacyReads: 0, ponds: [] };
  await context.addInitScript(({ user, expiresAt }) => {
    if (!localStorage.getItem('pond.appearance.v1')) localStorage.setItem('pond.appearance.v1', JSON.stringify({ lighting: 'day', atmosphere: 'still' }));
    localStorage.setItem('pwa-install-dismissed', String(Date.now() + 86400000));
    if (!localStorage.getItem('sb-pond-preview-auth-token')) localStorage.setItem('sb-pond-preview-auth-token', JSON.stringify({ access_token: 'fixture', refresh_token: 'fixture', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt ?? Math.floor(Date.now() / 1000) + 3600, user }));
  }, { user, expiresAt });
  await context.route('https://pond-preview.supabase.co/**', async route => {
    const request = route.request(), u = new URL(request.url()), name = u.pathname.split('/').pop();
    let data = [], status = 200, headers = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (request.method() === 'HEAD') return route.fulfill({ status: 200, headers: { ...headers, 'content-range': `0-0/${name === 'posts' ? state.dailyCount : 0}` } });
    if (name === 'get_feed_page') { const { p_offset, p_limit } = request.postDataJSON(); state.offsets.push(p_offset); data = posts.slice(p_offset, p_offset + p_limit); }
    else if (name === 'posts' && state.legacySchema && u.searchParams.get('select')?.includes('event_title')) {
      state.legacyReads++; status = 400; data = { code: '42703', message: 'column posts.event_title does not exist' };
    }
    else if (name === 'profiles') data = profile;
    else if (name === 'personal_pond_choices') data = state.ponds;
    else if (name === 'user') data = user;
    else if (name === 'count_user_friends') data = state.friends;
    else if (name === 'friendships' && request.method() === 'POST') {
      const pair = request.postDataJSON();
      assert.equal(pair.requester_id, uid);
      assert.ok([pair.user_id_1, pair.user_id_2].includes('ad792795-cb5f-4fc9-8244-45d379db32f6'));
      state.friends = 1;
    }
    else if (name === 'sync_catchup') {
      const { p_user_id, p_through } = request.postDataJSON();
      if (state.failSync) { status = 400; data = { message: 'Fixture sync unavailable' }; }
      else {
        if (p_through && (!checkpoints.has(p_user_id) || Date.parse(p_through) > Date.parse(checkpoints.get(p_user_id)))) checkpoints.set(p_user_id, p_through);
        data = checkpoints.get(p_user_id) || null;
      }
    }
    else if (name === 'posts' && request.method() === 'POST') {
      state.writes.push(request.postDataJSON());
      if (state.failPost) { status = 503; data = { message: 'Fixture offline' }; }
      else { data = { id: 'published-' + state.writes.length }; state.dailyCount++; }
    } else if (name === 'profile_settings') data = { show_own_posts_in_feed: true, show_email: false, notifications_enabled: true, notify_comments: true, notify_friend_requests: true };
    else if (name === 'invite_codes') data = { id: 'invite', code: 'TESTPOND', user_id: uid, uses_count: 0, is_active: true, created_at: stamp };
    else if (name === 'admin_users') data = null;
    else if (u.pathname.startsWith('/storage/v1/object/post-images/') && request.method() === 'POST') {
      data = { Id: 'fixture-image', Key: 'post-images/' + u.pathname.split('/').slice(-2).join('/') };
    }
    const single = request.headers().accept?.includes('vnd.pgrst.object');
    if (single && Array.isArray(data)) data = data[0] || null;
    await route.fulfill({ status, headers, body: JSON.stringify(data) });
  });
  await context.routeWebSocket('wss://pond-preview.supabase.co/**', () => {});
  return state;
}

async function saved(page) { await page.getByText('Saved on this device', { exact: true }).waitFor(); }
async function book(page, id = uid) {
  return page.evaluate(id => new Promise((resolve, reject) => {
    const open = indexedDB.open('pond-writing', 1);
    open.onsuccess = () => { const req = open.result.transaction('drafts').objectStore('drafts').get('pond.drafts.v1:' + id); req.onsuccess = () => resolve(req.result ? JSON.parse(req.result) : null); req.onerror = reject; };
    open.onerror = reject;
  }), id);
}

async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const checkpoints = new Map();
  const state = await fixtures(context, checkpoints), page = await context.newPage(), errors = [];
  const legacy = '2020-01-01T00:00:00Z';
  await context.addInitScript(({ uid, legacy }) => {
    if (!sessionStorage.getItem('fixture-legacy-seeded')) {
      localStorage.setItem('pond.catchup.v1:' + uid, legacy);
      sessionStorage.setItem('fixture-legacy-seeded', '1');
    }
  }, { uid, legacy });
  state.legacySchema = true;
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(20000);
  await page.goto(url);
  await page.getByRole('button', { name: 'Start a post', exact: true }).waitFor({ timeout: 90000 });
  await page.getByText('A quiet moment 0', { exact: true }).waitFor();
  assert.equal(checkpoints.get(uid), legacy);
  assert.ok(state.legacyReads > 0, 'feed exercised the database without event columns');
  assert.equal(await page.getByRole('textbox', { name: 'Your post', exact: true }).count(), 0);
  assert.ok((await page.getByTestId('writing-space').boundingBox()).height < 110);
  await page.screenshot({ path: path.join(out, 'compact-composer-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok((await page.getByTestId('writing-space').boundingBox()).height < 110);
  await page.screenshot({ path: path.join(out, 'compact-composer-mobile.png') });
  await page.getByRole('button', { name: 'Start a post', exact: true }).click();
  await page.getByRole('textbox', { name: 'Your post', exact: true }).waitFor();
  assert.equal(await page.getByRole('group', { name: 'Text formatting' }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Plan an event' }).count(), 0);
  await page.getByTestId('writing-space').screenshot({ path: path.join(out, 'simple-composer-mobile.png') });
  await page.getByRole('button', { name: 'Close composer', exact: true }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Your post', exact: true }).count(), 0);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.getByTestId('welcome-card').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Add Frog', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Take a quick tour of Pond' }).click();
  await page.getByText('Step 1 of 4').waitFor();
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  await page.getByRole('button', { name: 'Add Frog', exact: true }).click();
  await page.getByText('Frog is now in your friends list.').waitFor();
  const editor = page.getByRole('textbox', { name: 'Your post', exact: true });
  await page.getByTestId('writing-space').screenshot({ path: path.join(out, 'simple-composer-desktop.png') });
  await editor.fill('A small moment worth keeping.');
  await editor.press('Control+a');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Format text', exact: true }).click();
  await page.getByRole('button', { name: 'Bold', exact: true }).click();
  assert.equal(await editor.locator('strong').innerText(), 'A small moment worth keeping.');
  await saved(page);
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.getByTestId('post-preview').getByText('A small moment worth keeping.', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(out, 'preview-desktop.png') });
  await page.reload();
  await page.getByRole('button', { name: 'Continue your Pond tour' }).click();
  await editor.waitFor();
  assert.equal(await editor.locator('strong').innerText(), 'A small moment worth keeping.');
  await page.getByText('Step 3 of 4').waitFor();
  await page.getByRole('button', { name: 'Save for later', exact: true }).click();
  await page.getByRole('button', { name: 'Start a post', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Your post"]')?.textContent === '');
  await editor.fill('A second thought'); await saved(page);
  let snapshot = await book(page); assert.equal(snapshot.drafts.filter(d => d.content).length, 2);
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Drafts (2)', exact: true }).click();
  await page.getByRole('button', { name: /A small moment worth keeping/ }).click();
  await editor.locator('strong').waitFor();
  // A failed publish must leave the draft and its formatting untouched.
  state.failPost = true;
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await page.getByText('Your post could not be shared. Your writing is still here; try again when you’re ready.', { exact: true }).waitFor();
  assert.equal(await editor.locator('strong').count(), 1);
  state.failPost = false;
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await page.getByText('Your moment is in the pond.', { exact: true }).waitFor();
  await page.getByText('Step 4 of 4').waitFor();
  await page.getByRole('button', { name: 'Go to my feed' }).click();
  await page.getByTestId('welcome-card').waitFor({ state: 'hidden' });
  snapshot = await book(page);
  assert.equal(snapshot.drafts.filter(d => d.content).length, 1);
  assert.equal(snapshot.drafts.find(d => d.content).content, 'A second thought');
  assert.match(state.writes[1].content, /\*\*A small moment worth keeping\.\*\*/);
  // Save a real photo into the browser draft store and restore it on reload.
  await page.getByRole('button', { name: 'Start a post', exact: true }).click();
  await editor.fill('A photograph for later');
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add photos', exact: true }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(path.resolve('assets/icon.png'));
  await page.getByRole('button', { name: 'Remove photo 1' }).waitFor(); await saved(page);
  snapshot = await book(page); assert.match(snapshot.drafts.find(d => d.id === snapshot.activeId).imageUris[0], /^data:image\/jpeg;base64,/);
  await page.reload(); await page.getByRole('button', { name: 'Remove photo 1' }).waitFor();
  await page.screenshot({ path: path.join(out, 'composer-desktop.png') });
  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page overflow ' + width);
    const box = await page.getByTestId('writing-space').boundingBox();
    assert.ok(box.width <= width, 'composer overflow ' + width);
    await page.screenshot({ path: path.join(out, 'composer-' + width + '.png') });
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.getByTestId('feed-timeline').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.getByText(posts[13].content, { exact: true }).waitFor();
  const dayLabels = await page.evaluate(timestamps => [...new Set(timestamps.map(timestamp =>
    new Date(timestamp).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  ))], posts.map(post => post.created_at));
  for (const label of dayLabels) assert.equal(await page.getByRole('heading', { name: label, exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Mark caught up', exact: true }).click();
  await page.getByText('You’re all caught up.', { exact: true }).waitFor();
  assert.equal(checkpoints.get(uid), posts[0].created_at);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await fixtures(phone, checkpoints);
  const phonePage = await phone.newPage();
  await phonePage.goto(url);
  await phonePage.getByText('You’re all caught up.', { exact: true }).waitFor();
  await phone.close();
  await page.reload(); await page.getByText('You’re all caught up.', { exact: true }).waitFor();
  assert.equal(await page.getByText('A quiet moment 0', { exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Browse older moments', exact: true }).click();
  await page.getByText('A quiet moment 0', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'New for you', exact: true }).click();
  await page.screenshot({ path: path.join(out, 'caught-up.png') });
  // The next arrival is new, with the older-history boundary respected.
  posts.unshift({ ...posts[0], id: 'new-arrival', content: 'A new hello', created_at: new Date().toISOString() });
  await page.reload(); await page.getByText('A new hello', { exact: true }).waitFor();
  assert.equal(await page.getByText('A quiet moment 0', { exact: true }).count(), 0);
  state.failSync = true;
  await page.getByRole('button', { name: 'Mark caught up', exact: true }).click();
  await page.getByText('Your reading progress couldn’t sync.').waitFor();
  assert.equal(checkpoints.get(uid), posts[1].created_at);
  state.failSync = false;
  await page.reload(); await page.getByText('You’re all caught up.', { exact: true }).waitFor();
  assert.equal(checkpoints.get(uid), posts[0].created_at);
  // Night lighting and a full daily allowance keep drafts usable.
  state.dailyCount = 5;
  await page.evaluate(() => localStorage.setItem('pond.appearance.v1', JSON.stringify({ lighting: 'night', atmosphere: 'still' })));
  await page.reload(); await editor.waitFor();
  await page.getByText('Five moments shared today. Keep writing; your draft will be here tomorrow.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Post', exact: true }).isDisabled(), true);
  await editor.fill('Still writing after five posts'); await saved(page);
  await page.screenshot({ path: path.join(out, 'composer-night.png') });
  // Another account on the same browser must not see this account's drafts.
  await page.evaluate(id => { const key = 'sb-pond-preview-auth-token'; const session = JSON.parse(localStorage.getItem(key)); session.user.id = id; localStorage.setItem(key, JSON.stringify(session)); }, friendId);
  await page.reload(); await page.getByRole('button', { name: 'Start a post', exact: true }).click(); await editor.waitFor();
  assert.equal((await editor.innerText()).trim(), '');
  assert.ok((await book(page, uid)).drafts.some(d => d.content === 'Still writing after five posts'));
  assert.deepEqual(errors, [], 'browser runtime errors');
  console.log('PASS: onboarding, rich formatting, preview, multiple drafts, photo persistence, failed/successful publish, responsive layouts, catch-up, new arrivals, daily limit, night mode, account isolation. Screenshots: ' + out);
  await browser.close();
}
if (require.main === module) run().catch(error => { console.error(error); process.exit(1); });
module.exports = { fixtures, book, saved, uid };
