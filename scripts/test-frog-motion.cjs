const fs = require('node:fs');
const ts = require('typescript');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const original = require.extensions['.ts'];
let frogMotion;
try {
  require.extensions['.ts'] = (module, filename) => {
    const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    module._compile(source, filename);
  };
  frogMotion = require('../src/lib/frogMotion.ts');
} finally {
  if (original) require.extensions['.ts'] = original;
  else delete require.extensions['.ts'];
}

const { createFrog, advanceFrog, frogFrame } = frogMotion;
const frameMs = 16;
const fullDay = { light: 'day', motion: 'full' };
const fullNight = { light: 'night', motion: 'full' };

function trackFrog(initialConditions) {
  let state = createFrog(initialConditions);
  return {
    frame: () => frogFrame(state),
    advance(conditions, deltaMs = frameMs) {
      state = advanceFrog(state, conditions, deltaMs);
      return frogFrame(state);
    },
  };
}

function observe(frog, conditions, durationMs, stopAt = () => false) {
  const frames = [];
  for (let elapsed = 0; elapsed < durationMs; elapsed += frameMs) {
    const frame = frog.advance(conditions);
    frames.push(frame);
    if (stopAt(frame)) break;
  }
  return frames;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function assertOnPad(frame) {
  assert.ok(frame.x === 0 && frame.y === 0, `Feet should meet the pad at (0, 0), got (${frame.x}, ${frame.y})`);
}

function assertSleeping(frame) {
  assert.equal(frame.pose, 'sleeping');
  assert.equal(frame.eyesClosed, 1);
  assert.equal(frame.wake, 0);
  assert.equal(frame.ripple, null);
  assertOnPad(frame);
}

test('full daytime motion swims with a wake, hops onto the pad and rests through its landing ripple', () => {
  const frog = trackFrog(fullDay);
  if (frog.frame().pose !== 'swimming') {
    const entry = observe(frog, fullDay, 30000, frame => frame.pose === 'swimming');
    assert.equal(entry.at(-1).pose, 'swimming', 'The daytime frog should enter the water');
  }
  const approach = [frog.frame(), ...observe(frog, fullDay, 30000, frame => frame.pose === 'hopping')];
  const swimming = approach.filter(frame => frame.pose === 'swimming');
  assert.ok(swimming.length > 1, 'The frog should swim before taking off');
  assert.ok(distance(swimming[0], swimming.at(-1)) > 0, 'Swimming should change its position');
  assert.ok(swimming.some(frame => frame.wake > 0), 'Swimming should leave a wake');
  assert.equal(approach.at(-1).pose, 'hopping', 'The swim should lead to a hop');

  const jump = [approach.at(-1), ...observe(frog, fullDay, 3000, frame => frame.pose === 'resting')];
  assert.ok(jump.some(frame => frame.pose === 'hopping' && frame.y < 0), 'The hop should arc above the pad');
  assert.equal(jump.at(-1).pose, 'resting', 'The frog should land in a resting pose');
  assertOnPad(jump.at(-1));
  const rest = [jump.at(-1), ...observe(frog, fullDay, 1200)];
  for (const frame of rest) {
    assert.equal(frame.pose, 'resting', 'The frog should stay on the pad after landing');
    assertOnPad(frame);
    assert.equal(frame.wake, 0);
  }
  const ripples = rest.map(frame => frame.ripple).filter(progress => progress !== null);
  assert.ok(ripples.some(progress => progress > ripples[0]), 'A landing ripple should expand while the frog rests');
});

test('a swimming frog returns to the pad continuously as dusk becomes night', () => {
  const frog = trackFrog(fullDay);
  const origin = { x: 0, y: 0 };
  const isAway = frame => frame.pose === 'swimming' && distance(frame, origin) > 16;
  const first = frog.frame();
  const start = isAway(first) ? first : observe(frog, fullDay, 30000, isAway).at(-1);
  assert.ok(isAway(start), 'Start dusk with the frog swimming away from the pad');
  const dusk = { light: 'dusk', motion: 'full' };
  const duskFrames = observe(frog, dusk, 480);
  const nightFrames = observe(frog, fullNight, 15000, frame => frame.pose === 'sleeping' && frame.eyesClosed === 1);
  const route = [start, ...duskFrames, ...nightFrames];
  const maxStep = distance(start, origin) / 2;
  for (let index = 1; index < route.length; index++) {
    assert.ok(distance(route[index - 1], route[index]) < maxStep, 'The frog should travel home without snapping to the pad');
  }
  const takeoff = route.findIndex(frame => frame.pose === 'hopping');
  assert.ok(takeoff > 0, 'The returning frog should hop onto the pad');
  assert.ok(route.slice(takeoff + 1, -1).some(frame => distance(frame, origin) === 0 && frame.eyesClosed < 1),
    'The frog should settle on the pad before falling asleep');
  assertSleeping(route.at(-1));
  assert.deepEqual(frog.advance(fullNight, 30000), route.at(-1));
});

test('launching at night shows a settled sleeping frog on the first frame', () => {
  for (const motion of ['full', 'gentle', 'still']) {
    const conditions = { light: 'night', motion };
    const frog = trackFrog(conditions);
    const first = frog.frame();
    assertSleeping(first);
    assert.deepEqual(frog.advance(conditions, frameMs), first);
    assert.deepEqual(frog.advance(conditions, 30000), first);
  }
});

test('at dawn the frog opens its eyes on the pad before returning to the water', () => {
  const frog = trackFrog(fullNight);
  assertSleeping(frog.frame());
  const dawn = { light: 'dawn', motion: 'full' };
  const frames = observe(frog, dawn, 30000, frame => frame.pose === 'swimming');
  const firstMovement = frames.findIndex(frame => frame.pose === 'hopping' || frame.pose === 'swimming');
  assert.ok(firstMovement > 0, 'A wake-up pose should precede movement');
  const waking = frames.slice(0, firstMovement);
  for (const frame of waking) assertOnPad(frame);
  assert.ok(waking.some(frame => frame.eyesClosed === 0), 'The frog should open its eyes before leaving the pad');
  assert.equal(frames.at(-1).pose, 'swimming', 'The frog should return to the water at dawn');
  assert.equal(frames.at(-1).eyesClosed, 0);
});

test('still motion holds an awake daytime pose and a sleeping nighttime pose', () => {
  const day = { light: 'day', motion: 'still' };
  const night = { light: 'night', motion: 'still' };
  const frog = trackFrog(day);
  const awake = frog.frame();
  assert.equal(awake.pose, 'resting');
  assert.equal(awake.eyesClosed, 0);
  assert.equal(awake.wake, 0);
  assert.equal(awake.ripple, null);
  assertOnPad(awake);
  assert.deepEqual(frog.advance(day), awake);
  assert.deepEqual(frog.advance(day, 30000), awake);
  const asleep = frog.advance(night);
  assertSleeping(asleep);
  assert.deepEqual(frog.advance(night, 30000), asleep);
  assert.deepEqual(frog.advance(day), awake);
});

test('gentle daytime motion travels less and spends more time resting than full motion', () => {
  function measure(conditions) {
    const frog = trackFrog(conditions);
    const frames = [frog.frame(), ...observe(frog, conditions, 60000)];
    let distanceTraveled = 0;
    for (let index = 1; index < frames.length; index++) {
      distanceTraveled += distance(frames[index - 1], frames[index]);
    }
    const restingFrames = frames.filter(frame => frame.pose === 'resting').length;
    return { distanceTraveled, restingFrames };
  }

  const full = measure(fullDay);
  const gentle = measure({ light: 'day', motion: 'gentle' });
  assert.ok(gentle.distanceTraveled < full.distanceTraveled, 'Gentle motion should cover less distance');
  assert.ok(gentle.restingFrames > full.restingFrames, 'Gentle motion should favor staying on the pad');
});
