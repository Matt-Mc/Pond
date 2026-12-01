const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { installClock, installFixtures, launch, openAppearance, photoPost, setClock, url } = require('./fixtures/pond-visual.cjs');

const { getPondThemeState } = require('./load-theme.cjs');

const out = path.resolve(process.env.POND_VISUAL_OUT || '.expo/qa');
fs.mkdirSync(out, { recursive: true });
const noon = Date.parse('2026-06-21T12:00:00-04:00');
const morning = Date.parse('2026-06-21T05:45:00-04:00');
const zone = 'America/Toronto';
const key = 'pond.appearance.v1';
const group = page => page.getByRole('radiogroup', { name: 'Lighting', exact: true });
const radio = (page, name) => group(page).getByRole('radio', { name, exact: true });
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
const pageColour = page => page.locator('html').evaluate(html => getComputedStyle(html).backgroundColor);
const feedReady = page => page.getByText('Share a moment', { exact: true }).waitFor();
process.env.TZ = zone;
const expectedPageColour = (date, fixedSky) =>
  'rgb(' + getPondThemeState(new Date(date), fixedSky).palette.page.slice(1).match(/../g)
    .map(channel => parseInt(channel, 16)).join(', ') + ')';
const dusk = expectedPageColour(noon, 'dusk-violet');
const morningHaze = expectedPageColour(morning);
assert.notEqual(dusk, morningHaze, 'pinned Dusk Violet and automatic Morning Haze are visually distinct');
assert.notEqual(dusk, expectedPageColour(noon), 'pinned Dusk Violet and automatic High Noon are visually distinct');

async function watchFirstTheme(context) {
  await context.addInitScript(() => {
    const watch = new MutationObserver(() => {
      const canvas = document.querySelector('#root > div');
      if (canvas && getComputedStyle(canvas).backgroundColor !== 'rgba(0, 0, 0, 0)') {
        window.firstThemedCanvas = getComputedStyle(canvas).backgroundColor;
        watch.disconnect();
      }
    });
    watch.observe(document, { childList: true, subtree: true });
  });
}

async function legacyFirstPaint(browser) {
  const cases = [
    ['dawn', 'First Light', 'first-light', 'full'],
    ['day', 'High Noon', 'high-noon', 'full'],
    ['dusk', 'Sunset Fire', 'sunset-fire', 'full'],
    ['night', 'Midnight', 'midnight', 'still'],
  ];
  assert.equal(new Set(cases.map(([, , id]) => expectedPageColour(noon, id))).size, cases.length,
    'legacy options have distinct page colours, so the first-paint check can catch stale lighting');
  for (const [legacy, name, id, atmosphere] of cases) {
    const colour = expectedPageColour(noon, id);
    const context = await browser.newContext({ serviceWorkers: 'block', timezoneId: zone });
    try {
      await installClock(context, noon);
      const raw = JSON.stringify({ lighting: legacy, atmosphere });
      await installFixtures(context, true, { appearance: raw });
      await watchFirstTheme(context);
      let finish;
      const hold = new Promise(resolve => { finish = resolve; });
      const sent = context.route('**/_expo/static/js/**', async route => {
        await hold;
        await route.continue();
      });
      await sent;
      const page = await context.newPage();
      try {
        await page.goto(url, { waitUntil: 'commit' });
        const wordmark = page.getByRole('status', { name: 'Loading Pond' });
        await wordmark.waitFor();
        const shell = page.locator('#pond-entry');
        assert.equal(await shell.evaluate(element => getComputedStyle(element).backgroundColor), colour);
        assert.equal(await pageColour(page), colour);
        assert.equal(await page.locator('#root').evaluate(root => root.childElementCount), 0);
        await page.screenshot({ path: path.join(out, 'startup-' + legacy + '.png') });
      } finally {
        finish();
      }
      await feedReady(page);
      assert.equal(await page.evaluate(() => window.firstThemedCanvas), colour);
      assert.equal(await pageColour(page), colour);
      await openAppearance(page);
      assert.equal(await radio(page, name).isChecked(), true);
      if (atmosphere === 'still') {
        await page.waitForFunction(() => document.documentElement.dataset.pondMotion === 'off');
        assert.equal(await page.getByRole('radio', { name: 'Still atmosphere' }).getAttribute('aria-checked'), 'true');
      }
      assert.deepEqual(await saved(page), { lighting: legacy, atmosphere });
      console.log('PASS legacy ' + legacy + ' → ' + name + ', paused startup, first React canvas and checked state ' + colour + ' / ' + atmosphere);
    } finally {
      await context.close();
    }
  }
}

