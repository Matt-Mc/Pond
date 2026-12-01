import { SKY_CATALOGUE } from './skyCatalogue';
import type { ResolvedSky, SkyEntry, SkyId, SkyStops } from './skyCatalogue';

export type PondThemePhase = 'day' | 'dusk' | 'night' | 'dawn';

export interface PondThemePalette {
  page: string;
  surface: string;
  surfaceMuted: string;
  pageSoft: string;
  text: string;
  textSoft: string;
  subtext: string;
  subtextLight: string;
  accent: string;
  accentHover: string;
  accentLight: string;
  accentSubtle: string;
  warm: string;
  warmLight: string;
  warmSubtle: string;
  sand: string;
  sandLight: string;
  sandSubtle: string;
  border: string;
  borderLight: string;
  info: string;
  infoLight: string;
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  glow: string;
  action: string;
  actionHover: string;
  onAccent: string;
  focus: string;
  danger: string;
  dangerLight: string;
  overlay: string;
  shadow: string;
  water: string;
  waterDeep: string;
  reed: string;
  lily: string;
  light: string;
}

export interface PondThemeState {
  sky: ResolvedSky;
  phase: PondThemePhase;
  nightBlend: number;
  palette: PondThemePalette;
  isDarkStatusBar: boolean;
}

export interface SolarWindow {
  sunriseStart: number;
  dayStart: number;
  sunsetStart: number;
  nightStart: number;
}

export const DAY_PALETTE: PondThemePalette = {
  action: '#3F6248', actionHover: '#304F39', onAccent: '#FFFFFF', focus: '#436B50',
  danger: '#A13F39', dangerLight: '#FCECE8', overlay: '#172A24', shadow: '#243D30',
  water: '#C9DDCF', waterDeep: '#9EBDAE', reed: '#547552', lily: '#87A36C', light: '#F3DCA7',
  page: '#FFF9F1',
  surface: '#FFFFFF',
  surfaceMuted: '#F7EFE4',
  pageSoft: '#FFFDF8',
  text: '#5B4A36',
  textSoft: '#6C5A45',
  subtext: '#8A7B6A',
  subtextLight: '#A99986',
  accent: '#42674B',
  accentHover: '#304F39',
  accentLight: '#E3ECDD',
  accentSubtle: '#B4CCAB',
  warm: '#D4B291',
  warmLight: '#F8EDE2',
  warmSubtle: '#E7D1BC',
  sand: '#E9DCCB',
  sandLight: '#F3EADF',
  sandSubtle: '#EEE3D6',
  border: '#E7D9C8',
  borderLight: '#F2E8DC',
  info: '#89A9B8',
  infoLight: '#EEF5F8',
  success: '#8AA487',
  successLight: '#EEF5EC',
  warning: '#C5A46B',
  warningLight: '#FAF2E5',
  glow: '#E7D8C2',
};

export const NIGHT_PALETTE: PondThemePalette = {
  action: '#3F6654', actionHover: '#355946', onAccent: '#FFFFFF', focus: '#B2DBBD',
  danger: '#FFB4A8', dangerLight: '#482E32', overlay: '#061712', shadow: '#030F13',
  water: '#204B50', waterDeep: '#183A43', reed: '#386859', lily: '#51846A', light: '#E8D79D',
  page: '#0E2336',
  surface: '#163044',
  surfaceMuted: '#1A394C',
  pageSoft: '#122A3D',
  text: '#E7F1EE',
  textSoft: '#D3E2DE',
  subtext: '#A8C1BC',
  subtextLight: '#7E9C98',
  accent: '#ABD3B6',
  accentHover: '#C3E1CC',
  accentLight: '#284B4F',
  accentSubtle: '#32605B',
  warm: '#3F6C67',
  warmLight: '#214247',
  warmSubtle: '#2C5658',
  sand: '#2A4B5F',
  sandLight: '#34596F',
  sandSubtle: '#2F5266',
  border: '#2F5368',
  borderLight: '#3C637A',
  info: '#7FC1C9',
  infoLight: '#193944',
  success: '#7FB99A',
  successLight: '#1B3A36',
  warning: '#BDA56D',
  warningLight: '#3A3220',
  glow: '#24485A',
};

