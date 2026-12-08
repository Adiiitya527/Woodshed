// Compares the notes you played with the notes in the tab. Pure logic: times
// are already converted to playback ticks by the caller.

import type { ExpectedNote } from './expectedNotes';

export type Result = 'hit' | 'wrong' | 'missed';

export interface Verdict {
  result: Result;
  /** The note heard instead (for 'wrong'), or the note heard (for 'hit'). */
  heard: number | null;
  /** ms early (negative) or late (positive), for hits. */
  offsetMs: number | null;
}

export interface PlayedNote {
  /** Playback tick the note was played at (latency already taken off). */
  tick: number;
  midi: number;
  /** Playback speed here, to turn the ms windows into ticks. */
  ticksPerMs: number;
}

export interface BarStats {
  attempts: number;
  hits: number;
}

/** One complete play-through of one bar: every scored note in it was judged. */
export interface BarPass {
  barIndex: number;
  attempts: number;
  hits: number;
  /** Increases with every reset() (each loop pass, seek or restart). */
  passId: number;
}

/** Complete passes kept per bar (the most recent). */
export const RECENT_PASSES = 3;

export interface Scored {
  note: ExpectedNote;
  verdict: Verdict;
}

interface Pending {
  hit: boolean;
  heard: number | null;
  offsetMs: number | null;
  /** |time difference| of what's recorded, so a closer note can replace it. */
  distance: number;
}

/** How far from the note a played note still counts, ms. */
export const HIT_WINDOW_MS = 120;
/** Wider window used only to measure how early or late you are (for latency). */
const CALIBRATION_WINDOW_MS = 350;
const CALIBRATION_SAMPLES = 40;

export class Scorer {
  private readonly notes: readonly ExpectedNote[];
  private readonly windowMs: number;
  /** Index of the first note not scored yet; notes.length = not listening. */
  private next: number;
  private pending = new Map<string, Pending>();
  private offsets: number[] = [];
  /** Scored notes per bar (the same in every pass), to tell complete passes from partial ones. */
  private readonly notesPerBar = new Map<number, number>();
  private passId = 0;
  /** The bar pass being judged right now, and which playback occurrence of the bar it is. */
  private open: BarPass | null = null;
  private openOccurrence = '';
  private completed: BarPass[] = [];

  /** Latest verdict per alphaTab note id (what the tab shows). */
  readonly latest = new Map<number, Verdict>();
  /** Accumulated per master bar, over every pass (for weak-bar looping). */
  readonly bars = new Map<number, BarStats>();
  readonly totals = { scored: 0, hits: 0 };
  /** The last RECENT_PASSES complete passes of each bar, oldest first. */
  readonly recentPasses = new Map<number, BarPass[]>();

  constructor(notes: readonly ExpectedNote[], windowMs = HIT_WINDOW_MS) {
    this.notes = notes;
    this.windowMs = windowMs;
    this.next = notes.length;
    // Count one pass's notes per bar: notes of the first occurrence of each bar.
    const firstPass = new Map<number, string>();
    for (const n of notes) {
      const pass = n.key.split(':')[0]!;
      if (!firstPass.has(n.barIndex)) firstPass.set(n.barIndex, pass);
      if (firstPass.get(n.barIndex) === pass) {
        this.notesPerBar.set(n.barIndex, (this.notesPerBar.get(n.barIndex) ?? 0) + 1);
      }
    }
  }

  /**
   * Starts (or restarts) scoring at this tick: after Play, a seek or a loop jump.
   * Played notes must be added in playback order, after the reset for their pass.
   */
  reset(tick: number): void {
    this.closeBar();
    this.passId++;
    this.pending.clear();
    this.next = this.notes.findIndex((n) => n.tick >= tick);
    if (this.next < 0) this.next = this.notes.length;
  }

  /** Stops scoring without judging the notes still open (mic turned off). */
  pause(): void {
    this.closeBar();
    this.pending.clear();
    this.next = this.notes.length;
  }

  /**
   * Playback stopped or jumped at endTick: judges every note up to there now,
   * then waits for the next reset().
   */
  finish(endTick: number): Scored[] {
    const scored = this.judgeWhile((note) => note.tick <= endTick);
    this.pause();
    return scored;
  }

  addPlayed(p: PlayedNote): void {
    const window = this.windowMs * p.ticksPerMs;
    this.measureOffset(p);

    let best: { note: ExpectedNote; distance: number; match: boolean } | null = null;
    for (let i = this.next; i < this.notes.length; i++) {
      const note = this.notes[i]!;
      if (note.tick > p.tick + window) break;
      const distance = Math.abs(note.tick - p.tick);
      if (distance > window) continue;
      const state = this.pending.get(note.key);
      if (state?.hit) continue;
      const match = note.midi === p.midi;
      // Prefer a note with the same pitch, then the closest.
      if (!best || (match && !best.match) || (match === best.match && distance < best.distance)) {
        best = { note, distance, match };
      }
    }
    if (!best) return;

    const offsetMs = (p.tick - best.note.tick) / p.ticksPerMs;
    const prev = this.pending.get(best.note.key);
    if (best.match) {
      this.pending.set(best.note.key, {
        hit: true,
        heard: p.midi,
        offsetMs,
        distance: best.distance,
      });
    } else if (!prev || best.distance < prev.distance) {
      this.pending.set(best.note.key, {
        hit: false,
        heard: p.midi,
        offsetMs: null,
        distance: best.distance,
      });
    }
  }

