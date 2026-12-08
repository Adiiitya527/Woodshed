import { describe, expect, it } from 'vitest';
import { LoopPassCollector } from './loopPasses';

const pass = (barIndex: number, passId: number, hits = 4, attempts = 4) => ({
  barIndex,
  passId,
  hits,
  attempts,
});

describe('LoopPassCollector', () => {
  it('completes once every bar of the span is in one pass', () => {
    const c = new LoopPassCollector({ startBar: 4, endBar: 5 });
    expect(c.add(pass(4, 1, 3))).toBeNull();
    expect(c.add(pass(5, 1, 2))).toEqual({ hits: 5, attempts: 8 });
    expect(c.add(pass(4, 2))).toBeNull();
    expect(c.add(pass(5, 2))).toEqual({ hits: 8, attempts: 8 });
  });

  it('drops a pass that missed a bar (joined or stopped midway)', () => {
    const c = new LoopPassCollector({ startBar: 4, endBar: 5 });
    expect(c.add(pass(5, 1))).toBeNull(); // bar 4 of pass 1 was partial
    expect(c.add(pass(4, 2))).toBeNull();
    expect(c.add(pass(5, 2))).toEqual({ hits: 8, attempts: 8 });
  });

  it('ignores bars outside the span', () => {
    const c = new LoopPassCollector({ startBar: 2, endBar: 2 });
    expect(c.add(pass(3, 1))).toBeNull();
    expect(c.add(pass(2, 1))).toEqual({ hits: 4, attempts: 4 });
  });
});
