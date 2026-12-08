import { describe, expect, it } from 'vitest';
import type { ExpectedNote } from './expectedNotes';
import { Scorer } from './scoring';

// 90 bpm, speed 100%: 960 ticks per 666.7 ms → 1.44 ticks per ms.
const TPM = 1.44;
const EIGHTH = 480;

function notes(midis: number[], startTick = 0, barIndex = 0): ExpectedNote[] {
  return midis.map((midi, i) => ({
    key: `0:${i + startTick}`,
    noteId: i,
    barIndex,
    tick: startTick + i * EIGHTH,
    midi,
  }));
}

const ms = (m: number) => m * TPM;

describe('Scorer', () => {
  it('scores hit, wrong and missed notes when their window closes', () => {
    const s = new Scorer(notes([45, 52, 57, 60]));
    s.reset(0);
    s.addPlayed({ tick: 0 + ms(30), midi: 45, ticksPerMs: TPM }); // a bit late: hit
    s.addPlayed({ tick: EIGHTH - ms(50), midi: 53, ticksPerMs: TPM }); // wrong pitch
    // note 3 (57) is not played
    s.addPlayed({ tick: 3 * EIGHTH, midi: 60, ticksPerMs: TPM });

    expect(s.advance(ms(100), TPM)).toEqual([]); // first window still open
    const done = s.advance(4 * EIGHTH, TPM);
    expect(done.map((d) => d.verdict.result)).toEqual(['hit', 'wrong', 'missed', 'hit']);
    expect(done[0]!.verdict.offsetMs).toBeCloseTo(30);
    expect(done[1]!.verdict.heard).toBe(53);
    expect(s.totals).toEqual({ scored: 4, hits: 2 });
    expect(s.bars.get(0)).toEqual({ attempts: 4, hits: 2 });
  });

  it('upgrades a wrong note when the right one follows inside the window', () => {
    const s = new Scorer(notes([45, 52]));
    s.reset(0);
    s.addPlayed({ tick: ms(10), midi: 44, ticksPerMs: TPM });
    s.addPlayed({ tick: ms(60), midi: 45, ticksPerMs: TPM });
    expect(s.advance(2 * EIGHTH, TPM)[0]!.verdict.result).toBe('hit');
  });

  it('a played note outside every window changes nothing', () => {
    const s = new Scorer(notes([45, 52]));
    s.reset(0);
    s.addPlayed({ tick: EIGHTH / 2, midi: 47, ticksPerMs: TPM }); // 167 ms from both
    expect(s.advance(3 * EIGHTH, TPM).map((d) => d.verdict.result)).toEqual(['missed', 'missed']);
  });

  it('one played note scores one expected note (repeated pitches)', () => {
    const s = new Scorer(notes([45, 45]));
    s.reset(0);
    s.addPlayed({ tick: ms(5), midi: 45, ticksPerMs: TPM });
    expect(s.advance(3 * EIGHTH, TPM).map((d) => d.verdict.result)).toEqual(['hit', 'missed']);
  });

  it('only scores from where listening started, and pause stops it', () => {
    const s = new Scorer(notes([45, 52, 57, 60]));
    expect(s.advance(10000, TPM)).toEqual([]); // not started
    s.reset(2 * EIGHTH);
    expect(s.advance(10000, TPM).map((d) => d.note.tick)).toEqual([2 * EIGHTH, 3 * EIGHTH]);
    s.reset(0);
    s.pause();
    expect(s.advance(10000, TPM)).toEqual([]);
  });

  it('keeps the latest verdict per note and adds up bar stats over loop passes', () => {
    const s = new Scorer(notes([45, 52]));
    s.reset(0);
    s.advance(2 * EIGHTH, TPM); // pass 1: both missed
    s.reset(0); // loop jumps back
    s.addPlayed({ tick: 0, midi: 45, ticksPerMs: TPM });
    s.addPlayed({ tick: EIGHTH, midi: 52, ticksPerMs: TPM });
    s.advance(2 * EIGHTH, TPM);
    expect(s.latest.get(0)?.result).toBe('hit');
    expect(s.bars.get(0)).toEqual({ attempts: 4, hits: 2 });
    s.clearResults();
    expect(s.latest.size).toBe(0);
    expect(s.totals).toEqual({ scored: 0, hits: 0 });
  });

  it('works in ticks at any speed', () => {
    // At 50% speed a tick lasts twice as long: 0.72 ticks per ms.
    const half = TPM / 2;
    const s = new Scorer(notes([45]));
    s.reset(0);
    s.addPlayed({ tick: 100 * half, midi: 45, ticksPerMs: half }); // 100 ms late at 50%
    const [d] = s.advance(EIGHTH, half);
    expect(d!.verdict.result).toBe('hit');
    expect(d!.verdict.offsetMs).toBeCloseTo(100);
  });

  it('suggests a latency correction from consistent late playing', () => {
    const midis = [45, 48, 52, 57, 60, 57, 52, 48, 45, 48];
    const s = new Scorer(notes(midis));
    s.reset(0);
    // Everything heard 200 ms late: outside the hit window, inside the calibration one.
    midis.forEach((midi, i) => s.addPlayed({ tick: i * EIGHTH + ms(200), midi, ticksPerMs: TPM }));
    expect(s.medianOffsetMs()).toBeCloseTo(200);
    expect(new Scorer(notes([45])).medianOffsetMs()).toBeNull();
  });
});

