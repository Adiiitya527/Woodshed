// Maps wall-clock time (performance.now() ms) to playback ticks, from the
// position updates alphaTab sends while playing (~every 10 ms).
//
// Playback is split into segments: a new one starts when the position jumps
// (loop back, seek) or after a gap (pause, stop). Within a segment, tick and
// time grow together, so a time can be turned into a tick by interpolating.

interface Sample {
  at: number;
  tick: number;
}

export interface Segment {
  id: number;
  samples: Sample[];
}

export interface ClockReading {
  segment: number;
  tick: number;
  ticksPerMs: number;
}

/** Longer than this without a position update = playback stopped. */
const GAP_MS = 250;
/** How long to keep history, ms. */
const KEEP_MS = 10000;
/** Extrapolate at most this far past the last sample, ms. */
const MAX_EXTRAPOLATE_MS = 120;

export class TickClock {
  private segments: Segment[] = [];
  private nextId = 1;

  /** Adds a position update. Returns true if it starts a new segment. */
  add(at: number, tick: number): boolean {
    const seg = this.segments[this.segments.length - 1];
    const last = seg?.samples[seg.samples.length - 1];
    let fresh = !seg || !last || at - last.at > GAP_MS || tick < last.tick;
    if (!fresh && seg && last && seg.samples.length >= 2) {
      // A forward jump: far more ticks than the recent rate allows.
      const rate = this.rate(seg, seg.samples.length - 1);
      const expected = last.tick + rate * (at - last.at);
      if (tick - expected > Math.max(240, rate * 200)) fresh = true;
    }
    if (fresh) {
      this.segments.push({ id: this.nextId++, samples: [{ at, tick }] });
    } else {
      seg!.samples.push({ at, tick });
    }
    this.prune(at);
    return fresh;
  }

  clear(): void {
    this.segments = [];
  }

  /** The tick being played at time `at`, or null when nothing was playing then. */
  tickAt(at: number): ClockReading | null {
    for (let s = this.segments.length - 1; s >= 0; s--) {
      const seg = this.segments[s]!;
      const first = seg.samples[0]!;
      if (at < first.at) continue;
      const samples = seg.samples;
      const lastIndex = samples.length - 1;
      const last = samples[lastIndex]!;
      if (samples.length < 2) return null; // can't tell the speed yet
      if (at > last.at) {
        if (at - last.at > MAX_EXTRAPOLATE_MS) return null;
        const rate = this.rate(seg, lastIndex);
        return { segment: seg.id, tick: last.tick + rate * (at - last.at), ticksPerMs: rate };
      }
      // Binary search for the samples around `at`.
      let lo = 0;
      let hi = lastIndex;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (samples[mid]!.at <= at) lo = mid;
        else hi = mid;
      }
      const a = samples[lo]!;
      const b = samples[hi]!;
      const rate = this.rate(seg, hi);
      const t = b.at > a.at ? (at - a.at) / (b.at - a.at) : 0;
      return { segment: seg.id, tick: a.tick + t * (b.tick - a.tick), ticksPerMs: rate };
    }
    return null;
  }

  /** First and last tick of a segment, and when it started (null if it's been pruned). */
  segmentRange(id: number): { start: number; end: number; startedAt: number } | null {
    const seg = this.segments.find((s) => s.id === id);
    if (!seg) return null;
    const first = seg.samples[0]!;
    return {
      start: first.tick,
      end: seg.samples[seg.samples.length - 1]!.tick,
      startedAt: first.at,
    };
  }

  /** Ticks per ms over the ~100 ms up to sample `index` (smooths out jittery updates). */
  private rate(seg: Segment, index: number): number {
    const b = seg.samples[index]!;
    let i = index;
    while (i > 0 && b.at - seg.samples[i]!.at < 100) i--;
    const a = seg.samples[i]!;
    return b.at > a.at ? (b.tick - a.tick) / (b.at - a.at) : 0;
  }

  private prune(now: number): void {
    while (this.segments.length > 1) {
      const seg = this.segments[0]!;
      if (now - seg.samples[seg.samples.length - 1]!.at < KEEP_MS) break;
      this.segments.shift();
    }
    const seg = this.segments[0];
    if (seg && seg.samples.length > 2000) seg.samples.splice(0, seg.samples.length - 2000);
  }
}
