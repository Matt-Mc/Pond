import type { PondThemePhase } from './pondTheme';

export type SkyStops = readonly [string, string, string, string];

export const SKY_CATALOGUE = [
  { id: 'astronomical-dawn', name: 'Astronomical Dawn', referenceMinute: 298, phase: 'dawn',
    stops: ['#0B1026', '#1B2350', '#3A3F7A', '#6E5A93'] },
  { id: 'blue-hour', name: 'Blue Hour', referenceMinute: 372, phase: 'dawn',
    stops: ['#1F2A5A', '#3E5A9A', '#8FA6CF', '#D7C3D3'] },
  { id: 'first-light', name: 'First Light', referenceMinute: 407, phase: 'dawn',
    stops: ['#4B5F9C', '#A58CB8', '#F2A7A0', '#FFD3A5'] },
  { id: 'morning-haze', name: 'Morning Haze', referenceMinute: 510, phase: 'day',
    stops: ['#8FB8E0', '#BFD6EC', '#E8EEF3', '#F7EFE2'] },
  { id: 'high-noon', name: 'High Noon', referenceMinute: 724, phase: 'day',
    stops: ['#2D7FD3', '#5FA4E8', '#A9CFF3', '#E9F4FD'] },
  { id: 'afternoon-gold', name: 'Afternoon Gold', referenceMinute: 940, phase: 'day',
    stops: ['#6FA3D8', '#B9C9D9', '#EBD7B1', '#F6C58A'] },
  { id: 'golden-hour', name: 'Golden Hour', referenceMinute: 1075, phase: 'dusk',
    stops: ['#F2C14E', '#F29A4A', '#E8644C', '#A63D55'] },
  { id: 'sunset-fire', name: 'Sunset Fire', referenceMinute: 1102, phase: 'dusk',
    stops: ['#2B1B4A', '#8A2F5E', '#E8554A', '#FFB45E'] },
  { id: 'dusk-violet', name: 'Dusk Violet', referenceMinute: 1128, phase: 'dusk',
    stops: ['#141B3D', '#3D2C6B', '#8C4F8E', '#E58A86'] },
  { id: 'midnight', name: 'Midnight', referenceMinute: 1410, phase: 'night',
    stops: ['#04060F', '#0A1024', '#14213F', '#22355E'] },
] as const satisfies readonly {
  id: string;
  name: string;
  referenceMinute: number;
  phase: PondThemePhase;
  stops: SkyStops;
}[];

export type SkyEntry = (typeof SKY_CATALOGUE)[number];
export type SkyId = SkyEntry['id'];

export interface ResolvedSky {
  current: SkyEntry;
  next: SkyEntry;
  progress: number;
  stops: SkyStops;
}
