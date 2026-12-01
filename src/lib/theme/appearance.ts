import { SKY_CATALOGUE } from './skyCatalogue';
import type { SkyId } from './skyCatalogue';
import type { PondThemePhase } from './pondTheme';

export type Lighting = 'automatic' | SkyId;
export type Atmosphere = 'full' | 'gentle' | 'still';
export interface AppearancePreferences { lighting: Lighting; atmosphere: Atmosphere }

export const APPEARANCE_KEY = 'pond.appearance.v1';
export const DEFAULT_APPEARANCE: AppearancePreferences = { lighting: 'automatic', atmosphere: 'full' };
export const LEGACY_SKY_IDS = {
  dawn: 'first-light',
  day: 'high-noon',
  dusk: 'sunset-fire',
  night: 'midnight',
} satisfies Record<PondThemePhase, SkyId>;

function isLegacyLighting(value: unknown): value is keyof typeof LEGACY_SKY_IDS {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LEGACY_SKY_IDS, value);
}

export function parseAppearance(value: string | null): AppearancePreferences {
  try {
    const data: unknown = JSON.parse(value ?? 'null');
    if (typeof data !== 'object' || data === null) return DEFAULT_APPEARANCE;

    const lighting = 'lighting' in data ? data.lighting : undefined;
    const atmosphere = 'atmosphere' in data ? data.atmosphere : undefined;
    return {
      lighting: isLegacyLighting(lighting) ? LEGACY_SKY_IDS[lighting]
        : SKY_CATALOGUE.find(sky => sky.id === lighting)?.id ?? 'automatic',
      atmosphere: atmosphere === 'still' || atmosphere === 'gentle' ? atmosphere : 'full',
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function getMotionScale(atmosphere: Atmosphere, reduced: boolean, active: boolean) {
  return reduced || !active || atmosphere === 'still' ? 0 : atmosphere === 'gentle' ? 0.35 : 1;
}
