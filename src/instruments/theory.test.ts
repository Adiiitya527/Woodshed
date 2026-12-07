import { describe, expect, it } from 'vitest';
import { DEFAULT_PIANO_RANGE, isBlackKey, midiToName, noteName, octaveRange } from './theory';

describe('note names', () => {
  it('names MIDI notes with scientific octaves', () => {
    expect(midiToName(60)).toBe('C4');
    expect(midiToName(45)).toBe('A2');
    expect(midiToName(40)).toBe('E2');
    expect(midiToName(64)).toBe('E4');
    expect(midiToName(61)).toBe('C#4');
    expect(midiToName(21)).toBe('A0');
  });

  it('names without octave', () => {
    expect(noteName(47)).toBe('B');
    expect(noteName(70)).toBe('A#');
  });
});

describe('isBlackKey', () => {
  it('identifies sharps as black keys', () => {
    const octave = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71];
    // C#, D#, F#, G#, A#
    expect(octave.filter(isBlackKey)).toEqual([61, 63, 66, 68, 70]);
  });
});

describe('octaveRange', () => {
  it('rounds out to whole octaves', () => {
    // E2 (40) .. E4 (64) → C2 (36) .. B4 (71)
    expect(octaveRange([40, 64, 52])).toEqual({ low: 36, high: 71 });
  });

  it('is at least two octaves wide', () => {
    expect(octaveRange([60, 62])).toEqual({ low: 60, high: 83 });
  });

  it('falls back to a default range with no notes', () => {
    expect(octaveRange([])).toEqual(DEFAULT_PIANO_RANGE);
  });
});
