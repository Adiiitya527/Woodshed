import { describe, expect, it } from 'vitest';
import { TunerSmoother } from './tuner';

describe('TunerSmoother', () => {
  it('shows the median of recent pitches, ignoring a stray octave jump', () => {
    const t = new TunerSmoother(5);
    t.push(0, 110);
    t.push(15, 110.5);
    t.push(30, 220); // octave glitch
    t.push(45, 109.8);
    const r = t.push(60, 110.2);
    expect(r?.midi).toBe(45);
    expect(Math.abs(r!.cents)).toBeLessThan(5);
  });

  it('holds the reading through short silence, then clears it', () => {
    const t = new TunerSmoother(5, 800);
    t.push(0, 82.41);
    expect(t.push(500, null)?.midi).toBe(40);
    expect(t.push(900, null)).toBeNull();
    expect(t.push(950, null)).toBeNull();
  });

  it('reports flat and sharp', () => {
    expect(new TunerSmoother().push(0, 107)?.cents).toBeLessThan(-40);
    expect(new TunerSmoother().push(0, 112)?.cents).toBeGreaterThan(25);
  });

  it('shows nothing before any pitch', () => {
    expect(new TunerSmoother().push(0, null)).toBeNull();
  });
});
