const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { chromium } = require(process.env.POND_PLAYWRIGHT_PATH || 'playwright');
const { fixtures } = require('./qa-writing.cjs');

const preview = new URL(process.env.POND_PREVIEW_URL || 'http://127.0.0.1:8094');
assert.ok(['localhost', '127.0.0.1'].includes(preview.hostname), 'Use a loopback preview');
const output = path.resolve(process.env.POND_SCENE_OUT || '.expo/qa-sky-scene');
const photoFile = path.resolve(process.env.POND_SCENE_PHOTO || path.join(__dirname, '../assets/frog.png'));
const imageTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const photoType = imageTypes[path.extname(photoFile).toLowerCase()];
assert.ok(photoType, 'Use a PNG, JPEG, or WebP fixture photo');
const photoHash = createHash('sha256').update(fs.readFileSync(photoFile)).digest('hex');

const timezoneId = 'America/Toronto';
const day = new Date('2026-12-21T00:00:00-05:00');
const minute = 60_000;
const at = hours => new Date(day.getTime() + Math.round(hours * 60 * minute));
const scene = '[data-testid="pond-scene"]';
const gradient = scene + ' linearGradient[id$="sky"]';
const postText = 'Took the long way home. Look at the light by the water.';
const fixtureAuthor = '22222222-2222-4222-8222-222222222222';
const photoReference = fixtureAuthor + '/scene-photo' + path.extname(photoFile);

const previousLoader = require.extensions['.ts'];
require.extensions['.ts'] = (module, filename) => module._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, filename,
);
const { getPondThemeState, getSeasonalSolarWindow, contrastRatio } = require('../src/lib/theme/pondTheme.ts');
if (previousLoader) require.extensions['.ts'] = previousLoader;
else delete require.extensions['.ts'];
process.env.TZ = timezoneId;

const { sunriseStart, dayStart, sunsetStart, nightStart } = getSeasonalSolarWindow(day);
const firstLight = sunriseStart + (dayStart - sunriseStart) * (407 - 372) / (510 - 372);
const sunsetFire = sunsetStart + (nightStart - sunsetStart) * (1102 - 1075) / (1128 - 1075);
const anchors = [
  ['first-light', at(firstLight), ['#4B5F9C', '#A58CB8', '#F2A7A0', '#FFD3A5']],
  ['high-noon', at(12), ['#2D7FD3', '#5FA4E8', '#A9CFF3', '#E9F4FD']],
  ['sunset-fire', at(sunsetFire), ['#2B1B4A', '#8A2F5E', '#E8554A', '#FFB45E']],
  ['dusk-violet', at(nightStart), ['#141B3D', '#3D2C6B', '#8C4F8E', '#E58A86']],
  ['midnight', at(23.5), ['#04060F', '#0A1024', '#14213F', '#22355E']],
];
const halfMinute = 30_000;
const changeMinutes = [];
for (let time = at(sunsetStart).getTime(); time < at(nightStart).getTime(); time += halfMinute) {
  if (getPondThemeState(new Date(time - halfMinute)).isDarkStatusBar !== getPondThemeState(new Date(time)).isDarkStatusBar) {
    changeMinutes.push(time);
  }
}
assert.ok(changeMinutes.length > 0, 'sample time spans the evening text polarity switch');
const boundaryCases = [
  ...changeMinutes.flatMap((time, index) => [
    ['text-switch-' + index + '-before', new Date(time - halfMinute)],
    ['text-switch-' + index + '-after', new Date(time)],
  ]),
  ['before-midnight-wrap', at(24 - 0.5 / 60)],
  ['after-midnight-wrap', at(24)],
];

function rgb(value) {
  if (value.startsWith('#')) return value.slice(1).match(/../g).map(channel => parseInt(channel, 16));
  return value.match(/[\d.]+/g)?.map(Number) || [];
}

function hex(value) {
  return '#' + rgb(value).slice(0, 3).map(channel => channel.toString(16).padStart(2, '0')).join('');
}

