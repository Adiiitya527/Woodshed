// Turns the stream of pitch frames into "note played" events.
//
// A note starts when:
// - the level jumps up (a new pluck, even of the same pitch as before), then a
//   steady pitch follows within `settleMs`; or
// - the steady pitch changes without a pluck (hammer-on, pull-off, slide).
// "Steady" means `stableFrames` frames in a row on the same MIDI note.

export interface OnsetFrame {
  /** ms */
  time: number;
  level: number;
  /** Nearest MIDI note of the detected pitch, or null. */
  midi: number | null;
}

export interface NoteEvent {
  /** ms: when the note started. */
  time: number;
  midi: number;
}

export interface OnsetOptions {
  /** Level must rise this many times above the lowest point since the last peak to count as a pluck. */
  riseRatio?: number;
  /** No new pluck within this long of the last one, ms. */
  refractoryMs?: number;
  /** After a pluck, ignore pitch this long (the analysis window still holds the old note), ms. */
  ignoreMs?: number;
  /** Give up on a pluck that has no steady pitch after this long, ms. */
  settleMs?: number;
  stableFrames?: number;
  /** Below this level it's silence. */
  silence?: number;
}

export class OnsetTracker {
  private readonly o: Required<OnsetOptions>;
  /** Lowest level since the last pluck peaked: a new pluck must rise from here. */
  private trough = 0;
  /** True from a pluck until its level starts to fall. */
  private rising = false;
  private prevLevel = 0;
  private lastPluck = -Infinity;
  private armed: number | null = null;
  private candidate: { midi: number; count: number; time: number } | null = null;
  private current: number | null = null;

  constructor(options: OnsetOptions = {}) {
    this.o = {
      riseRatio: 1.6,
      refractoryMs: 100,
      ignoreMs: 30,
      settleMs: 150,
      stableFrames: 2,
      silence: 0.005,
      ...options,
    };
  }

  push(frame: OnsetFrame): NoteEvent | null {
    const { time, level } = frame;
    const o = this.o;

    // 1. Pluck: the level rises well above the lowest point since the last peak.
    //    While a note is still swelling (the analysis window filling up) the
    //    trough isn't tracked, so one pluck can't count twice.
    if (this.rising && level < this.prevLevel) {
      this.rising = false;
      this.trough = level;
    }
    if (!this.rising) this.trough = Math.min(this.trough, level);
    if (
      !this.rising &&
      level >= o.silence &&
      level >= Math.max(this.trough, o.silence / o.riseRatio) * o.riseRatio &&
      time - this.lastPluck >= o.refractoryMs
    ) {
      this.armed = time;
      this.lastPluck = time;
      this.candidate = null;
      this.rising = true;
    }
    this.prevLevel = level;
    if (level < o.silence) this.current = null;

    // 2. Track how steady the pitch is (ignoring the smeared frames right after a pluck).
    const listening = this.armed === null || time - this.armed >= o.ignoreMs;
    if (listening) {
      if (frame.midi === null) this.candidate = null;
      else if (this.candidate?.midi === frame.midi) this.candidate.count++;
      else this.candidate = { midi: frame.midi, count: 1, time };
    }
    const steady =
      this.candidate && this.candidate.count >= o.stableFrames ? this.candidate.midi : null;

    // 3. Emit.
    if (this.armed !== null) {
      if (steady !== null) {
        const event = { time: this.armed, midi: steady };
        this.armed = null;
        this.current = steady;
        return event;
      }
      if (time - this.armed > o.settleMs) this.armed = null;
      return null;
    }
    if (steady !== null && steady !== this.current) {
      this.current = steady;
      return { time: this.candidate!.time, midi: steady };
    }
    return null;
  }
}
