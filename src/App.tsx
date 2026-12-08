import { useCallback, useEffect, useRef } from 'react';
import './App.css';
import { BackingDrumsControl } from './components/BackingDrumsControl';
import { BarStrip } from './components/BarStrip';
import { DrillControl } from './components/DrillControl';
import { FeedbackMarks } from './components/FeedbackMarks';
import { FileControls } from './components/FileControls';
import { FileDropTarget } from './components/FileDropTarget';
import { InstrumentPanel } from './components/instruments/InstrumentPanel';
import { ListenControl } from './components/ListenControl';
import { LoopControl } from './components/LoopControl';
import { SpeedControl } from './components/SpeedControl';
import { TrackMixer } from './components/TrackMixer';
import { TransportBar } from './components/TransportBar';
import { ViewOptions } from './components/ViewOptions';
import { useListenSession } from './feedback/useListenSession';
import { useTabPlayer } from './player/useTabPlayer';
import { useDrillSession } from './practice/useDrillSession';

const SAMPLE_URL = `${import.meta.env.BASE_URL}samples/woodshed-etude.atex`;

export default function App() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const renderRef = useRef<HTMLDivElement>(null);
  const { player, state } = useTabPlayer(renderRef, scrollRef);
  const { session, listen } = useListenSession(player);
  const { drill, drillState } = useDrillSession(player, session);

  const loadSample = useCallback(() => {
    void player?.loadUrl(SAMPLE_URL, 'woodshed-etude.atex');
  }, [player]);

  const openFile = useCallback((file: File) => void player?.loadFile(file), [player]);

  // Open the sample once the player exists.
  useEffect(loadSample, [loadSample]);

  // Space toggles play/pause, unless typing in a field or pressing a button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, button')) return;
      e.preventDefault();
      player?.playPause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player]);

  const hasScore = state.barCount > 0;

  return (
    <FileDropTarget className="app" onFile={openFile}>
      <header className="app-header">
        <h1>Woodshed</h1>
        <span className="score-title">
          {state.title}
          {state.artist && <span className="muted"> · {state.artist}</span>}
        </span>
        <FileControls
          onFile={openFile}
          onLoadSample={loadSample}
          loading={state.status === 'loading'}
        />
      </header>

      {state.error && (
        <div className="error-banner" role="alert">
          <span>{state.error}</span>
          <button type="button" className="small" onClick={() => player?.dismissError()}>
            Dismiss
          </button>
        </div>
      )}

      <div className="toolbar">
        <TransportBar
          ready={state.playerReady}
          soundFontProgress={state.soundFontProgress}
          isPlaying={state.isPlaying}
          currentTime={state.currentTime}
          endTime={state.endTime}
          currentBar={state.currentBar}
          barCount={state.barCount}
          onPlayPause={() => player?.playPause()}
          onStop={() => player?.stop()}
          onSeek={(ms) => player?.seek(ms)}
        />
        <SpeedControl speed={state.speed} onChange={(s) => player?.setSpeed(s)} />
      </div>
      <div className="toolbar">
        <LoopControl
          barCount={state.barCount}
          currentBar={state.currentBar}
          loop={state.loop}
          loopEnabled={state.loopEnabled}
          picking={state.pickingLoop}
          pendingStart={state.pendingLoopStart}
          onSetLoop={(a, b) => player?.setLoop(a, b) ?? 'Player not ready.'}
          onToggleEnabled={(on) => player?.setLoopEnabled(on)}
          onTogglePicking={(on) => player?.setPickingLoop(on)}
          onClear={() => player?.clearLoop()}
        />
        <BackingDrumsControl
          groove={state.backingDrums}
          disabled={state.status === 'loading'}
          onChange={(g) => player?.setBackingDrums(g)}
        />
        <ViewOptions
          options={[
            {
              label: 'Auto-scroll',
              checked: state.autoScroll,
              onChange: (on) => player?.setAutoScroll(on),
            },
            {
              label: 'Standard notation',
              checked: state.showStandardNotation,
              onChange: (on) => player?.setShowStandardNotation(on),
            },
            {
              label: 'Metronome',
              checked: state.metronome,
              onChange: (on) => player?.setMetronome(on),
            },
            {
              label: 'Count-in',
              checked: state.countIn,
              onChange: (on) => player?.setCountIn(on),
              title: 'One bar of clicks before playback starts',
            },
          ]}
        />
      </div>
      {hasScore && (
        <div className="toolbar">
          <ListenControl session={session} listen={listen} instruments={state.instruments} />
          <DrillControl drill={drill} state={drillState} />
          <BarStrip
            barCount={state.barCount}
            session={session}
            listen={listen}
            drill={drillState}
            onPickBar={(bar) => player?.setLoop(bar, bar)}
          />
        </div>
      )}

      <main className="workspace">
        <div className={`score-scroll ${state.pickingLoop ? 'picking' : ''}`} ref={scrollRef}>
          {!hasScore && state.status !== 'loading' && (
            <p className="empty-hint">Drop a Guitar Pro or MusicXML file here, or open one.</p>
          )}
          <div className="score-layer">
            <div ref={renderRef} />
            <FeedbackMarks player={player} session={session} listen={listen} />
          </div>
        </div>
        {state.tracks.length > 0 && (
          <aside className="sidebar">
            <h2>Tracks</h2>
            <TrackMixer
              tracks={state.tracks}
              onMute={(i, on) => player?.setTrackMute(i, on)}
              onSolo={(i, on) => player?.setTrackSolo(i, on)}
              onVolume={(i, v) => player?.setTrackVolume(i, v)}
              onVisible={(i, on) => player?.setTrackVisible(i, on)}
            />
          </aside>
        )}
      </main>
      <InstrumentPanel player={player} instruments={state.instruments} />
    </FileDropTarget>
  );
}