async function responsiveNames(page) {
  const grid = group(page);
  for (const [width, zoom, expectedColumns] of [[390, 1, 2], [320, 1], [390, 2, 1]]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(zoom => { document.body.style.zoom = String(zoom); }, zoom);
    const columns = await grid.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length);
    if (expectedColumns) assert.equal(columns, expectedColumns, 'lighting columns at ' + width + 'px and ' + zoom * 100 + '% zoom');
    const geometry = await grid.getByRole('radio').evaluateAll(radios => radios.map(input => {
      const card = input.labels[0];
      const { left, right, top, bottom } = card.getBoundingClientRect();
      const ids = [input.getAttribute('aria-labelledby'), input.getAttribute('aria-describedby')].filter(Boolean);
      return ids.map(id => {
        const range = document.createRange();
        range.selectNodeContents(document.getElementById(id));
        const rects = [...range.getClientRects()];
        return rects.length > 0 && rects.every(rect => rect.left >= left && rect.right <= right + 1 &&
          rect.top >= top && rect.bottom <= bottom && rect.right <= innerWidth);
      });
    }));
    assert.equal(geometry.length, 11);
    assert.equal(geometry.flat().length, 12, 'eleven names and the automatic description');
    assert.ok(geometry.flat().every(Boolean), 'all names and the description fit at ' + width + 'px and ' + zoom * 100 + '% zoom');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (zoom === 2) {
      await radio(page, 'Follow the day').locator('xpath=ancestor::label').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(out, 'lighting-200-percent.png') });
    }
  }
  await page.evaluate(() => { document.body.style.zoom = '1'; });
}

async function checkedLighting(page, name) {
  const checked = radio(page, name);
  const checkmark = group(page).getByText('✓', { exact: true });
  assert.equal(await checked.isChecked(), true);
  assert.equal(await checkmark.count(), 1, 'the selected lighting option has one visible checkmark');
  assert.equal(await checkmark.isVisible(), true);
  assert.equal(await checkmark.evaluate(marker => marker.closest('label').control.checked), true);
}

async function automaticDescription(page, expected) {
  const description = group(page).getByText(expected, { exact: true });
  await description.waitFor();
  assert.equal(await description.getAttribute('aria-live'), 'polite');
  assert.equal(await radio(page, 'Follow the day').getAttribute('aria-describedby'), await description.getAttribute('id'));
}

