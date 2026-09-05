import { PondThemePhase } from './pondTheme';
export type Lighting = 'automatic' | PondThemePhase;
export type Atmosphere = 'full' | 'gentle' | 'still';
export interface AppearancePreferences { lighting: Lighting; atmosphere: Atmosphere }
export const APPEARANCE_KEY = 'pond.appearance.v1';
export const DEFAULT_APPEARANCE: AppearancePreferences = { lighting: 'automatic', atmosphere: 'full' };
export function parseAppearance(value: string | null): AppearancePreferences {
  try {
    const data = JSON.parse(value || '{}');
    return {
      lighting: ['automatic', 'day', 'dawn', 'dusk', 'night'].includes(data?.lighting) ? data.lighting : 'automatic',
      atmosphere: ['full', 'gentle', 'still'].includes(data?.atmosphere) ? data.atmosphere : 'full',
    };
  } catch { return { ...DEFAULT_APPEARANCE }; }
}
export function getMotionScale(atmosphere: Atmosphere, reduced: boolean, active: boolean) {
  return reduced || !active || atmosphere === 'still' ? 0 : atmosphere === 'gentle' ? 0.35 : 1;
}
