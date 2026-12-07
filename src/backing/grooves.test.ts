import { describe, expect, it } from 'vitest';
import { barPattern, grooveById, GROOVES, TICKS_PER_QUARTER, type BarSpec } from './grooves';

const fourFour: BarSpec = { numerator: 4, denominator: 4, durationTicks: 3840, crash: false };
const total = (p: { stepTicks: number; steps: unknown[] }) => p.stepTicks * p.steps.length;

describe('GROOVES', () => {
  it('every groove fills exactly one 4/4 bar', () => {
    for (const g of GROOVES) {
      expect(g.steps.length, g.id).toBe(4 * g.stepsPerBeat);
      expect(total(barPattern(g, fourFour)), g.id).toBe(4 * TICKS_PER_QUARTER);
    }
  });

  it('rock 8ths has kick on 1, snare on 2 and 4', () => {
    const p = barPattern(grooveById('rock8'), fourFour);
    expect(p.steps[0]).toContain('kickhit');
    expect(p.steps[2]).toContain('snarehit');
    expect(p.steps[6]).toContain('snarehit');
  });

  it('shuffle uses triplets', () => {
    const p = barPattern(grooveById('shuffle'), fourFour);
    expect(p.triplet).toBe(true);
    expect(p.stepTicks).toBe(320);
  });
});

describe('barPattern', () => {
  const rock = grooveById('rock8');

  it('puts a crash instead of the hi-hat on the first step', () => {
    const p = barPattern(rock, { ...fourFour, crash: true });
    expect(p.steps[0]).toEqual(['kickhit', 'crashmediumhit']);
    expect(p.steps[1]).toEqual(['hihatclosed']);
  });

  it('does not change the groove itself when adding a crash', () => {
    barPattern(rock, { ...fourFour, crash: true });
    expect(rock.steps[0]).toEqual(['kickhit', 'hihatclosed']);
  });

  it.each([
    [3, 4, 2880],
    [6, 8, 2880],
    [7, 8, 3360],
    [5, 4, 4800],
    [2, 2, 3840],
    [7, 16, 1680],
  ])('falls back to a pattern that fills %i/%i exactly', (numerator, denominator, ticks) => {
    const p = barPattern(rock, { numerator, denominator, durationTicks: ticks, crash: false });
    expect(total(p)).toBe(ticks);
    expect(p.steps[0]).toContain('kickhit');
    expect(p.steps.every((s) => s.includes('hihatclosed'))).toBe(true);
  });

  it('groups 6/8 in threes: snare on the second dotted beat', () => {
    const p = barPattern(rock, { numerator: 6, denominator: 8, durationTicks: 2880, crash: false });
    expect(p.steps.map((s) => s.includes('snarehit'))).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it('plays the end of the pattern in a pickup bar', () => {
    // One-beat pickup in 4/4 = the last two eighths of rock 8ths.
    const p = barPattern(rock, { ...fourFour, durationTicks: 960 });
    expect(total(p)).toBe(960);
    expect(p.steps).toEqual([['snarehit', 'hihatclosed'], ['hihatclosed']]);
  });

  it('uses 16th hi-hats for a pickup that would cut a triplet', () => {
    const p = barPattern(grooveById('shuffle'), { ...fourFour, durationTicks: 480 });
    expect(p.triplet).toBe(false);
    expect(total(p)).toBe(480);
  });
});
