// Monophonic pitch detection with the YIN algorithm (de Cheveigné & Kawahara,
// 2002). Pure functions on plain sample arrays, so they run in tests.

export interface Pitch {
  /** Fundamental frequency in Hz. */
  hz: number;
  /** 0–1: how periodic the signal is (1 = perfectly periodic). */
  clarity: number;
}

export interface YinOptions {
  /** Lowest pitch to look for. Default 38 Hz, a bit under a bass's low E (41 Hz). */
  minHz?: number;
  /** Highest pitch to look for. Default 1400 Hz, above a guitar's 24th fret on high E. */
  maxHz?: number;
  /** Dip threshold of the normalised difference. Lower is stricter. Default 0.15. */
  threshold?: number;
}

/** Root-mean-square level of a buffer (0 = silence, ~0.7 = full-scale sine). */
export function rms(samples: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    sum += s * s;
  }
  return samples.length ? Math.sqrt(sum / samples.length) : 0;
}

/**
 * Halves the sample rate by averaging pairs (a crude low-pass). Guitar and bass
 * fundamentals are far below the new Nyquist, and it makes YIN 4× cheaper.
 */
export function downsample2(samples: ArrayLike<number>): Float32Array {
  const out = new Float32Array(Math.floor(samples.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = (samples[2 * i]! + samples[2 * i + 1]!) / 2;
  return out;
}

/**
 * The fundamental frequency of `samples`, or null if no clear pitch.
 * The buffer must hold at least two periods of `minHz`.
 */
export function detectPitch(
  samples: ArrayLike<number>,
  sampleRate: number,
  { minHz = 38, maxHz = 1400, threshold = 0.15 }: YinOptions = {},
): Pitch | null {
  const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const tauMax = Math.min(Math.ceil(sampleRate / minHz), Math.floor(samples.length / 2));
  const width = samples.length - tauMax;
  if (tauMax <= tauMin) return null;

  // Steps 1–2: difference function, then cumulative-mean normalisation.
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let d = 0;
    for (let j = 0; j < width; j++) {
      const diff = samples[j]! - samples[j + tau]!;
      d += diff * diff;
    }
    running += d;
    cmnd[tau] = running > 0 ? (d * tau) / running : 1;
  }

  // Step 3: first dip below the threshold, followed down to its local minimum.
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (cmnd[t]! < threshold) {
      while (t + 1 <= tauMax && cmnd[t + 1]! < cmnd[t]!) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;

  // Step 4: parabolic interpolation around the minimum for sub-sample accuracy.
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = cmnd[tau - 1]!;
    const b = cmnd[tau]!;
    const c = cmnd[tau + 1]!;
    const denom = a + c - 2 * b;
    if (denom > 0) better = tau + (a - c) / (2 * denom);
  }
  return { hz: sampleRate / better, clarity: 1 - cmnd[tau]! };
}

/** Fractional MIDI number of a frequency (69 = A4 = 440 Hz). */
export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

/** Nearest MIDI note and how far off it is in cents (−50…+50). */
export function nearestNote(hz: number): { midi: number; cents: number } {
  const exact = hzToMidi(hz);
  const midi = Math.round(exact);
  return { midi, cents: Math.round((exact - midi) * 100) };
}