export const TWILIGHT_PALETTE: PondThemePalette = {
  action: '#3D6259', actionHover: '#2E4F48', onAccent: '#FFFFFF', focus: '#375F56',
  danger: '#963C38', dangerLight: '#F9E9E3', overlay: '#183931', shadow: '#304C48',
  water: '#BED8D3', waterDeep: '#94BAB5', reed: '#60826E', lily: '#90AB83', light: '#F6E7BC',
  page: '#E7F0E8',
  surface: '#E0ECF8',
  surfaceMuted: '#B9D0E3',
  pageSoft: '#EDF5FB',
  text: '#365167',
  textSoft: '#486479',
  subtext: '#688093',
  subtextLight: '#8FA4B5',
  accent: '#3D6259',
  accentHover: '#547585',
  accentLight: '#D7E7F4',
  accentSubtle: '#B6CCDE',
  warm: '#8DB6BD',
  warmLight: '#E4F1F3',
  warmSubtle: '#C5DEE2',
  sand: '#BCD3E6',
  sandLight: '#DCEAF4',
  sandSubtle: '#CEE0EE',
  border: '#B7CDDE',
  borderLight: '#D3E3EF',
  info: '#6DA0BE',
  infoLight: '#E8F2F9',
  success: '#7FA7A5',
  successLight: '#E8F3F1',
  warning: '#BCA275',
  warningLight: '#F4ECD9',
  glow: '#A8C7DE',
};

export const DUSK_PALETTE: PondThemePalette = {
  ...DAY_PALETTE, page: '#F3E6D9', surface: '#FFF7EF', surfaceMuted: '#EBDACD',
  pageSoft: '#FBF0E6', glow: '#E7B58E', water: '#C9CBC0', waterDeep: '#A6B6A7',
  reed: '#6A7960', lily: '#99AA79', light: '#F3C391', border: '#D9C5B3',
};

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const CLOCK_STEP_MS = 30_000;
const BLACK = '#000000';
const WHITE = '#FFFFFF';

function smoothstep(value: number) {
  return value * value * (3 - 2 * value);
}

function getCivilDate(now: Date) {
  const date = new Date(0);
  date.setUTCFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  return date;
}

function getCivilTime(now: Date) {
  return now.getHours() * HOUR_MS + now.getMinutes() * 60_000 + now.getSeconds() * 1000 + now.getMilliseconds();
}

function hexToRgb(hex: string) {
  const value = hex.replace('#', '');
  const normalized =
    value.length === 3
      ? value
          .split('')
          .map((char) => `${char}${char}`)
          .join('')
      : value;

  const red = Number.parseInt(normalized.slice(0, 2), 16);
  const green = Number.parseInt(normalized.slice(2, 4), 16);
  const blue = Number.parseInt(normalized.slice(4, 6), 16);

  return { red, green, blue };
}

function rgbToHex(red: number, green: number, blue: number) {
  return `#${[red, green, blue]
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`;
}

function hexToRgbTriplet(hex: string) {
  const { red, green, blue } = hexToRgb(hex);
  return `${red} ${green} ${blue}`;
}

function interpolateHex(dayHex: string, nightHex: string, blend: number) {
  const day = hexToRgb(dayHex);
  const night = hexToRgb(nightHex);

  return rgbToHex(
    day.red + (night.red - day.red) * blend,
    day.green + (night.green - day.green) * blend,
    day.blue + (night.blue - day.blue) * blend
  );
}

export function getSeasonalSolarWindow(now: Date): SolarWindow {
  return getSolarWindowForCivilDate(getCivilDate(now));
}

