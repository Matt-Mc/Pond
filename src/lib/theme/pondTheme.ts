import { SKY_CATALOGUE, type ResolvedSky, type SkyEntry, type SkyId, type SkyStops } from './skyCatalogue';

export type PondThemePhase = 'day' | 'dusk' | 'night' | 'dawn';
export interface SolarWindow { sunriseStart: number; dayStart: number; sunsetStart: number; nightStart: number }
export interface PondThemeState { sky: ResolvedSky; phase: PondThemePhase; nightBlend: number; palette: PondThemePalette; isDarkStatusBar: boolean }

export const DAY_PALETTE = {
  header: '#FFFFFF', onHeader: '#5B4A36', action: '#3F6248', actionHover: '#304F39', onAccent: '#FFFFFF', focus: '#436B50',
  danger: '#A13F39', dangerLight: '#FCECE8', overlay: '#172A24', shadow: '#243D30',
  water: '#C9DDCF', waterDeep: '#9EBDAE', reed: '#547552', lily: '#87A36C', light: '#F3DCA7',
  page: '#FFF9F1', surface: '#FFFFFF', surfaceMuted: '#F7EFE4', pageSoft: '#FFFDF8',
  text: '#5B4A36', textSoft: '#6C5A45', subtext: '#8A7B6A', subtextLight: '#A99986',
  accent: '#42674B', accentHover: '#304F39', accentLight: '#E3ECDD', accentSubtle: '#B4CCAB',
  warm: '#D4B291', warmLight: '#F8EDE2', warmSubtle: '#E7D1BC', sand: '#E9DCCB', sandLight: '#F3EADF', sandSubtle: '#EEE3D6',
  border: '#E7D9C8', borderLight: '#F2E8DC', info: '#89A9B8', infoLight: '#EEF5F8',
  success: '#8AA487', successLight: '#EEF5EC', warning: '#C5A46B', warningLight: '#FAF2E5', glow: '#E7D8C2',
};

export type PondThemePalette = typeof DAY_PALETTE;

export const NIGHT_PALETTE: PondThemePalette = {
  header: '#163044', onHeader: '#E7F1EE', action: '#3F6654', actionHover: '#355946', onAccent: '#FFFFFF', focus: '#B2DBBD',
  danger: '#FFB4A8', dangerLight: '#482E32', overlay: '#061712', shadow: '#030F13',
  water: '#204B50', waterDeep: '#183A43', reed: '#386859', lily: '#51846A', light: '#E8D79D',
  page: '#0E2336', surface: '#163044', surfaceMuted: '#1A394C', pageSoft: '#122A3D',
  text: '#E7F1EE', textSoft: '#D3E2DE', subtext: '#A8C1BC', subtextLight: '#7E9C98',
  accent: '#ABD3B6', accentHover: '#C3E1CC', accentLight: '#284B4F', accentSubtle: '#32605B',
  warm: '#3F6C67', warmLight: '#214247', warmSubtle: '#2C5658', sand: '#2A4B5F', sandLight: '#34596F', sandSubtle: '#2F5266',
  border: '#2F5368', borderLight: '#3C637A', info: '#7FC1C9', infoLight: '#193944',
  success: '#7FB99A', successLight: '#1B3A36', warning: '#BDA56D', warningLight: '#3A3220', glow: '#24485A',
};

export const TWILIGHT_PALETTE: PondThemePalette = {
  header: '#E0ECF8', onHeader: '#365167', action: '#3D6259', actionHover: '#2E4F48', onAccent: '#FFFFFF', focus: '#375F56',
  danger: '#963C38', dangerLight: '#F9E9E3', overlay: '#183931', shadow: '#304C48',
  water: '#BED8D3', waterDeep: '#94BAB5', reed: '#60826E', lily: '#90AB83', light: '#F6E7BC',
  page: '#E7F0E8', surface: '#E0ECF8', surfaceMuted: '#B9D0E3', pageSoft: '#EDF5FB',
  text: '#365167', textSoft: '#486479', subtext: '#688093', subtextLight: '#8FA4B5',
  accent: '#3D6259', accentHover: '#547585', accentLight: '#D7E7F4', accentSubtle: '#B6CCDE',
  warm: '#8DB6BD', warmLight: '#E4F1F3', warmSubtle: '#C5DEE2', sand: '#BCD3E6', sandLight: '#DCEAF4', sandSubtle: '#CEE0EE',
  border: '#B7CDDE', borderLight: '#D3E3EF', info: '#6DA0BE', infoLight: '#E8F2F9',
  success: '#7FA7A5', successLight: '#E8F3F1', warning: '#BCA275', warningLight: '#F4ECD9', glow: '#A8C7DE',
};

