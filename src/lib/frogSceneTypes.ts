export type FrogLight = 'day' | 'dusk' | 'night' | 'dawn';
export type FrogPose = 'swimming' | 'hopping' | 'resting' | 'sleeping';

export interface FrogConditions {
  light: FrogLight;
  motion: 'full' | 'gentle' | 'still';
}

export interface FrogFrame {
  pose: FrogPose;
  // Feet relative to the pad's landing point, in the parent SVG's units.
  x: number;
  y: number;
  facing: 1 | -1;
  // Normalized amounts. Ripple is the progress of the ring, or null when absent.
  eyesClosed: number;
  extension: number;
  wake: number;
  ripple: number | null;
}