describe('Scorer across jumps', () => {
  it('ignores notes played behind the scoring position', () => {
    const s = new Scorer(notes([45, 52, 57, 60]));
    s.reset(2 * EIGHTH);
    s.addPlayed({ tick: 0, midi: 45, ticksPerMs: TPM });
    s.finish(4 * EIGHTH);
    s.reset(0);
    expect(s.advance(EIGHTH, TPM)[0]?.verdict.result).toBe('missed');
  });

  it('finish() judges up to the stop point and no further', () => {
    const s = new Scorer(notes([45, 52, 57, 60]));
    s.reset(0);
    const done = s.finish(EIGHTH + 10);
    expect(done.map((d) => d.note.tick)).toEqual([0, EIGHTH]);
    expect(s.advance(100000, TPM)).toEqual([]);
  });
});

describe('latency suggestion', () => {
  it('ignores scattered offsets (chance matches, not a steady delay)', () => {
    const midis = [45, 48, 52, 57, 60, 57, 52, 48, 45, 48, 52, 57];
    const s = new Scorer(notes(midis));
    s.reset(0);
    const scatter = [-300, 250, -150, 320, 40, -280, 180, -50, 300, -200, 100, -320];
    midis.forEach((midi, i) =>
      s.addPlayed({ tick: i * EIGHTH + ms(scatter[i]!), midi, ticksPerMs: TPM }),
    );
    expect(s.medianOffsetMs()).toBeNull();
  });
});

describe('bar passes', () => {
  /** Two bars of 4 eighths (bar length 1920 ticks here, to keep it short). */
  function twoBars(): ExpectedNote[] {
    return [45, 52, 57, 60, 64, 60, 57, 52].map((midi, i) => ({
      key: `0:${i}`,
      noteId: i,
      barIndex: i < 4 ? 0 : 1,
      tick: i * EIGHTH,
      midi,
    }));
  }

  it('reports each bar once all its notes are judged, with hits', () => {
    const s = new Scorer(twoBars());
    s.reset(0);
    s.addPlayed({ tick: 0, midi: 45, ticksPerMs: TPM });
    s.addPlayed({ tick: EIGHTH, midi: 52, ticksPerMs: TPM });
    s.addPlayed({ tick: 4 * EIGHTH, midi: 64, ticksPerMs: TPM });
    s.advance(5 * EIGHTH, TPM); // bar 0 done, bar 1 started
    expect(s.takeCompletedPasses()).toEqual([{ barIndex: 0, attempts: 4, hits: 2, passId: 1 }]);
    s.finish(8 * EIGHTH);
    expect(s.takeCompletedPasses()).toEqual([{ barIndex: 1, attempts: 4, hits: 1, passId: 1 }]);
    expect(s.takeCompletedPasses()).toEqual([]);
  });

  it('ignores bars started or stopped midway', () => {
    const s = new Scorer(twoBars());
    s.reset(2 * EIGHTH); // joined in the middle of bar 0
    s.finish(5 * EIGHTH); // stopped in the middle of bar 1
    expect(s.takeCompletedPasses()).toEqual([]);
  });

  it('keeps the last three complete passes per bar, and a new pass id per loop', () => {
    const s = new Scorer(twoBars());
    for (let pass = 0; pass < 4; pass++) {
      s.reset(0);
      s.finish(3 * EIGHTH);
    }
    const passes = s.recentPasses.get(0)!;
    expect(passes.map((p) => p.passId)).toEqual([2, 3, 4]);
    s.clearResults();
    expect(s.recentPasses.size).toBe(0);
  });

  it('counts a repeated bar once per pass', () => {
    // Bar 0 played twice (a repeat), 2 notes each time.
    const notes: ExpectedNote[] = [
      { key: '0:1', noteId: 1, barIndex: 0, tick: 0, midi: 45 },
      { key: '0:2', noteId: 2, barIndex: 0, tick: EIGHTH, midi: 52 },
      { key: '1:1', noteId: 1, barIndex: 0, tick: 4 * EIGHTH, midi: 45 },
      { key: '1:2', noteId: 2, barIndex: 0, tick: 5 * EIGHTH, midi: 52 },
    ];
    const s = new Scorer(notes);
    s.reset(0);
    s.finish(6 * EIGHTH);
    expect(s.takeCompletedPasses().map((p) => p.attempts)).toEqual([2, 2]);
  });
});
