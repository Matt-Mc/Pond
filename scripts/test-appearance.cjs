const fs = require('node:fs');
const ts = require('typescript');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const original = require.extensions['.ts'];
require.extensions['.ts'] = (module, filename) => {
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  module._compile(source, filename);
};
const { getPondThemeState, getSeasonalSolarWindow, contrastRatio, buildPondCssVars } = require('../src/lib/theme/pondTheme.ts');
const { SKY_CATALOGUE } = require('../src/lib/theme/skyCatalogue.ts');
const { parseAppearance, getMotionScale } = require('../src/lib/theme/appearance.ts');
if (original) require.extensions['.ts'] = original; else delete require.extensions['.ts'];

test('appearance recovers from invalid or obsolete local storage', () => {
  for (const value of [null, '{', 'null', '42', '{"lighting":"unknown","atmosphere":"unknown"}']) {
    assert.deepEqual(parseAppearance(value), { lighting: 'automatic', atmosphere: 'full' });
  }
  assert.deepEqual(parseAppearance('{"lighting":"night","atmosphere":"still"}'), { lighting: 'midnight', atmosphere: 'still' });
});
test('system reduction, still mode, and inactivity override decorative motion', () => {
  for (const atmosphere of ['full', 'gentle', 'still']) {
    assert.equal(getMotionScale(atmosphere, true, true), 0);
    assert.equal(getMotionScale(atmosphere, false, false), 0);
  }
  assert.equal(getMotionScale('still', false, true), 0);
  assert.equal(getMotionScale('full', false, true), 1);
  assert.equal(getMotionScale('gentle', false, true), 0.35);
});

const SEASONS = ['2026-03-20', '2026-06-21', '2026-09-22', '2026-12-21'];
const CLOCK_CHANGES = ['2026-03-08', '2026-11-01'];
const STEP = 30_000;
const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const TARGET_ZONE = 'America/Toronto';
const SURFACES = ['page', 'surface', 'surfaceMuted', 'pageSoft'];
const DECORATIVE = ['water', 'waterDeep', 'reed', 'lily', 'light', 'glow',
  'warm', 'warmLight', 'warmSubtle', 'sand', 'sandLight', 'sandSubtle', 'shadow', 'overlay'];
const UI_FILLS = ['header', 'action', 'actionHover'];
const TINTS = [...SURFACES, 'accentLight', 'accentSubtle', 'dangerLight', 'infoLight', 'successLight', 'warningLight'];

const EXPECTED_SKIES = [
  ['astronomical-dawn', 'Astronomical Dawn', 298, '#0B1026 #1B2350 #3A3F7A #6E5A93'],
  ['blue-hour', 'Blue Hour', 372, '#1F2A5A #3E5A9A #8FA6CF #D7C3D3'],
  ['first-light', 'First Light', 407, '#4B5F9C #A58CB8 #F2A7A0 #FFD3A5'],
  ['morning-haze', 'Morning Haze', 510, '#8FB8E0 #BFD6EC #E8EEF3 #F7EFE2'],
  ['high-noon', 'High Noon', 724, '#2D7FD3 #5FA4E8 #A9CFF3 #E9F4FD'],
  ['afternoon-gold', 'Afternoon Gold', 940, '#6FA3D8 #B9C9D9 #EBD7B1 #F6C58A'],
  ['golden-hour', 'Golden Hour', 1075, '#F2C14E #F29A4A #E8644C #A63D55'],
  ['sunset-fire', 'Sunset Fire', 1102, '#2B1B4A #8A2F5E #E8554A #FFB45E'],
  ['dusk-violet', 'Dusk Violet', 1128, '#141B3D #3D2C6B #8C4F8E #E58A86'],
  ['midnight', 'Midnight', 1410, '#04060F #0A1024 #14213F #22355E'],
].map(([id, name, minute, colors]) => ({ id, name, minute, stops: colors.split(' ') }));

function inZone(zone, check) {
  const originalZone = process.env.TZ;
  process.env.TZ = zone;
  try {
    check();
  } finally {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  }
}

