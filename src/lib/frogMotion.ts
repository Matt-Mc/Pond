import type { FrogConditions, FrogFrame } from './frogSceneTypes';

type MovingIntensity = Exclude<FrogConditions['motion'], 'still'>;
type Point = { x: number; y: number };
type WaterPhase = { kind: 'enter' | 'swim'; elapsed: number; intensity: MovingIntensity };
type ReturnPhase = { kind: 'return'; elapsed: number; from: Point; lead: Point; facing: FrogFrame['facing']; wetness: number };
type TimedPhase = { kind: 'rest' | 'doze' | 'wake' | 'land'; elapsed: number } | WaterPhase | { kind: 'hop'; elapsed: number; intensity: MovingIntensity } | ReturnPhase;
type Phase = TimedPhase | { kind: 'still' | 'sleep' };
interface FrogState { light: FrogConditions['light']; motion: FrogConditions['motion']; phase: Phase }

const pad: Point = { x: 0, y: 0 };
const water: Point = { x: -30, y: 28 };
const swimSettings = {
  full: { swim: 3600, enter: 750, hop: 680, rest: 18000, range: 68, depth: 14, lift: 34 },
  gentle: { swim: 3000, enter: 850, hop: 640, rest: 36000, range: 25, depth: 8, lift: 20 },
};
const returnMs = 1700, landMs = 850, eyelidMs = 460, wakeMs = eyelidMs + 550;
const isDark = (l: FrogConditions['light']) => l === 'dusk' || l === 'night';
const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function createFrog({ light, motion }: FrogConditions): FrogState {
  if (motion === 'still') return { light, motion, phase: { kind: 'still' } };
  if (light === 'night') return { light, motion, phase: { kind: 'sleep' } };
  if (light === 'dusk') return { light, motion, phase: { kind: 'doze', elapsed: 0 } };
  if (light === 'dawn') return { light, motion, phase: { kind: 'wake', elapsed: eyelidMs } };
  return { light, motion, phase: { kind: 'swim', elapsed: 0, intensity: motion } };
}

function phaseDuration(phase: TimedPhase, intensity: MovingIntensity) {
  switch (phase.kind) {
    case 'rest': return swimSettings[intensity].rest;
    case 'land': return landMs;
    case 'doze': return eyelidMs;
    case 'wake': return wakeMs;
    case 'return': return returnMs;
    case 'enter': case 'swim': case 'hop': return swimSettings[phase.intensity][phase.kind];
  }
}

function nextPhase(phase: TimedPhase, dark: boolean, intensity: MovingIntensity): Phase {
  if (phase.kind === 'rest' || phase.kind === 'wake') return { kind: 'enter', elapsed: 0, intensity };
  if (phase.kind === 'enter') return { kind: 'swim', elapsed: 0, intensity };
  if (phase.kind === 'swim' || phase.kind === 'return') return { kind: 'hop', elapsed: 0, intensity };
  if (phase.kind === 'hop') return { kind: 'land', elapsed: 0 };
  if (phase.kind === 'land') return dark ? { kind: 'doze', elapsed: 0 } : { kind: 'rest', elapsed: 0 };
  return { kind: 'sleep' };
}

function swimPoint(phase: WaterPhase, elapsed: number): Point {
  const s = swimSettings[phase.intensity];
  if (phase.kind === 'enter') {
    const p = Math.min(1, elapsed / s.enter);
    return lerp(pad, water, p * p * (3 - 2 * p));
  }
  const p = elapsed / s.swim, out = Math.sin(Math.PI * p) ** 2;
  return { x: water.x - s.range * out, y: water.y + s.depth * out * (1 + 0.5 * Math.cos(Math.PI * p)) };
}

function returnPoint({ from, lead }: ReturnPhase, p: number): Point {
  const q = 1 - p, a = q ** 3, b = 3 * q * q * p, c = 3 * q * p * p, d = p ** 3;
  return { x: from.x * a + lead.x * b + (water.x - 12) * c + water.x * d, y: from.y * a + lead.y * b + (water.y + 3) * c + water.y * d };
}

