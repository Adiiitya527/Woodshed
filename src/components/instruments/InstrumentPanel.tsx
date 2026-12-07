import { useState } from 'react';
import { midiToName } from '../../instruments/theory';
import { defaultInstrumentTrack, type TrackInstrument } from '../../instruments/trackInstrument';
import type { TabPlayer } from '../../player/TabPlayer';
import { useActiveNotes } from '../../player/useActiveNotes';
import { DrumPads } from './DrumPads';
import { Fretboard } from './Fretboard';
import './instruments.css';
import { PianoKeyboard } from './PianoKeyboard';
import { Tuner } from './Tuner';

type View = 'fretboard' | 'piano' | 'drums' | 'tuner' | 'hidden';

interface Props {
  player: TabPlayer | null;
  instruments: TrackInstrument[];
}

const VIEWS: { id: View; label: string }[] = [
  { id: 'fretboard', label: 'Fretboard' },
  { id: 'piano', label: 'Piano' },
  { id: 'drums', label: 'Drums' },
  { id: 'tuner', label: 'Tuner' },
  { id: 'hidden', label: 'Hide' },
];

/** Bottom panel: the notes of one track on a fretboard or piano, the drum pads, or a tuner. */
export function InstrumentPanel({ player, instruments }: Props) {
  const [view, setView] = useState<View>('fretboard');
  const [chosenTrack, setChosenTrack] = useState<number | null>(null);
  const [showNames, setShowNames] = useState(true);
  const [leftHanded, setLeftHanded] = useState(false);

  const choices = instruments.filter((t) => !t.isPercussion);
  // A new file may not have the previously chosen track; fall back to the default.
  const trackIndex = choices.some((t) => t.trackIndex === chosenTrack)
    ? chosenTrack
    : defaultInstrumentTrack(instruments);
  const instrument = instruments.find((t) => t.trackIndex === trackIndex) ?? null;
  const { active, upcoming } = useActiveNotes(
    player,
    view === 'fretboard' || view === 'piano' ? trackIndex : null,
  );

  if (instruments.length === 0) return null;

  return (
    <section className={`instrument-panel ${view === 'hidden' ? 'collapsed' : ''}`}>
      <div className="instrument-header">
        <div className="segmented" role="tablist" aria-label="Instrument view">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              className={view === v.id ? 'active' : undefined}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
        {(view === 'fretboard' || view === 'piano') && (
          <>
            <label className="toggle">
              Track
              <select
                value={trackIndex ?? ''}
                onChange={(e) => setChosenTrack(Number(e.target.value))}
                disabled={choices.length === 0}
              >
                {choices.map((t) => (
                  <option key={t.trackIndex} value={t.trackIndex}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={showNames}
                onChange={(e) => setShowNames(e.target.checked)}
              />
              Note names
            </label>
            {view === 'fretboard' && (
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={leftHanded}
                  onChange={(e) => setLeftHanded(e.target.checked)}
                />
                Left-handed
              </label>
            )}
            {instrument && view === 'fretboard' && instrument.isStringed && (
              <span className="muted">
                Tuning {[...instrument.tuning].reverse().map(midiToName).join(' ')}
                {instrument.capo > 0 && ` · capo ${instrument.capo}`}
              </span>
            )}
          </>
        )}
      </div>

      {view !== 'hidden' && (
        <div className="instrument-body">
          {view === 'drums' && <DrumPads />}
          {view === 'tuner' && <Tuner />}
          {!instrument && (view === 'fretboard' || view === 'piano') && (
            <p className="muted">This file has no pitched tracks to show.</p>
          )}
          {instrument && view === 'fretboard' && !instrument.isStringed && (
            <p className="muted">
              “{instrument.name}” has no strings. Use the piano view or pick another track.
            </p>
          )}
          {instrument && view === 'fretboard' && instrument.isStringed && (
            <Fretboard
              instrument={instrument}
              active={active}
              upcoming={upcoming}
              showNames={showNames}
              leftHanded={leftHanded}
            />
          )}
          {instrument && view === 'piano' && (
            <PianoKeyboard
              range={instrument.pitchRange}
              active={active}
              upcoming={upcoming}
              showNames={showNames}
              label={instrument.name}
            />
          )}
        </div>
      )}
    </section>
  );
}