function getSolarWindowForCivilDate(date: Date): SolarWindow {
  const yearStart = new Date(date);
  yearStart.setUTCMonth(0, 1);
  const dayOfYear = 1 + (date.getTime() - yearStart.getTime()) / DAY_MS;
  const seasonFactor = Math.cos((2 * Math.PI * (dayOfYear - 172)) / 365);
  const sunriseCenter = 6.5 - 1.25 * seasonFactor;
  const sunsetCenter = 18.75 + 1.25 * seasonFactor;

  return {
    sunriseStart: sunriseCenter - 0.75,
    dayStart: sunriseCenter + 0.5,
    sunsetStart: sunsetCenter - 1,
    nightStart: sunsetCenter + 0.75,
  };
}

export function getNightBlend(now: Date, window: SolarWindow) {
  return getSkyNightBlend(resolveAutomaticSky(getCivilDate(now), getCivilTime(now), window));
}

interface SkyAnchor {
  entry: SkyEntry;
  time: number;
}

function getSkyAnchors(window: SolarWindow): SkyAnchor[] {
  const pinHours: Partial<Record<SkyId, number>> = {
    'astronomical-dawn': Math.min(SKY_CATALOGUE[0].referenceMinute / 60, window.sunriseStart - 0.75),
    'blue-hour': window.sunriseStart,
    'morning-haze': window.dayStart,
    'high-noon': 12,
    'golden-hour': window.sunsetStart,
    'dusk-violet': window.nightStart,
    midnight: 23.5,
  };
  const pins = SKY_CATALOGUE.flatMap(entry => {
    const hours = pinHours[entry.id];
    return hours === undefined ? [] : [{ entry, hours }];
  });
  let nextPin = 0;

  return SKY_CATALOGUE.map(entry => {
    const next = pins[nextPin];
    if (entry.id === next.entry.id) {
      nextPin += 1;
      return { entry, time: Math.round(next.hours * HOUR_MS) };
    }

    const previous = pins[nextPin - 1];
    const referenceSpan = next.entry.referenceMinute - previous.entry.referenceMinute;
    const fraction = (entry.referenceMinute - previous.entry.referenceMinute) / referenceSpan;
    const hours = previous.hours + (next.hours - previous.hours) * fraction;
    return { entry, time: Math.round(hours * HOUR_MS) };
  });
}

function fixedSky(entry: SkyEntry): ResolvedSky {
  return { current: entry, next: entry, progress: 0, stops: entry.stops };
}

function skyLighting(palette: PondThemePalette, nightBlend: number) {
  return { palette, nightBlend };
}

const skyLightingById = {
  'astronomical-dawn': skyLighting(NIGHT_PALETTE, 1),
  'blue-hour': skyLighting(interpolatePalette(NIGHT_PALETTE, TWILIGHT_PALETTE, 0.6), 0.65),
  'first-light': skyLighting(TWILIGHT_PALETTE, 0.38),
  'morning-haze': skyLighting(interpolatePalette(TWILIGHT_PALETTE, DAY_PALETTE, 0.55), 0.14),
  'high-noon': skyLighting(DAY_PALETTE, 0),
  'afternoon-gold': skyLighting(interpolatePalette(DAY_PALETTE, DUSK_PALETTE, 0.28), 0.1),
  'golden-hour': skyLighting(DUSK_PALETTE, 0.38),
  'sunset-fire': skyLighting(interpolatePalette(DUSK_PALETTE, NIGHT_PALETTE, 0.35), 0.38),
  'dusk-violet': skyLighting(NIGHT_PALETTE, 0.9),
  midnight: skyLighting(NIGHT_PALETTE, 1),
} satisfies Record<SkyId, ReturnType<typeof skyLighting>>;

