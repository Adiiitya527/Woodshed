import { describe, expect, it } from 'vitest';
import { OnsetTracker, type NoteEvent } from './onsets';
import { detectPitch, downsample2, nearestNote, rms } from './yin';

const SR = 48000;
const WINDOW = 4096;
const FRAME_MS = 15;

interface Pluck {
  /** seconds */
  at: number;
  midi: number;
  /** seconds; default until the next pluck */
  length?: number;
  /** Change pitch without re-plucking (hammer-on): no new attack. */
  legato?: boolean;
}

/** Renders guitar-like plucks (harmonics + exponential decay), like the fake-mic WAVs. */
function render(plucks: Pluck[], seconds: number): Float32Array {
  const out = new Float32Array(Math.floor(seconds * SR));
  let phase = 0;
  let amp = 0;
  let envStart = 0;
  plucks.forEach((p, i) => {
    const start = Math.floor(p.at * SR);
    const end = Math.floor(
      (p.length !== undefined ? p.at + p.length : (plucks[i + 1]?.at ?? seconds)) * SR,
    );
    const hz = 440 * 2 ** ((p.midi - 69) / 12);
    if (!p.legato) envStart = start;
    for (let n = start; n < Math.min(end, out.length); n++) {
      const t = (n - envStart) / SR;
      amp = Math.exp(-t * 3) * Math.min(1, (n - envStart) / 48);
      phase += (2 * Math.PI * hz) / SR;
      let v = 0;
      [1, 0.6, 0.35, 0.2, 0.1].forEach((a, k) => (v += a * Math.sin(phase * (k + 1))));
      out[n] = v * 0.25 * amp;
    }
  });
  return out;
}

/** Runs the signal through the same frame pipeline as MicInput. */
function track(signal: Float32Array): NoteEvent[] {
  const tracker = new OnsetTracker();
  const events: NoteEvent[] = [];
  const hop = Math.round((FRAME_MS / 1000) * SR);
  for (let end = WINDOW; end <= signal.length; end += hop) {
    const win = signal.subarray(end - WINDOW, end);
    const level = rms(win);
    const p = level >= 0.005 ? detectPitch(downsample2(win), SR / 2) : null;
    const midi = p && p.clarity >= 0.85 ? nearestNote(p.hz).midi : null;
    const e = tracker.push({ time: (end / SR) * 1000, level, midi });
    if (e) events.push(e);
  }
  return events;
}

/** Event time minus the true note start (ms); the analysis window makes this positive. */
function lags(events: NoteEvent[], plucks: Pluck[]): number[] {
  return events.map((e, i) => Math.round(e.time - plucks[i]!.at * 1000));
}

describe('OnsetTracker on rendered audio', () => {
  it('finds each note of a melody with the right pitch', () => {
    const eighth = 60 / 90 / 2;
    const midis = [45, 52, 57, 60, 64, 60, 57, 52];
    const plucks = midis.map((midi, i) => ({ at: 0.2 + i * eighth, midi }));
    const events = track(render(plucks, 3.2));
    expect(events.map((e) => e.midi)).toEqual(midis);
    // Detected a steady time after the true start: the 85 ms window plus a few frames.
    const l = lags(events, plucks);
    expect(Math.max(...l) - Math.min(...l)).toBeLessThan(50);
    expect(Math.max(...l)).toBeLessThan(150);
  });

  it('finds repeated plucks of the same note', () => {
    const eighth = 60 / 90 / 2;
    const plucks = [45, 45, 48, 45].map((midi, i) => ({ at: 0.2 + i * eighth, midi }));
    expect(track(render(plucks, 2)).map((e) => e.midi)).toEqual([45, 45, 48, 45]);
  });

  it('finds a hammer-on without a new pluck', () => {
    const plucks: Pluck[] = [
      { at: 0.2, midi: 50 },
      { at: 0.53, midi: 52, legato: true },
      { at: 0.87, midi: 50 },
    ];
    expect(track(render(plucks, 1.6)).map((e) => e.midi)).toEqual([50, 52, 50]);
  });

  it('keeps up with sixteenths at 120 bpm', () => {
    const sixteenth = 60 / 120 / 4;
    const midis = [45, 48, 52, 57, 52, 48, 45, 48];
    const plucks = midis.map((midi, i) => ({ at: 0.2 + i * sixteenth, midi }));
    expect(track(render(plucks, 1.5)).map((e) => e.midi)).toEqual(midis);
  });

  it('stays quiet on silence', () => {
    expect(track(new Float32Array(SR))).toEqual([]);
  });

  it('works for a bass note', () => {
    const plucks = [
      { at: 0.2, midi: 33 },
      { at: 0.9, midi: 28 },
    ];
    expect(track(render(plucks, 1.8)).map((e) => e.midi)).toEqual([33, 28]);
  });
});
