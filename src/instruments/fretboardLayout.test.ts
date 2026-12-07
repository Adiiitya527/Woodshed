import { describe, expect, it } from 'vitest';
import {
  fretCenterX,
  fretCountFor,
  fretLineX,
  markerX,
  stringY,
  type FretboardOptions,
} from './fretboardLayout';

const opts: FretboardOptions = {
  fretCount: 12,
  stringCount: 6,
  width: 1040,
  height: 120,
  openWidth: 40,
  leftHanded: false,
};

describe('fretCountFor', () => {
  it('draws at least 15 and at most 24 frets', () => {
    expect(fretCountFor(5)).toBe(15);
    expect(fretCountFor(17)).toBe(18);
    expect(fretCountFor(30)).toBe(24);
  });
});

describe('fretLineX', () => {
  it('puts the nut after the open area and the last fret at the edge', () => {
    expect(fretLineX(0, opts)).toBe(40);
    expect(fretLineX(12, opts)).toBeCloseTo(1040);
  });

  it('spaces frets like a real neck (each narrower than the last)', () => {
    const widths = [1, 2, 3, 4, 5].map((n) => fretLineX(n, opts) - fretLineX(n - 1, opts));
    for (let i = 1; i < widths.length; i++) expect(widths[i]!).toBeLessThan(widths[i - 1]!);
    // Fret 1 is 2^(1/12) times as wide as fret 2.
    expect(widths[0]! / widths[1]!).toBeCloseTo(2 ** (1 / 12));
  });

  it('mirrors for left-handed players', () => {
    const left = { ...opts, leftHanded: true };
    expect(fretLineX(0, left)).toBe(1000);
    expect(fretLineX(12, left)).toBeCloseTo(0);
  });
});

describe('markerX', () => {
  it('puts open strings in the open area', () => {
    expect(markerX(0, opts)).toBe(20);
    expect(markerX(0, { ...opts, leftHanded: true })).toBe(1020);
  });

  it('puts fretted notes between the frets, nearer the higher one', () => {
    const x = markerX(3, opts);
    expect(x).toBeGreaterThan(fretCenterX(3, opts));
    expect(x).toBeLessThan(fretLineX(3, opts));
  });
});

describe('stringY', () => {
  it('draws the highest string (6) at the top and the lowest (1) at the bottom', () => {
    expect(stringY(6, opts)).toBe(10);
    expect(stringY(1, opts)).toBe(110);
  });

  it('works for a 4-string bass', () => {
    const bass = { ...opts, stringCount: 4 };
    expect(stringY(4, bass)).toBe(15);
    expect(stringY(1, bass)).toBe(105);
  });
});