function checkColors(actual, expected, label, tolerance = 0) {
  assert.ok(actual.every((channel, index) => Math.abs(channel - expected[index]) <= tolerance),
    label + ' rendered ' + actual + ', expected ' + expected);
}

function gradientPixel(stops, position) {
  const nextIndex = stops.findIndex(([offset]) => offset >= position);
  const [start, first] = stops[nextIndex - 1];
  const [end, last] = stops[nextIndex];
  const fraction = (position - start) / (end - start);
  return rgb(first).map((channel, index) => channel + (rgb(last)[index] - channel) * fraction);
}

async function samplePixels(page, screenshot, points) {
  return page.evaluate(async ({ png, points }) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + png;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return points.map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data).slice(0, 3));
  }, { png: screenshot.toString('base64'), points });
}

async function setClock(page, date) {
  await page.clock.setFixedTime(date);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

async function captureScene(page, { label, colors, theme, filename, strength }) {
  const lastStop = page.locator(gradient + ' stop').last();
  await lastStop.waitFor({ state: 'attached' });
  await page.waitForFunction(({ gradient, colors }) =>
    Array.from(document.querySelectorAll(gradient + ' stop')).map(stop => stop.getAttribute('stop-color')?.toLowerCase()).join()
      === colors.map(color => color.toLowerCase()).join(), { gradient, colors });
  const geometry = await lastStop.evaluate(stop => {
    const sky = stop.closest('linearGradient');
    const reflection = sky.nextElementSibling;
    const root = sky.ownerSVGElement;
    const skyShape = root.querySelector('rect[fill="url(#' + sky.id + ')"]');
    const waterShape = root.querySelector('rect[fill="url(#' + reflection.id + ')"]');
    const moon = root.parentElement.nextElementSibling.querySelector('circle');
    const fireflies = root.parentElement.parentElement.lastElementChild.querySelector('circle')?.parentElement.parentElement;
    const box = el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    };
    const stops = definition => Array.from(definition.children, child => [
      Number(child.getAttribute('offset').replace('%', '')) / (child.getAttribute('offset').includes('%') ? 100 : 1),
      child.getAttribute('stop-color'),
    ]);
    return {
      sky: box(skyShape), water: box(waterShape), viewBoxHeight: skyShape.getBBox().height,
      axis: Array.from(['x1', 'y1', 'x2', 'y2'], name => sky.getAttribute(name)),
      skyStops: stops(sky), waterStops: stops(reflection),
      moon: Number(moon.getAttribute('opacity')),
      fireflies: fireflies ? Number(fireflies.getAttribute('opacity')) : null,
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  const { width, height } = page.viewportSize();
  assert.equal(geometry.overflow, false, label + ' document overflow');
  assert.deepEqual(geometry.axis, ['0%', '0%', '0%', '100%'], label + ' vertical gradient');
  assert.deepEqual(geometry.skyStops.map(stop => stop[0]), [0, 0.33, 0.67, 1], label + ' stop offsets');
  assert.deepEqual(geometry.skyStops.map(stop => stop[1].toUpperCase()), colors.map(color => color.toUpperCase()));
  assert.deepEqual(geometry.waterStops.map(stop => stop[0]), [0, 0.36, 1], label + ' reflection offsets');
  assert.deepEqual(geometry.waterStops.map(stop => stop[1].toUpperCase()),
    [colors[3], theme.palette.water, theme.palette.waterDeep].map(color => color.toUpperCase()),
    label + ' original horizon reflected in water');
  assert.equal(geometry.viewBoxHeight, 620);
  assert.equal(geometry.sky.x, 0, label + ' sky left edge');
  assert.equal(geometry.sky.y, 0, label + ' sky top edge');
  assert.equal(geometry.sky.width, width, label + ' full-width sky');
  assert.ok(Math.abs(geometry.sky.height - height * 0.62) < 0.01, label + ' sky height');
  assert.ok(Math.abs(geometry.water.height - height * 0.38) < 0.01, label + ' water depth');
  assert.equal(geometry.water.y, geometry.sky.height, label + ' reflection starts at horizon');
  assert.ok(Math.abs(geometry.moon - theme.nightBlend * 0.65) < 0.000_001, label + ' continuous moon');
  assert.ok(Math.abs(geometry.fireflies - theme.nightBlend) < 0.000_001, label + ' continuous fireflies');

  const screenshot = await page.screenshot({ path: filename && path.join(output, filename + '.png') });
  const horizon = geometry.sky.height;
  const ys = [strength === 1 ? 2 : 94, Math.round(horizon * 0.33), Math.round(horizon * 0.67),
    Math.floor(horizon) - 2, Math.ceil(horizon) + 2];
  const points = ys.flatMap(y => [[4, y], [width - 5, y]]);
  const pixels = await samplePixels(page, screenshot, points);
  const pageColor = rgb(theme.palette.page);
  const expected = ys.map(y => y < horizon
    ? gradientPixel(geometry.skyStops, (y + 0.5) / horizon)
    : gradientPixel(geometry.waterStops, (y + 0.5 - horizon) / geometry.water.height));
  for (const [index, actual] of pixels.entries()) {
    const composite = expected[Math.floor(index / 2)].map((channel, i) => channel * strength + pageColor[i] * (1 - strength));
    checkColors(actual, composite, label + ' pixel ' + points[index], 4);
  }
  return { ...geometry, pixels };
}

async function textContrast(locator, label) {
  const style = await locator.evaluate(el => {
    const text = getComputedStyle(el).color;
    let node = el;
    while (node) {
      const bg = getComputedStyle(node).backgroundColor;
      if (bg.startsWith('rgb(')) return { text, bg };
      node = node.parentElement;
    }
    return { text, bg: '' };
  });
  assert.ok(style.bg, label + ' has a solid background');
  const ratio = contrastRatio(hex(style.text), hex(style.bg));
  assert.ok(ratio >= 4.5, label + ' text contrast ' + ratio);
  return ratio;
}

async function assertFocus(locator, { label, property, minimum = 3 }) {
  const style = await locator.evaluate((el, property) => {
    const computed = getComputedStyle(el);
    function background(node) {
      while (node) {
        const color = getComputedStyle(node).backgroundColor;
        if (color.startsWith('rgb(')) return color;
        node = node.parentElement;
      }
      return '';
    }
    return {
      indicator: computed[property], token: computed.getPropertyValue('--pond-focus').trim(),
      inner: background(el), outer: background(el.parentElement),
      inset: property === 'outlineColor' && parseFloat(computed.outlineOffset) < 0,
    };
  }, property);
  const color = rgb(style.indicator.match(/rgba?\([^)]+\)/)?.[0] || '');
  assert.ok(color.length >= 3, label + ' indicator is visible: ' + style.indicator);
  assert.deepEqual(color.slice(0, 3), rgb(style.token), label + ' uses the focus token');
  const adjacent = style.inset ? ['inner'] : ['inner', 'outer'];
  const ratios = Object.fromEntries(adjacent.filter(key => style[key]).map(key =>
    [key, contrastRatio(hex('rgb(' + color.slice(0, 3).join(',') + ')'), hex(style[key]))]));
  assert.ok(Object.values(ratios).length > 0, label + ' has an adjacent solid color');
  assert.ok(Object.values(ratios).every(ratio => ratio >= minimum),
    label + ' focus contrast ' + JSON.stringify({ ...style, ratios }));
  return { ...style, ratios };
}

async function signedIn(context) {
  await fixtures(context, new Map(), { expiresAt: Date.parse('2027-01-01T00:00Z') / 1000 });
  const stamp = new Date(day.getTime() - minute).toISOString();
  const post = {
    id: 'sky-scene-post', user_id: fixtureAuthor, content: postText, image_url: [photoReference],
    created_at: stamp, updated_at: stamp, profile_id: fixtureAuthor,
    profile_display_name: 'Jamie Park', profile_avatar_url: null, profile_bio: '',
    profile_created_at: stamp, profile_updated_at: stamp,
  };
  await context.route('https://pond-preview.supabase.co/rest/v1/rpc/get_feed_page', route =>
    route.fulfill({ json: route.request().postDataJSON().p_offset ? [] : [post] }));
  await context.route('https://pond-preview.supabase.co/storage/v1/object/authenticated/post-images/**', route =>
    route.fulfill({ path: photoFile, contentType: photoType }));
}

async function prepare(page, date, atmosphere = 'full') {
  await page.clock.setFixedTime(date);
  await page.addInitScript(atmosphere => {
    localStorage.setItem('pond.appearance.v1', JSON.stringify({ lighting: 'automatic', atmosphere }));
    localStorage.setItem('pwa-install-dismissed', String(Date.now() + 86_400_000));
  }, atmosphere);
}

async function pageChrome(page, theme, label) {
  await page.waitForFunction(expected => document.querySelector('meta[name="theme-color"]')?.content.toLowerCase() === expected,
    theme.palette.page.toLowerCase());
  const { colorScheme, bg } = await page.evaluate(() => ({
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
    bg: getComputedStyle(document.documentElement).backgroundColor,
  }));
  assert.equal(colorScheme, theme.isDarkStatusBar ? 'light' : 'dark', label + ' browser chrome polarity');
  assert.equal(hex(bg).toUpperCase(), theme.palette.page.toUpperCase(), label + ' page backing');
  return contrastRatio(theme.isDarkStatusBar ? '#000000' : '#FFFFFF', hex(bg));
}

async function verifyViewport(browser, name, viewport, isMobile) {
  const options = { viewport, isMobile, hasTouch: isMobile, timezoneId, reducedMotion: 'reduce', serviceWorkers: 'block' };
  const publicContext = await browser.newContext(options);
  const feedContext = await browser.newContext(options);
  const errors = [];
  const report = {};
  try {
    await signedIn(feedContext);
    const landing = await publicContext.newPage();
    const login = await publicContext.newPage();
    const feed = await feedContext.newPage();
    for (const page of [landing, login, feed]) {
      page.setDefaultTimeout(12_000);
      page.on('pageerror', error => errors.push(error.message));
      await prepare(page, anchors[0][1]);
    }
    await Promise.all([landing.goto(preview.href), login.goto(new URL('/login', preview).href), feed.goto(preview.href)]);
    const heading = landing.getByText('Take it slow', { exact: true });
    const loginHeading = login.getByText('Welcome back', { exact: true });
    const search = feed.getByPlaceholder('Search users...');
    const post = feed.getByText(postText, { exact: true });
    await Promise.all([heading.waitFor(), loginHeading.waitFor(), post.waitFor()]);
    const openPhoto = feed.getByLabel('Open photo 1 of 1', { exact: true });
    await openPhoto.waitFor();
    await feed.getByLabel('Post photo', { exact: true }).waitFor();

    for (const [caseName, date, stops] of [...anchors, ...boundaryCases]) {
      const theme = getPondThemeState(date);
      const colors = stops || theme.sky.stops;
      const label = name + '-' + caseName;
      console.log('CHECK ' + label + ' ' + date.toISOString());
      await Promise.all([setClock(landing, date), setClock(login, date), setClock(feed, date)]);
      const test = (page, surface, strength) => captureScene(page, {
        label: label + '-' + surface, colors, theme, strength, filename: label + '-' + surface,
      });
      const [hero, loginScene, feedScene] = await Promise.all([
        test(landing, 'landing', 1), test(login, 'login', 1), test(feed, 'feed', 0.52),
      ]);
      const chrome = await pageChrome(feed, theme, label);
      assert.ok(chrome >= 4.5, label + ' chrome contrast ' + chrome);
      const text = {
        hero: await textContrast(heading, label + ' landing title'),
        heroAccent: await textContrast(landing.getByText('Stay close.', { exact: true }), label + ' landing accent'),
        login: await textContrast(loginHeading, label + ' login title'),
        feed: await textContrast(post, label + ' feed writing'),
        feedHeading: await textContrast(feed.getByText('Around the pond', { exact: true }), label + ' feed heading'),
      };
      await openPhoto.scrollIntoViewIfNeeded();
      const photo = openPhoto.getByLabel('Post photo', { exact: true });
      const displayedHash = await photo.locator('img').evaluate(async el => {
        await el.decode();
        const pixels = await (await fetch(el.src)).arrayBuffer();
        const digest = await crypto.subtle.digest('SHA-256', pixels);
        return Array.from(new Uint8Array(digest), channel => channel.toString(16).padStart(2, '0')).join('');
      });
      assert.equal(displayedHash, photoHash, label + ' photo source bytes');
      const photoStyles = await photo.evaluate(el => {
        const layers = [];
        const image = el.querySelector('img');
        const visibleImage = Array.from(el.children).find(child => getComputedStyle(child).backgroundImage.includes(image.src));
        for (let node = visibleImage; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          layers.push({ filter: style.filter, opacity: style.opacity, blend: style.mixBlendMode });
        }
        return layers;
      });
      assert.ok(photoStyles.length && photoStyles.every(layer => layer.filter === 'none' && layer.opacity === '1' && layer.blend === 'normal'),
        label + ' photo preserves source colors ' + JSON.stringify(photoStyles));
      await feed.screenshot({ path: path.join(output, label + '-photo.png') });
      await openPhoto.click();
      const dialog = feed.getByRole('dialog');
      await dialog.getByLabel('Post photo', { exact: true }).waitFor();
      await dialog.getByLabel('Close image', { exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      await feed.getByTestId('feed-timeline').evaluate(el => { el.scrollTop = 0; });

      await feed.keyboard.press('Tab');
      await search.focus();
      const searchRoot = search.locator('xpath=ancestor::*[@data-focus="true"][1]');
      await searchRoot.waitFor();
      const focus = {
        search: await assertFocus(searchRoot, { label: label + ' search root', property: 'borderTopColor' }),
      };
      await feed.mouse.move(...await search.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return [rect.x + rect.width / 2, rect.y + rect.height / 2];
      }));
      focus.searchHovered = await assertFocus(searchRoot, { label: label + ' hovered search root', property: 'borderTopColor' });
      await feed.screenshot({ path: path.join(output, label + '-search-focus.png') });
      const selected = feed.getByRole('button', { name: 'New for you', exact: true });
      await selected.focus();
      await selected.hover();
      const selectedStyle = await selected.evaluate(el => ({
        bg: getComputedStyle(el).backgroundColor, focusVisible: el.matches(':focus-visible'),
      }));
      const unselected = feed.getByRole('button', { name: 'All posts', exact: true });
      const unselectedBg = await unselected.evaluate(el => getComputedStyle(el).backgroundColor);
      assert.notEqual(selectedStyle.bg, unselectedBg, label + ' renders different selected and unselected fills');
      assert.equal(selectedStyle.focusVisible, true, label + ' selected control has keyboard focus');
      focus.selected = await assertFocus(selected, { label: label + ' selected/hovered feed control', property: 'outlineColor' });
      await feed.getByRole('button', { name: 'Start a post', exact: true }).press('Enter');
      const editor = feed.getByRole('textbox', { name: 'Your post', exact: true });
      await editor.focus();
      focus.editor = await assertFocus(editor, { label: label + ' composer', property: 'boxShadow' });
      await feed.screenshot({ path: path.join(output, label + '-composer-focus.png') });
      await feed.getByRole('button', { name: 'Close composer', exact: true }).click();

      await feed.getByLabel('My profile', { exact: true }).click();
      const profile = feed.getByTestId('mini-profile');
      text.dialog = await textContrast(profile.getByText('Alex Reed', { exact: true }), label + ' profile dialog text');
      await feed.screenshot({ path: path.join(output, label + '-dialog.png') });
      await profile.getByLabel('Close mini profile', { exact: true }).click();
      await feed.getByTestId('feed-timeline').evaluate(el => { el.scrollTop = 0; });
      report[caseName] = { time: date.toISOString(), chrome, text, focus, hero, loginScene, feedScene };
    }
    await feed.getByLabel('My profile', { exact: true }).click();
    await feed.getByRole('button', { name: 'View full profile' }).click();
    await feed.getByLabel('Settings', { exact: true }).click();
    const bio = feed.getByPlaceholder('Tell us about yourself...');
    await bio.waitFor();
    const focus = {};
    for (const [caseName, date] of anchors) {
      await setClock(feed, date);
      await pageChrome(feed, getPondThemeState(date), name + '-' + caseName + '-settings');
      await bio.focus();
      const bioRoot = bio.locator('xpath=ancestor::*[@data-focus="true"][1]');
      focus[caseName] = await assertFocus(bioRoot, { label: name + '-' + caseName + ' bio field', property: 'borderTopColor' });
      await bio.hover();
      focus[caseName].hovered = await assertFocus(bioRoot, { label: name + '-' + caseName + ' hovered bio field', property: 'borderTopColor' });
    }
    await feed.screenshot({ path: path.join(output, name + '-settings-textarea-focus.png') });
    assert.deepEqual(errors, [], name + ' browser runtime errors');
    fs.writeFileSync(path.join(output, name + '.json'), JSON.stringify({ viewport, report, settingsFocus: focus }, null, 2));
  } finally {
    await publicContext.close();
    await feedContext.close();
  }
}

async function verifyMotion(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId, serviceWorkers: 'block' });
  try {
    const results = {};
    const measure = page => page.locator(scene + ' > div').last().evaluate(el => getComputedStyle(el).transform);
    for (const atmosphere of ['full', 'gentle', 'still', 'reduced']) {
      const page = await context.newPage();
      const reduced = atmosphere === 'reduced';
      await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
      await prepare(page, anchors[2][1], reduced ? 'full' : atmosphere);
      await page.goto(preview.href);
      await page.getByText('Take it slow', { exact: true }).waitFor();
      const moves = atmosphere === 'full' || atmosphere === 'gentle';
      await page.waitForFunction(moves => document.documentElement.dataset.pondMotion === (moves ? 'on' : 'off'), moves);
      await page.mouse.move(720, 499);
      const before = await measure(page);
      await page.mouse.move(1410, 960);
      const after = await measure(page);
      const next = new Date(anchors[2][1].getTime() + 20 * minute);
      await setClock(page, next);
      await page.waitForFunction(({ gradient, horizon }) =>
        document.querySelector(gradient + ' stop:last-child')?.getAttribute('stop-color')?.toUpperCase() === horizon,
      { gradient, horizon: getPondThemeState(next).sky.stops[3].toUpperCase() });
      const afterClock = await measure(page);
      if (moves) assert.notEqual(before, after, atmosphere + ' pointer parallax');
      else assert.deepEqual([before, after, afterClock], [before, before, before], atmosphere + ' no decorative movement');
      results[atmosphere] = { before, after, afterClock };
      await page.close();
    }
    fs.writeFileSync(path.join(output, 'motion.json'), JSON.stringify(results, null, 2));
    console.log('PASS Full and Gentle parallax. Still and reduced motion kept their geometry as the horizon changed.');
  } finally {
    await context.close();
  }
}

async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.POND_CHROME || undefined });
  try {
    console.log('Chromium ' + browser.version() + ' / ' + timezoneId + ' / ' + preview.href);
    const results = await Promise.allSettled([
      verifyViewport(browser, 'desktop', { width: 1440, height: 1000 }, false),
      verifyViewport(browser, 'phone', { width: 390, height: 844 }, true),
      verifyMotion(browser),
    ]);
    const failures = results.filter(result => result.status === 'rejected').map(result => result.reason);
    if (failures.length) throw new AggregateError(failures, 'Scene verification failed');
    console.log('PASS rendered sky, reflection, night decorations, text, photo, dialog, composer, focus, and web chrome. ' + output);
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