function atCivilTime(date, offset = 0, dayOffset = 0) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day + dayOffset, 0, 0, 0, offset);
}

function civilTime(now) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(),
    now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
}

function stamp(now) {
  return new Date(civilTime(now)).toISOString().slice(0, -1);
}

function timeLabel(milliseconds) {
  return new Date(milliseconds).toISOString().slice(11, 23);
}

function expectedAnchors(date) {
  const day = (Date.parse(date) - Date.parse(date.slice(0, 4) + '-01-01')) / DAY + 1;
  const season = Math.cos((day - 172) * 2 * Math.PI / 365);
  const sunrise = 345 - 75 * season;
  const dayStart = sunrise + 75;
  const sunset = 1065 + 75 * season;
  const night = sunset + 105;
  const noon = 720;
  return [
    Math.min(298, sunrise - 45),
    sunrise,
    sunrise + (dayStart - sunrise) * (407 - 372) / (510 - 372),
    dayStart,
    noon,
    noon + (sunset - noon) * (940 - 724) / (1075 - 724),
    sunset,
    sunset + (night - sunset) * (1102 - 1075) / (1128 - 1075),
    night,
    1410,
  ].map(minute => Math.round(minute * MINUTE));
}

function rgb(color) {
  return color.slice(1).match(/../g).map(channel => Number.parseInt(channel, 16));
}

function usesLightInk(color) {
  return contrastRatio('#000000', color) < contrastRatio('#FFFFFF', color);
}

function largestChannelDifference(first, second) {
  let result = { delta: -1 };
  for (const key of Object.keys(first)) {
    const before = rgb(first[key]);
    const after = rgb(second[key]);
    for (const [index, channel] of ['red', 'green', 'blue'].entries()) {
      const delta = Math.abs(after[index] - before[index]);
      if (delta > result.delta) result = { delta, key, channel, from: before[index], to: after[index] };
    }
  }
  return result;
}

function paletteTokens({ palette }, keys) {
  return Object.fromEntries(keys.map(key => [key, palette[key]]));
}

function updateMaximum(maximum, sample, now) {
  return sample.delta > maximum.delta ? { ...sample, at: stamp(now) } : maximum;
}

function checkContrast(theme, label, worst) {
  const { palette: p } = theme;
  const check = (group, foreground, background, minimum) => {
    const ratio = contrastRatio(p[foreground], p[background]);
    const pair = foreground + '/' + background;
    assert.ok(ratio >= minimum, label + ' ' + pair + ' ' + ratio);
    if (ratio < (worst[group]?.ratio ?? Infinity)) worst[group] = { ratio, pair, at: label };
  };

  for (const background of [...SURFACES, 'accentLight', 'accentSubtle']) {
    for (const foreground of ['text', 'textSoft', 'subtext', 'subtextLight', 'accent', 'accentHover']) {
      check('text', foreground, background, 4.5);
    }
  }
  for (const background of [...SURFACES, 'dangerLight']) check('danger', 'danger', background, 4.5);
  check('action', 'onAccent', 'action', 4.5);
  check('pressedAction', 'onAccent', 'actionHover', 4.5);
  assert.ok(contrastRatio(p.onAccent, p.actionHover) > contrastRatio(p.onAccent, p.action), label + ' pressed action darkens');
  check('headerTextAndFocus', 'onHeader', 'header', 4.5);
  for (const background of [...SURFACES, 'accentLight', 'accentSubtle']) {
    for (const foreground of ['focus', 'border', 'borderLight']) check('control', foreground, background, 3);
  }
  for (const [foreground, background] of [['info', 'infoLight'], ['success', 'successLight'], ['warning', 'warningLight']]) {
    check('statusLabel', foreground, background, 4.5);
  }
  assert.equal(usesLightInk(p.text), theme.isDarkStatusBar, label + ' body ink follows page polarity');
  assert.notEqual(usesLightInk(p.onHeader), usesLightInk(p.header), label + ' header ink follows header polarity');
  const icons = theme.isDarkStatusBar ? '#000000' : '#FFFFFF';
  const iconContrast = contrastRatio(icons, p.page);
  assert.ok(iconContrast >= 4.5 && iconContrast >= contrastRatio(theme.isDarkStatusBar ? '#FFFFFF' : '#000000', p.page), label);
  if (iconContrast < (worst.statusIcons?.ratio ?? Infinity)) worst.statusIcons = { ratio: iconContrast, pair: icons + '/page', at: label };
}

