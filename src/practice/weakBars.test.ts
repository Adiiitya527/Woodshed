import { describe, expect, it } from 'vitest';
import { barScores, pickDrill, type BarScore } from './weakBars';

const score = (barIndex: number, accuracy: number): BarScore => ({
  barIndex,
  accuracy,
  attempts: 8,
});

describe('barScores', () => {
  it('adds up recent passes and skips bars with too few notes', () => {
    const recent = new Map([
      [
        0,
        [
          { attempts: 8, hits: 8 },
          { attempts: 8, hits: 4 },
        ],
      ],
      [1, [{ attempts: 2, hits: 0 }]],
      [3, [{ attempts: 4, hits: 1 }]],
    ]);
    expect(barScores(recent)).toEqual([
      { barIndex: 0, accuracy: 0.75, attempts: 16 },
      { barIndex: 3, accuracy: 0.25, attempts: 4 },
    ]);
  });
});

describe('pickDrill', () => {
  it('picks the weakest bar under target', () => {
    expect(pickDrill([score(0, 0.95), score(1, 0.6), score(2, 1), score(4, 0.8)])).toEqual({
      startBar: 1,
      endBar: 1,
    });
  });

  it('joins the weaker weak neighbour', () => {
    expect(pickDrill([score(3, 0.8), score(4, 0.5), score(5, 0.7)])).toEqual({
      startBar: 4,
      endBar: 5,
    });
    expect(pickDrill([score(3, 0.6), score(4, 0.5), score(5, 0.95)])).toEqual({
      startBar: 3,
      endBar: 4,
    });
  });

  it('skips excluded bars and returns null when all are at target', () => {
    expect(pickDrill([score(0, 0.5), score(2, 0.7)], new Set([0]))).toEqual({
      startBar: 2,
      endBar: 2,
    });
    expect(pickDrill([score(0, 0.9), score(1, 1)])).toBeNull();
    expect(pickDrill([])).toBeNull();
  });

  it('breaks ties by the earlier bar', () => {
    expect(pickDrill([score(6, 0.5), score(2, 0.5)])).toEqual({ startBar: 2, endBar: 2 });
  });
});