export const DUSK_PALETTE: PondThemePalette = {
  ...DAY_PALETTE, page: '#F3E6D9', surface: '#FFF7EF', surfaceMuted: '#EBDACD', pageSoft: '#FBF0E6',
  glow: '#E7B58E', water: '#C9CBC0', waterDeep: '#A6B6A7', reed: '#6A7960', lily: '#99AA79', light: '#F3C391', border: '#D9C5B3',
};

const DAY_MS = 86_400_000, HOUR_MS = 3_600_000, CLOCK_STEP_MS = 30_000;
const BLACK = '#000000', WHITE = '#FFFFFF', CONTRAST_SWITCH = Math.sqrt(21);
const READING_SURFACES = ['page', 'surface', 'surfaceMuted', 'pageSoft'] as const;
const TEXT_ON_SURFACES = ['text', 'textSoft', 'subtext', 'subtextLight', 'accent', 'accentHover'] as const;
const CONTROL_OUTLINES = ['border', 'borderLight', 'focus'] as const;
const TINT_KEYS = ['surface', 'surfaceMuted', 'pageSoft', 'accentLight', 'accentSubtle', 'dangerLight'] as const;
const STATUS_PAIRS = [['info', 'infoLight'], ['success', 'successLight'], ['warning', 'warningLight']] as const;
const LEGACY_VAR_MAP: [string, string][] = [
  ['--color-indicator-info', '--pond-focus'], ['--color-indicator-error', '--pond-danger'],
  ['--color-background-50', '--pond-page'], ['--color-background-0', '--pond-surface'],
  ['--color-background-muted', '--pond-surface-muted'], ['--color-background-300', '--pond-border'],
  ['--color-typography-800', '--pond-text'], ['--color-typography-900', '--pond-text'],
  ['--color-typography-600', '--pond-text-soft'], ['--color-typography-500', '--pond-subtext'],
  ['--color-outline-200', '--pond-border'], ['--color-outline-400', '--pond-border'],
  ['--color-outline-100', '--pond-border-light'], ['--color-primary-500', '--pond-action'],
  ['--color-primary-600', '--pond-action-hover'], ['--color-primary-700', '--pond-action-hover'],
  ['--color-indicator-primary', '--pond-accent'],
];

type Rgb = [number, number, number];
const smoothstep = (v: number) => v * v * (3 - 2 * v);
const getCivilDate = (now: Date) => { const d = new Date(0); d.setUTCFullYear(now.getFullYear(), now.getMonth(), now.getDate()); return d; };
const getCivilTime = (now: Date) => now.getHours() * HOUR_MS + now.getMinutes() * 60_000 + now.getSeconds() * 1000 + now.getMilliseconds();

function hexToRgb(hex: string): Rgb {
  const s = hex.replace('#', '');
  const n = s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}
const rgbToHex = (c: Rgb) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const hexToTriplet = (hex: string) => hexToRgb(hex).join(' ');
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mixHex = (a: string, b: string, t: number) => rgbToHex(mixRgb(hexToRgb(a), hexToRgb(b), t));

function getSolarWindowForCivilDate(date: Date): SolarWindow {
  const yStart = new Date(date);
  yStart.setUTCMonth(0, 1);
  const f = Math.cos((2 * Math.PI * (1 + (date.getTime() - yStart.getTime()) / DAY_MS - 172)) / 365);
  const rise = 6.5 - 1.25 * f, set = 18.75 + 1.25 * f;
  return { sunriseStart: rise - 0.75, dayStart: rise + 0.5, sunsetStart: set - 1, nightStart: set + 0.75 };
}
export const getSeasonalSolarWindow = (now: Date) => getSolarWindowForCivilDate(getCivilDate(now));

