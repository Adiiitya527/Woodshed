import { useEffect, useState } from 'react';
import { micInput } from '../../audio/MicInput';
import { useMicState } from '../../audio/useMic';
import { midiToName } from '../../instruments/theory';
import { TunerSmoother, type TunerReading } from '../../pitch/tuner';
import { MicButton } from '../MicButton';

/** Redraw at most this often; the mic delivers a frame every 15 ms. */
const DRAW_MS = 50;
const IN_TUNE_CENTS = 5;

/** Chromatic tuner on the shared mic: note name, cents and input level. */
export function Tuner() {
  const { status } = useMicState();
  const [reading, setReading] = useState<TunerReading | null>(null);
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (status !== 'on') return;
    const smoother = new TunerSmoother();
    let lastDraw = 0;
    const off = micInput.onFrame((f) => {
      const r = smoother.push(f.time, f.pitch?.hz ?? null);
      if (f.time - lastDraw < DRAW_MS) return;
      lastDraw = f.time;
      setReading(r);
      setLevel(f.level);
    });
    return () => {
      off();
      setReading(null);
      setLevel(0);
    };
  }, [status]);

  const inTune = reading !== null && Math.abs(reading.cents) <= IN_TUNE_CENTS;
  // Needle position: −50 cents at 0%, +50 at 100%.
  const needle = reading ? 50 + reading.cents : 50;
  // Level meter on a rough dB scale: −60 dBFS empty, 0 dBFS full.
  const levelPct =
    level > 0 ? Math.max(0, Math.min(100, (20 * Math.log10(level) + 60) * (100 / 60))) : 0;

  return (
    <div className="tuner">
      {status !== 'on' ? (
        <div className="tuner-off">
          <p className="muted">The tuner listens through your microphone. Nothing is recorded.</p>
          <MicButton />
        </div>
      ) : (
        <>
          <div className={`tuner-note ${inTune ? 'in-tune' : ''}`} aria-live="polite">
            {reading ? midiToName(reading.midi) : '–'}
          </div>
          <div className="tuner-meter" aria-hidden="true">
            <div className="tuner-center" />
            {reading && (
              <div
                className={`tuner-needle ${inTune ? 'in-tune' : ''}`}
                style={{ left: `${needle}%` }}
              />
            )}
          </div>
          <div className="tuner-detail muted">
            {reading
              ? `${reading.cents > 0 ? '+' : ''}${reading.cents} cents · ${reading.hz.toFixed(1)} Hz${
                  inTune ? ' · in tune' : reading.cents < 0 ? ' · flat' : ' · sharp'
                }`
              : 'Play a single note'}
          </div>
          <div className="tuner-level" title="Input level">
            <div style={{ width: `${levelPct}%` }} />
          </div>
          <MicButton />
        </>
      )}
    </div>
  );
}
