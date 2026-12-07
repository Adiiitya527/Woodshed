// Small music-theory helpers. MIDI note numbers throughout (60 = C4, 45 = A2).

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const BLACK_KEY_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

/** Note name without octave, e.g. 45 → "A". */
export function noteName(midi: number): string {
  return NOTE_NAMES[pitchClass(midi)]!;
}

/** Note name with scientific octave, e.g. 45 → "A2", 60 → "C4". */
export function midiToName(midi: number): string {
  return `${noteName(midi)}${Math.floor(midi / 12) - 1}`;
}

export function isBlackKey(midi: number): boolean {
  return BLACK_KEY_PITCH_CLASSES.has(pitchClass(midi));
}

export interface MidiRange {
  low: number;
  high: number;
}

/** Default piano range when a track has no notes: C3–B5. */
export const DEFAULT_PIANO_RANGE: MidiRange = { low: 48, high: 83 };

/**
 * Smallest range of whole octaves (C to B) covering all the given pitches,
 * at least `minOctaves` wide (grown upwards).
 */
export function octaveRange(midis: readonly number[], minOctaves = 2): MidiRange {
  if (midis.length === 0) return DEFAULT_PIANO_RANGE;
  const min = Math.min(...midis);
  const max = Math.max(...midis);
  const low = Math.floor(min / 12) * 12;
  let high = Math.floor(max / 12) * 12 + 11;
  if (high - low + 1 < minOctaves * 12) high = low + minOctaves * 12 - 1;
  return { low, high };
}
