const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { fixtures, book, saved, uid } = require('./qa-writing.cjs');

const ordinaryURL = new URL(process.env.POND_PREVIEW_URL || 'http://localhost:8182');
assert.ok(['localhost', '127.0.0.1'].includes(ordinaryURL.hostname));
ordinaryURL.searchParams.delete('weekly-question');
const previewURL = new URL(ordinaryURL);
previewURL.searchParams.set('weekly-question', '1');
const evidence = process.env.POND_WEEKLY_QUESTION_EVIDENCE || '.expo/qa-weekly-question';

const sunday = new Date('2026-11-30T04:58:00Z');
const monday = new Date('2026-11-30T05:00:01Z');
const sundayQuestion = 'What’s one thing I’d have missed this week if I hadn’t asked?';
const mondayQuestion = 'What made an ordinary day better this week?';
const otherUser = '22222222-2222-4222-8222-222222222222';
const friend = '33333333-3333-4333-8333-333333333333';
const pond = { id: '44444444-4444-4444-8444-444444444444', name: 'Close Circle',
  recipient_ids: [friend], recipient_names: ['Jamie'] };
const typedText = 'A photograph I wanted to show you.';
const pastedText = 'I finally finished the shelf in our kitchen.';

const editorFor = page => page.getByRole('textbox', { name: 'Your post', exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const hintFor = page => page.locator('.pond-editor[aria-hidden="true"], [data-weekly-placeholder] .pond-weekly-placeholder-node');

async function openBrowserPage(context, url) {
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/^https?:/.test(request.url())) requests.push(request.method() + ' ' + request.url());
  });
  page.setDefaultTimeout(15000);
  await page.clock.install({ time: sunday });
  await page.goto(url);
  try {
    await page.getByText('A quiet moment 0', { exact: true }).waitFor();
  } catch (error) {
    console.error('Preview startup requests:', requests, 'runtime errors:', errors);
    throw error;
  }
  assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, visualViewport.scale]), [390, 844, 1]);
  await page.waitForLoadState('networkidle');
  return { page, requests, errors };
}

async function measureOpening(page, requests, label) {
  const offset = requests.length;
  await button(page, 'Start a post').click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Your post');
  await page.waitForTimeout(600);
  await page.waitForLoadState('networkidle');
  const observed = requests.slice(offset);
  console.log(label, 'opening HTTP requests', observed.length, JSON.stringify(observed));
  return observed;
}

async function verifyEmpty(page, question) {
  await hintFor(page).waitFor();
  const editor = editorFor(page);
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Your post');
  assert.equal(await editor.getAttribute('aria-placeholder'), question);
  assert.equal((await editor.innerText()).trim(), '');
}

async function capture(page, file) {
  await page.getByTestId('writing-space').evaluate(composer => composer.scrollIntoView({ block: 'center' }));
  await page.evaluate(() => document.fonts.ready);
  for (const control of [editorFor(page), button(page, 'Add photos'), button(page, 'More'), button(page, 'Post')]) {
    const box = await control.boundingBox();
    assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
  }
  const png = await page.screenshot({ path: path.join(evidence, file), scale: 'css', caret: 'initial', animations: 'disabled' });
  console.log('Saved 390 x 844 screenshot', file);
  return png;
}

async function placeholderInk(page, screenshot) {
  const hidden = await page.addStyleTag({ content: '.pond-editor { --pond-subtext: 0 0 0 / 0 !important; }' });
  const withoutHint = await page.screenshot({ scale: 'css', caret: 'initial' });
  await hidden.evaluate(style => style.remove());
  return page.evaluate(async ([shown, hidden]) => {
    const pixels = async png => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + png;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const [visiblePixels, hiddenPixels] = await Promise.all([pixels(shown), pixels(hidden)]);
    let count = 0;
    for (let i = 0; i < visiblePixels.length; i += 4) {
      if (visiblePixels[i] + 25 < hiddenPixels[i]) count++;
    }
    return count;
  }, [screenshot.toString('base64'), withoutHint.toString('base64')]);
}

async function clear(editor) {
  await editor.press('Control+a');
  await editor.press('Backspace');
}

