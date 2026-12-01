const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { installClock, installFixtures, launch, openAppearance, photoPost, setClock, url } = require('./fixtures/pond-visual.cjs');
const { getPondThemeState } = require('./load-theme.cjs');

const timezoneId = 'America/Toronto';
process.env.TZ = timezoneId;
const output = path.resolve(process.env.POND_SKY_UI_OUT || '.expo/qa-sky-ui');
const time = hhmm => Date.parse('2026-06-21T' + hhmm + ':00-04:00');
const cases = [
  ['high-noon', time('12:00')],
  ['sunset-fire', time('19:54')],
  ['midnight', time('23:30')],
];
const button = (page, name) => page.getByRole('button', { name, exact: true });
const text = (page, name) => page.getByText(name, { exact: true });
const picture = page => page.getByLabel('Post photo', { exact: true });
const writing = page => page.getByTestId('writing-space');
const sceneStop = '[data-testid="pond-scene"] linearGradient[id$="sky"] stop:last-child';
const failures = [];
const report = {};

function check(ok, description, data) {
  if (!ok) {
    const failure = description + (data === undefined ? '' : ' ' + JSON.stringify(data));
    failures.push(failure);
    console.error('FAIL ' + failure);
  }
}

function contrast(a, b) {
  const luminance = rgb => rgb.slice(0, 3).map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const pair = [luminance(a), luminance(b)].sort((left, right) => right - left);
  return (pair[0] + 0.05) / (pair[1] + 0.05);
}

async function inspect(locator, pseudo = null) {
  await locator.waitFor();
  return locator.evaluate((element, pseudo) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const pixel = canvas.getContext('2d', { willReadFrequently: true });
    function rgba(colour) {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = colour;
      pixel.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    }
    function over(front, back) {
      const alpha = front[3] + back[3] * (1 - front[3]);
      if (alpha === 0) return [0, 0, 0, 0];
      return [...front.slice(0, 3).map((channel, i) =>
        Math.round((channel * front[3] + back[i] * back[3] * (1 - front[3])) / alpha)), alpha];
    }
    function composite(start, overlay = [0, 0, 0, 0]) {
      let result = overlay;
      for (let node = start; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        result = over(result, rgba(style.backgroundColor));
        result[3] *= Number(style.opacity);
      }
      return result;
    }
    const style = getComputedStyle(element);
    const shadow = style.boxShadow.match(/(rgba?\([^)]+\)).*?\binset\b/);
    return {
      foreground: composite(element, rgba(getComputedStyle(element, pseudo).color)),
      background: composite(element),
      outer: composite(element.parentElement),
      ownFill: style.backgroundColor,
      opacity: Number(style.opacity),
      focused: element.matches(':focus-visible'),
      outline: { colour: rgba(style.outlineColor), visible: parseFloat(style.outlineWidth) > 0 && style.outlineStyle !== 'none',
        inset: parseFloat(style.outlineOffset) < 0 },
      border: { colour: rgba(style.borderTopColor), visible: parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none' },
      insetShadow: shadow && {
        colour: rgba(shadow[1]),
        visible: (shadow[0].slice(shadow[1].length).match(/-?[\d.]+px/g) || []).some(length => parseFloat(length) !== 0),
      },
    };
  }, pseudo);
}

async function readable(locator, label, minimum = 4.5, pseudo = null) {
  const { foreground, background } = await inspect(locator, pseudo);
  const ratio = contrast(foreground, background);
  check(background[3] === 1 && foreground[3] === 1 && ratio >= minimum, label + ' contrast',
    { foreground, background, ratio, minimum });
  return { foreground, background, ratio };
}

async function indicator(locator, label, kind) {
  const style = await inspect(locator);
  const mark = style[kind];
  const surrounding = kind === 'border' ? [style.background, style.outer] :
    [kind === 'insetShadow' || mark.inset ? style.background : style.outer];
  const ratios = mark ? surrounding.map(colour => contrast(mark.colour, colour)) : [];
  check(mark?.visible && mark.colour[3] === 1 && surrounding.every(colour => colour[3] === 1) &&
    ratios.every(ratio => ratio >= 3), label + ' visible 3:1 indicator', { mark, surrounding, ratios });
  return { mark, surrounding, ratios };
}

function rgbCss(hex) {
  return 'rgb(' + hex.slice(1).match(/../g).map(channel => parseInt(channel, 16)).join(', ') + ')';
}

async function waitForSky(page, date, pin) {
  const { sky, palette } = getPondThemeState(new Date(date), pin);
  await page.waitForFunction(({ stop, horizon, colour }) =>
    document.querySelector(stop)?.getAttribute('stop-color')?.toUpperCase() === horizon &&
    getComputedStyle(document.documentElement).backgroundColor === colour,
  { stop: sceneStop, horizon: sky.stops[3].toUpperCase(), colour: rgbCss(palette.page) });
  return sky.current.id;
}

