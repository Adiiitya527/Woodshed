// Owns the app's own AudioContext, for later stages (drum pads, mic input, …).
//
// alphaTab's player is NOT routed through this context: alphaTab creates and
// manages its own AudioContext internally (AudioWorklet output, resumed on the
// first click/touch) and has no option to accept an external one. See README
// "Audio notes" for the trade-off.
//
// Browsers only allow audio to start after a user gesture, so the context is
// created lazily by `unlock()`, which must be called from a click/keydown handler.

/** The subset of AudioContext that this module relies on (keeps it testable). */
export interface AudioContextLike {
  readonly state: AudioContextState;
  resume(): Promise<void>;
  close(): Promise<void>;
}

export class AudioEngine<Ctx extends AudioContextLike = AudioContext> {
  private ctx: Ctx | null = null;
  private readonly createContext: () => Ctx;

  constructor(createContext: () => Ctx) {
    this.createContext = createContext;
  }

  /** The context, or null if `unlock()` hasn't been called from a user gesture yet. */
  get context(): Ctx | null {
    return this.ctx;
  }

  /**
   * Creates the context on first call and resumes it if suspended.
   * Call this from inside a user-gesture handler.
   */
  async unlock(): Promise<Ctx> {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = this.createContext();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  async dispose(): Promise<void> {
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== 'closed') await ctx.close();
  }
}

/** App-wide instance, used by the drum pads (alphaTab has its own context). */
export const audioEngine = new AudioEngine(() => new AudioContext({ latencyHint: 'interactive' }));