export function interpolatePalette(day: PondThemePalette, night: PondThemePalette, blend: number): PondThemePalette {
  return Object.fromEntries(Object.entries(day).map(([k, v]) => [k, mixHex(v, night[k as keyof PondThemePalette], blend)])) as PondThemePalette;
}

const skyLightingById: Record<SkyId, { palette: PondThemePalette; nightBlend: number }> = {
  'astronomical-dawn': { palette: NIGHT_PALETTE, nightBlend: 1 },
  'blue-hour': { palette: interpolatePalette(NIGHT_PALETTE, TWILIGHT_PALETTE, 0.6), nightBlend: 0.65 },
  'first-light': { palette: TWILIGHT_PALETTE, nightBlend: 0.38 },
  'morning-haze': { palette: interpolatePalette(TWILIGHT_PALETTE, DAY_PALETTE, 0.55), nightBlend: 0.14 },
  'high-noon': { palette: DAY_PALETTE, nightBlend: 0 },
  'afternoon-gold': { palette: interpolatePalette(DAY_PALETTE, DUSK_PALETTE, 0.28), nightBlend: 0.1 },
  'golden-hour': { palette: DUSK_PALETTE, nightBlend: 0.38 },
  'sunset-fire': { palette: interpolatePalette(DUSK_PALETTE, NIGHT_PALETTE, 0.35), nightBlend: 0.38 },
  'dusk-violet': { palette: NIGHT_PALETTE, nightBlend: 0.9 },
  midnight: { palette: NIGHT_PALETTE, nightBlend: 1 },
};

const skyUiColors: Record<SkyId, Pick<PondThemePalette, 'header' | 'page' | 'surface' | 'surfaceMuted' | 'action' | 'accentLight' | 'accentSubtle'>> = {
  'astronomical-dawn': { header: '#242440', page: '#2C304A', surface: '#353952', surfaceMuted: '#3A3C5C', action: '#51438E', accentLight: '#333356', accentSubtle: '#443A70' },
  'blue-hour': { header: '#494F78', page: '#A3ABC4', surface: '#ADB7CF', surfaceMuted: '#A4AFC9', action: '#3958A1', accentLight: '#A5AFCC', accentSubtle: '#98A9D3' },
  'first-light': { header: '#938BA9', page: '#E9D8DF', surface: '#F6E4E5', surfaceMuted: '#E3CCD9', action: '#704580', accentLight: '#EDD8EC', accentSubtle: '#DAB7D9' },
  'morning-haze': { header: '#C8DDEE', page: '#DFE9F2', surface: '#EEF5FA', surfaceMuted: '#D9E7F2', action: '#2A5680', accentLight: '#DCECF7', accentSubtle: '#BDD8EB' },
  'high-noon': { header: '#C1DFFA', page: '#EDF4FC', surface: '#FAFCFF', surfaceMuted: '#E5EFFB', action: '#174F93', accentLight: '#E2EFFD', accentSubtle: '#C4DFFF' },
  'afternoon-gold': { header: '#EBD4AC', page: '#F2E4CA', surface: '#FCF3E1', surfaceMuted: '#F2E0BE', action: '#80501E', accentLight: '#FAEBCF', accentSubtle: '#F1D6A2' },
  'golden-hour': { header: '#B97959', page: '#F5D9B9', surface: '#FFEDD7', surfaceMuted: '#F8DFC3', action: '#984123', accentLight: '#FCE4CF', accentSubtle: '#F0BF99' },
  'sunset-fire': { header: '#451F46', page: '#F2D0BA', surface: '#FAE0CB', surfaceMuted: '#F1CDB7', action: '#96316F', accentLight: '#F2CFCC', accentSubtle: '#E8C7D1' },
  'dusk-violet': { header: '#30204B', page: '#403451', surface: '#543C5D', surfaceMuted: '#423550', action: '#7552BD', accentLight: '#493B60', accentSubtle: '#594679' },
  midnight: { header: '#152641', page: '#121D31', surface: '#1D2D47', surfaceMuted: '#233650', action: '#29569B', accentLight: '#273C5A', accentSubtle: '#334D76' },
};

