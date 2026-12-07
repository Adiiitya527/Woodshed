import { useEffect, useRef, useState } from 'react';
import { drumLatencyMs, hitDrum } from '../../audio/drumKit';
import { DRUM_PADS, padForKey } from '../../audio/drumPads';
import type { DrumVoice } from '../../audio/drumVoices';

const FLASH_MS = 120;

/** Eight drum pads played by click, touch or the home-row keys. */
export function DrumPads() {
  const [lit, setLit] = useState<ReadonlySet<DrumVoice>>(new Set());
  const [latency, setLatency] = useState<number | null>(drumLatencyMs);
  const timers = useRef(new Map<DrumVoice, number>());

  const hit = (voice: DrumVoice) => {
    void hitDrum(voice)
      .then(() => setLatency(drumLatencyMs()))
      .catch((err: unknown) => console.error('Drum pad failed', err));
    setLit((s) => new Set(s).add(voice));
    window.clearTimeout(timers.current.get(voice));
    timers.current.set(
      voice,
      window.setTimeout(() => {
        setLit((s) => {
          const next = new Set(s);
          next.delete(voice);
          return next;
        });
      }, FLASH_MS),
    );
  };
  const hitRef = useRef(hit);
  useEffect(() => {
    hitRef.current = hit;
  });

  // Keys play pads while this view is shown, unless typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select')) return;
      const pad = padForKey(e);
      if (!pad) return;
      e.preventDefault();
      hitRef.current(pad.voice);
    };
    const pending = timers.current;
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      pending.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <div className="drum-pads-wrap">
      <div className="drum-pads">
        {DRUM_PADS.map((pad) => (
          <button
            key={pad.voice}
            type="button"
            className={`drum-pad ${lit.has(pad.voice) ? 'lit' : ''}`}
            // Pointer down (not click) so the sound starts on contact. Prevent
            // default so the pad doesn't take focus (Space keeps toggling play).
            onPointerDown={(e) => {
              e.preventDefault();
              hit(pad.voice);
            }}
            // Keyboard activation (Enter/Space on a focused pad) has detail 0.
            onClick={(e) => {
              if (e.detail === 0) hit(pad.voice);
            }}
          >
            <span className="drum-pad-name">{pad.label}</span>
            <kbd>{pad.keyLabel}</kbd>
          </button>
        ))}
      </div>
      <p className="muted drum-pads-note">
        Keys A S D F / J K L ; ·{' '}
        {latency === null
          ? 'tap a pad to start audio'
          : `output latency about ${latency} ms (as reported by the browser)`}
      </p>
    </div>
  );
}
