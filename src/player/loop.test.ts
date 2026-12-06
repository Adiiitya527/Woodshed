import { describe, expect, it } from 'vitest';
import { barAtTick, barRangeToTicks, nextClickSelection, validateBarRange } from './loop';

describe('validateBarRange', () => {
  it('accepts a range inside the score', () => {
    expect(validateBarRange(2, 5, 10)).toEqual({ ok: true, range: { startBar: 2, endBar: 5 } });
  });

  it('accepts a single-bar loop and the full score', () => {
    expect(validateBarRange(3, 3, 10)).toEqual({ ok: true, range: { startBar: 3, endBar: 3 } });
    expect(validateBarRange(1, 10, 10)).toEqual({ ok: true, range: { startBar: 1, endBar: 10 } });
  });

  it('swaps a reversed range', () => {
    expect(validateBarRange(8, 5, 10)).toEqual({ ok: true, range: { startBar: 5, endBar: 8 } });
  });

  it('rejects bars outside the score', () => {
    expect(validateBarRange(0, 4, 10).ok).toBe(false);
    expect(validateBarRange(2, 11, 10).ok).toBe(false);
  });

  it('rejects non-integers and empty input', () => {
    expect(validateBarRange(1.5, 4, 10).ok).toBe(false);
    expect(validateBarRange(Number.NaN, 4, 10).ok).toBe(false);
  });

  it('rejects when there is no score', () => {
    expect(validateBarRange(1, 1, 0).ok).toBe(false);
  });
});

describe('barRangeToTicks', () => {
  const bars = [
    { start: 0, end: 3840 },
    { start: 3840, end: 7680 },
    { start: 7680, end: 11520 },
  ];

  it('spans from the start of the first bar to the end of the last', () => {
    expect(barRangeToTicks({ startBar: 2, endBar: 3 }, bars)).toEqual({
      startTick: 3840,
      endTick: 11520,
    });
    expect(barRangeToTicks({ startBar: 1, endBar: 1 }, bars)).toEqual({
      startTick: 0,
      endTick: 3840,
    });
  });

  it('throws for bars that do not exist', () => {
    expect(() => barRangeToTicks({ startBar: 2, endBar: 4 }, bars)).toThrow(RangeError);
  });
});

describe('barAtTick', () => {
  const bars = [
    { start: 0, end: 3840 },
    { start: 3840, end: 7680 },
    { start: 7680, end: 11520 },
  ];

  it('finds the bar containing a tick', () => {
    expect(barAtTick(0, bars)).toBe(1);
    expect(barAtTick(3839, bars)).toBe(1);
    expect(barAtTick(3840, bars)).toBe(2);
    expect(barAtTick(9000, bars)).toBe(3);
  });

  it('clamps outside the score', () => {
    expect(barAtTick(-5, bars)).toBe(1);
    expect(barAtTick(99999, bars)).toBe(3);
    expect(barAtTick(10, [])).toBe(0);
  });
});

describe('nextClickSelection', () => {
  it('first click selects one bar and waits for a second', () => {
    expect(nextClickSelection(null, 4)).toEqual({
      range: { startBar: 4, endBar: 4 },
      pendingStart: 4,
    });
  });

  it('second click extends in either direction and finishes', () => {
    expect(nextClickSelection(4, 7)).toEqual({
      range: { startBar: 4, endBar: 7 },
      pendingStart: null,
    });
    expect(nextClickSelection(4, 2)).toEqual({
      range: { startBar: 2, endBar: 4 },
      pendingStart: null,
    });
  });
});
