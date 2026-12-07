import { describe, expect, it } from 'vitest';
import { detectPitch, downsample2, hzToMidi, nearestNote, rms } from './yin';

const SR = 48000;
const N = 4096;

/** Deterministic pseudo-random numbers in [-1, 1). */
function prng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return (s / 4294967296) * 2 - 1;
  };
}

/** Sum of harmonics: amps[0] is the fundamental. */
function tone(hz: number, amps: number[] = [1], n = N, sr = SR): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    amps.forEach((a, k) => (v += a * Math.sin((2 * Math.PI * hz * (k + 1) * i) / sr)));
    out[i] = v * 0.3;
  }
  return out;
}

/** Karplus–Strong plucked string: a reasonable stand-in for a guitar note. */
function pluck(hz: number, n = N, sr = SR, skip = 2000): Float32Array {
  const period = Math.round(sr / hz);
  const rand = prng(7);
  const line = Float32Array.from({ length: period }, () => rand() * 0.5);
  const out = new Float32Array(n);
  let p = 0;
  for (let i = 0; i < n + skip; i++) {
    const next = (line[p]! + line[(p + 1) % period]!) * 0.498;
    if (i >= skip) out[i - skip] = line[p]!;
    line[p] = next;
    p = (p + 1) % period;
  }
  return out;
}

function detect(samples: Float32Array) {
  return detectPitch(downsample2(samples), SR / 2);
}

function centsOff(hz: number, expected: number) {
  return Math.abs(1200 * Math.log2(hz / expected));
}

describe('detectPitch', () => {
  it.each([41.2, 82.41, 110, 146.83, 196, 329.63, 659.25, 1046.5])('finds a %f Hz sine', (hz) => {
    const p = detect(tone(hz));
    expect(p).not.toBeNull();
    expect(centsOff(p!.hz, hz)).toBeLessThan(5);
    expect(p!.clarity).toBeGreaterThan(0.9);
  });

  it('finds the fundamental of a tone with a weak fundamental (no octave error)', () => {
    const p = detect(tone(110, [0.3, 1, 0.6, 0.4]));
    expect(centsOff(p!.hz, 110)).toBeLessThan(5);
  });

  it.each([82.41, 110, 196, 392])('finds a plucked string at %f Hz', (hz) => {
    const p = detect(pluck(hz));
    expect(p).not.toBeNull();
    // Karplus–Strong rounds the period to whole samples, so allow a little more.
    expect(centsOff(p!.hz, hz)).toBeLessThan(20);
  });

  it('works without downsampling', () => {
    const p = detectPitch(tone(220, [1, 0.5], 2048), SR);
    expect(centsOff(p!.hz, 220)).toBeLessThan(5);
  });

  it('returns null for noise and silence', () => {
    const rand = prng(42);
    const noise = Float32Array.from({ length: N }, () => rand() * 0.3);
    expect(detect(noise)).toBeNull();
    expect(detect(new Float32Array(N))).toBeNull();
  });

  it('returns null when the buffer is too short for the range', () => {
    expect(detectPitch(new Float32Array(10), SR)).toBeNull();
  });
});

describe('helpers', () => {
  it('rms', () => {
    expect(rms(new Float32Array(100))).toBe(0);
    expect(rms(Float32Array.from({ length: 100 }, () => 0.5))).toBeCloseTo(0.5);
    expect(rms([])).toBe(0);
  });

  it('hzToMidi and nearestNote', () => {
    expect(hzToMidi(440)).toBeCloseTo(69);
    expect(hzToMidi(110)).toBeCloseTo(45);
    expect(nearestNote(110)).toEqual({ midi: 45, cents: 0 });
    expect(nearestNote(112)).toEqual({ midi: 45, cents: 31 });
    expect(nearestNote(107)).toEqual({ midi: 45, cents: -48 });
  });
});