function tintSkyPalette(entry: SkyEntry): PondThemePalette {
  const { palette } = skyLightingById[entry.id];
  const horizon = entry.stops[3];
  return {
    ...palette,
    page: interpolateHex(palette.page, horizon, 0.12),
    surface: interpolateHex(palette.surface, horizon, 0.07),
    surfaceMuted: interpolateHex(palette.surfaceMuted, horizon, 0.12),
    pageSoft: interpolateHex(palette.pageSoft, horizon, 0.09),
    dangerLight: interpolateHex(palette.dangerLight, palette.surfaceMuted, 0.35),
    water: interpolateHex(palette.water, horizon, 0.34),
    waterDeep: interpolateHex(palette.waterDeep, horizon, 0.26),
    glow: interpolateHex(palette.glow, horizon, 0.23),
    light: interpolateHex(palette.light, horizon, 0.12),
  };
}

function maxRgbDifference(first: string, second: string) {
  const a = hexToRgb(first);
  const b = hexToRgb(second);
  return Math.max(Math.abs(a.red - b.red), Math.abs(a.green - b.green), Math.abs(a.blue - b.blue));
}

function easeSkyProgress(position: number, duration: number, current: SkyEntry, next: SkyEntry) {
  const maxDifference = Math.max(...current.stops.map((stop, index) => maxRgbDifference(stop, next.stops[index])));
  const maxSlope = (3 * duration) / (CLOCK_STEP_MS * maxDifference);
  if (maxSlope >= 1.5) return smoothstep(position);

  // Integrate the rising and falling slopes around a flat middle. The area stays 1.
  const shoulder = 1.5 * (1 - 1 / maxSlope);
  const distance = Math.min(position, 1 - position);
  const shoulderProgress = distance / shoulder;
  const elapsed = distance < shoulder
    ? maxSlope * shoulder * shoulderProgress ** 2 * (1 - shoulderProgress / 3)
    : 0.5 + maxSlope * (distance - 0.5);
  return position < 0.5 ? elapsed : 1 - elapsed;
}

function resolveAutomaticSky(date: Date, time: number, window: SolarWindow): ResolvedSky {
  const anchors = getSkyAnchors(window);
  const nextIndex = anchors.findIndex(anchor => time < anchor.time);
  let current: SkyAnchor;
  let next: SkyAnchor;
  if (nextIndex === 0) {
    const midnight = anchors[anchors.length - 1];
    current = { ...midnight, time: midnight.time - DAY_MS };
    next = anchors[0];
  } else if (nextIndex === -1) {
    current = anchors[anchors.length - 1];
    const tomorrow = new Date(date.getTime() + DAY_MS);
    const dawn = getSkyAnchors(getSolarWindowForCivilDate(tomorrow))[0];
    next = { ...dawn, time: dawn.time + DAY_MS };
  } else {
    current = anchors[nextIndex - 1];
    next = anchors[nextIndex];
  }

  const duration = next.time - current.time;
  const progress = easeSkyProgress((time - current.time) / duration, duration, current.entry, next.entry);
  const [top, upper, lower, horizon] = current.entry.stops;
  const stops: SkyStops = time === current.time ? current.entry.stops : [
    interpolateHex(top, next.entry.stops[0], progress),
    interpolateHex(upper, next.entry.stops[1], progress),
    interpolateHex(lower, next.entry.stops[2], progress),
    interpolateHex(horizon, next.entry.stops[3], progress),
  ];
  return { current: current.entry, next: next.entry, progress, stops };
}

function getSkyNightBlend(sky: ResolvedSky) {
  const current = skyLightingById[sky.current.id].nightBlend;
  const next = skyLightingById[sky.next.id].nightBlend;
  return current + (next - current) * sky.progress;
}

export function interpolatePalette(
  day: PondThemePalette,
  night: PondThemePalette,
  blend: number
): PondThemePalette {
  const paletteEntries = Object.entries(day).map(([key, value]) => [
    key,
    interpolateHex(value, night[key as keyof PondThemePalette], blend),
  ]);

  return Object.fromEntries(paletteEntries) as PondThemePalette;
}

