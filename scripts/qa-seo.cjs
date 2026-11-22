const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { name: title, description } = require('../app.json').expo.web;

const preview = new URL(process.env.POND_PREVIEW_URL || 'http://localhost:8082');
assert.ok(['localhost', '127.0.0.1'].includes(preview.hostname), 'Use a local production export');
const guide = '/slow-social-media.html';

async function verify() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.POND_CHROME || undefined,
  });
  try {
    const plain = await browser.newContext({ baseURL: preview.href, javaScriptEnabled: false });
    const page = await plain.newPage();
    await page.goto('/');
    assert.equal(await page.title(), title);
    assert.equal(await page.locator('meta[name="description"]').count(), 1);
    assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), description);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://pondsocial.ca/');
    assert.equal(await page.locator('h1').count(), 1);
    assert.ok(await page.getByText(description, { exact: true }).isVisible());
    await page.getByRole('link', { name: 'What is slow social media?' }).click();
    assert.equal(new URL(page.url()).pathname, guide);
    assert.ok(await page.getByRole('heading', { level: 1, name: 'What is slow social media?' }).isVisible());
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://pondsocial.ca' + guide);
    for (const path of ['/signup', '/login', '/invite/example', '/offline.html']) {
      await page.goto(path);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex', path);
    }
    const missing = await plain.request.get('/make-believe-page');
    assert.equal(missing.status(), 404);
    await page.goto('/sitemap.xml');
    assert.deepEqual(await page.locator('loc').allTextContents(), ['https://pondsocial.ca/', 'https://pondsocial.ca' + guide]);
    const robots = await plain.request.get('/robots.txt');
    assert.match(await robots.text(), /Sitemap: https:\/\/pondsocial\.ca\/sitemap\.xml/);
    await plain.close();

    const app = await browser.newContext({ baseURL: preview.href, viewport: { width: 390, height: 844 } });
    const live = await app.newPage();
    // Hold the first app script so the browser actually paints its pre-React state.
    const bundle = '**/_expo/static/js/web/*.js';
    let releaseBundle;
    const gate = new Promise(resolve => { releaseBundle = resolve; });
    await live.route(bundle, async route => { await gate; await route.continue(); });
    await live.goto('/', { waitUntil: 'commit' });
    const startup = live.getByRole('status', { name: 'Loading Pond' });
    try {
      await startup.waitFor();
      assert.ok(await live.locator('#pond-entry .pond-public').isHidden());
      assert.equal(await live.getByRole('link', { name: 'Create an account' }).count(), 0);
    } finally {
      releaseBundle();
    }
    await live.getByRole('button', { name: 'Mark caught up' }).waitFor();
    await live.locator('#pond-entry').waitFor({ state: 'detached' });
    await live.unroute(bundle);
    assert.equal(await live.title(), title);
    await live.evaluate(() => navigator.serviceWorker.ready);
    await live.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await app.setOffline(true);
    await live.getByRole('link', { name: 'What is slow social media?' }).click();
    assert.ok(await live.getByRole('heading', { name: 'What is slow social media?' }).isVisible());
    assert.ok(await live.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await live.getByRole('link', { name: 'Create a Pond account' }).click();
    await live.getByLabel('Confirm password').waitFor();
    assert.equal(await live.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
    await live.goto('/');
    await live.getByRole('button', { name: 'Mark caught up' }).waitFor();
    const failed = await browser.newPage({ baseURL: preview.href, serviceWorkers: 'block' });
    await failed.route(bundle, route => route.abort());
    await failed.goto('/');
    assert.ok(await failed.getByText(description, { exact: true }).isVisible());
    assert.ok(await failed.getByRole('link', { name: 'Create an account' }).isVisible());
    console.log('Passed startup handoff, failed-bundle fallback, crawler HTML, sitemap, and offline signup checks.');
  } finally {
    await browser.close();
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
