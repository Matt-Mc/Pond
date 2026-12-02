import type { FrogConditions, FrogFrame } from './frogSceneTypes';

type MovingIntensity = Exclude<FrogConditions['motion'], 'still'>;

interface Point {
  x: number;
  y: number;
}

type WaterPhase = { kind: 'enter' | 'swim'; elapsed: number; intensity: MovingIntensity };

type ReturnPhase = {
  kind: 'return';
  elapsed: number;
  from: Point;
  lead: Point;
  facing: FrogFrame['facing'];
  wetness: number;
};

type TimedPhase =
  | { kind: 'rest' | 'doze' | 'wake' | 'land'; elapsed: number }
  | WaterPhase
  | { kind: 'hop'; elapsed: number; intensity: MovingIntensity }
  | ReturnPhase;

type Phase = TimedPhase | { kind: 'still' | 'sleep' };

interface FrogState {
  light: FrogConditions['light'];
  motion: FrogConditions['motion'];
  phase: Phase;
}

const pad: Point = { x: 0, y: 0 };
const water: Point = { x: -30, y: 28 };
const swimSettings = {
  full: { swim: 3600, enter: 750, hop: 680, rest: 18000, range: 68, depth: 14, lift: 34 },
  gentle: { swim: 3000, enter: 850, hop: 640, rest: 36000, range: 25, depth: 8, lift: 20 },
};

const returnMs = 1700;
const landMs = 850;
const eyelidMs = 460;
const wakeMs = eyelidMs + 550;

function isDark(light: FrogConditions['light']) {
  return light === 'dusk' || light === 'night';
}

export function createFrog(conditions: FrogConditions): FrogState {
  const { light, motion } = conditions;
  if (motion === 'still') return { light, motion, phase: { kind: 'still' } };
  if (light === 'night') return { light, motion, phase: { kind: 'sleep' } };
  if (light === 'dusk') return { light, motion, phase: { kind: 'doze', elapsed: 0 } };
  if (light === 'dawn') return { light, motion, phase: { kind: 'wake', elapsed: eyelidMs } };
  return { light, motion, phase: { kind: 'swim', elapsed: 0, intensity: motion } };
}

function phaseDuration(phase: TimedPhase, intensity: MovingIntensity) {
  switch (phase.kind) {
    case 'rest':
      return swimSettings[intensity].rest;
    case 'land':
      return landMs;
    case 'doze':
      return eyelidMs;
    case 'wake':
      return wakeMs;
    case 'return':
      return returnMs;
    case 'enter':
    case 'swim':
    case 'hop':
      return swimSettings[phase.intensity][phase.kind];
  }
}

function nextPhase(phase: TimedPhase, dark: boolean, intensity: MovingIntensity): Phase {
  switch (phase.kind) {
    case 'rest':
    case 'wake':
      return { kind: 'enter', elapsed: 0, intensity };
    case 'enter':
      return { kind: 'swim', elapsed: 0, intensity };
    case 'swim':
    case 'return':
      return { kind: 'hop', elapsed: 0, intensity };
    case 'hop':
      return { kind: 'land', elapsed: 0 };
    case 'land':
      return dark ? { kind: 'doze', elapsed: 0 } : { kind: 'rest', elapsed: 0 };
    case 'doze':
      return { kind: 'sleep' };
  }
}

function interpolate(from: Point, to: Point, progress: number): Point {
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress,
  };
}

function swimPoint(phase: WaterPhase, elapsed: number): Point {
  const settings = swimSettings[phase.intensity];
  if (phase.kind === 'enter') {
    const progress = Math.min(1, elapsed / settings.enter);
    return interpolate(pad, water, progress * progress * (3 - 2 * progress));
  }
  const progress = elapsed / settings.swim;
  const out = Math.sin(Math.PI * progress) ** 2;
  return {
    x: water.x - settings.range * out,
    y: water.y + settings.depth * out * (1 + 0.5 * Math.cos(Math.PI * progress)),
  };
}

function returnPoint({ from, lead }: ReturnPhase, progress: number): Point {
  const left = 1 - progress;
  const start = left ** 3;
  const first = 3 * left ** 2 * progress;
  const second = 3 * left * progress ** 2;
  const end = progress ** 3;
  return {
    x: from.x * start + lead.x * first + (water.x - 12) * second + water.x * end,
    y: from.y * start + lead.y * first + (water.y + 3) * second + water.y * end,
  };
}