test('catalogue colours, fixed skies at opposite hours and the four legacy phases', t => {
  inZone(TARGET_ZONE, () => {
    assert.deepEqual(SKY_CATALOGUE.map(({ id, name, referenceMinute, stops }) => ({ id, name, minute: referenceMinute, stops })), EXPECTED_SKIES);
    const worst = {};
    const anchors = new Map();
    for (const expected of EXPECTED_SKIES) {
      const fixed = getPondThemeState(atCivilTime('2026-06-21', 2 * 60 * MINUTE), expected.id);
      assert.deepEqual(fixed, getPondThemeState(atCivilTime('2026-12-21', 14 * 60 * MINUTE), expected.id));
      assert.equal(fixed.sky.current.id, expected.id);
      assert.equal(fixed.sky.next.id, expected.id);
      assert.equal(fixed.sky.progress, 0);
      assert.deepEqual(fixed.sky.stops, expected.stops);
      checkContrast(fixed, expected.id, worst);
      anchors.set(expected.id, fixed.palette);
      t.diagnostic(expected.name + ' at 02:00 and 14:00 ' + expected.stops.join(' ')
        + ' water ' + fixed.palette.water + ' waterDeep ' + fixed.palette.waterDeep
        + ' surface ' + fixed.palette.surface + ' page ' + fixed.palette.page
        + ' muted ' + fixed.palette.surfaceMuted + ' header ' + fixed.palette.header
        + ' action ' + fixed.palette.action + ' selected ' + fixed.palette.accentSubtle);
    }
    for (const role of ['header', 'action', 'accentSubtle', ...SURFACES]) {
      assert.equal(new Set([...anchors.values()].map(palette => palette[role])).size, EXPECTED_SKIES.length, role);
      for (const palette of anchors.values()) assert.match(palette[role], /^#[0-9a-f]{6}$/i, role);
    }
    for (const id of ['morning-haze', 'high-noon', 'midnight']) {
      const [red, green, blue] = rgb(anchors.get(id).action);
      assert.ok(blue > green && green > red && blue - red >= 60, id + ' lake blue action');
    }
    for (const id of ['afternoon-gold', 'golden-hour']) {
      const [red, green, blue] = rgb(anchors.get(id).action);
      assert.ok(red > green && green > blue && red - blue >= 60, id + ' ochre or copper action');
    }
    const violet = anchors.get('dusk-violet');
    const [violetRed, violetGreen, violetBlue] = rgb(violet.action);
    assert.ok(violetBlue > violetRed && violetRed > violetGreen && violetBlue - violetGreen >= 90,
      'Dusk Violet lilac action');
    const sunset = anchors.get('sunset-fire');
    const [headerRed, headerGreen, headerBlue] = rgb(sunset.header);
    const [paperRed, paperGreen, paperBlue] = rgb(sunset.surface);
    const [actionRed, actionGreen, actionBlue] = rgb(sunset.action);
    assert.ok(headerBlue > headerRed && headerRed > headerGreen && headerBlue < 100, 'Sunset Fire plum header');
    assert.ok(paperRed > paperGreen && paperGreen > paperBlue && paperGreen > 190, 'Sunset Fire peach paper');
    assert.ok(actionRed > actionBlue && actionBlue > actionGreen + 30, 'Sunset Fire mulberry action');
    assert.ok(largestChannelDifference({ action: sunset.action }, { action: sunset.danger }).delta >= 30,
      'Sunset Fire action and error have distinct colours');
    for (const [phase, id] of Object.entries({ dawn: 'first-light', day: 'high-noon', dusk: 'sunset-fire', night: 'midnight' })) {
      const migrated = parseAppearance(JSON.stringify({ lighting: phase, atmosphere: 'still' }));
      assert.deepEqual(migrated, { lighting: id, atmosphere: 'still' });
      const legacy = getPondThemeState(atCivilTime('2026-06-21'), migrated.lighting);
      assert.equal(legacy.phase, phase);
      assert.deepEqual(legacy, getPondThemeState(atCivilTime('2026-06-21'), id));
    }
    const vars = buildPondCssVars(getPondThemeState(atCivilTime('2026-06-21'), 'first-light').palette);
    assert.equal(vars['--color-primary-500'], vars['--pond-action']);
    assert.equal(vars['--color-primary-700'], vars['--pond-action-hover']);
    const sunsetVars = buildPondCssVars(sunset);
    assert.equal(sunsetVars['--pond-header'], rgb(sunset.header).join(' '));
    assert.equal(sunsetVars['--pond-on-header'], rgb(sunset.onHeader).join(' '));
    assert.equal(vars['--color-background-300'], vars['--pond-border']);
    assert.equal(vars['--color-outline-400'], vars['--pond-border']);
    assert.equal(vars['--color-indicator-info'], vars['--pond-focus']);
    t.diagnostic('Worst fixed contrast ' + JSON.stringify(worst));
  });
});

test('civil anchors match the reference fractions and every adjacent sky blends without an anchor jump', t => {
  inZone(TARGET_ZONE, () => {
    const wraps = [];
    const coveredPairs = new Set();
    for (const date of [...SEASONS, ...CLOCK_CHANGES, '2026-04-29', '2026-06-20', '2028-02-29', '2026-12-31']) {
      const tomorrow = new Date(Date.parse(date) + DAY).toISOString().slice(0, 10);
      const anchors = expectedAnchors(date);
      const followingDawn = expectedAnchors(tomorrow)[0];
      assert.deepEqual(anchors, [...anchors].sort((a, b) => a - b));
      const window = getSeasonalSolarWindow(atCivilTime(date, 12 * 60 * MINUTE));
      const { sunriseStart, dayStart, sunsetStart, nightStart } = window;
      assert.deepEqual([sunriseStart, dayStart, sunsetStart, nightStart].map(hour => Math.round(hour * 60 * MINUTE)),
        [anchors[1], anchors[3], anchors[6], anchors[8]]);
      const anchorSamples = [];
      for (const [i, start] of anchors.entries()) {
        const current = EXPECTED_SKIES[i];
        const next = EXPECTED_SKIES[(i + 1) % EXPECTED_SKIES.length];
        const previous = EXPECTED_SKIES.at(i - 1);
        const end = anchors[i + 1] ?? DAY + followingDawn;
        const sample = offset => getPondThemeState(atCivilTime(date, offset));
        assert.ok(end > start);
        const exact = sample(start);
        assert.deepEqual(exact.sky.stops, current.stops);
        assert.equal(exact.sky.progress, 0);
        assert.equal(exact.sky.current.id, current.id);
        assert.equal(exact.sky.next.id, next.id);
        assert.deepEqual(exact.palette, getPondThemeState(atCivilTime(date), current.id).palette);
        const beforeTheme = sample(start - 1_000);
        const afterTheme = sample(start + 1_000);
        const { sky: before } = beforeTheme;
        const { sky: after } = afterTheme;
        for (const side of [beforeTheme, afterTheme]) {
          const jump = largestChannelDifference(paletteTokens(exact, [...TINTS, ...UI_FILLS]),
            paletteTokens(side, [...TINTS, ...UI_FILLS]));
          assert.ok(jump.delta <= 1, date + ' ' + current.id + ' ' + JSON.stringify(jump));
        }
        assert.equal(before.current.id, previous.id);
        assert.equal(after.current.id, current.id);
        assert.ok(largestChannelDifference(before.stops, exact.sky.stops).delta <= 1);
        assert.ok(largestChannelDifference(exact.sky.stops, after.stops).delta <= 1);
        anchorSamples.push([current.id, timeLabel(start), before.stops.join(' '), current.stops.join(' '), after.stops.join(' ')]);

        const duration = end - start;
        const midTheme = sample(start + Math.round(duration / 2));
        const { sky: midpoint } = midTheme;
        const fixedNext = getPondThemeState(atCivilTime(date), next.id);
        for (const role of [...UI_FILLS, 'page']) {
          const from = rgb(exact.palette[role]);
          const to = rgb(fixedNext.palette[role]);
          for (const [channel, value] of rgb(midTheme.palette[role]).entries()) {
            assert.ok(Math.abs(value - (from[channel] + to[channel]) / 2) <= 0.5,
              date + ' ' + current.id + ' midpoint ' + role);
          }
        }
        assert.equal(midpoint.current.id, current.id);
        assert.equal(midpoint.next.id, next.id);
        const max = largestChannelDifference(current.stops, next.stops).delta;
        for (const [index, stop] of midpoint.stops.entries()) {
          const from = rgb(current.stops[index]);
          const to = rgb(next.stops[index]);
          rgb(stop).forEach((channel, n) => assert.ok(Math.abs(channel - (from[n] + to[n]) / 2) <= 0.5));
        }
        assert.ok(Math.abs(midpoint.progress - 0.5) < 1e-6);
        const quarterOffset = Math.round(duration / 4);
        const quarter = sample(start + quarterOffset).sky.progress;
        const p = quarterOffset / duration;
        const smoothstep = p * p * (3 - 2 * p);
        if (max * 1.5 * STEP <= 3 * duration) {
          assert.ok(Math.abs(quarter - smoothstep) < 1e-10, date + ' ' + current.id);
        } else {
          assert.ok(Math.abs(quarter - smoothstep) > 1e-6, date + ' ' + current.id);
        }
        coveredPairs.add(current.id + ' -> ' + next.id);
      }
      const beforeMidnight = getPondThemeState(atCivilTime(date, DAY - STEP)).sky;
      const midnight = getPondThemeState(atCivilTime(tomorrow)).sky;
      const afterMidnight = getPondThemeState(atCivilTime(tomorrow, STEP)).sky;
      assert.ok(beforeMidnight.progress < midnight.progress && midnight.progress < afterMidnight.progress);
      const x = (30 * MINUTE) / (30 * MINUTE + followingDawn);
      assert.ok(Math.abs(midnight.progress - x * x * (3 - 2 * x)) < 1e-12);
      wraps.push({ date, nextDawn: timeLabel(followingDawn), spanMinutes: (followingDawn + 30 * MINUTE) / MINUTE,
        before: beforeMidnight.progress, midnight: midnight.progress, after: afterMidnight.progress });
      t.diagnostic(date + ' local anchor, stops at -1s, exact, +1s ' + JSON.stringify(anchorSamples));
    }
    assert.equal(coveredPairs.size, 10);
    t.diagnostic('Adjacent pairs ' + JSON.stringify([...coveredPairs]));
    t.diagnostic('Overnight wrap ' + JSON.stringify(wraps));
  });
});

test('seasonal clock and contrast matrix at 30-second resolution', t => {
  const matrix = [
    [TARGET_ZONE, [...SEASONS, ...CLOCK_CHANGES]],
    ['Europe/Berlin', ['2026-03-29', '2026-10-25']],
    ['Australia/Sydney', ['2026-04-05', '2026-10-04']],
    ['Asia/Kolkata', ['2026-06-21']],
  ];
  for (const [zone, dates] of matrix) {
    inZone(zone, () => {
      for (const date of dates) {
        const start = atCivilTime(date).getTime();
        const end = atCivilTime(date, 0, 1).getTime();
        const worst = {};
        const jumps = [];
        const polaritySwitches = [];
        let uiMax = { delta: 0 };
        let midnight;
        let skyMax = { delta: 0 };
        let decorativeMax = { delta: 0 };
        let waterMax = { delta: 0 };
        let tintMax = { delta: 0 };
        let readingSurfaceMax = { delta: 0 };
        let editorFocusMin = { ratio: Infinity };
        let nativeInputFocusMin = { ratio: Infinity };
        let previous;
        let before;
        for (let time = start; time <= end; time += STEP) {
          const now = new Date(time);
          const theme = getPondThemeState(now);
          checkContrast(theme, stamp(now), worst);
          const editorRatio = contrastRatio(theme.palette.accentSubtle, theme.palette.surface);
          if (editorRatio < editorFocusMin.ratio) editorFocusMin = { ratio: editorRatio, at: stamp(now) };
          const nativeRatio = contrastRatio(theme.palette.actionHover, theme.palette.surfaceMuted);
          if (nativeRatio < nativeInputFocusMin.ratio) nativeInputFocusMin = { ratio: nativeRatio, at: stamp(now) };
          if (previous) {
            assert.ok(theme.nightBlend >= 0 && theme.nightBlend <= 1);
            const ui = largestChannelDifference(paletteTokens(before, UI_FILLS), paletteTokens(theme, UI_FILLS));
            const tints = largestChannelDifference(paletteTokens(before, TINTS), paletteTokens(theme, TINTS));
            const pageSwitch = theme.isDarkStatusBar !== before.isDarkStatusBar;
            const headerSwitch = usesLightInk(theme.palette.header) !== usesLightInk(before.palette.header);
            if (pageSwitch || headerSwitch) {
              polaritySwitches.push({ page: pageSwitch, header: headerSwitch, at: stamp(now), ui, tints,
                body: [before.palette.text, theme.palette.text], headerText: [before.palette.onHeader, theme.palette.onHeader] });
            }
            if (time === end) midnight = { ui, tints };
            const sky = largestChannelDifference(before.sky.stops, theme.sky.stops);
            const decoration = largestChannelDifference(paletteTokens(before, DECORATIVE), paletteTokens(theme, DECORATIVE));
            if (civilTime(now) - civilTime(previous) === STEP) {
              skyMax = updateMaximum(skyMax, sky, now);
              decorativeMax = updateMaximum(decorativeMax, decoration, now);
              waterMax = updateMaximum(waterMax, largestChannelDifference(
                paletteTokens(before, ['water', 'waterDeep']), paletteTokens(theme, ['water', 'waterDeep'])), now);
              readingSurfaceMax = updateMaximum(readingSurfaceMax, largestChannelDifference(
                paletteTokens(before, SURFACES), paletteTokens(theme, SURFACES)), now);
              tintMax = updateMaximum(tintMax, tints, now);
              uiMax = updateMaximum(uiMax, ui, now);
            } else {
              assert.notEqual(previous.getTimezoneOffset(), now.getTimezoneOffset());
              jumps.push({ from: stamp(previous), to: stamp(now), offsets: [previous.getTimezoneOffset(), now.getTimezoneOffset()],
                skyDelta: sky.delta, decorativeDelta: decoration.delta, current: theme.sky.current.id,
                progress: theme.sky.progress });
            }
          }
          previous = now;
          before = theme;
        }
        assert.equal(polaritySwitches.filter(switches => switches.page).length, 2);
        assert.equal(polaritySwitches.filter(switches => switches.header).length, 2);
        assert.equal(jumps.length, (end - start) === DAY ? 0 : 1);
        assert.ok(midnight.ui.delta <= 3 && midnight.tints.delta <= 3, JSON.stringify(midnight));
        const evidence = { zone, date, ticks: (end - start) / STEP, skyMax, decorativeMax, waterMax, readingSurfaceMax, tintMax, uiMax, polaritySwitches, midnight,
          worst, editorFocusMin, nativeInputFocusMin, jumps };
        t.diagnostic(JSON.stringify(evidence));
        assert.ok(skyMax.delta <= 3, JSON.stringify(evidence));
        assert.ok(decorativeMax.delta <= 3, JSON.stringify(evidence));
        assert.ok(readingSurfaceMax.delta <= 3, JSON.stringify(evidence));
        assert.ok(tintMax.delta <= 3, JSON.stringify(evidence));
        assert.ok(uiMax.delta <= 3, JSON.stringify(evidence));
      }
    });
  }
});

test('DST repeats use the same civil colours and spring gaps resolve directly', t => {
  const instant = new Date('2026-06-21T16:00:00.000Z');
  inZone(TARGET_ZONE, () => {
    const first = new Date('2026-11-01T05:30:00.000Z');
    const repeated = new Date('2026-11-01T06:30:00.000Z');
    assert.notEqual(first.getTimezoneOffset(), repeated.getTimezoneOffset());
    assert.equal(stamp(first), stamp(repeated));
    assert.deepEqual(getPondThemeState(first), getPondThemeState(repeated));
    const before = new Date('2026-03-08T06:59:30.000Z');
    const after = new Date('2026-03-08T07:00:00.000Z');
    assert.equal(after - before, STEP);
    assert.equal(civilTime(after) - civilTime(before), 60 * MINUTE + STEP);
    const morning = getPondThemeState(after);
    const dawn = expectedAnchors('2026-03-08')[0];
    const elapsed = (210 * MINUTE) / (30 * MINUTE + dawn);
    assert.ok(Math.abs(morning.sky.progress - elapsed ** 2 * (3 - 2 * elapsed)) < 1e-12);
    assert.equal(morning.sky.current.id, 'midnight');
    assert.equal(getPondThemeState(instant).sky.current.id, 'high-noon');
    t.diagnostic('Toronto ' + stamp(instant) + ' High Noon. Spring ' + stamp(before) + ' -> ' + stamp(after));
  });
  inZone('Asia/Kolkata', () => {
    assert.equal(stamp(instant), '2026-06-21T21:30:00.000');
    assert.equal(getPondThemeState(instant).sky.current.id, 'dusk-violet');
    t.diagnostic('Kolkata ' + stamp(instant) + ' Dusk Violet at the same instant');
  });
});

test('the cap changes only intervals whose smoothstep peak would exceed three RGB levels', t => {
  inZone(TARGET_ZONE, () => {
    const affected = new Map();
    for (let time = Date.parse('2026-01-01'); time < Date.parse('2027-01-01'); time += DAY) {
      const date = new Date(time).toISOString().slice(0, 10);
      const anchors = expectedAnchors(date);
      for (let i = 0; i < anchors.length - 1; i++) {
        const start = anchors[i];
        const duration = anchors[i + 1] - start;
        const current = EXPECTED_SKIES[i];
        const next = EXPECTED_SKIES[i + 1];
        const max = largestChannelDifference(current.stops, next.stops).delta;
        const peak = max * 1.5 * STEP / duration;
        assert.ok(max * STEP / duration < 3, current.id + ' has room for easing');
        if (peak <= 3) continue;
        const key = current.id + ' -> ' + next.id;
        const previous = affected.get(key);
        affected.set(key, { first: previous?.first ?? date, last: date, days: (previous?.days ?? 0) + 1,
          worstOriginalPeak: Math.max(previous?.worstOriginalPeak ?? 0, peak) });
      }
    }
    assert.deepEqual([...affected.keys()], ['blue-hour -> first-light']);
    t.diagnostic('Unrounded smoothstep peak RGB levels per tick across all 2026 anchor intervals ' + JSON.stringify([...affected]));
    const before = getPondThemeState(atCivilTime('2026-06-21', 280 * MINUTE)).sky;
    const after = getPondThemeState(atCivilTime('2026-06-21', 280 * MINUTE + STEP)).sky;
    const anchors = expectedAnchors('2026-06-21');
    const baseChannel = elapsed => Math.round(62 + 103 * elapsed ** 2 * (3 - 2 * elapsed));
    const x = (280 * MINUTE - anchors[1]) / (anchors[2] - anchors[1]);
    const next = x + STEP / (anchors[2] - anchors[1]);
    assert.deepEqual([baseChannel(x), baseChannel(next)], [117, 122]);
    const limited = [rgb(before.stops[1])[0], rgb(after.stops[1])[0]];
    assert.ok(limited[1] - limited[0] <= 3);
    t.diagnostic('Toronto June 21 04:40:00 to 04:40:30 second-stop red, original 117 -> 122, capped ' + limited.join(' -> '));
  });
});
