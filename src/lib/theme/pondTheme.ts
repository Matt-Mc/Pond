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
}

export interface PondThemeState {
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
  page: '#FFF9F1',
  surface: '#FFFFFF',
  surfaceMuted: '#F7EFE4',
  pageSoft: '#FFFDF8',
  text: '#5B4A36',
  textSoft: '#6C5A45',
  subtext: '#8A7B6A',
  subtextLight: '#A99986',
  accent: '#8E7354',
  accentHover: '#745E45',
  accentLight: '#F1E3D3',
  accentSubtle: '#DEC5A8',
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
  page: '#0E2336',
  surface: '#163044',
  surfaceMuted: '#1A394C',
  pageSoft: '#122A3D',
  text: '#E7F1EE',
  textSoft: '#D3E2DE',
  subtext: '#A8C1BC',
  subtextLight: '#7E9C98',
  accent: '#5F8D78',
  accentHover: '#4F7765',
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
  page: '#C9DDF2',
  surface: '#E0ECF8',
  surfaceMuted: '#B9D0E3',
  pageSoft: '#EDF5FB',
  text: '#365167',
  textSoft: '#486479',
  subtext: '#688093',
  subtextLight: '#8FA4B5',
  accent: '#6A8FA0',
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

const MIDDAY_HOUR = 12;
const TWILIGHT_DARKNESS = 0.38;

function clamp01(value: number) {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(edge0: number, edge1: number, value: number) {
  if (edge0 === edge1) {
    return value >= edge1 ? 1 : 0;
  }

  const x = clamp01((value - edge0) / (edge1 - edge0));
  return x * x * (3 - 2 * x);
}

function getDayOfYear(now: Date) {
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime();
  return Math.floor(diff / 86400000);
}

function getHourOfDay(now: Date) {
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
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
  const dayOfYear = getDayOfYear(now);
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
  const hour = getHourOfDay(now);

  if (hour >= window.nightStart || hour < window.sunriseStart) {
    return 1;
  }

  if (hour >= window.sunriseStart && hour < window.dayStart) {
    return 1 - smoothstep(window.sunriseStart, window.dayStart, hour) * (1 - TWILIGHT_DARKNESS);
  }

  if (hour >= window.dayStart && hour < MIDDAY_HOUR) {
    return TWILIGHT_DARKNESS * (1 - smoothstep(window.dayStart, MIDDAY_HOUR, hour));
  }

  if (hour >= MIDDAY_HOUR && hour < window.sunsetStart) {
    return TWILIGHT_DARKNESS * smoothstep(MIDDAY_HOUR, window.sunsetStart, hour);
  }

  if (hour >= window.sunsetStart && hour < window.nightStart) {
    return TWILIGHT_DARKNESS + smoothstep(window.sunsetStart, window.nightStart, hour) * (1 - TWILIGHT_DARKNESS);
  }

  return 0;
}

function getInterpolatedPalette(now: Date, window: SolarWindow) {
  const hour = getHourOfDay(now);

  if (hour >= window.nightStart || hour < window.sunriseStart) {
    return NIGHT_PALETTE;
  }

  if (hour >= window.sunriseStart && hour < window.dayStart) {
    const blend = smoothstep(window.sunriseStart, window.dayStart, hour);
    return interpolatePalette(NIGHT_PALETTE, TWILIGHT_PALETTE, blend);
  }

  if (hour >= window.dayStart && hour < MIDDAY_HOUR) {
    const blend = smoothstep(window.dayStart, MIDDAY_HOUR, hour);
    return interpolatePalette(TWILIGHT_PALETTE, DAY_PALETTE, blend);
  }

  if (hour >= MIDDAY_HOUR && hour < window.sunsetStart) {
    const blend = smoothstep(MIDDAY_HOUR, window.sunsetStart, hour);
    return interpolatePalette(DAY_PALETTE, TWILIGHT_PALETTE, blend);
  }

  if (hour >= window.sunsetStart && hour < window.nightStart) {
    const blend = smoothstep(window.sunsetStart, window.nightStart, hour);
    return interpolatePalette(TWILIGHT_PALETTE, NIGHT_PALETTE, blend);
  }

  return DAY_PALETTE;
}

function getThemePhase(now: Date, window: SolarWindow): PondThemePhase {
  const hour = getHourOfDay(now);

  if (hour >= window.nightStart || hour < window.sunriseStart) {
    return 'night';
  }

  if (hour >= window.sunriseStart && hour < MIDDAY_HOUR) {
    return 'dawn';
  }

  if (hour >= MIDDAY_HOUR && hour < window.sunsetStart) {
    return 'day';
  }

  return 'dusk';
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
  variables['--color-primary-500'] = variables['--pond-accent'];
  variables['--color-primary-600'] = variables['--pond-accent-hover'];
  variables['--color-primary-700'] = variables['--pond-accent-hover'];
  variables['--color-indicator-primary'] = variables['--pond-accent'];

  return variables;
}

export function getPondThemeState(now: Date): PondThemeState {
  const solarWindow = getSeasonalSolarWindow(now);
  const nightBlend = getNightBlend(now, solarWindow);

  return {
    phase: getThemePhase(now, solarWindow),
    nightBlend,
    palette: getInterpolatedPalette(now, solarWindow),
    isDarkStatusBar: nightBlend < 0.45,
  };
}