async function pinAndReopen(browser) {
  const context = await browser.newContext({
    serviceWorkers: 'allow', timezoneId: zone, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  });
  try {
    await installClock(context, noon);
    const fixture = await installFixtures(context, true, { appearance: null, photo: true });
    await watchFirstTheme(context);
    const page = await context.newPage();
    await page.goto(url);
    await feedReady(page);
    await page.getByText(photoPost.content, { exact: true }).waitFor();
    await page.getByLabel('Post photo', { exact: true }).waitFor();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await openAppearance(page);
    await checkedLighting(page, 'Follow the day');
    await automaticDescription(page, 'High Noon, moving toward Afternoon Gold.');
    await responsiveNames(page);
    const mutationsBefore = fixture.mutations.length;
    const tree = await group(page).ariaSnapshot();
    fs.writeFileSync(path.join(out, 'lighting-accessibility-tree.txt'), tree);
    assert.match(tree, /radio "Follow the day" \[checked\]/);
    assert.equal((tree.match(/radio "/g) || []).length, 11);
    const following = radio(page, 'Follow the day');
    const currentSwatch = () => following.locator('xpath=ancestor::label').locator(':scope > span').first()
      .evaluate(element => getComputedStyle(element).backgroundImage);
    const noonSwatch = await currentSwatch();

    await following.focus();
    await page.keyboard.press('ArrowRight');
    await checkedLighting(page, 'Astronomical Dawn');
    assert.equal(await radio(page, 'Astronomical Dawn').evaluate(input => input === document.activeElement), true);
    await page.screenshot({ path: path.join(out, 'lighting-keyboard-focus.png') });

    await group(page).evaluate(element => {
      for (const id of ['golden-hour', 'midnight', 'sunset-fire']) {
        element.querySelector('input[value="' + id + '"]').click();
      }
    });
    assert.deepEqual(await saved(page), { lighting: 'sunset-fire', atmosphere: 'full' });
    await radio(page, 'Dusk Violet').tap();
    await checkedLighting(page, 'Dusk Violet');
    await automaticDescription(page, 'High Noon, moving toward Afternoon Gold.');
    await page.getByRole('radio', { name: 'Still atmosphere' }).tap();
    assert.deepEqual(await saved(page), { lighting: 'dusk-violet', atmosphere: 'still' });
    assert.equal(await pageColour(page), dusk);
    await page.waitForFunction(() => document.documentElement.dataset.pondMotion === 'off');

    await setClock(page, morning);
    await automaticDescription(page, 'Morning Haze, moving toward High Noon.');
    await checkedLighting(page, 'Dusk Violet');
    assert.notEqual(await currentSwatch(), noonSwatch);
    assert.match(await currentSwatch(), /rgb\(143, 184, 224\)/);
    assert.equal(await pageColour(page), dusk);
    assert.deepEqual(fixture.mutations.slice(mutationsBefore), [], 'appearance must stay device-local');
    await page.screenshot({ path: path.join(out, 'lighting-fixed-morning-preview.png') });
    await following.locator('xpath=ancestor::label').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, 'lighting-live-description-while-pinned.png') });

    await page.reload();
    await feedReady(page);
    assert.equal(await page.evaluate(() => window.firstThemedCanvas), dusk);
    await page.getByText(photoPost.content, { exact: true }).waitFor();
    await openAppearance(page);
    assert.equal(await radio(page, 'Dusk Violet').isChecked(), true);
    assert.equal(await page.getByRole('radio', { name: 'Still atmosphere' }).getAttribute('aria-checked'), 'true');
    console.log('PASS phone tap, keyboard arrow/focus, concise radio names, visible checkmarks, and readable settings at 320px and 200% zoom');
    console.log('PASS rapid taps, fixed reload, live automatic swatch and description while pinned, real fixture photo and zero preference writes');

    // Let the actual service worker handle the exported app. Decline any new fixture backend traffic.
    await context.route('https://pond-preview.supabase.co/**', route => route.abort('internetdisconnected'));
    await context.setOffline(true);
    const offline = await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(offline.fromServiceWorker(), true);
    await feedReady(page);
    assert.equal(await page.evaluate(() => window.firstThemedCanvas), dusk);
    assert.equal(await pageColour(page), dusk);
    await page.screenshot({ path: path.join(out, 'offline-fixed.png') });
    await openAppearance(page);
    assert.equal(await radio(page, 'Dusk Violet').isChecked(), true);
    await radio(page, 'Follow the day').tap();
    await checkedLighting(page, 'Follow the day');
    await automaticDescription(page, 'Morning Haze, moving toward High Noon.');
    assert.equal(await pageColour(page), morningHaze);
    assert.deepEqual(await saved(page), { lighting: 'automatic', atmosphere: 'still' });
    await page.getByRole('radio', { name: 'Full atmosphere' }).tap();
    await page.waitForFunction(() => document.documentElement.dataset.pondMotion === 'on');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.documentElement.dataset.pondMotion === 'off');
    console.log('PASS real service-worker offline app reload with fixed first canvas, switch to morning and system-motion override');
  } finally {
    await context.close();
  }
}

async function invalidAndBlocked(browser) {
  for (const mode of ['invalid', 'read and write blocked']) {
    const context = await browser.newContext({ serviceWorkers: 'block', timezoneId: zone });
    try {
      await installClock(context, morning);
      await installFixtures(context, true, { appearance: mode === 'invalid' ? '{' : null });
      if (mode !== 'invalid') await context.addInitScript(key => {
        for (const method of ['getItem', 'setItem']) {
          const original = Storage.prototype[method];
          Storage.prototype[method] = function (name, ...args) {
            if (name === key) {
              throw new DOMException('Storage blocked for QA', 'SecurityError');
            }
            return original.call(this, name, ...args);
          };
        }
      }, key);
      const page = await context.newPage();
      await page.goto(url);
      await feedReady(page);
      assert.equal(await pageColour(page), morningHaze);
      await openAppearance(page);
      assert.equal(await radio(page, 'Follow the day').isChecked(), true);
      if (mode !== 'invalid') await page.getByRole('alert').getByText('Appearance could not be restored on this device.').waitFor();
      await radio(page, 'Dusk Violet').click();
      assert.equal(await pageColour(page), dusk);
      if (mode !== 'invalid') await page.getByRole('alert').getByText('Your appearance changed, but could not be saved on this device.').waitFor();
      else assert.deepEqual(await saved(page), { lighting: 'dusk-violet', atmosphere: 'full' });
      console.log('PASS ' + mode + ' storage falls back to the morning and allows a new visit choice');
    } finally {
      await context.close();
    }
  }
}

(async () => {
  const browser = await launch();
  try {
    await legacyFirstPaint(browser);
    await pinAndReopen(browser);
    await invalidAndBlocked(browser);
    console.log('PASS sky preferences on Chromium desktop and emulated phone. Accessibility tree and keyboard tested.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
