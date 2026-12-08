import { describe, expect, it } from 'vitest';
import { DrillCoach } from './DrillCoach';
import type { BarScore } from './weakBars';

const score = (barIndex: number, accuracy: number): BarScore => ({
  barIndex,
  accuracy,
  attempts: 8,
});
const SCORES = [score(0, 1), score(1, 0.5), score(2, 1), score(3, 0.75)];

describe('DrillCoach', () => {
  it('starts on the weakest bar at 70%, or slower if already slower', () => {
    const c = new DrillCoach();
    expect(c.start(SCORES, 100)).toEqual({ loop: { startBar: 1, endBar: 1 }, speedPercent: 70 });
    expect(c.state.phase).toBe('drilling');
    expect(new DrillCoach().start(SCORES, 50)?.speedPercent).toBe(50);
  });

  it('reports nothing to do when every bar is at target', () => {
    const c = new DrillCoach();
    expect(c.start([score(0, 1)], 100)).toBeNull();
    expect(c.state.phase).toBe('finished');
  });

  it('speeds up after two clean passes in a row', () => {
    const c = new DrillCoach();
    c.start(SCORES, 100);
    expect(c.onPass(8, 8, SCORES)).toEqual({});
    expect(c.state.cleanInRow).toBe(1);
    expect(c.onPass(7, 8, SCORES)).toEqual({}); // 87.5%: not clean, resets the count
    expect(c.state.cleanInRow).toBe(0);
    c.onPass(8, 8, SCORES);
    expect(c.onPass(8, 8, SCORES)).toEqual({ speedPercent: 80 });
    expect(c.state.cleanInRow).toBe(0);
  });

  it('slows down after a bad pass, not below 40%', () => {
    const c = new DrillCoach();
    c.start(SCORES, 50);
    expect(c.onPass(3, 8, SCORES)).toEqual({ speedPercent: 40 });
    expect(c.onPass(0, 8, SCORES)).toEqual({});
    expect(c.state.speedPercent).toBe(40);
    expect(c.state.lastPass).toBe(0);
  });

  it('moves to the next weak bar at 100%, then finishes', () => {
    const c = new DrillCoach();
    c.start(SCORES, 100);
    const clean = () => c.onPass(8, 8, SCORES);
    for (const speed of [80, 90, 100]) {
      clean();
      expect(clean()).toEqual({ speedPercent: speed });
    }
    clean();
    expect(clean()).toEqual({ loop: { startBar: 3, endBar: 3 }, speedPercent: 70 });
    expect(c.state.doneBars).toEqual([1]);
    for (let i = 0; i < 6; i++) clean();
    clean();
    expect(clean()).toEqual({ finished: true });
    expect(c.state).toMatchObject({ phase: 'finished', span: null, doneBars: [1, 3] });
  });

  it('ignores passes when not drilling, and stop() resets', () => {
    const c = new DrillCoach();
    expect(c.onPass(8, 8, SCORES)).toEqual({});
    c.start(SCORES, 100);
    c.stop();
    expect(c.state.phase).toBe('idle');
  });
});
