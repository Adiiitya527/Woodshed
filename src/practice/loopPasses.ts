import type { BarSpan, PassCount } from './weakBars';

interface TaggedPass extends PassCount {
  barIndex: number;
  passId: number;
}

/**
 * Collects complete bar passes into complete loop passes: once every bar of
 * the span has been played through in the same pass, returns their total.
 * Partial loop passes (started or stopped midway) never complete.
 */
export class LoopPassCollector {
  private readonly span: BarSpan;
  private passId = -1;
  private bars = new Map<number, PassCount>();

  constructor(span: BarSpan) {
    this.span = span;
  }

  add(pass: TaggedPass): PassCount | null {
    const { startBar, endBar } = this.span;
    if (pass.barIndex < startBar || pass.barIndex > endBar) return null;
    if (pass.passId !== this.passId) {
      this.passId = pass.passId;
      this.bars = new Map();
    }
    this.bars.set(pass.barIndex, pass);
    if (this.bars.size < endBar - startBar + 1) return null;
    const total = { attempts: 0, hits: 0 };
    for (const b of this.bars.values()) {
      total.attempts += b.attempts;
      total.hits += b.hits;
    }
    this.bars = new Map();
    return total;
  }
}
