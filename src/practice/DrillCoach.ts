// The weak-bar drill as a small state machine. Pure: it decides the loop and
// speed, the caller applies them to the player.
//
//   start → loop the weakest bars at ≤70% speed
//   every loop pass: ≥90% → clean (2 in a row → +10% speed)
//                    <50% → −10% speed (not below 40%)
//   2 clean passes at 100% → bars done, move to the next weak bars
//   no weak bars left → finished

import { pickDrill, TARGET_ACCURACY, type BarScore, type BarSpan } from './weakBars';

export interface DrillState {
  phase: 'idle' | 'drilling' | 'finished';
  /** Bars being looped (0-based, inclusive), or null. */
  span: BarSpan | null;
  /** Speed in whole percent. */
  speedPercent: number;
  /** Clean passes in a row at this speed. */
  cleanInRow: number;
  /** Accuracy of the last loop pass, 0–1, or null before the first. */
  lastPass: number | null;
  /** Bars finished in this drill (0-based). */
  doneBars: number[];
}

/** What the player should do after a step. */
export interface DrillAction {
  loop?: BarSpan;
  speedPercent?: number;
  finished?: boolean;
}

export const CLEAN_PASSES = 2;
export const START_SPEED = 70;
const STEP = 10;
const MIN_SPEED = 40;
const BAD_PASS = 0.5;

export const IDLE_DRILL: DrillState = {
  phase: 'idle',
  span: null,
  speedPercent: 100,
  cleanInRow: 0,
  lastPass: null,
  doneBars: [],
};

export class DrillCoach {
  private s: DrillState = IDLE_DRILL;

  get state(): DrillState {
    return this.s;
  }

  /** Starts drilling the weakest bars. Returns null if no bar needs work. */
  start(scores: readonly BarScore[], currentSpeedPercent: number): DrillAction | null {
    const span = pickDrill(scores);
    if (!span) {
      this.s = { ...IDLE_DRILL, phase: 'finished' };
      return null;
    }
    const speedPercent = Math.min(START_SPEED, Math.round(currentSpeedPercent));
    this.s = { ...IDLE_DRILL, phase: 'drilling', span, speedPercent };
    return { loop: span, speedPercent };
  }

  /**
   * One full loop pass was judged. `scores` are the bar scores now, used to
   * pick the next bars once these are done.
   */
  onPass(hits: number, attempts: number, scores: readonly BarScore[]): DrillAction {
    const s = this.s;
    if (s.phase !== 'drilling' || !s.span || attempts === 0) return {};
    const accuracy = hits / attempts;

    if (accuracy >= TARGET_ACCURACY) {
      const cleanInRow = s.cleanInRow + 1;
      if (cleanInRow < CLEAN_PASSES) {
        this.s = { ...s, cleanInRow, lastPass: accuracy };
        return {};
      }
      if (s.speedPercent < 100) {
        const speedPercent = Math.min(100, s.speedPercent + STEP);
        this.s = { ...s, cleanInRow: 0, lastPass: accuracy, speedPercent };
        return { speedPercent };
      }
      return this.nextBars(accuracy, scores);
    }

    if (accuracy < BAD_PASS && s.speedPercent > MIN_SPEED) {
      const speedPercent = Math.max(MIN_SPEED, s.speedPercent - STEP);
      this.s = { ...s, cleanInRow: 0, lastPass: accuracy, speedPercent };
      return { speedPercent };
    }
    this.s = { ...s, cleanInRow: 0, lastPass: accuracy };
    return {};
  }

  stop(): void {
    this.s = IDLE_DRILL;
  }

  /** These bars are done: move on to the next weak ones, at the starting speed. */
  private nextBars(accuracy: number, scores: readonly BarScore[]): DrillAction {
    const s = this.s;
    const doneBars = [...s.doneBars];
    for (let b = s.span!.startBar; b <= s.span!.endBar; b++) doneBars.push(b);
    const span = pickDrill(scores, new Set(doneBars));
    if (!span) {
      this.s = { ...s, phase: 'finished', span: null, cleanInRow: 0, lastPass: accuracy, doneBars };
      return { finished: true };
    }
    this.s = {
      ...s,
      span,
      speedPercent: START_SPEED,
      cleanInRow: 0,
      lastPass: null,
      doneBars,
    };
    return { loop: span, speedPercent: START_SPEED };
  }
}
