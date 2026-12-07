// Steadies the raw pitch stream for a tuner display: median of the last few
// pitched frames, held for a moment after the note dies away.

import { nearestNote } from './yin';

export interface TunerReading {
  hz: number;
  midi: number;
  /** −50…+50: negative is flat, positive is sharp. */
  cents: number;
}

export class TunerSmoother {
  private recent: { time: number; hz: number }[] = [];
  private readonly size: number;
  private readonly holdMs: number;

  constructor(size = 5, holdMs = 800) {
    this.size = size;
    this.holdMs = holdMs;
  }

  /** Feeds one frame; returns what the tuner should show now (null = nothing). */
  push(time: number, hz: number | null): TunerReading | null {
    if (hz !== null) {
      this.recent.push({ time, hz });
      if (this.recent.length > this.size) this.recent.shift();
    }
    const last = this.recent[this.recent.length - 1];
    if (!last || time - last.time > this.holdMs) {
      this.recent = [];
      return null;
    }
    const sorted = this.recent.map((r) => r.hz).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    return { hz: median, ...nearestNote(median) };
  }
}
