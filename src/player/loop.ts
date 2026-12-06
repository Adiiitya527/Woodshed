// Loop ranges are expressed in 1-based bar numbers (what the user sees) and
// converted to MIDI ticks for alphaTab's `playbackRange`.

export interface BarRange {
  /** First bar of the loop, 1-based, inclusive. */
  startBar: number;
  /** Last bar of the loop, 1-based, inclusive. */
  endBar: number;
}

export interface TickRange {
  startTick: number;
  endTick: number;
}

/** Tick span of one bar, as alphaTab's tick cache reports it. */
export interface BarTicks {
  start: number;
  end: number;
}

export type BarRangeResult = { ok: true; range: BarRange } | { ok: false; error: string };

/**
 * Validates user input for a loop. Reversed ranges are swapped rather than
 * rejected (typing "8 to 5" clearly means bars 5–8).
 */
export function validateBarRange(
  startBar: number,
  endBar: number,
  barCount: number,
): BarRangeResult {
  if (barCount < 1) return { ok: false, error: 'No score loaded.' };
  if (!Number.isInteger(startBar) || !Number.isInteger(endBar)) {
    return { ok: false, error: 'Bar numbers must be whole numbers.' };
  }
  const [lo, hi] = startBar <= endBar ? [startBar, endBar] : [endBar, startBar];
  if (lo < 1 || hi > barCount) {
    return { ok: false, error: `Bars must be between 1 and ${barCount}.` };
  }
  return { ok: true, range: { startBar: lo, endBar: hi } };
}

/** Converts a validated bar range to ticks: start of the first bar to end of the last. */
export function barRangeToTicks(range: BarRange, bars: readonly BarTicks[]): TickRange {
  const first = bars[range.startBar - 1];
  const last = bars[range.endBar - 1];
  if (!first || !last) {
    throw new RangeError(`Bar range ${range.startBar}-${range.endBar} is outside the score.`);
  }
  return { startTick: first.start, endTick: last.end };
}

/**
 * 1-based bar number containing `tick` (binary search; bars must be sorted by
 * start). Ticks before the first bar give 1, after the last bar give the last.
 */
export function barAtTick(tick: number, bars: readonly BarTicks[]): number {
  if (bars.length === 0) return 0;
  let lo = 0;
  let hi = bars.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (bars[mid]!.start <= tick) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/**
 * Click-to-set: the first click picks a single bar, the second click extends
 * the loop to the clicked bar, the third click starts a new selection.
 * `pendingStart` is the bar from the first click, or null.
 */
export function nextClickSelection(
  pendingStart: number | null,
  clickedBar: number,
): { range: BarRange; pendingStart: number | null } {
  if (pendingStart === null) {
    return { range: { startBar: clickedBar, endBar: clickedBar }, pendingStart: clickedBar };
  }
  const [lo, hi] =
    pendingStart <= clickedBar ? [pendingStart, clickedBar] : [clickedBar, pendingStart];
  return { range: { startBar: lo, endBar: hi }, pendingStart: null };
}