  /** Judges every note whose window has closed by `tick`. Returns them in order. */
  advance(tick: number, ticksPerMs: number): Scored[] {
    const window = this.windowMs * ticksPerMs;
    return this.judgeWhile((note) => note.tick + window < tick);
  }

  private judgeWhile(due: (note: ExpectedNote) => boolean): Scored[] {
    const scored: Scored[] = [];
    while (this.next < this.notes.length && due(this.notes[this.next]!)) {
      const note = this.notes[this.next]!;
      const state = this.pending.get(note.key);
      this.pending.delete(note.key);
      const verdict: Verdict = state?.hit
        ? { result: 'hit', heard: state.heard, offsetMs: state.offsetMs }
        : state
          ? { result: 'wrong', heard: state.heard, offsetMs: null }
          : { result: 'missed', heard: null, offsetMs: null };
      this.latest.set(note.noteId, verdict);
      const bar = this.bars.get(note.barIndex) ?? { attempts: 0, hits: 0 };
      bar.attempts++;
      if (verdict.result === 'hit') bar.hits++;
      this.bars.set(note.barIndex, bar);
      const occurrence = note.key.split(':')[0]!;
      if (this.open?.barIndex !== note.barIndex || this.openOccurrence !== occurrence) {
        this.closeBar();
        this.openOccurrence = occurrence;
        this.open = { barIndex: note.barIndex, attempts: 0, hits: 0, passId: this.passId };
      }
      this.open.attempts++;
      if (verdict.result === 'hit') this.open.hits++;
      this.totals.scored++;
      if (verdict.result === 'hit') this.totals.hits++;
      scored.push({ note, verdict });
      this.next++;
    }
    return scored;
  }

  /**
   * Median of how late (positive) or early you play the right notes, ms, from
   * the last few dozen. Add it to the latency setting to line your playing up
   * with the tab. Null until there are enough, or when they're too scattered to
   * trust (the middle half spread over more than `maxSpreadMs`: likely chance
   * matches, not a steady delay).
   */
  medianOffsetMs(minSamples = 8, maxSpreadMs = 60): number | null {
    if (this.offsets.length < minSamples) return null;
    const sorted = [...this.offsets].sort((a, b) => a - b);
    const q = (f: number) => sorted[Math.floor(f * (sorted.length - 1))]!;
    if (q(0.75) - q(0.25) > maxSpreadMs) return null;
    return q(0.5);
  }

  /** Forgets the early/late measurements (after the latency setting changed). */
  clearOffsets(): void {
    this.offsets = [];
  }

  /**
   * Bar passes completed since the last call, in order. A bar counts once all
   * its notes were judged in one pass (not when you started or stopped inside it).
   */
  takeCompletedPasses(): BarPass[] {
    const done = this.completed;
    this.completed = [];
    return done;
  }

  /** Ends the bar being judged; keeps it if every one of its notes was judged. */
  private closeBar(): void {
    const open = this.open;
    this.open = null;
    if (!open || open.attempts !== this.notesPerBar.get(open.barIndex)) return;
    const list = this.recentPasses.get(open.barIndex) ?? [];
    list.push(open);
    if (list.length > RECENT_PASSES) list.shift();
    this.recentPasses.set(open.barIndex, list);
    this.completed.push(open);
  }

  /** Forgets all results (the "Clear" button). Keeps listening position. */
  clearResults(): void {
    this.latest.clear();
    this.bars.clear();
    this.recentPasses.clear();
    this.completed = [];
    this.open = null;
    this.totals.scored = 0;
    this.totals.hits = 0;
    this.offsets = [];
  }

  /** Records the offset to the nearest same-pitch note, in a wider window than for hits. */
  private measureOffset(p: PlayedNote): void {
    const window = CALIBRATION_WINDOW_MS * p.ticksPerMs;
    let best: ExpectedNote | null = null;
    for (const note of this.notes) {
      if (note.tick < p.tick - window) continue;
      if (note.tick > p.tick + window) break;
      if (note.midi !== p.midi) continue;
      if (!best || Math.abs(note.tick - p.tick) < Math.abs(best.tick - p.tick)) best = note;
    }
    if (!best) return;
    this.offsets.push((p.tick - best.tick) / p.ticksPerMs);
    if (this.offsets.length > CALIBRATION_SAMPLES) this.offsets.shift();
  }
}
