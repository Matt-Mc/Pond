const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixtures, book, saved, uid } = require('./qa-writing.cjs');

const ordinaryURL = new URL(process.env.POND_PREVIEW_URL || 'http://localhost:8182');
assert.ok(['localhost', '127.0.0.1'].includes(ordinaryURL.hostname));
ordinaryURL.searchParams.delete('weekly-question');
const previewURL = new URL(ordinaryURL);
previewURL.searchParams.set('weekly-question', '1');

const sunday = new Date('2026-11-30T04:59:30Z');
const monday = new Date('2026-11-30T05:00:01Z');
const otherUser = '22222222-2222-4222-8222-222222222222';
const friend = '33333333-3333-4333-8333-333333333333';
const pond = { id: '44444444-4444-4444-8444-444444444444', name: 'Close Circle',
  recipient_ids: [friend], recipient_names: ['Jamie'] };
const draftText = 'A photograph I wanted to show you.';

async function openBrowserPage(context, url) {
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/^https?:/.test(request.url())) requests.push(request.method() + ' ' + request.url());
  });
  page.setDefaultTimeout(15000);
  await page.clock.setFixedTime(sunday);
  await page.goto(url);
  try {
    await page.getByText('A quiet moment 0', { exact: true }).waitFor();
  } catch (error) {
    console.error('Preview startup requests:', requests, 'runtime errors:', errors);
    throw error;
  }
  assert.equal(await page.evaluate(() => innerWidth), 390);
  await page.waitForLoadState('networkidle');
  return { page, requests, errors };
}

