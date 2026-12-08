import {
  AlphaTabApi,
  LogLevel,
  PlayerMode,
  ScrollMode,
  synth,
  type model,
} from '@coderline/alphatab';
import { attachDrumTrack, detachTrack } from '../backing/drumTrack';
import type { GrooveId } from '../backing/grooves';
import { describeTrack, type TrackInstrument } from '../instruments/trackInstrument';
import { parseScore, ScoreLoadError } from './fileLoad';
import {
  barAtTick,
  barRangeToTicks,
  nextClickSelection,
  validateBarRange,
  type BarRange,
  type BarTicks,
} from './loop';
import { clampSpeed } from './speed';

export interface TrackInfo {
  index: number;
  name: string;
  visible: boolean;
  mute: boolean;
  solo: boolean;
  /** Multiplier on the track's own volume, 0..1. */
  volume: number;
}

export interface TabPlayerState {
  status: 'empty' | 'loading' | 'ready' | 'error';
  error: string | null;
  fileName: string | null;
  title: string;
  artist: string;
  /** SoundFont + MIDI loaded; play is possible. */
  playerReady: boolean;
  soundFontProgress: number;
  isPlaying: boolean;
  /**
   * Milliseconds of playback at the current speed (alphaTab scales these: at
   * 50% speed a 26 s song has endTime ≈ 53 s). Use bars/ticks for score position.
   */
  currentTime: number;
  endTime: number;
  /** 1-based; 0 when nothing is loaded. */
  currentBar: number;
  barCount: number;
  tracks: TrackInfo[];
  /** Per-track tuning, range etc. for the fretboard and piano views. */
  instruments: TrackInstrument[];
  speed: number;
  loop: BarRange | null;
  loopEnabled: boolean;
  /** Click-to-set loop mode is armed. */
  pickingLoop: boolean;
  /** First bar clicked in click-to-set mode, waiting for the second click. */
  pendingLoopStart: number | null;
  autoScroll: boolean;
  metronome: boolean;
  countIn: boolean;
  showStandardNotation: boolean;
  /** Generated backing drum groove, or null for none. Kept when loading another file. */
  backingDrums: GrooveId | null;
}

function trackInfo(t: model.Track, visible: boolean): TrackInfo {
  return {
    index: t.index,
    name: t.name || `Track ${t.index + 1}`,
    visible,
    mute: t.playbackInfo.isMute,
    solo: t.playbackInfo.isSolo,
    volume: 1,
  };
}

/** Where one master bar is played (once per pass with repeats), in playback ticks. */
export interface PlayedBar {
  start: number;
  barIndex: number;
}

/** Rectangle in the notation, relative to the render element (CSS pixels). */
export interface NoteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const INITIAL_STATE: TabPlayerState = {
  status: 'empty',
  error: null,
  fileName: null,
  title: '',
  artist: '',
  playerReady: false,
  soundFontProgress: 0,
  isPlaying: false,
  currentTime: 0,
  endTime: 0,
  currentBar: 0,
  barCount: 0,
  tracks: [],
  instruments: [],
  speed: 1,
  loop: null,
  loopEnabled: false,
  pickingLoop: false,
  pendingLoopStart: null,
  autoScroll: true,
  metronome: false,
  countIn: false,
  showStandardNotation: true,
  backingDrums: null,
};

/** Volume used for the metronome and count-in clicks when enabled (0..1). */
const CLICK_VOLUME = 1;

/**
 * Framework-free wrapper around alphaTab's AlphaTabApi. Owns the API instance,
 * keeps a plain state snapshot and notifies subscribers when it changes.
 * React reads it through `useSyncExternalStore`; later stages (fretboard, mic
 * feedback) can subscribe to `onActiveBeats` without touching the UI.
 */
