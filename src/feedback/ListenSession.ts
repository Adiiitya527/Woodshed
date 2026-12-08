// Listens to the mic while the song plays and scores each note of one track.
// No React here: the UI reads it through subscribe()/getState().
//
// Pipeline per mic frame (every ~15 ms):
//   pitch frame → OnsetTracker → note event at time T
//   T − latency → TickClock → playback tick → Scorer.addPlayed
// Notes are judged JUDGE_DELAY_MS behind real time, so a note played a bit
// late (and detected later still) arrives before its window is closed.

import type { model } from '@coderline/alphatab';
import type { MicInput, PitchFrame } from '../audio/MicInput';
import { OnsetTracker } from '../pitch/onsets';
import { nearestNote } from '../pitch/yin';
import type { TabPlayer } from '../player/TabPlayer';
import { expectedNotes } from './expectedNotes';
import { HIT_WINDOW_MS, Scorer, type BarPass, type PlayedNote, type Verdict } from './scoring';
import { TickClock } from './tickClock';

export interface ListenState {
  /** Track being scored, or null for none. */
  trackIndex: number | null;
  /** Delay from the song to your playing reaching the app, ms (speakers + mic + detection). */
  latencyMs: number;
  scored: number;
  hits: number;
  /** A better latency setting, measured from your playing; null until there's enough to go on. */
  suggestedLatencyMs: number | null;
  /** Single notes in the track (all passes). */
  noteCount: number;
  skippedChords: number;
  /** Changes whenever verdicts change (for redrawing the marks on the tab). */
  version: number;
}

export const DEFAULT_LATENCY_MS = 80;
/** Detection lag after a note starts (stable pitch frames), ms. */
const DETECTION_LAG_MS = 80;
const JUDGE_DELAY_MS = HIT_WINDOW_MS + DETECTION_LAG_MS + 50;
/** A segment's first position update can be this far past its real start (a 32nd note). */
const SEGMENT_SLACK_TICKS = 120;
/** Don't suggest a change smaller than this, ms. */
const SUGGEST_THRESHOLD_MS = 20;

export class ListenSession {
  private state: ListenState = {
    trackIndex: null,
    latencyMs: DEFAULT_LATENCY_MS,
    scored: 0,
    hits: 0,
    suggestedLatencyMs: null,
    noteCount: 0,
    skippedChords: 0,
    version: 0,
  };
  private readonly listeners = new Set<() => void>();
  private readonly passListeners = new Set<(passes: BarPass[]) => void>();
  private offs: (() => void)[] = [];
  private readonly clock = new TickClock();
  private onsets = new OnsetTracker();
  private scorer: Scorer | null = null;
  private notesById = new Map<number, model.Note>();
  /** Clock segment the judge is in; null when not judging. */
  private judging: number | null = null;
  /** When the mic started delivering frames (since the last stop); null before. */
  private listeningSince: number | null = null;
  /** Notes played in a segment the judge hasn't reached yet. */
  private queued: { segment: number; played: PlayedNote }[] = [];

  private readonly player: TabPlayer;
  private readonly mic: MicInput;

  constructor(player: TabPlayer, mic: MicInput) {
    this.player = player;
    this.mic = mic;
  }

  /** Starts listening to the player and the mic. Safe to call again after stop(). */
  start(): void {
    if (this.offs.length) return;
    const { player, mic } = this;
    this.offs.push(
      player.onPlayingPosition((tick) => this.clock.add(performance.now(), tick)),
      player.onTimingChanged(() => this.rebuild()),
      mic.onFrame((f) => this.onFrame(f)),
      mic.subscribe(() => {
        if (mic.getState().status !== 'on') this.stopJudging();
      }),
    );
    this.rebuild();
  }

  /** Stops listening (subscribers to this session's state are kept). */
  stop(): void {
    this.offs.forEach((off) => off());
    this.offs = [];
    this.stopJudging();
  }

  getState = (): ListenState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Bars whose notes were all judged in one pass (in order), as they complete. */
  onBarPasses(listener: (passes: BarPass[]) => void): () => void {
    this.passListeners.add(listener);
    return () => this.passListeners.delete(listener);
  }

  /** The last few complete passes of each bar (for bar accuracy). */
  getRecentPasses(): ReadonlyMap<number, readonly BarPass[]> {
    return this.scorer?.recentPasses ?? new Map();
  }

  /** Latest verdict per alphaTab note id. */
  getVerdicts(): ReadonlyMap<number, Verdict> {
    return this.scorer?.latest ?? new Map();
  }

  /** The scored track's note with this id (to find where it's drawn). */
  getNote(noteId: number): model.Note | undefined {
    return this.notesById.get(noteId);
  }

  setTrack(trackIndex: number | null): void {
    if (trackIndex === this.state.trackIndex) return;
    this.setState({ trackIndex });
    this.rebuild();
  }

