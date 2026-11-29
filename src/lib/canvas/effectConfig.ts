export const EFFECT_DEFAULTS = {
  blurFactor: 12,
  blurTransitionMs: 220,
  boxLerp: 0.25,
  handDetectionIntervalMs: 90,
  blurReleaseHoldMs: 250,
} as const;

export const MOBILE_PERFORMANCE = {
  targetFps: 24,
  sampleIntervalMs: 2000,
  resolutionScales: [1, 0.85, 0.7, 0.55] as const,
} as const;

export interface EffectParameters {
  blurFactor: number;
  blurTransitionMs: number;
  boxLerp: number;
  handDetectionIntervalMs: number;
}