export class TabPlayer {
  private readonly api: AlphaTabApi;
  private state: TabPlayerState = INITIAL_STATE;
  private readonly listeners = new Set<() => void>();
  private readonly beatListeners = new Set<(beats: model.Beat[]) => void>();
  private readonly positionListeners = new Set<(tick: number) => void>();
  private readonly timingListeners = new Set<() => void>();
  private readonly renderListeners = new Set<() => void>();
  private barTicks: BarTicks[] = [];
  private score: model.Score | null = null;
  private activeBeats: model.Beat[] = [];
  /** The generated drum track currently attached to the score, if any. */
  private generatedDrums: model.Track | null = null;
  /** Position to restore once alphaTab has reloaded the MIDI. */
  private tickAfterReload: number | null = null;

  constructor(renderElement: HTMLElement, scrollElement: HTMLElement) {
    const base = import.meta.env.BASE_URL;
    this.api = new AlphaTabApi(renderElement, {
      core: {
        fontDirectory: `${base}font/`,
        logLevel: import.meta.env.DEV ? LogLevel.Info : LogLevel.Warning,
        // Record where each note is drawn, for the mic feedback marks (noteRect).
        includeNoteBounds: true,
      },
      player: {
        playerMode: PlayerMode.EnabledSynthesizer,
        soundFont: `${base}soundfont/sonivox.sf2`,
        scrollElement,
        scrollMode: ScrollMode.Continuous,
        // Keep some of the previous system (and the title, on load) visible above the cursor.
        scrollOffsetY: -80,
        enableSeekToClick: true,
        // Both default to true in 1.9: drag-select would overwrite our loop and a
        // plain click would clear it. The loop is managed by this class instead.
        enablePlaybackRangeSelection: false,
        resetPlaybackRangeOnClick: false,
      },
    });
    this.wireEvents();
  }

