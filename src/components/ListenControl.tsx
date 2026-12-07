import { useEffect } from 'react';
import type { ListenSession, ListenState } from '../feedback/ListenSession';
import { defaultInstrumentTrack, type TrackInstrument } from '../instruments/trackInstrument';
import { MicButton } from './MicButton';

interface Props {
  session: ListenSession | null;
  listen: ListenState;
  instruments: TrackInstrument[];
}

/** Mic on/off, which track to score, the running score and the latency setting. */
export function ListenControl({ session, listen, instruments }: Props) {
  const choices = instruments.filter((t) => !t.isPercussion);
  const trackIndex = choices.some((t) => t.trackIndex === listen.trackIndex)
    ? listen.trackIndex
    : defaultInstrumentTrack(instruments);

  // Keep the session on a track that exists in the current file.
  useEffect(() => {
    session?.setTrack(trackIndex);
  }, [session, trackIndex]);

  const percent = listen.scored > 0 ? Math.round((100 * listen.hits) / listen.scored) : null;

  return (
    <div className="control-group listen-control">
      <span className="label">Listen</span>
      <MicButton />
      <label className="toggle">
        Track
        <select
          value={trackIndex ?? ''}
          onChange={(e) => session?.setTrack(Number(e.target.value))}
          disabled={choices.length === 0}
        >
          {choices.map((t) => (
            <option key={t.trackIndex} value={t.trackIndex}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <span
        className="listen-score"
        title={
          listen.skippedChords > 0
            ? `${listen.skippedChords} chords aren't scored (the mic hears one note at a time).`
            : undefined
        }
      >
        {percent === null
          ? 'No notes scored yet'
          : `${listen.hits} / ${listen.scored} hit (${percent}%)`}
      </span>
      <button
        type="button"
        className="small"
        onClick={() => session?.clearResults()}
        disabled={listen.scored === 0}
      >
        Clear
      </button>
      <label className="toggle" title="Delay between the song and your playing reaching the app">
        Latency
        <input
          type="number"
          className="bar-input"
          min={0}
          max={1000}
          step={5}
          value={listen.latencyMs}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v)) session?.setLatency(v);
          }}
        />
        ms
      </label>
      {listen.suggestedLatencyMs !== null && (
        <button
          type="button"
          className="small"
          onClick={() => session?.applySuggestedLatency()}
          title="Measured from your playing: you're consistently early or late by this much"
        >
          Use {listen.suggestedLatencyMs} ms
        </button>
      )}
    </div>
  );
}