export function buildPondCssVars(palette: PondThemePalette): Record<string, string> {
  const variables: Record<string, string> = {
    '--pond-page': hexToRgbTriplet(palette.page),
    '--pond-surface': hexToRgbTriplet(palette.surface),
    '--pond-surface-muted': hexToRgbTriplet(palette.surfaceMuted),
    '--pond-page-soft': hexToRgbTriplet(palette.pageSoft),
    '--pond-text': hexToRgbTriplet(palette.text),
    '--pond-text-soft': hexToRgbTriplet(palette.textSoft),
    '--pond-subtext': hexToRgbTriplet(palette.subtext),
    '--pond-subtext-light': hexToRgbTriplet(palette.subtextLight),
    '--pond-accent': hexToRgbTriplet(palette.accent),
    '--pond-accent-hover': hexToRgbTriplet(palette.accentHover),
    '--pond-accent-light': hexToRgbTriplet(palette.accentLight),
    '--pond-accent-subtle': hexToRgbTriplet(palette.accentSubtle),
    '--pond-warm': hexToRgbTriplet(palette.warm),
    '--pond-warm-light': hexToRgbTriplet(palette.warmLight),
    '--pond-warm-subtle': hexToRgbTriplet(palette.warmSubtle),
    '--pond-sand': hexToRgbTriplet(palette.sand),
    '--pond-sand-light': hexToRgbTriplet(palette.sandLight),
    '--pond-sand-subtle': hexToRgbTriplet(palette.sandSubtle),
    '--pond-border': hexToRgbTriplet(palette.border),
    '--pond-border-light': hexToRgbTriplet(palette.borderLight),
    '--pond-info': hexToRgbTriplet(palette.info),
    '--pond-info-light': hexToRgbTriplet(palette.infoLight),
    '--pond-success': hexToRgbTriplet(palette.success),
    '--pond-success-light': hexToRgbTriplet(palette.successLight),
    '--pond-warning': hexToRgbTriplet(palette.warning),
    '--pond-warning-light': hexToRgbTriplet(palette.warningLight),
  };

  for (const [key, value] of Object.entries(palette)) {
    variables['--pond-' + key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())] = hexToRgbTriplet(value);
  }
  variables['--color-indicator-info'] = variables['--pond-focus'];
  variables['--color-indicator-error'] = variables['--pond-danger'];
  variables['--color-background-50'] = variables['--pond-page'];
  variables['--color-background-0'] = variables['--pond-surface'];
  variables['--color-background-muted'] = variables['--pond-surface-muted'];
  variables['--color-background-300'] = variables['--pond-border'];
  variables['--color-typography-800'] = variables['--pond-text'];
  variables['--color-typography-900'] = variables['--pond-text'];
  variables['--color-typography-600'] = variables['--pond-text-soft'];
  variables['--color-typography-500'] = variables['--pond-subtext'];
  variables['--color-outline-200'] = variables['--pond-border'];
  variables['--color-outline-400'] = variables['--pond-border'];
  variables['--color-outline-100'] = variables['--pond-border-light'];
  variables['--color-primary-500'] = variables['--pond-action'];
  variables['--color-primary-600'] = variables['--pond-action-hover'];
  variables['--color-primary-700'] = variables['--pond-action-hover'];
  variables['--color-indicator-primary'] = variables['--pond-accent'];

  return variables;
}

const LEGACY_SKY_IDS = {
  dawn: 'first-light',
  day: 'high-noon',
  dusk: 'sunset-fire',
  night: 'midnight',
} satisfies Record<PondThemePhase, SkyId>;

export function getPondThemeState(now: Date, fixedSkyId?: SkyId): PondThemeState {
  const fixed = SKY_CATALOGUE.find(entry => entry.id === fixedSkyId);
  if (fixed) return themeForSky(fixedSky(fixed));

  const date = getCivilDate(now);
  const sky = resolveAutomaticSky(date, getCivilTime(now), getSolarWindowForCivilDate(date));
  return themeForSky(sky);
}