  // ---- subscription (useSyncExternalStore contract) ----

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): TabPlayerState => this.state;

  /** Beats currently sounding, for later stages (fretboard highlight, mic feedback). */
  onActiveBeats(listener: (beats: model.Beat[]) => void): () => void {
    this.beatListeners.add(listener);
    return () => this.beatListeners.delete(listener);
  }

  /** The beats most recently reported as sounding (empty when nothing is loaded). */
  getActiveBeats(): readonly model.Beat[] {
    return this.activeBeats;
  }

  /** Playback position while playing (about every 10 ms), for the mic feedback clock. */
  onPlayingPosition(listener: (tick: number) => void): () => void {
    this.positionListeners.add(listener);
    return () => this.positionListeners.delete(listener);
  }

  /** The score or its MIDI changed (new file, backing drums): re-read getPlayedBars(). */
  onTimingChanged(listener: () => void): () => void {
    this.timingListeners.add(listener);
    return () => this.timingListeners.delete(listener);
  }

  /** The notation was drawn again, so note positions may have moved. */
  onRendered(listener: () => void): () => void {
    this.renderListeners.add(listener);
    return () => this.renderListeners.delete(listener);
  }

  getScore(): model.Score | null {
    return this.score;
  }

  /** Every master bar in playback order, with repeats unrolled. Empty until the MIDI is ready. */
  getPlayedBars(): PlayedBar[] {
    const cache = this.api.tickCache;
    if (!cache) return [];
    return cache.masterBars.map((l) => ({ start: l.start, barIndex: l.masterBar.index }));
  }

  /**
   * Where a note is drawn. With tab and standard notation both shown, this is
   * the tab number (the lowest of the beat's rendered copies).
   */
  noteRect(note: model.Note): NoteRect | null {
    const all = this.api.boundsLookup?.findBeats(note.beat) ?? [];
    let best: NoteRect | null = null;
    for (const beatBounds of all) {
      const nb = beatBounds.notes?.find((n) => n.note === note);
      if (!nb) continue;
      const r = nb.noteHeadBounds;
      if (!best || r.y > best.y) best = { x: r.x, y: r.y, w: r.w, h: r.h };
    }
    return best;
  }

  private emitActiveBeats(beats: model.Beat[]): void {
    this.activeBeats = beats;
    for (const l of this.beatListeners) l(beats);
  }

  private setState(patch: Partial<TabPlayerState>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  // ---- loading ----

  async loadFile(file: File): Promise<void> {
    this.setState({ status: 'loading', error: null });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      this.loadBytes(bytes, file.name);
    } catch (err) {
      this.fail(err);
    }
  }

  async loadUrl(url: string, fileName: string): Promise<void> {
    this.setState({ status: 'loading', error: null });
    try {
      const res = await fetch(url);
      if (!res.ok) throw new ScoreLoadError(`Couldn't download ${fileName} (HTTP ${res.status}).`);
      this.loadBytes(new Uint8Array(await res.arrayBuffer()), fileName);
    } catch (err) {
      this.fail(err);
    }
  }

  private loadBytes(bytes: Uint8Array, fileName: string): void {
    // Parse ourselves rather than via api.load(), so errors are synchronous and
    // readable instead of arriving later on the `error` event.
    const score = parseScore(bytes, this.api.settings, fileName);
    this.api.stop();
    // The old loop refers to the previous score's ticks and beats; drop it in
    // alphaTab too, not just in our state (a stale highlight throws on re-render).
    this.api.isLooping = false;
    this.api.playbackRange = null;
    this.clearHighlight(score);
    this.barTicks = [];
    this.score = score;
    // Beats of the old score must not reach the instrument views any more.
    this.emitActiveBeats([]);
    this.applyStandardNotation(score, this.state.showStandardNotation);
    // Add the backing drums before rendering so the first MIDI already has them.
    this.generatedDrums = this.state.backingDrums
      ? attachDrumTrack(score, this.state.backingDrums, this.api.settings)
      : null;
    const visible = [0];
    this.api.renderScore(score, visible);
    this.setState({
      status: 'ready',
      error: null,
      fileName,
      title: score.title || fileName,
      artist: score.artist,
      playerReady: false,
      isPlaying: false,
      currentTime: 0,
      currentBar: 1,
      barCount: score.masterBars.length,
      tracks: score.tracks.map((t) => trackInfo(t, visible.includes(t.index))),
      instruments: score.tracks.map(describeTrack),
      loop: null,
      loopEnabled: false,
      pickingLoop: false,
      pendingLoopStart: null,
    });
  }

  private fail(err: unknown): void {
    const message =
      err instanceof ScoreLoadError
        ? err.message
        : `Couldn't load the file: ${err instanceof Error ? err.message : String(err)}`;
    // Keep showing the previous score (if any); just report the error.
    this.setState({ status: this.score ? 'ready' : 'error', error: message });
  }

  dismissError(): void {
    this.setState({ error: null, status: this.score ? 'ready' : 'empty' });
  }

  // ---- transport ----

  playPause(): void {
    this.api.playPause();
  }

  stop(): void {
    this.api.stop();
  }

  /** Seek in milliseconds of playback time at the current speed (same axis as currentTime). */
  seek(ms: number): void {
    this.api.timePosition = Math.max(0, Math.min(ms, this.state.endTime));
  }

  /** Moves the cursor to the start of a bar (1-based). */
  seekToBar(bar: number): void {
    const ticks = this.barTicks[bar - 1];
    if (ticks) this.api.tickPosition = ticks.start;
  }

  setSpeed(value: number): void {
    const speed = clampSpeed(value);
    this.api.playbackSpeed = speed;
    this.setState({ speed });
  }

  // ---- loop ----

  /** Returns an error message, or null on success. */
  setLoop(startBar: number, endBar: number): string | null {
    const result = validateBarRange(startBar, endBar, this.barTicks.length);
    if (!result.ok) return result.error;
    this.applyLoop(result.range, true);
    this.setState({ pickingLoop: false, pendingLoopStart: null });
    return null;
  }

  setLoopEnabled(enabled: boolean): void {
    if (!this.state.loop) return;
    this.applyLoop(this.state.loop, enabled);
  }

  clearLoop(): void {
    this.api.isLooping = false;
    this.api.playbackRange = null;
    this.clearHighlight(this.score);
    this.setState({ loop: null, loopEnabled: false, pickingLoop: false, pendingLoopStart: null });
  }

  /**
   * alphaTab 1.9's clearPlaybackRangeHighlight() hides the highlight but keeps
   * the selected beats internally and redraws them after the next render. After
   * a new score is loaded those beats no longer exist and the redraw throws.
   * Highlighting a single beat replaces the stored selection with one that
   * draws nothing (alphaTab skips start === end).
   */
  private clearHighlight(score: model.Score | null): void {
    const beat = score?.tracks[0]?.staves[0]?.bars[0]?.voices[0]?.beats[0];
    if (beat) this.api.highlightPlaybackRange(beat, beat);
    else this.api.clearPlaybackRangeHighlight();
  }

  /** Arm/disarm click-to-set: the next two clicked bars become the loop. */
  setPickingLoop(picking: boolean): void {
    this.setState({ pickingLoop: picking, pendingLoopStart: null });
  }

  private applyLoop(range: BarRange, enabled: boolean): void {
    const ticks = barRangeToTicks(range, this.barTicks);
    // With a range but no looping, alphaTab stops at the range end, which is
    // surprising; so a disabled loop clears the range and only keeps the highlight.
    this.api.playbackRange = enabled ? ticks : null;
    this.api.isLooping = enabled;
    this.highlightBars(range);
    this.setState({ loop: range, loopEnabled: enabled });
    // If the cursor is outside the new loop, jump to its start so playback loops right away.
    if (enabled) {
      const tick = this.api.tickPosition;
      if (tick < ticks.startTick || tick >= ticks.endTick) this.api.tickPosition = ticks.startTick;
    }
  }

  private highlightBars(range: BarRange): void {
    const staff = this.score?.tracks[this.firstVisibleTrack()]?.staves[0];
    const startBeats = staff?.bars[range.startBar - 1]?.voices[0]?.beats;
    const endBeats = staff?.bars[range.endBar - 1]?.voices[0]?.beats;
    const first = startBeats?.[0];
    const last = endBeats?.[endBeats.length - 1];
    if (first && last) this.api.highlightPlaybackRange(first, last);
  }

  private firstVisibleTrack(): number {
    return this.state.tracks.find((t) => t.visible)?.index ?? 0;
  }

  // ---- tracks ----

  setTrackMute(index: number, mute: boolean): void {
    const track = this.score?.tracks[index];
    if (!track) return;
    this.api.changeTrackMute([track], mute);
    this.patchTrack(index, { mute });
  }

  setTrackSolo(index: number, solo: boolean): void {
    const track = this.score?.tracks[index];
    if (!track) return;
    this.api.changeTrackSolo([track], solo);
    this.patchTrack(index, { solo });
  }

  setTrackVolume(index: number, volume: number): void {
    const track = this.score?.tracks[index];
    if (!track) return;
    const v = Math.max(0, Math.min(1, volume));
    this.api.changeTrackVolume([track], v);
    this.patchTrack(index, { volume: v });
  }

  /** Show or hide a track in the notation. At least one track stays visible. */
  setTrackVisible(index: number, visible: boolean): void {
    if (!this.score) return;
    const tracks = this.state.tracks.map((t) => (t.index === index ? { ...t, visible } : t));
    const shown = tracks.filter((t) => t.visible);
    if (shown.length === 0) return;
    this.setState({ tracks });
    this.api.renderTracks(shown.map((t) => this.score!.tracks[t.index]!));
  }

  private patchTrack(index: number, patch: Partial<TrackInfo>): void {
    this.setState({
      tracks: this.state.tracks.map((t) => (t.index === index ? { ...t, ...patch } : t)),
    });
  }

  // ---- backing drums ----

  /**
   * Adds a generated drum track playing `groove` (or removes it for null).
   * The track becomes part of the score, so alphaTab plays it in sync and it
   * follows speed, loop and the mixer. alphaTab stops playback while it
   * rebuilds the MIDI; the cursor position is kept.
   */
  setBackingDrums(groove: GrooveId | null): void {
    const score = this.score;
    if (!score) {
      this.setState({ backingDrums: groove });
      return;
    }
    // Mixer settings of the old drum track carry over to the new groove.
    const oldDrums = this.state.tracks.find((t) => t.index === this.generatedDrums?.index);
    const drumsWereShown = oldDrums?.visible ?? false;
    if (this.generatedDrums) detachTrack(score, this.generatedDrums);
    this.generatedDrums = groove ? attachDrumTrack(score, groove, this.api.settings) : null;

    const previous = new Map(this.state.tracks.map((t) => [t.index, t]));
    const tracks = score.tracks.map((t) => {
      if (t !== this.generatedDrums) return previous.get(t.index) ?? trackInfo(t, false);
      const fresh = trackInfo(t, false);
      return oldDrums ? { ...oldDrums, index: fresh.index, name: fresh.name } : fresh;
    });
    this.setState({
      backingDrums: groove,
      tracks,
      instruments: score.tracks.map(describeTrack),
      playerReady: false,
    });
    if (drumsWereShown) {
      // The old drum track was on screen: re-render with the new one (or without it).
      this.api.renderTracks(tracks.filter((t) => t.visible).map((t) => score.tracks[t.index]!));
    }
    this.tickAfterReload = this.api.tickPosition;
    this.api.loadMidiForScore();
  }

  /** After setBackingDrums: restore the position and mixer once the new MIDI is loaded. */
  private afterMidiReload(): void {
    if (this.tickAfterReload === null) return;
    const tick = this.tickAfterReload;
    this.tickAfterReload = null;
    this.reapplyMixer();
    this.api.tickPosition = tick;
    if (this.api.isReadyForPlayback) this.setState({ playerReady: true });
  }

  /** Re-applies mixer settings after alphaTab rebuilt the MIDI (it resets channel volumes). */
  private reapplyMixer(): void {
    const score = this.score;
    if (!score) return;
    for (const t of this.state.tracks) {
      const track = score.tracks[t.index];
      if (!track) continue;
      this.api.changeTrackMute([track], t.mute);
      this.api.changeTrackSolo([track], t.solo);
      this.api.changeTrackVolume([track], t.volume);
    }
  }

  // ---- view and practice options ----

  setAutoScroll(on: boolean): void {
    this.api.settings.player.scrollMode = on ? ScrollMode.Continuous : ScrollMode.Off;
    this.api.updateSettings();
    this.setState({ autoScroll: on });
  }

  setMetronome(on: boolean): void {
    this.api.metronomeVolume = on ? CLICK_VOLUME : 0;
    this.setState({ metronome: on });
  }

  setCountIn(on: boolean): void {
    this.api.countInVolume = on ? CLICK_VOLUME : 0;
    this.setState({ countIn: on });
  }

  setShowStandardNotation(on: boolean): void {
    this.setState({ showStandardNotation: on });
    if (!this.score) return;
    this.applyStandardNotation(this.score, on);
    this.api.render();
  }

  /** Toggles standard notation only on staves that also show tab, so no staff goes blank. */
  private applyStandardNotation(score: model.Score, on: boolean): void {
    for (const track of score.tracks) {
      for (const staff of track.staves) {
        if (staff.showTablature) staff.showStandardNotation = on;
      }
    }
  }

  destroy(): void {
    this.listeners.clear();
    this.beatListeners.clear();
    this.positionListeners.clear();
    this.timingListeners.clear();
    this.renderListeners.clear();
    this.api.destroy();
  }

  // ---- alphaTab events ----

  private wireEvents(): void {
    const api = this.api;

    api.error.on((err) => {
      this.setState({ error: `alphaTab error: ${err.message}` });
    });

    api.soundFontLoad.on((e) => {
      this.setState({ soundFontProgress: e.total > 0 ? e.loaded / e.total : 0 });
    });

    api.scoreLoaded.on((score) => {
      this.score = score;
    });

    api.renderFinished.on(() => {
      // The tick cache exists once the MIDI is generated for the current score.
      this.refreshBarTicks();
    });

    api.playerReady.on(() => {
      this.refreshBarTicks();
      // Speed and clicks are player settings; re-apply them for the new song.
      api.playbackSpeed = this.state.speed;
      api.metronomeVolume = this.state.metronome ? CLICK_VOLUME : 0;
      api.countInVolume = this.state.countIn ? CLICK_VOLUME : 0;
      this.setState({ playerReady: true, soundFontProgress: 1 });
      this.afterMidiReload();
      this.showBeatsAtTick(api.tickPosition);
      this.timingListeners.forEach((l) => l());
    });

    api.midiLoaded.on(() => {
      this.afterMidiReload();
      this.timingListeners.forEach((l) => l());
    });

    api.postRenderFinished.on(() => this.renderListeners.forEach((l) => l()));

    api.playerStateChanged.on((e) => {
      this.setState({ isPlaying: e.state === synth.PlayerState.Playing });
    });

    api.playerPositionChanged.on((e) => {
      const currentBar = barAtTick(e.currentTick, this.barTicks);
      // Position events arrive every ~10 ms; only re-render React when the
      // displayed value (tenths of a second) or the bar changes.
      const changed =
        Math.floor(e.currentTime / 100) !== Math.floor(this.state.currentTime / 100) ||
        e.endTime !== this.state.endTime ||
        currentBar !== this.state.currentBar;
      if (changed) this.setState({ currentTime: e.currentTime, endTime: e.endTime, currentBar });
      // alphaTab only reports active beats while playing. When stopped or
      // seeking while paused, look up the beats at the new position ourselves.
      if (!this.state.isPlaying) this.showBeatsAtTick(e.currentTick);
      else this.positionListeners.forEach((l) => l(e.currentTick));
    });

    api.activeBeatsChanged.on((e) => {
      this.emitActiveBeats(e.activeBeats);
    });

    api.beatMouseDown.on((beat) => {
      if (!this.state.pickingLoop) return;
      const bar = beat.voice.bar.index + 1;
      const next = nextClickSelection(this.state.pendingLoopStart, bar);
      this.applyLoop(next.range, true);
      this.setState({
        pendingLoopStart: next.pendingStart,
        pickingLoop: next.pendingStart !== null,
      });
    });
  }

  /** Emits the beats at `tick` (all tracks) if they differ from the current ones. */
  private showBeatsAtTick(tick: number): void {
    const cache = this.api.tickCache;
    const score = this.score;
    if (!cache || !score) return;
    const allTracks = new Set(score.tracks.map((t) => t.index));
    const found = cache.findBeat(allTracks, tick);
    const beats = found ? found.beatLookup.highlightedBeats.map((h) => h.beat) : [];
    const same =
      beats.length === this.activeBeats.length && beats.every((b, i) => b === this.activeBeats[i]);
    if (!same) this.emitActiveBeats(beats);
  }

  private refreshBarTicks(): void {
    const cache = this.api.tickCache;
    const score = this.score;
    if (!cache || !score) return;
    // getMasterBar returns the first time a bar is played; with repeats a loop
    // covers that first pass.
    this.barTicks = score.masterBars.map((mb) => {
      const lookup = cache.getMasterBar(mb);
      return { start: lookup.start, end: lookup.end };
    });
  }
}
