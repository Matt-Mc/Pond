const assert = require('node:assert/strict'), path = require('node:path');
const { chromium } = require('playwright');
const { fixtures, book, saved, uid } = require('./qa-writing.cjs');
const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 1100 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await fixtures(context);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.getByRole('button', { name: 'Start a post', exact: true }).click({ timeout: 90000 });
  const editor = page.getByRole('textbox', { name: 'Your post', exact: true });
  await editor.waitFor({ timeout: 90000 });
  await page.screenshot({ path: path.resolve('.expo/qa-writing/onboarding-desktop.png') });
  await page.setViewportSize({ width: 390, height: 1100 });
  await page.screenshot({ path: path.resolve('.expo/qa-writing/onboarding-mobile.png') });
  await page.getByRole('button', { name: 'Dismiss getting started' }).click();
  await page.setViewportSize({ width: 1280, height: 1100 });

  // Nested formatting, links, lists and a heading round-trip through the actual writer and reader.
  await editor.fill('Small things, lately');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Format text', exact: true }).click();
  await page.getByRole('button', { name: 'More formatting', exact: true }).click();
  await page.getByRole('button', { name: 'Heading', exact: true }).click();
  await editor.locator('h2').waitFor();
  await editor.press('Control+End'); await editor.press('Enter');
  await editor.pressSequentially('The long walk home, a good book, and a little more time outside.');
  await editor.press('Enter');
  await page.getByRole('button', { name: 'Bullet list', exact: true }).click();
  await editor.pressSequentially('Something to read');
  await editor.press('Enter'); await editor.pressSequentially('Someone to catch up with');
  assert.equal(await editor.locator('li').count(), 2);
  await editor.press('Enter'); await editor.press('Enter');
  await page.getByRole('button', { name: 'Quote', exact: true }).click();
  await editor.pressSequentially('There is no hurry.');
  await editor.press('Enter'); await editor.press('Enter');
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  await page.getByLabel('Link address', { exact: true }).fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Apply link', exact: true }).click();
  await page.getByText('Use a website address or an email link.', { exact: true }).waitFor();
  await page.getByLabel('Link address', { exact: true }).fill('https://example.com/a-walk');
  await page.getByRole('button', { name: 'Apply link', exact: true }).click();
  assert.equal(await editor.locator('a').getAttribute('href'), 'https://example.com/a-walk');
  await page.getByRole('button', { name: 'More formatting', exact: true }).click();
  await saved(page);
  await page.getByTestId('writing-space').screenshot({ path: path.resolve('.expo/qa-writing/rich-composer-desktop.png') });
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  const preview = page.getByTestId('post-preview');
  for (const text of ['Small things, lately', 'Something to read', 'Someone to catch up with', 'There is no hurry.']) await preview.getByText(text, { exact: true }).waitFor();
  await preview.screenshot({ path: path.resolve('.expo/qa-writing/rich-preview.png') });
  await page.reload(); await editor.locator('h2').waitFor();
  assert.equal(await editor.locator('li').count(), 2);
  await page.setViewportSize({ width: 360, height: 1100 });
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Format text', exact: true }).click();
  await page.getByTestId('writing-space').screenshot({ path: path.resolve('.expo/qa-writing/rich-composer-mobile.png') });
  const toolbar = page.getByRole('group', { name: 'Text formatting' });
  assert.ok(await toolbar.evaluate(el => el.scrollWidth <= el.clientWidth), 'toolbar overflows');
  for (const button of await toolbar.getByRole('button').all()) {
    const bounds = await button.boundingBox(); assert.ok(bounds.height >= 44 && bounds.width >= 44, 'small formatting target');
  }
  // An interrupted storage write keeps the live text and reports failure; retry recovers.
  await page.evaluate(() => {
    window.originalDraftPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'drafts') throw new DOMException('Fixture quota', 'QuotaExceededError');
      return window.originalDraftPut.apply(this, args);
    };
  });
  await editor.fill('Keep this even if storage is full.');
  await page.getByText('Draft not saved. Keep this window open and copy your writing before leaving.', { exact: true }).waitFor();
  assert.equal((await editor.innerText()).trim(), 'Keep this even if storage is full.');
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.originalDraftPut; });
  await page.getByRole('button', { name: 'Retry save', exact: true }).click(); await saved(page);
  const firstBook = await book(page);
  assert.match(firstBook.drafts.find(d => d.id === firstBook.activeId).content, /Keep this even if storage is full\./);
  // Two tabs must never silently overwrite each other's drafts.
  const second = await context.newPage(); await second.goto(url);
  const secondEditor = second.getByRole('textbox', { name: 'Your post', exact: true }); await secondEditor.waitFor();
  await editor.fill('The first tab has the newest thought.'); await saved(page);
  await secondEditor.fill('The second tab is still working from an older draft.');
  await second.getByText('Draft not saved. Keep this window open and copy your writing before leaving.', { exact: true }).waitFor();
  const newest = await book(page);
  assert.match(newest.drafts.find(d => d.id === newest.activeId).content, /The first tab has the newest thought\./);
  assert.deepEqual(errors, [], 'runtime errors');
  console.log('PASS: heading, nested lists, quote, safe links, preview/reload fidelity, 44px mobile controls, storage failure/retry, concurrent-tab protection.');
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