function themeForSky(sky: ResolvedSky): PondThemeState {
  const current = tintSkyPalette(sky.current);
  const palette = ensureReadablePalette(sky.progress === 0
    ? current
    : interpolatePalette(current, tintSkyPalette(sky.next), sky.progress));
  return {
    sky,
    phase: sky.current.phase,
    nightBlend: getSkyNightBlend(sky),
    palette,
    isDarkStatusBar: contrastRatio(BLACK, palette.page) >= contrastRatio(WHITE, palette.page),
  };
}

export function contrastRatio(foreground: string, background: string) {
  const luminance = (hex: string) => {
    const { red, green, blue } = hexToRgb(hex);
    const channels = [red, green, blue].map(value => {
      const c = value / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const READING_SURFACES = ['page', 'surface', 'surfaceMuted', 'pageSoft'] as const;
const TEXT_ON_SURFACES = ['text', 'textSoft', 'subtext', 'subtextLight', 'accent', 'accentHover'] as const;
const CONTROL_OUTLINES = ['border', 'borderLight', 'focus'] as const;
const CONTRAST_SWITCH = Math.sqrt(21);

function minimumContrast(color: string, backgrounds: readonly string[]) {
  return Math.min(...backgrounds.map(background => contrastRatio(color, background)));
}

function readableColor(color: string, target: string, backgrounds: readonly string[], minimum: number) {
  if (minimumContrast(color, backgrounds) >= minimum) return color;

  let low = 0;
  let high = 1;
  let best = target;
  for (let step = 0; step < 8; step += 1) {
    const progress = (low + high) / 2;
    const candidate = interpolateHex(color, target, progress);
    if (minimumContrast(candidate, backgrounds) >= minimum) {
      best = candidate;
      high = progress;
    } else {
      low = progress;
    }
  }
  return best;
}

export function ensureReadablePalette(source: PondThemePalette): PondThemePalette {
  const result = { ...source };
  const dark = contrastRatio(BLACK, source.page);
  const light = contrastRatio(WHITE, source.page);
  const ink = dark >= light ? BLACK : WHITE;
  // Bring reading surfaces together as the page crosses the black/white text threshold.
  const separation = smoothstep(Math.min(1, (Math.max(dark, light) - CONTRAST_SWITCH) / 4.5));
  for (const key of ['surface', 'surfaceMuted', 'pageSoft', 'accentLight', 'accentSubtle', 'dangerLight'] as const) {
    const tint = interpolateHex(source.page, source[key], separation);
    result[key] = readableColor(tint, source.page, [ink], 4.5);
  }

  const surfaces = READING_SURFACES.map(key => result[key]);
  const textBackgrounds = [...surfaces, result.accentLight, result.accentSubtle];
  for (const key of TEXT_ON_SURFACES) {
    result[key] = readableColor(source[key], ink, textBackgrounds, 4.5);
  }
  result.danger = readableColor(source.danger, ink, [...surfaces, result.dangerLight], 4.5);
  for (const key of CONTROL_OUTLINES) {
    result[key] = readableColor(source[key], ink, surfaces, 3);
  }
  for (const [key, background] of [['info', 'infoLight'], ['success', 'successLight'], ['warning', 'warningLight']] as const) {
    const tint = result[background];
    const statusInk = contrastRatio(BLACK, tint) >= contrastRatio(WHITE, tint) ? BLACK : WHITE;
    result[key] = readableColor(source[key], statusInk, [tint], 4.5);
  }
  result.onAccent = WHITE;
  result.action = readableColor(source.action, BLACK, [WHITE], 4.5);
  result.actionHover = readableColor(source.actionHover, BLACK, [WHITE], 4.5);
  return result;
}

export function getPresetTheme(phase: PondThemePhase): PondThemeState {
  return getPondThemeState(new Date(0), LEGACY_SKY_IDS[phase]);
}