function reconcile(state: FrogState, { light, motion }: FrogConditions): FrogState {
  if (state.light === light && state.motion === motion) return state;
  if (motion === 'still') return createFrog({ light, motion });
  let phase = state.phase;
  if (phase.kind === 'still') {
    phase = isDark(light) ? { kind: 'sleep' } : { kind: 'wake', elapsed: isDark(state.light) ? 0 : eyelidMs };
  } else if (isDark(light)) {
    if (phase.kind === 'swim' || phase.kind === 'enter') {
      const from = swimPoint(phase, phase.elapsed);
      const before = swimPoint(phase, Math.max(0, phase.elapsed - 1));
      const after = swimPoint(phase, Math.min(swimSettings[phase.intensity][phase.kind], phase.elapsed + 1));
      const lead = { x: from.x + (after.x - before.x) * returnMs / 6, y: from.y + (after.y - before.y) * returnMs / 6 };
      const wetness = phase.kind === 'enter' ? phase.elapsed / swimSettings[phase.intensity].enter : 1;
      phase = { kind: 'return', elapsed: 0, from, lead, facing: frogFrame(state).facing, wetness };
    } else if (phase.kind === 'rest' || phase.kind === 'wake') {
      phase = { kind: 'doze', elapsed: phase.kind === 'wake' ? Math.max(0, eyelidMs - phase.elapsed) : 0 };
    }
  } else if (phase.kind === 'sleep' || phase.kind === 'doze') {
    phase = { kind: 'wake', elapsed: phase.kind === 'doze' ? eyelidMs - phase.elapsed : 0 };
  }
  return { light, motion, phase };
}

export function advanceFrog(state: FrogState, conditions: FrogConditions, deltaMs: number): FrogState {
  const cur = reconcile(state, conditions);
  const intensity = cur.motion;
  if (intensity === 'still' || !Number.isFinite(deltaMs) || deltaMs <= 0) return cur;
  let phase = cur.phase, rem = deltaMs;
  const dark = isDark(cur.light);
  while ('elapsed' in phase && rem > 0) {
    const untilNext = Math.max(0, phaseDuration(phase, intensity) - phase.elapsed);
    if (rem < untilNext) { phase = { ...phase, elapsed: phase.elapsed + rem }; break; }
    rem -= untilNext;
    phase = nextPhase(phase, dark, intensity);
    if (phase.kind === 'rest') {
      const { rest, enter, swim, hop } = swimSettings[intensity];
      rem %= rest + enter + swim + hop + landMs;
    }
  }
  return phase === cur.phase ? cur : { ...cur, phase };
}

export function frogFrameDelay({ motion, phase }: FrogState): number | null {
  if (motion === 'still' || phase.kind === 'sleep') return null;
  return phase.kind === 'rest' ? Math.max(0, swimSettings[motion].rest - phase.elapsed) : 0;
}

export function frogFrame(state: FrogState): FrogFrame {
  const { phase } = state;
  const base: FrogFrame = { ...pad, pose: 'resting', facing: 1, eyesClosed: 0, extension: 0, wake: 0, ripple: null };
  switch (phase.kind) {
    case 'still': return isDark(state.light) ? { ...base, pose: 'sleeping', eyesClosed: 1 } : base;
    case 'sleep': return { ...base, pose: 'sleeping', eyesClosed: 1 };
    case 'doze': return { ...base, eyesClosed: phase.elapsed / eyelidMs };
    case 'wake': return { ...base, eyesClosed: Math.max(0, 1 - phase.elapsed / eyelidMs) };
    case 'rest': return base;
    case 'land': return { ...base, ripple: phase.elapsed / landMs };
    case 'enter': {
      const p = phase.elapsed / swimSettings[phase.intensity].enter;
      return { ...base, ...swimPoint(phase, phase.elapsed), pose: 'swimming', facing: -1, wake: p * 0.7, extension: p * 0.15 };
    }
    case 'swim': {
      const p = phase.elapsed / swimSettings[phase.intensity].swim;
      return { ...base, ...swimPoint(phase, phase.elapsed), pose: 'swimming', facing: p < 0.5 ? -1 : 1, wake: 0.7, extension: 0.15 };
    }
    case 'return': {
      const p = phase.elapsed / returnMs;
      const facing = p === 0 ? phase.facing : returnPoint(phase, Math.min(1, p + 0.001)).x < returnPoint(phase, Math.max(0, p - 0.001)).x ? -1 : 1;
      const w = Math.min(1, phase.wetness + p * 4);
      return { ...base, ...returnPoint(phase, p), pose: 'swimming', facing, wake: w * 0.7, extension: w * 0.15 };
    }
    case 'hop': {
      const s = swimSettings[phase.intensity], p = phase.elapsed / s.hop, pos = lerp(water, pad, p), arc = Math.sin(p * Math.PI);
      return { ...base, ...pos, y: pos.y - s.lift * arc, pose: 'hopping', extension: arc };
    }
  }
}
