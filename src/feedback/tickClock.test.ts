import { describe, expect, it } from 'vitest';
import { TickClock } from './tickClock';

// 90 bpm: 1.44 ticks per ms. Updates every 10 ms.
const RATE = 1.44;

function play(clock: TickClock, fromAt: number, fromTick: number, ms: number, rate = RATE) {
  const starts: boolean[] = [];
  for (let t = 0; t <= ms; t += 10) starts.push(clock.add(fromAt + t, fromTick + t * rate));
  return starts;
}

describe('TickClock', () => {
  it('interpolates and extrapolates inside one segment', () => {
    const c = new TickClock();
    const starts = play(c, 1000, 0, 500);
    expect(starts[0]).toBe(true);
    expect(starts.slice(1).every((s) => !s)).toBe(true);
    expect(c.tickAt(1255)!.tick).toBeCloseTo(255 * RATE);
    expect(c.tickAt(1255)!.ticksPerMs).toBeCloseTo(RATE);
    expect(c.tickAt(1550)!.tick).toBeCloseTo(550 * RATE); // 50 ms past the last update
    expect(c.tickAt(1700)).toBeNull(); // too far past
    expect(c.tickAt(900)).toBeNull(); // before playing
  });

  it('starts a new segment on a loop jump, keeping the old one readable', () => {
    const c = new TickClock();
    play(c, 0, 3840, 300);
    const jumped = c.add(310, 3840);
    expect(jumped).toBe(true);
    play(c, 320, 3840 + 10 * RATE, 200);
    const before = c.tickAt(250)!;
    const after = c.tickAt(400)!;
    expect(before.tick).toBeCloseTo(3840 + 250 * RATE);
    expect(after.tick).toBeCloseTo(3840 + 90 * RATE);
    expect(after.segment).not.toBe(before.segment);
    expect(c.segmentRange(before.segment)).toEqual({
      start: 3840,
      end: 3840 + 300 * RATE,
      startedAt: 0,
    });
  });

  it('starts a new segment after a pause or a forward seek', () => {
    const c = new TickClock();
    play(c, 0, 0, 200);
    expect(c.add(1000, 200 * RATE + 10)).toBe(true); // resumed after 800 ms
    play(c, 1010, 200 * RATE + 20, 100);
    expect(c.add(1120, 20000)).toBe(true); // seek forward while playing
    expect(c.tickAt(600)).toBeNull(); // paused then
  });

  it('follows speed changes', () => {
    const c = new TickClock();
    play(c, 0, 0, 300, RATE / 2);
    expect(c.tickAt(150)!.ticksPerMs).toBeCloseTo(RATE / 2);
  });
});
