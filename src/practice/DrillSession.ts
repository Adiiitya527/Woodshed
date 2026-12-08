// Runs the weak-bar drill against the real player and mic feedback. No React:
// the UI reads it through subscribe()/getState().

import type { MicInput } from '../audio/MicInput';
import type { ListenSession } from '../feedback/ListenSession';
import type { BarRange } from '../player/loop';
import type { TabPlayer } from '../player/TabPlayer';
import { DrillCoach, IDLE_DRILL, type DrillAction, type DrillState } from './DrillCoach';
import { LoopPassCollector } from './loopPasses';
import { barScores } from './weakBars';

export interface DrillSessionState extends DrillState {
  /** Why the drill couldn't start, or a closing message. */
  message: string | null;
}

interface Saved {
  loop: BarRange | null;
  loopEnabled: boolean;
  speed: number;
}

export class DrillSession {
  private state: DrillSessionState = { ...IDLE_DRILL, message: null };
  private readonly listeners = new Set<() => void>();
  private readonly coach = new DrillCoach();
  private collector: LoopPassCollector | null = null;
  private saved: Saved | null = null;
  private offs: (() => void)[] = [];

  private readonly player: TabPlayer;
  private readonly listen: ListenSession;
  private readonly mic: MicInput;

  constructor(player: TabPlayer, listen: ListenSession, mic: MicInput) {
    this.player = player;
    this.listen = listen;
    this.mic = mic;
  }

  getState = (): DrillSessionState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Starts listening for loop passes. Safe to call again after detach(). */
  attach(): void {
    if (this.offs.length) return;
    this.offs.push(
      this.listen.onBarPasses((passes) => {
        for (const p of passes) this.onBarPass(p);
      }),
      // A new file or a rebuilt MIDI resets the results the drill relies on.
      this.player.onTimingChanged(() => {
        if (this.state.phase === 'drilling') this.end('The song changed, so the drill stopped.');
      }),
    );
  }

  detach(): void {
    this.offs.forEach((off) => off());
    this.offs = [];
  }

  /** Call from a click: may turn the mic on. */
  async start(): Promise<void> {
    const scores = barScores(this.listen.getRecentPasses());
    if (scores.length === 0) {
      this.setState({
        ...IDLE_DRILL,
        message: 'Play the song with Listen on first, so the app knows which bars are weak.',
      });
      return;
    }
    const ps = this.player.getState();
    this.saved = { loop: ps.loop, loopEnabled: ps.loopEnabled, speed: ps.speed };
    const action = this.coach.start(scores, ps.speed * 100);
    if (!action) {
      this.saved = null;
      this.setState({
        ...this.coach.state,
        message: 'No weak bars: every bar you played is at 90% or better.',
      });
      return;
    }
    if (this.mic.getState().status !== 'on') await this.mic.start();
    this.apply(action);
    this.setState({ ...this.coach.state, message: null });
    if (!this.player.getState().isPlaying) this.player.playPause();
  }

  /** Stops the drill and puts the loop and speed back. */
  stop(): void {
    this.end(null);
  }

  private onBarPass(pass: Parameters<LoopPassCollector['add']>[0]): void {
    if (this.state.phase !== 'drilling' || !this.collector) return;
    const total = this.collector.add(pass);
    if (!total) return;
    const scores = barScores(this.listen.getRecentPasses());
    const action = this.coach.onPass(total.hits, total.attempts, scores);
    if (action.finished) {
      if (this.player.getState().isPlaying) this.player.playPause();
      this.restore();
      this.setState({ ...this.coach.state, message: 'All bars at target 🎉' });
      return;
    }
    this.apply(action);
    this.setState({ ...this.coach.state, message: null });
  }

  private apply(action: DrillAction): void {
    if (action.speedPercent !== undefined) this.player.setSpeed(action.speedPercent / 100);
    if (action.loop) {
      const { startBar, endBar } = action.loop;
      this.player.setLoop(startBar + 1, endBar + 1);
      this.player.seekToBar(startBar + 1);
      this.collector = new LoopPassCollector(action.loop);
    }
  }

  private end(message: string | null): void {
    if (this.state.phase === 'drilling') this.restore();
    this.coach.stop();
    this.collector = null;
    this.setState({ ...IDLE_DRILL, message });
  }

  /** Puts back the loop and speed from before the drill. */
  private restore(): void {
    const saved = this.saved;
    this.saved = null;
    this.collector = null;
    if (!saved) return;
    this.player.setSpeed(saved.speed);
    if (saved.loop) {
      this.player.setLoop(saved.loop.startBar, saved.loop.endBar);
      this.player.setLoopEnabled(saved.loopEnabled);
    } else {
      this.player.clearLoop();
    }
  }

  private setState(state: DrillSessionState): void {
    this.state = state;
    this.listeners.forEach((l) => l());
  }
}