async function loadFeed(page) {
  await text(page, photoPost.content).waitFor();
  await picture(page).locator('img').evaluate(image => image.decode());
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function resetScroll(page) {
  await page.getByTestId('feed-timeline').evaluate(el => { el.scrollTop = 0; });
}

async function capturePhoto(page, label) {
  const photo = picture(page);
  await photo.scrollIntoViewIfNeeded();
  const box = await photo.boundingBox();
  const clip = { x: Math.round(box.x + box.width / 2) - 24, y: Math.round(box.y + box.height / 2) - 24,
    width: 48, height: 48 };
  assert.ok(clip.y >= 0 && clip.y + clip.height <= page.viewportSize().height, 'photo sample is in the viewport');
  const pixels = await page.screenshot({ clip });
  await page.screenshot({ path: path.join(output, label + '-photo.png') });
  return createHash('sha256').update(pixels).digest('hex');
}

async function feedSamples(page, label) {
  const logout = button(page, 'Logout');
  const selected = button(page, 'New for you');
  const all = button(page, 'All posts');
  const search = page.getByPlaceholder('Search users...');
  const field = search.locator('..');
  const selection = async control => (await inspect(control)).background.slice(0, 3).join();
  const selectedFill = await selection(selected);
  const otherFill = await selection(all);
  await all.tap();
  await text(page, 'Every moment, in order.').waitFor();
  check(await selection(all) === selectedFill && await selection(selected) === otherFill,
    label + ' selected style moves when the reader switches feed');
  await selected.tap();
  await text(page, /A few moments from your friends/).waitFor();
  const selectedStyle = await inspect(selected);
  const allStyle = await inspect(all);
  check(selectedStyle.background.slice(0, 3).join() !== allStyle.background.slice(0, 3).join(),
    label + ' selected control has a distinct fill');
  const metadata = page.getByRole('button', { name: /Open Jamie Park.s mini profile/ }).first().getByText(/^\d+[mhd] ago$/);
  const result = {
    header: (await inspect(logout)).outer,
    action: await readable(text(logout, 'Logout'), label + ' header action'),
    search: await readable(search, label + ' search placeholder', 4.5, '::placeholder'),
    searchOutline: await indicator(field, label + ' search boundary', 'border'),
    selected: await readable(text(selected, 'New for you'), label + ' selected feed control'),
    unselected: await readable(text(all, 'All posts'), label + ' unselected feed control'),
    heading: await readable(text(page, 'Around the pond'), label + ' feed heading'),
    post: await readable(text(page, photoPost.content), label + ' post'),
    metadata: await readable(metadata, label + ' post metadata'),
    reactions: await readable(text(page.getByLabel(/View people who reacted with/).first(), '2'), label + ' reaction count'),
  };
  await page.screenshot({ path: path.join(output, label + '-feed.png') });
  result.photoSha256 = await capturePhoto(page, label);
  await resetScroll(page);
  return result;
}

async function composerSamples(page, label) {
  const drafts = writing(page).getByRole('button', { name: /^Drafts \(\d+\)$/ });
  if (await drafts.isVisible()) {
    await drafts.tap();
    await button(writing(page), '+ Start another thought').tap();
  } else {
    await button(page, 'Start a post').tap();
  }
  const editor = page.getByRole('textbox', { name: 'Your post' });
  const post = button(writing(page), 'Post');
  await editor.waitFor();
  await page.keyboard.press('Tab');
  await editor.focus();
  check(await post.isDisabled(), label + ' empty draft disables Post');
  check((await inspect(editor)).focused, label + ' editor has visible keyboard focus');
  const result = {
    editorFocus: await indicator(editor, label + ' composer focus', 'insetShadow'),
    disabled: await readable(text(post, 'Post'), label + ' disabled label', 1.5),
  };
  await page.screenshot({ path: path.join(output, label + '-composer-disabled.png') });

  await editor.fill('The light over the water is changing.');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="writing-space"] [role="button"], [data-testid="writing-space"] button')]
    .some(el => el.textContent.trim() === 'Post' && !el.disabled && el.getAttribute('aria-disabled') !== 'true'));
  result.enabled = await readable(text(post, 'Post'), label + ' enabled Post');
  result.editor = await readable(editor.locator('p'), label + ' composer text');
  check(result.disabled.background.slice(0, 3).join() !== result.enabled.background.slice(0, 3).join(),
    label + ' disabled Post has a distinct appearance');
  await page.screenshot({ path: path.join(output, label + '-composer-enabled.png') });

  await button(writing(page), 'More').tap();
  await button(writing(page), 'Format text').tap();
  const bold = button(writing(page), 'Bold');
  const idle = await inspect(bold);
  await bold.tap();
  check(await bold.getAttribute('aria-pressed') === 'true', label + ' toolbar Bold is pressed');
  result.pressed = await readable(bold.locator('b'), label + ' pressed Bold');
  check(idle.background.slice(0, 3).join() !== result.pressed.background.slice(0, 3).join(),
    label + ' pressed Bold has a distinct fill');
  await page.screenshot({ path: path.join(output, label + '-composer-pressed.png') });

  const link = button(writing(page), 'Link');
  await link.tap();
  await page.getByLabel('Link address').fill('ftp://pond.invalid');
  await button(writing(page), 'Apply link').tap();
  const error = writing(page).getByRole('alert').filter({ hasText: 'Use a website address or an email link.' });
  result.error = await readable(error, label + ' labelled composer error');
  check(result.error.foreground.slice(0, 3).join() !== result.enabled.background.slice(0, 3).join(),
    label + ' error has a separate colour from the primary action');
  await page.screenshot({ path: path.join(output, label + '-composer-error.png') });
  await button(writing(page), 'Cancel').tap();
  await button(writing(page), 'Save for later').tap();
  await resetScroll(page);
  return result;
}

