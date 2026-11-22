const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { fixtures } = require('./qa-writing.cjs');

const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(url).hostname));

async function checkHop(browser, atmosphere, reducedMotion) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion, serviceWorkers: 'block' });
  try {
    await fixtures(context);
    await context.addInitScript(atmosphere => {
      localStorage.setItem('pond.appearance.v1', JSON.stringify({ lighting: 'day', atmosphere }));
    }, atmosphere);
    const page = await context.newPage();
    await page.goto(url);
    const button = name => page.getByRole('button', { name, exact: true });
    await button('Take a quick tour of Pond').click();
    await button('Get started').click();
    await page.getByTestId('tour-frog').waitFor();
    const positions = page.evaluate(() => new Promise(resolve => {
      const frog = document.querySelector('[data-testid="tour-frog"]');
      const samples = [];
      function sample() {
        if (!frog.isConnected) return resolve(samples);
        const transform = getComputedStyle(frog).transform;
        samples.push(transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42);
        requestAnimationFrame(sample);
      }
      sample();
    }));
    let requests = 0;
    await page.route('**/rest/v1/friendships*', route => {
      if (route.request().method() === 'POST' && ++requests === 1) {
        return route.fulfill({ status: 400, json: { message: 'Request unavailable' } });
      }
      return route.fallback();
    });
    await button('Add Frog').click();
    await page.getByText('Frog couldn’t accept just now. Try again or skip this step.').waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Meet Frog' }).count(), 1);
    await button('Add Frog').click();
    await page.getByText('Frog is now in your friends list.').waitFor();
    assert.equal(requests, 2);
    const peak = Math.abs(Math.min(...await positions));
    if (atmosphere === 'still' || reducedMotion === 'reduce') assert.equal(peak, 0);
    else if (atmosphere === 'gentle') assert.ok(peak > 8 && peak < 20, 'Gentle jump height: ' + peak);
    else assert.ok(peak > 30, 'Full jump height: ' + peak);
    console.log(atmosphere, reducedMotion, 'jump height', peak.toFixed(1));
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.POND_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    await checkHop(browser, 'full', 'no-preference');
    await checkHop(browser, 'gentle', 'no-preference');
    await checkHop(browser, 'full', 'reduce');
    await checkHop(browser, 'still', 'no-preference');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