const editorFor = page => page.getByRole('textbox', { name: 'Your post', exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const panelFor = page => page.getByTestId('weekly-question');

async function measure(page, requests, label, action) {
  const offset = requests.length;
  await action();
  await page.waitForTimeout(600);
  const observed = requests.slice(offset);
  console.log(label + ' HTTP requests (' + observed.length + '): ' + JSON.stringify(observed));
  return observed;
}

async function switchAccount(page, id) {
  await page.evaluate(id => {
    const key = 'sb-pond-preview-auth-token';
    const session = JSON.parse(localStorage.getItem(key));
    session.user.id = id;
    localStorage.setItem(key, JSON.stringify(session));
  }, id);
  await page.reload();
}

async function run() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 },
      timezoneId: 'America/Toronto', isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const otherOrigins = [];
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === ordinaryURL.origin) return route.continue();
      otherOrigins.push(new URL(route.request().url()).origin);
      return route.abort();
    });
    const state = await fixtures(context, new Map(), { expiresAt: Math.floor(monday.getTime() / 1000) + 3600 });
    state.ponds = [pond];

    const standard = await openBrowserPage(context, ordinaryURL.href);
    const baseline = await measure(standard.page, standard.requests, 'Ordinary composer and More', async () => {
      await button(standard.page, 'Start a post').click();
      await editorFor(standard.page).waitFor();
      await button(standard.page, 'More').click();
      await button(standard.page, 'Format text').waitFor();
      assert.equal(await button(standard.page, 'Weekly question').count(), 0);
    });
    assert.deepEqual(standard.errors, []);
    await standard.page.close();

    const { page, requests, errors } = await openBrowserPage(context, previewURL.href);
    const editor = editorFor(page);
    const panel = panelFor(page);
    const questionButton = button(page, 'Weekly question');
    const enabled = await measure(page, requests, 'Opted-in composer, More and weekly question', async () => {
      await button(page, 'Start a post').click();
      await editor.waitFor();
      assert.equal(await questionButton.count(), 0);
      await button(page, 'More').click();
      assert.equal(await panel.count(), 0);
      await questionButton.click();
      await panel.waitFor();
    });
    assert.deepEqual(baseline, []);
    assert.deepEqual(enabled, baseline);
    const question = await panel.locator('[aria-live="polite"]').innerText();
    assert.equal((await editor.innerText()).trim(), '');
    assert.equal(await button(page, 'Post').isDisabled(), true);
    assert.deepEqual(state.writes, []);

    await questionButton.click();
    await editor.fill(draftText);
    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Add photos').click();
    await (await chooser).setFiles('assets/icon.png');
    await button(page, 'Remove photo 1').waitFor();
    await button(page, 'Share with All friends').click();
    await page.getByRole('button', { name: /Close Circle/ }).click();
    await button(page, 'Share with Close Circle').waitFor();
    await saved(page);
    const before = await book(page);
    const draft = before.drafts.find(item => item.id === before.activeId);
    assert.match(draft.imageUris[0], /^data:image\/jpeg;base64,/);
    assert.deepEqual(draft.audience, { pondId: pond.id, recipientIds: [friend] });

    await button(page, 'More').click();
    const reopening = await measure(page, requests, 'Open weekly question with an existing photo draft', async () => {
      await questionButton.click();
      await panel.getByText(question, { exact: true }).waitFor();
    });
    assert.deepEqual(reopening, []);
    assert.deepEqual(await book(page), before);
    await button(page, 'Remove photo 1').waitFor();
    await button(page, 'Share with Close Circle').waitFor();
    const dismissal = await measure(page, requests, 'Dismiss weekly question', async () => {
      await button(page, 'Dismiss for this week').click();
      await questionButton.waitFor({ state: 'hidden' });
    });
    assert.deepEqual(dismissal, []);
    assert.deepEqual(await book(page), before);
    assert.deepEqual(state.writes, []);
    assert.equal(requests.filter(request => request.includes('/storage/v1/object/post-images/')).length, 0);
    await page.reload();
    await button(page, 'Remove photo 1').waitFor();
    assert.equal(await editor.innerText(), draftText);
    await button(page, 'More').click();
    await button(page, 'Format text').waitFor();
    assert.equal(await questionButton.count(), 0);

    await switchAccount(page, otherUser);
    await button(page, 'Start a post').click();
    await button(page, 'More').click();
    await questionButton.click();
    await panel.getByText(question, { exact: true }).waitFor();
    assert.equal((await editor.innerText()).trim(), '');
    await switchAccount(page, uid);
    await button(page, 'Remove photo 1').waitFor();
    await button(page, 'More').click();
    await button(page, 'Format text').waitFor();
    assert.equal(await questionButton.count(), 0);

    await page.clock.setFixedTime(monday);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await questionButton.click();
    await panel.waitFor();
    const nextQuestion = await panel.locator('[aria-live="polite"]').innerText();
    assert.notEqual(nextQuestion, question);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await button(page, 'Add to draft').click();
    await panel.waitFor({ state: 'hidden' });
    await editor.getByText(nextQuestion, { exact: true }).waitFor();
    await saved(page);
    const after = await book(page);
    const updatedDraft = after.drafts.find(item => item.id === after.activeId);
    assert.equal(updatedDraft.id, draft.id);
    assert.equal(updatedDraft.content, draftText + '\n\n' + nextQuestion);
    assert.deepEqual(updatedDraft.imageUris, draft.imageUris);
    assert.deepEqual(updatedDraft.audience, draft.audience);
    assert.deepEqual(state.writes, []);
    assert.equal(requests.filter(request => request.includes('/storage/v1/object/post-images/')).length, 0);

    await button(page, 'Post to Close Circle').click();
    await page.getByText('Your moment is in the pond.', { exact: true }).waitFor();
    assert.equal(state.writes.length, 1);
    const [write] = state.writes;
    assert.equal(write.user_id, uid);
    assert.equal(write.content, updatedDraft.content);
    assert.equal(write.pond_id, pond.id);
    assert.deepEqual(write.recipient_ids, [friend]);
    assert.equal(write.image_url.length, 1);
    const uploads = requests.filter(request => request.startsWith('POST ') && request.includes('/storage/v1/object/post-images/'));
    assert.equal(uploads.length, 1);
    assert.ok(uploads[0].endsWith('/' + write.image_url[0]));
    assert.deepEqual(errors, [], 'browser runtime errors');
    assert.deepEqual(otherOrigins, [], 'unmocked requests outside the local fixture');
    console.log('PASS: 390px Toronto mobile web, preview opt-in, no extra HTTP requests, draft/photo/audience unchanged by opening or dismissal, same-week reload, account switch, local Monday rollover, append, and one manual publish with its selected audience and photo.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