function tintSkyPalette(entry: SkyEntry): PondThemePalette {
  const { palette } = skyLightingById[entry.id];
  const ui = skyUiColors[entry.id];
  const horizon = entry.stops[3];
  const actionHover = mixHex(ui.action, BLACK, 0.18);
  return {
    ...palette, ...ui, actionHover, accent: ui.action, accentHover: actionHover, focus: ui.action,
    pageSoft: mixHex(ui.page, ui.surface, 0.65),
    border: mixHex(ui.action, ui.page, 0.42), borderLight: mixHex(ui.action, ui.page, 0.58),
    dangerLight: mixHex(ui.surface, palette.dangerLight, 0.22),
    water: mixHex(palette.water, horizon, 0.34), waterDeep: mixHex(palette.waterDeep, horizon, 0.26),
    glow: mixHex(palette.glow, horizon, 0.23), light: mixHex(palette.light, horizon, 0.12),
  };
}

function getSkyAnchors(w: SolarWindow) {
  const pinHours: Partial<Record<SkyId, number>> = {
    'astronomical-dawn': Math.min(SKY_CATALOGUE[0].referenceMinute / 60, w.sunriseStart - 0.75),
    'blue-hour': w.sunriseStart, 'morning-haze': w.dayStart, 'high-noon': 12,
    'golden-hour': w.sunsetStart, 'dusk-violet': w.nightStart, midnight: 23.5,
  };
  const pins = SKY_CATALOGUE.flatMap(e => pinHours[e.id] === undefined ? [] : [{ entry: e, hours: pinHours[e.id]! }]);
  let nextPin = 0;
  return SKY_CATALOGUE.map(entry => {
    const next = pins[nextPin];
    if (entry.id === next.entry.id) { nextPin++; return { entry, time: Math.round(next.hours * HOUR_MS) }; }
    const prev = pins[nextPin - 1];
    const frac = (entry.referenceMinute - prev.entry.referenceMinute) / (next.entry.referenceMinute - prev.entry.referenceMinute);
    return { entry, time: Math.round((prev.hours + (next.hours - prev.hours) * frac) * HOUR_MS) };
  });
}

function easeSkyProgress(pos: number, duration: number, cur: SkyEntry, next: SkyEntry) {
  const maxDiff = Math.max(...cur.stops.map((s, i) => {
    const a = hexToRgb(s), b = hexToRgb(next.stops[i]);
    return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
  }));
  const maxSlope = (3 * duration) / (CLOCK_STEP_MS * maxDiff);
  if (maxSlope >= 1.5) return smoothstep(pos);
  const shoulder = 1.5 * (1 - 1 / maxSlope), dist = Math.min(pos, 1 - pos), sp = dist / shoulder;
  const elapsed = dist < shoulder ? maxSlope * shoulder * sp * sp * (1 - sp / 3) : 0.5 + maxSlope * (dist - 0.5);
  return pos < 0.5 ? elapsed : 1 - elapsed;
}

function resolveAutomaticSky(date: Date, time: number, w: SolarWindow): ResolvedSky {
  const anchors = getSkyAnchors(w);
  const idx = anchors.findIndex(a => time < a.time);
  const cur = idx === 0 ? { ...anchors[anchors.length - 1], time: anchors[anchors.length - 1].time - DAY_MS } : anchors[idx === -1 ? anchors.length - 1 : idx - 1];
  const next = idx === -1
    ? { ...getSkyAnchors(getSolarWindowForCivilDate(new Date(date.getTime() + DAY_MS)))[0], time: getSkyAnchors(getSolarWindowForCivilDate(new Date(date.getTime() + DAY_MS)))[0].time + DAY_MS }
    : anchors[idx];
  const duration = next.time - cur.time;
  const progress = easeSkyProgress((time - cur.time) / duration, duration, cur.entry, next.entry);
  const stops = (time === cur.time ? cur.entry.stops : cur.entry.stops.map((s, i) => mixHex(s, next.entry.stops[i], progress))) as SkyStops;
  return { current: cur.entry, next: next.entry, progress, stops };
}