function reconcile(state: FrogState, { light, motion }: FrogConditions): FrogState {
  if (state.light === light && state.motion === motion) return state;
  if (motion === 'still') return createFrog({ light, motion });

  let phase = state.phase;
  if (phase.kind === 'still') {
    if (isDark(light)) {
      phase = { kind: 'sleep' };
    } else {
      phase = { kind: 'wake', elapsed: isDark(state.light) ? 0 : eyelidMs };
    }
  } else if (isDark(light)) {
    if (phase.kind === 'swim' || phase.kind === 'enter') {
      const from = swimPoint(phase, phase.elapsed);
      const before = swimPoint(phase, Math.max(0, phase.elapsed - 1));
      const after = swimPoint(phase, Math.min(swimSettings[phase.intensity][phase.kind], phase.elapsed + 1));
      const lead = {
        x: from.x + (after.x - before.x) * returnMs / 6,
        y: from.y + (after.y - before.y) * returnMs / 6,
      };
      const wetness = phase.kind === 'enter' ? phase.elapsed / swimSettings[phase.intensity].enter : 1;
      phase = { kind: 'return', elapsed: 0, from, lead, facing: frogFrame(state).facing, wetness };
    } else if (phase.kind === 'rest' || phase.kind === 'wake') {
      const elapsed = phase.kind === 'wake' ? Math.max(0, eyelidMs - phase.elapsed) : 0;
      phase = { kind: 'doze', elapsed };
    }
  } else if (phase.kind === 'sleep' || phase.kind === 'doze') {
    const elapsed = phase.kind === 'doze' ? eyelidMs - phase.elapsed : 0;
    phase = { kind: 'wake', elapsed };
  }
  return { light, motion, phase };
}

export function advanceFrog(state: FrogState, conditions: FrogConditions, deltaMs: number): FrogState {
  const current = reconcile(state, conditions);
  const intensity = current.motion;
  if (intensity === 'still' || !Number.isFinite(deltaMs) || deltaMs <= 0) return current;

  let phase = current.phase;
  let remaining = deltaMs;
  const dark = isDark(current.light);
  while ('elapsed' in phase && remaining > 0) {
    const duration = phaseDuration(phase, intensity);
    const untilNext = Math.max(0, duration - phase.elapsed);
    if (remaining < untilNext) {
      phase = { ...phase, elapsed: phase.elapsed + remaining };
      break;
    }
    remaining -= untilNext;
    phase = nextPhase(phase, dark, intensity);
    if (phase.kind === 'rest') {
      const { rest, enter, swim, hop } = swimSettings[intensity];
      remaining %= rest + enter + swim + hop + landMs;
    }
  }
  return phase === current.phase ? current : { ...current, phase };
}

export function frogFrameDelay(state: FrogState): number | null {
  const { motion, phase } = state;
  if (motion === 'still' || phase.kind === 'sleep') return null;
  return phase.kind === 'rest' ? Math.max(0, swimSettings[motion].rest - phase.elapsed) : 0;
}

export function frogFrame(state: FrogState): FrogFrame {
  const { phase } = state;
  const resting: FrogFrame = {
    ...pad, pose: 'resting', facing: 1, eyesClosed: 0, extension: 0, wake: 0, ripple: null,
  };

  switch (phase.kind) {
    case 'still':
      return isDark(state.light) ? { ...resting, pose: 'sleeping', eyesClosed: 1 } : resting;
    case 'sleep':
      return { ...resting, pose: 'sleeping', eyesClosed: 1 };
    case 'doze':
      return { ...resting, eyesClosed: phase.elapsed / eyelidMs };
    case 'wake':
      return { ...resting, eyesClosed: Math.max(0, 1 - phase.elapsed / eyelidMs) };
    case 'rest':
      return resting;
    case 'land':
      return { ...resting, ripple: phase.elapsed / landMs };
    case 'enter': {
      const progress = phase.elapsed / swimSettings[phase.intensity].enter;
      return {
        ...resting, ...swimPoint(phase, phase.elapsed), pose: 'swimming',
        facing: -1, wake: progress * 0.7, extension: progress * 0.15,
      };
    }
    case 'swim': {
      const progress = phase.elapsed / swimSettings[phase.intensity].swim;
      return {
        ...resting, ...swimPoint(phase, phase.elapsed), pose: 'swimming',
        facing: progress < 0.5 ? -1 : 1, wake: 0.7, extension: 0.15,
      };
    }
    case 'return': {
      const progress = phase.elapsed / returnMs;
      const from = returnPoint(phase, Math.max(0, progress - 0.001));
      const to = returnPoint(phase, Math.min(1, progress + 0.001));
      const facing = progress === 0 ? phase.facing : to.x < from.x ? -1 : 1;
      const wetness = Math.min(1, phase.wetness + progress * 4);
      return {
        ...resting, ...returnPoint(phase, progress), pose: 'swimming',
        facing, wake: wetness * 0.7, extension: wetness * 0.15,
      };
    }
    case 'hop': {
      const settings = swimSettings[phase.intensity];
      const progress = phase.elapsed / settings.hop;
      const position = interpolate(water, pad, progress);
      const arc = Math.sin(progress * Math.PI);
      return { ...resting, ...position, y: position.y - settings.lift * arc, pose: 'hopping', extension: arc };
    }
  }
}
