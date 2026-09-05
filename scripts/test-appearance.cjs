const fs = require('node:fs');
const Module = require('node:module');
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
const { getPondThemeState, getPresetTheme, contrastRatio, buildPondCssVars } = require('../src/lib/theme/pondTheme.ts');
const { parseAppearance, getMotionScale } = require('../src/lib/theme/appearance.ts');
if (original) require.extensions['.ts'] = original; else delete require.extensions['.ts'];

test('appearance recovers from invalid or obsolete local storage', () => {
  for (const value of [null, '{', 'null', '42', '{"lighting":"unknown","atmosphere":"unknown"}']) {
    assert.deepEqual(parseAppearance(value), { lighting: 'automatic', atmosphere: 'full' });
  }
  assert.deepEqual(parseAppearance('{"lighting":"night","atmosphere":"still"}'), { lighting: 'night', atmosphere: 'still' });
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
function check(theme, label) {
  const p = theme.palette;
  for (const foreground of ['text','textSoft','subtext','subtextLight','accent','danger']) {
    for (const background of ['page','surface','surfaceMuted','pageSoft']) {
      assert.ok(contrastRatio(p[foreground], p[background]) >= 4.5, label + ': ' + foreground + '/' + background + ' = ' + contrastRatio(p[foreground], p[background]));
    }
  }
  assert.ok(contrastRatio(p.onAccent, p.action) >= 4.5, label + ': action contrast');
  assert.equal(buildPondCssVars(p)['--color-primary-500'], buildPondCssVars(p)['--pond-action']);
}
test('all presets have readable text and action labels', () => {
  for (const phase of ['day','dawn','dusk','night']) check(getPresetTheme(phase), phase);
});
test('automatic lighting stays readable through seasonal transitions', () => {
  for (const month of [0, 2, 5, 8, 11]) {
    for (let minute = 0; minute < 1440; minute += 5) {
      check(getPondThemeState(new Date(2026, month, 15, 0, minute)), month + '/' + minute);
    }
  }
});