async function addPhoto(page) {
  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Add photos').click();
  await (await chooser).setFiles('assets/icon.png');
  await button(page, 'Remove photo 1').waitFor();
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

const activeDraft = draftBook => draftBook.drafts.find(item => item.id === draftBook.activeId);

async function run() {
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 },
      timezoneId: 'America/Toronto', isMobile: true, hasTouch: true, reducedMotion: 'reduce',
      permissions: ['clipboard-read', 'clipboard-write'], serviceWorkers: 'block' });
    const otherOrigins = [];
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === ordinaryURL.origin) return route.continue();
      otherOrigins.push(new URL(route.request().url()).origin);
      return route.abort();
    });
    const state = await fixtures(context, new Map(), { expiresAt: Math.floor(monday.getTime() / 1000) + 3600 });
    state.ponds = [pond];
    console.log('Chromium', browser.version(), 'mobile viewport 390 x 844 at scale 1, America/Toronto');

    const standard = await openBrowserPage(context, ordinaryURL.href);
    const baseline = await measureOpening(standard.page, standard.requests, 'Ordinary');
    const defaultHint = await editorFor(standard.page).locator('p').evaluate(node => getComputedStyle(node, '::before').content);
    assert.equal(defaultHint, '"What’s on your mind?"');
    assert.equal(await button(standard.page, 'Post').isDisabled(), true);
    assert.deepEqual(standard.errors, []);
    await standard.page.close();

    const { page, requests, errors } = await openBrowserPage(context, previewURL.href);
    const editor = editorFor(page);
    const enabled = await measureOpening(page, requests, 'Weekly preview');
    assert.deepEqual(enabled, baseline);
    assert.deepEqual(baseline, []);
    await verifyEmpty(page, sundayQuestion);
    assert.equal(await book(page), null, 'opening writes no draft');
    assert.equal(await button(page, 'Post').isDisabled(), true);
    assert.deepEqual(state.writes, []);
    const emptyInk = await placeholderInk(page, await capture(page, 'empty-focused.png'));

    await button(page, 'More').click();
    await button(page, 'Format text').waitFor();
    for (const name of ['Weekly question', 'Add to draft', 'Dismiss for this week']) {
      assert.equal(await button(page, name).count(), 0);
    }
    await button(page, 'More').click();
    await editor.click();
    await page.evaluate(() => navigator.clipboard.writeText('Clipboard fixture'));
    await editor.press('Control+a');
    assert.ok(!(await page.evaluate(() => getSelection().toString())).includes(sundayQuestion));
    await editor.press('Control+c');
    assert.ok(!(await page.evaluate(() => navigator.clipboard.readText())).includes(sundayQuestion));

    await editor.pressSequentially(typedText);
    await hintFor(page).waitFor({ state: 'hidden' });
    assert.equal(await editor.innerText(), typedText);
    assert.equal(await button(page, 'Post').isEnabled(), true);
    await saved(page);
    assert.equal(activeDraft(await book(page)).content, typedText);
    await capture(page, 'typed.png');

    await clear(editor);
    await verifyEmpty(page, sundayQuestion);
    assert.equal(await button(page, 'Post').isDisabled(), true);
    await button(page, 'More').click();
    await button(page, 'Format text').click();
    for (const name of ['Bold', 'Quote', 'Bullet list']) {
      const format = button(page, name);
      await format.click();
      await verifyEmpty(page, sundayQuestion);
      assert.equal(await button(page, 'Post').isDisabled(), true);
      if (name === 'Quote') {
        const quoteInk = await placeholderInk(page, await capture(page, 'quote-active.png'));
        console.log('Weekly question ink pixels, plain:', emptyInk, 'quote:', quoteInk);
        assert.ok(emptyInk > 0 && quoteInk >= emptyInk * 0.9, 'Empty Quote must paint the full weekly question');
        const quote = editor.locator('blockquote');
        await quote.tap({ position: { x: 30, y: 16 } });
        await page.keyboard.type('Quoted text');
        await hintFor(page).waitFor({ state: 'hidden' });
        assert.equal((await quote.innerText()).trim(), 'Quoted text');
        await saved(page);
        assert.equal(activeDraft(await book(page)).content.trim(), '> Quoted text');
        await editor.press('Home');
        await editor.press('Shift+End');
        await editor.press('Backspace');
        await verifyEmpty(page, sundayQuestion);
        assert.equal(await format.getAttribute('aria-pressed'), 'true');
      }
      await format.click();
      await verifyEmpty(page, sundayQuestion);
    }
    assert.equal(activeDraft(await book(page)).content, '');
    assert.deepEqual(state.writes, []);
    console.log('PASS focused hint, no menu or clipboard text, typed text, clearing, and empty Bold/Quote/Bullet list.');

    await button(page, 'Close composer').click();
    await button(page, 'Start a post').click();
    await verifyEmpty(page, sundayQuestion);
    await page.evaluate(text => navigator.clipboard.writeText(text), pastedText);
    await editor.press('Control+v');
    await hintFor(page).waitFor({ state: 'hidden' });
    assert.equal(await editor.innerText(), pastedText);
    await addPhoto(page);
    await button(page, 'Share with All friends').click();
    await page.getByRole('button', { name: /Close Circle/ }).click();
    await button(page, 'Share with Close Circle').waitFor();
    await saved(page);
    const before = await book(page);
    const draft = activeDraft(before);
    assert.equal(draft.content, pastedText);
    assert.match(draft.imageUris[0], /^data:image\/jpeg;base64,/);
    assert.deepEqual(draft.audience, { pondId: pond.id, recipientIds: [friend] });

    await page.reload();
    await button(page, 'Remove photo 1').waitFor();
    await button(page, 'Share with Close Circle').waitFor();
    assert.equal(await editor.innerText(), pastedText);
    assert.equal(await hintFor(page).count(), 0);
    assert.deepEqual(await book(page), before);

    await switchAccount(page, otherUser);
    await button(page, 'Start a post').click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Your post');
    await verifyEmpty(page, sundayQuestion);
    assert.equal(await book(page, otherUser), null);
    assert.equal(await button(page, 'Remove photo 1').count(), 0);
    await button(page, 'Share with All friends').waitFor();
    await switchAccount(page, uid);
    await button(page, 'Remove photo 1').waitFor();
    await button(page, 'Share with Close Circle').waitFor();
    assert.equal(await editor.innerText(), pastedText);
    assert.deepEqual(await book(page), before);
    console.log('PASS actual clipboard paste, draft reload, account switch, restored photo and selected audience.');

    const remaining = monday.getTime() - await page.evaluate(() => Date.now());
    assert.ok(remaining > 0, 'clock starts before Monday');
    await page.clock.fastForward(remaining);
    await page.waitForFunction(question => document.querySelector('[role="textbox"][aria-label="Your post"]')?.getAttribute('aria-placeholder') === question, mondayQuestion);
    assert.equal(await hintFor(page).count(), 0);
    assert.equal(await editor.innerText(), pastedText);
    assert.deepEqual(await book(page), before);
    assert.deepEqual(state.writes, [], 'authored draft has not been published');
    assert.equal(requests.filter(request => request.includes('/storage/v1/object/post-images/')).length, 0);

    await button(page, 'Post to Close Circle').click();
    await button(page, 'Start a post').waitFor();
    assert.equal(state.writes.length, 1);
    const [write] = state.writes;
    assert.equal(write.user_id, uid);
    assert.equal(write.content, pastedText);
    assert.equal(write.pond_id, pond.id);
    assert.deepEqual(write.recipient_ids, [friend]);
    assert.equal(write.image_url.length, 1);

    await button(page, 'Start a post').click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Your post');
    await verifyEmpty(page, mondayQuestion);
    assert.equal(await button(page, 'Post').isDisabled(), true);
    await addPhoto(page);
    await saved(page);
    assert.equal(activeDraft(await book(page)).content, '');
    assert.equal(await button(page, 'Post').isEnabled(), true);
    assert.equal(state.writes.length, 1);
    await button(page, 'Post').click();
    await button(page, 'Start a post').waitFor();
    assert.equal(state.writes.length, 2);
    const photoOnly = state.writes[1];
    assert.equal(photoOnly.user_id, uid);
    assert.equal(photoOnly.content, '');
    assert.equal(photoOnly.image_url.length, 1);
    const uploads = requests.filter(request => request.startsWith('POST ') && request.includes('/storage/v1/object/post-images/'));
    assert.equal(uploads.length, 2);
    assert.ok(uploads[0].endsWith('/' + write.image_url[0]));
    assert.ok(uploads[1].endsWith('/' + photoOnly.image_url[0]));
    assert.deepEqual(errors, [], 'browser runtime errors');
    assert.deepEqual(otherOrigins, [], 'unmocked requests outside the local fixture');
    console.log('PASS timer-driven Toronto Monday rotation, authored-only selected-audience publish, and empty text on photo-only publish.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