async function profileSamples(page, label) {
  await button(page, 'My profile').tap();
  const dialog = page.getByTestId('mini-profile');
  const result = {
    title: await readable(text(dialog, 'Alex Reed'), label + ' dialog title'),
    action: await readable(text(dialog, 'View full profile'), label + ' dialog action'),
  };
  await page.screenshot({ path: path.join(output, label + '-dialog.png') });
  await dialog.getByLabel('Close mini profile').tap();
  await dialog.waitFor({ state: 'hidden' });
  return result;
}

function compareSkies(captures) {
  const roles = {
    header: sample => sample.header,
    headerAction: sample => sample.action.background,
    filter: sample => sample.selected.background,
    paper: sample => sample.post.background,
    submit: sample => sample.composer.enabled.background,
  };
  for (const [role, colour] of Object.entries(roles)) {
    for (const [index, [left, a]] of captures.entries()) {
      for (const [right, b] of captures.slice(index + 1)) {
        const largestChange = Math.max(...colour(a).slice(0, 3).map((value, i) => Math.abs(value - colour(b)[i])));
        check(largestChange >= 18, role + ' visibly distinguishes ' + left + ' and ' + right,
          { left: colour(a), right: colour(b), largestChange });
      }
    }
  }
  check(new Set(captures.map(([, sample]) => sample.photoSha256)).size === 1,
    'the same 48×48 interior photo crop preserves its rendered pixels across skies');
}

async function traceTransition(page, start) {
  await setClock(page, start);
  await waitForSky(page, start);

  const elements = {
    action: await button(page, 'Logout').elementHandle(),
    filter: await button(page, 'New for you').elementHandle(),
    post: await text(page, photoPost.content).elementHandle(),
  };
  const ticks = [];
  for (let index = 1; index <= 12; index++) {
    const at = start + index * 30_000;
    const frames = await page.evaluate(async ({ action, filter, post, at, sceneStop }) => {
      const background = element => {
        for (let node = element; node; node = node.parentElement) {
          const colour = getComputedStyle(node).backgroundColor;
          if (colour !== 'rgba(0, 0, 0, 0)') return colour;
        }
      };
      const read = () => ({
        header: background(action.parentElement),
        action: background(action),
        filter: background(filter),
        paper: background(post),
        sky: document.querySelector(sceneStop)?.getAttribute('stop-color'),
      });
      const samples = [read()];
      window.setPondFixtureClock(at);
      for (let frame = 0; frame < 6; frame++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        samples.push(read());
      }
      return samples;
    }, { ...elements, at, sceneStop });
    await waitForSky(page, at);
    const first = frames[0], last = frames.at(-1);
    check(frames.every(frame => {
      return [first, last].some(expected => Object.keys(expected).every(key => frame[key] === expected[key]));
    }), 'automatic sky and UI change in the same frame at ' + new Date(at).toISOString(), frames);
    ticks.push({ at, first, last });
  }
  for (const key of ['sky', 'header', 'action', 'filter', 'paper']) {
    check(ticks.some(({ first, last }) => first[key] !== last[key]), 'automatic evening blend changes ' + key);
  }
  return ticks;
}