  setLatency(ms: number): void {
    const latencyMs = Math.round(Math.max(0, Math.min(1000, ms)));
    this.setState({ latencyMs, suggestedLatencyMs: null });
    this.scorer?.clearOffsets();
  }

  applySuggestedLatency(): void {
    if (this.state.suggestedLatencyMs !== null) this.setLatency(this.state.suggestedLatencyMs);
  }

  clearResults(): void {
    this.scorer?.clearResults();
    this.scorer?.takeCompletedPasses();
    this.setState({
      scored: 0,
      hits: 0,
      suggestedLatencyMs: null,
      version: this.state.version + 1,
    });
  }

  // ---- internals ----

  /** New file, new MIDI or new track: start over with the notes of the track. */
  private rebuild(): void {
    const track =
      this.state.trackIndex !== null ? this.player.getScore()?.tracks[this.state.trackIndex] : null;
    const bars = this.player.getPlayedBars();
    this.stopJudging();
    this.clock.clear();
    this.notesById.clear();
    if (!track || bars.length === 0) {
      this.scorer = null;
      this.setState({
        noteCount: 0,
        skippedChords: 0,
        scored: 0,
        hits: 0,
        version: this.state.version + 1,
      });
      return;
    }
    const { notes, skippedChords } = expectedNotes(track, bars);
    for (const staff of track.staves)
      for (const bar of staff.bars)
        for (const voice of bar.voices)
          for (const beat of voice.beats) for (const n of beat.notes) this.notesById.set(n.id, n);
    this.scorer = new Scorer(notes);
    this.setState({
      noteCount: notes.length,
      skippedChords,
      scored: 0,
      hits: 0,
      suggestedLatencyMs: null,
      version: this.state.version + 1,
    });
  }

  private stopJudging(): void {
    this.scorer?.pause();
    if (this.scorer) this.emitPasses(this.scorer);
    this.judging = null;
    this.listeningSince = null;
    this.queued = [];
    this.onsets = new OnsetTracker();
  }

  private onFrame(f: PitchFrame): void {
    const scorer = this.scorer;
    if (!scorer) return;
    const latency = this.state.latencyMs;
    this.listeningSince ??= f.time;

    // 1. A note was played: place it in the song.
    const event = this.onsets.push({
      time: f.time,
      level: f.level,
      midi: f.pitch ? nearestNote(f.pitch.hz).midi : null,
    });
    if (event) {
      const at = this.clock.tickAt(event.time - latency);
      if (at) {
        const played = { tick: at.tick, midi: event.midi, ticksPerMs: at.ticksPerMs };
        if (at.segment === this.judging) scorer.addPlayed(played);
        else this.queued.push({ segment: at.segment, played });
      }
    }

    // 2. Judge the notes whose windows have closed, a little behind real time.
    const before = scorer.totals.scored;
    const now = this.clock.tickAt(f.time - latency - JUDGE_DELAY_MS);
    if (now && now.segment !== this.judging) {
      if (this.judging !== null) this.finishSegment(this.judging);
      const range = this.clock.segmentRange(now.segment);
      // Score the whole segment, unless the song was already playing when the mic came on.
      const fromStart = range && range.startedAt >= (this.listeningSince ?? Infinity) - 50;
      // alphaTab's first position update comes a little after the jump target,
      // so start a little earlier to include a note right on it. (A fixed amount:
      // the measured speed is unreliable while playback is starting up.)
      scorer.reset(fromStart ? Math.max(0, range.start - SEGMENT_SLACK_TICKS) : now.tick);
      this.judging = now.segment;
      for (const q of this.queued) if (q.segment === now.segment) scorer.addPlayed(q.played);
      this.queued = this.queued.filter((q) => q.segment > now.segment);
    }
    if (now) {
      scorer.advance(now.tick, now.ticksPerMs);
    } else if (this.judging !== null) {
      // Playback paused or stopped: judge what was reached, then wait.
      this.finishSegment(this.judging);
      this.judging = null;
    }

    if (scorer.totals.scored !== before) this.publishResults(scorer);
    this.emitPasses(scorer);
  }

  private emitPasses(scorer: Scorer): void {
    const passes = scorer.takeCompletedPasses();
    if (passes.length) this.passListeners.forEach((l) => l(passes));
  }

  private finishSegment(segment: number): void {
    const range = this.clock.segmentRange(segment);
    if (range && this.scorer) this.scorer.finish(range.end);
  }

  private publishResults(scorer: Scorer): void {
    const median = scorer.medianOffsetMs();
    const suggested =
      median !== null && Math.abs(median) >= SUGGEST_THRESHOLD_MS
        ? Math.max(0, Math.round(this.state.latencyMs + median))
        : null;
    this.setState({
      scored: scorer.totals.scored,
      hits: scorer.totals.hits,
      suggestedLatencyMs: suggested,
      version: this.state.version + 1,
    });
  }

  private setState(patch: Partial<ListenState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }
}