const getSkyNightBlend = (sky: ResolvedSky) =>
  skyLightingById[sky.current.id].nightBlend + (skyLightingById[sky.next.id].nightBlend - skyLightingById[sky.current.id].nightBlend) * sky.progress;

export const getNightBlend = (now: Date, w: SolarWindow) => getSkyNightBlend(resolveAutomaticSky(getCivilDate(now), getCivilTime(now), w));

function relativeLuminance(rgb: Rgb) {
  const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
export function contrastRatio(fg: string, bg: string) {
  const a = relativeLuminance(hexToRgb(fg)), b = relativeLuminance(hexToRgb(bg));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
const minContrast = (c: string, bgs: readonly string[]) => Math.min(...bgs.map(bg => contrastRatio(c, bg)));
const inkFor = (bg: string) => contrastRatio(BLACK, bg) >= contrastRatio(WHITE, bg) ? BLACK : WHITE;

function readableColor(color: string, target: string, bgs: readonly string[], min: number) {
  if (minContrast(color, bgs) >= min) return color;
  let lo = 0, hi = 1, best = target;
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2, cand = mixHex(color, target, mid);
    if (minContrast(cand, bgs) >= min) { best = cand; hi = mid; } else lo = mid;
  }
  return best;
}

export function ensureReadablePalette(current: PondThemePalette, next = current, progress = 0): PondThemePalette {
  const src = progress === 0 ? current : interpolatePalette(current, next, progress);
  const res = { ...src };
  const ink = inkFor(src.page), pageRgb = mixRgb(hexToRgb(current.page), hexToRgb(next.page), progress);
  const lum = relativeLuminance(pageRgb) + 0.05;
  const sep = smoothstep(Math.min(1, (Math.max(lum / 0.05, 1.05 / lum) - CONTRAST_SWITCH) / 10));
  for (const k of TINT_KEYS) {
    const tint = rgbToHex(mixRgb(pageRgb, mixRgb(hexToRgb(current[k]), hexToRgb(next[k]), progress), sep));
    res[k] = readableColor(tint, src.page, [ink], 4.5);
  }
  const surfaces = READING_SURFACES.map(k => res[k]);
  const textBgs = [...surfaces, res.accentLight, res.accentSubtle];
  for (const k of TEXT_ON_SURFACES) res[k] = readableColor(src[k], ink, textBgs, 4.5);
  res.danger = readableColor(src.danger, ink, [...surfaces, res.dangerLight], 4.5);
  for (const k of CONTROL_OUTLINES) res[k] = readableColor(src[k], ink, textBgs, 3);
  for (const [k, bgK] of STATUS_PAIRS) res[k] = readableColor(src[k], inkFor(res[bgK]), [res[bgK]], 4.5);
  const hInk = inkFor(src.header);
  res.onHeader = readableColor(mixHex(hInk, src.header, 0.12), hInk, [src.header], 4.5);
  res.onAccent = WHITE;
  res.action = readableColor(src.action, BLACK, [WHITE], 4.5);
  res.actionHover = readableColor(src.actionHover, BLACK, [WHITE], 4.5);
  return res;
}

export function buildPondCssVars(palette: PondThemePalette): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(palette)) {
    vars['--pond-' + k.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())] = hexToTriplet(v);
  }
  for (const [alias, target] of LEGACY_VAR_MAP) vars[alias] = vars[target];
  return vars;
}

function themeForSky(sky: ResolvedSky): PondThemeState {
  const cur = tintSkyPalette(sky.current);
  const palette = ensureReadablePalette(cur, sky.progress === 0 ? cur : tintSkyPalette(sky.next), sky.progress);
  return { sky, phase: sky.current.phase, nightBlend: getSkyNightBlend(sky), palette, isDarkStatusBar: inkFor(palette.page) === BLACK };
}

export function getPondThemeState(now: Date, fixedSkyId?: SkyId): PondThemeState {
  const fixed = SKY_CATALOGUE.find(e => e.id === fixedSkyId);
  if (fixed) return themeForSky({ current: fixed, next: fixed, progress: 0, stops: fixed.stops });
  const date = getCivilDate(now);
  return themeForSky(resolveAutomaticSky(date, getCivilTime(now), getSolarWindowForCivilDate(date)));
}