async function pinAndRestore(page) {
  const start = cases[0][1];
  const later = time('05:45');
  await setClock(page, start);
  await waitForSky(page, start);
  await openAppearance(page);
  const following = page.getByRole('radio', { name: 'Follow the day', exact: true });
  const dusk = page.getByRole('radio', { name: 'Dusk Violet', exact: true });
  check(await following.isChecked(), 'automatic lighting is initially checked');
  await dusk.tap();
  await waitForSky(page, start, 'dusk-violet');
  const pinColour = rgbCss(getPondThemeState(new Date(start), 'dusk-violet').palette.page);
  const pinText = await readable(text(page, 'Dusk Violet'), 'pinned appearance option');
  await page.screenshot({ path: path.join(output, 'appearance-pinned.png') });

  await setClock(page, later);
  await text(page, 'Morning Haze, moving toward High Noon.').waitFor();
  check(await dusk.isChecked(), 'Dusk Violet stays selected while the clock advances');
  await waitForSky(page, later, 'dusk-violet');
  await page.reload();
  await loadFeed(page);
  const firstPaint = await page.evaluate(() => window.firstThemedCanvas);
  check(firstPaint === pinColour, 'first mounted canvas is pinned Dusk Violet', { firstPaint, pinColour });
  await waitForSky(page, later, 'dusk-violet');
  const pinnedFeed = await feedSamples(page, 'pinned-dusk-violet');

  await openAppearance(page);
  check(await dusk.isChecked(), 'Dusk Violet stays selected after reload');
  await following.tap();
  check(await following.isChecked(), 'Follow the day restores automatic lighting');
  await waitForSky(page, later);
  await page.reload();
  await loadFeed(page);
  check(await waitForSky(page, later) === 'morning-haze', 'restored feed follows the morning clock after reload');
  await page.screenshot({ path: path.join(output, 'restored-morning-feed.png') });
  return { firstPaint, pinText, pinnedFeed };
}

async function desktop(browser) {
  const context = await browser.newContext({ timezoneId, viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  try {
    await installClock(context, cases[1][1]);
    await installFixtures(context, true, { appearance: null, photo: true });
    const page = await context.newPage();
    await page.goto(url);
    await loadFeed(page);
    const search = page.getByPlaceholder('Search users...');
    const selected = button(page, 'New for you');
    const tabTo = async target => {
      for (let count = 0; count < 35; count++) {
        await page.keyboard.press('Tab');
        if (await target.evaluate(el => el === document.activeElement && el.matches(':focus-visible'))) return;
      }
      assert.fail('Keyboard could not reach ' + target);
    };
    await tabTo(search);
    const searchRing = await indicator(search.locator('..'), 'desktop keyboard search', 'border');
    await tabTo(selected);
    const filterRing = await indicator(selected, 'desktop keyboard selected filter', 'outline');
    await page.screenshot({ path: path.join(output, 'desktop-keyboard-filter.png') });
    return { searchRing, filterRing };
  } finally {
    await context.close();
  }
}

async function phone(browser) {
  const context = await browser.newContext({
    timezoneId, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  try {
    await installClock(context, cases[0][1]);
    await installFixtures(context, true, { appearance: null, photo: true });
    await context.addInitScript(() => {
      const watch = new MutationObserver(() => {
        const main = document.querySelector('#root > div');
        const colour = main && getComputedStyle(main).backgroundColor;
        if (colour && colour !== 'rgba(0, 0, 0, 0)') {
          window.firstThemedCanvas = colour;
          watch.disconnect();
        }
      });
      watch.observe(document, { childList: true, subtree: true });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8_000);
    page.on('pageerror', error => check(false, 'browser page error', error.message));
    await page.goto(url);
    await loadFeed(page);
    const captures = [];
    for (const [label, at] of cases) {
      await setClock(page, at);
      assert.equal(await waitForSky(page, at), label);
      await page.waitForFunction(() => document.documentElement.dataset.pondMotion === 'off');
      console.log('CHECK 390×844 automatic ' + label + ' ' + new Date(at).toISOString());
      const sample = await feedSamples(page, label);
      report[label] = sample;
      sample.composer = await composerSamples(page, label);
      sample.dialog = await profileSamples(page, label);
      captures.push([label, sample]);
    }
    compareSkies(captures);
    // Sample adjacent clock ticks during the evening blend so a stale surface or intermediate paint fails.
    report.transition = await traceTransition(page, time('19:15'));
    report.preferences = await pinAndRestore(page);
  } finally {
    await context.close();
  }
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  try {
    console.log('Chromium ' + browser.version() + ' / ' + timezoneId + ' / ' + url);
    for (const verify of [phone, desktop]) {
      try {
        const result = await verify(browser);
        if (result) report[verify.name] = result;
      } catch (error) {
        check(false, verify.name + ' could not finish', error.stack);
      }
    }
    fs.writeFileSync(path.join(output, 'measurements.json'), JSON.stringify({ report, failures }, null, 2) + '\n');
    assert.equal(failures.length, 0, failures.length + ' rendered UI checks failed. See ' + output);
    console.log('PASS phone contrast, sky changes, photo pixels, pinned first paint, reduced motion and desktop keyboard focus.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
