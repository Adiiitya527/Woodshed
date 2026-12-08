// Which bars need work, from the recent complete passes of each bar.

export interface PassCount {
  attempts: number;
  hits: number;
}

export interface BarScore {
  /** 0-based master bar index. */
  barIndex: number;
  /** Hits / attempts over the recent passes, 0–1. */
  accuracy: number;
  attempts: number;
}

/** 0-based, inclusive. */
export interface BarSpan {
  startBar: number;
  endBar: number;
}

/** Below this, a bar needs drilling. */
export const TARGET_ACCURACY = 0.9;
/** Fewer scored notes than this over the recent passes isn't enough to judge a bar. */
export const MIN_ATTEMPTS = 4;

/** Accuracy per bar, for bars with enough scored notes. Sorted by bar. */
export function barScores(
  recent: ReadonlyMap<number, readonly PassCount[]>,
  minAttempts = MIN_ATTEMPTS,
): BarScore[] {
  const scores: BarScore[] = [];
  for (const [barIndex, passes] of recent) {
    const attempts = passes.reduce((s, p) => s + p.attempts, 0);
    const hits = passes.reduce((s, p) => s + p.hits, 0);
    if (attempts < minAttempts) continue;
    scores.push({ barIndex, accuracy: hits / attempts, attempts });
  }
  return scores.sort((a, b) => a.barIndex - b.barIndex);
}

/**
 * The bars to drill next: the weakest bar under `target`, joined with its
 * weaker neighbour if that one is under target too (mistakes often sit on the
 * bar line). Null when every judged bar is at target.
 */
export function pickDrill(
  scores: readonly BarScore[],
  exclude: ReadonlySet<number> = new Set(),
  target = TARGET_ACCURACY,
): BarSpan | null {
  const weak = scores.filter((s) => s.accuracy < target && !exclude.has(s.barIndex));
  if (weak.length === 0) return null;
  // Weakest first; on a tie the earlier bar.
  const worst = [...weak].sort((a, b) => a.accuracy - b.accuracy || a.barIndex - b.barIndex)[0]!;
  const byBar = new Map(weak.map((s) => [s.barIndex, s]));
  const before = byBar.get(worst.barIndex - 1);
  const after = byBar.get(worst.barIndex + 1);
  const neighbour =
    before && after ? (after.accuracy < before.accuracy ? after : before) : (before ?? after);
  if (!neighbour) return { startBar: worst.barIndex, endBar: worst.barIndex };
  return {
    startBar: Math.min(worst.barIndex, neighbour.barIndex),
    endBar: Math.max(worst.barIndex, neighbour.barIndex),
  };
}
