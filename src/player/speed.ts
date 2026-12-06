// Playback speed as a multiplier: 1 = notated tempo. alphaTab's `playbackSpeed`
// uses the same unit and keeps pitch constant (the synth re-times MIDI, it
// doesn't resample audio).

export const MIN_SPEED = 0.25;
export const MAX_SPEED = 1.5;
export const SPEED_STEP = 0.05;
export const SPEED_PRESETS = [0.5, 0.75, 1] as const;

/** Clamps to [MIN_SPEED, MAX_SPEED] and snaps to SPEED_STEP. Invalid input → 1. */
export function clampSpeed(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(MAX_SPEED, Math.max(MIN_SPEED, value));
  const snapped = Math.round(clamped / SPEED_STEP) * SPEED_STEP;
  // Round off float noise (0.15000000000000002) so state compares cleanly.
  return Math.round(snapped * 100) / 100;
}

export function formatSpeed(value: number): string {
  return `${Math.round(value * 100)}%`;
}
