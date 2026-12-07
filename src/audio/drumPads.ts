import type { DrumVoice } from './drumVoices';

export interface DrumPad {
  voice: DrumVoice;
  label: string;
  /** KeyboardEvent.code (physical key, so it works on any keyboard layout). */
  code: string;
  /** What to print on the pad for that key. */
  keyLabel: string;
}

/** Two rows of four, played with A S D F and J K L ; (home-row keys). */
export const DRUM_PADS: readonly DrumPad[] = [
  { voice: 'kick', label: 'Kick', code: 'KeyA', keyLabel: 'A' },
  { voice: 'snare', label: 'Snare', code: 'KeyS', keyLabel: 'S' },
  { voice: 'hatClosed', label: 'Hi-hat', code: 'KeyD', keyLabel: 'D' },
  { voice: 'hatOpen', label: 'Open hat', code: 'KeyF', keyLabel: 'F' },
  { voice: 'clap', label: 'Clap', code: 'KeyJ', keyLabel: 'J' },
  { voice: 'tomHigh', label: 'High tom', code: 'KeyK', keyLabel: 'K' },
  { voice: 'tomLow', label: 'Low tom', code: 'KeyL', keyLabel: 'L' },
  { voice: 'crash', label: 'Crash', code: 'Semicolon', keyLabel: ';' },
];

/** The pad for a key press, or null. Ignores presses with Ctrl/Alt/Meta (shortcuts). */
export function padForKey(e: {
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}): DrumPad | null {
  if (e.ctrlKey || e.altKey || e.metaKey) return null;
  return DRUM_PADS.find((p) => p.code === e.code) ?? null;
}
