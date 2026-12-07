import { describe, expect, it } from 'vitest';
import { pianoKeys, pianoWidth } from './pianoLayout';

describe('pianoKeys', () => {
  const octave = pianoKeys({ low: 60, high: 71 }, 20); // C4..B4

  it('has 7 white and 5 black keys per octave, whites first', () => {
    expect(octave.filter((k) => !k.black)).toHaveLength(7);
    expect(octave.filter((k) => k.black)).toHaveLength(5);
    expect(octave.slice(0, 7).every((k) => !k.black)).toBe(true);
  });

  it('lays white keys side by side', () => {
    expect(octave.filter((k) => !k.black).map((k) => k.x)).toEqual([0, 20, 40, 60, 80, 100, 120]);
  });

  it('centres black keys on the line between white keys', () => {
    const cSharp = octave.find((k) => k.midi === 61)!;
    expect(cSharp.x + cSharp.width / 2).toBe(20);
    const aSharp = octave.find((k) => k.midi === 70)!;
    expect(aSharp.x + aSharp.width / 2).toBe(120);
  });

  it('extends a range that starts or ends on a black key', () => {
    const keys = pianoKeys({ low: 61, high: 66 }, 20); // C#..F#
    expect(Math.min(...keys.map((k) => k.midi))).toBe(60);
    expect(Math.max(...keys.map((k) => k.midi))).toBe(67);
  });
});

describe('pianoWidth', () => {
  it('counts white keys', () => {
    expect(pianoWidth({ low: 36, high: 71 }, 20)).toBe(3 * 7 * 20);
  });
});
