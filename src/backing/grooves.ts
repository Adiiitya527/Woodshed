// Drum grooves for the generated backing track.
//
// A groove is a 4/4 pattern on a step grid. Each step lists the drums hit on
// it. Bars in other meters (or pickup bars) use a simple fallback pattern.

/** alphaTex percussion articulation names (from `\articulation defaults`). */
export type Drum =
  'kickhit' | 'snarehit' | 'hihatclosed' | 'hihatopen' | 'crashmediumhit' | 'ridemiddle';

export type GrooveId = 'rock8' | 'halftime' | 'fourfloor' | 'shuffle' | 'ballad16';

export interface Groove {
  id: GrooveId;
  name: string;
  /** Steps per quarter note: 2 = eighths, 3 = eighth triplets, 4 = sixteenths. */
  stepsPerBeat: 2 | 3 | 4;
  /** One 4/4 bar: 4 × stepsPerBeat steps. */
  steps: Drum[][];
}

const K: Drum = 'kickhit';
const S: Drum = 'snarehit';
const H: Drum = 'hihatclosed';
const O: Drum = 'hihatopen';

export const GROOVES: readonly Groove[] = [
  {
    id: 'rock8',
    name: 'Rock 8ths',
    stepsPerBeat: 2,
    steps: [[K, H], [H], [S, H], [H], [K, H], [K, H], [S, H], [H]],
  },
  {
    id: 'halftime',
    name: 'Half-time',
    stepsPerBeat: 2,
    steps: [[K, H], [H], [H], [H], [S, H], [H], [K, H], [H]],
  },
  {
    id: 'fourfloor',
    name: 'Four on the floor',
    stepsPerBeat: 2,
    steps: [[K, H], [O], [K, S, H], [O], [K, H], [O], [K, S, H], [O]],
  },
  {
    id: 'shuffle',
    name: 'Shuffle',
    stepsPerBeat: 3,
    // Triplet grid per beat: hit, (skip), hit → the swung "long-short" feel.
    steps: [[K, H], [], [H], [S, H], [], [H], [K, H], [], [K, H], [S, H], [], [H]],
  },
  {
    id: 'ballad16',
    name: 'Ballad 16ths',
    stepsPerBeat: 4,
    // One line per beat.
    // prettier-ignore
    steps: [
      [K, H], [H], [H], [H],
      [S, H], [H], [K, H], [H],
      [H], [H], [K, H], [H],
      [S, H], [H], [H], [H],
    ],
  },
];

export function grooveById(id: GrooveId): Groove {
  const g = GROOVES.find((x) => x.id === id);
  if (!g) throw new Error(`Unknown groove ${id}`);
  return g;
}

/** MIDI ticks per quarter note in alphaTab. */
export const TICKS_PER_QUARTER = 960;

export interface BarSpec {
  numerator: number;
  denominator: number;
  /** Actual length in ticks (shorter than the time signature for pickup bars). */
  durationTicks: number;
  /** Put a crash on the first step (song start, section starts). */
  crash: boolean;
}

export interface BarPattern {
  /** Ticks per step. */
  stepTicks: number;
  /** True when the steps are eighth-note triplets. */
  triplet: boolean;
  steps: Drum[][];
}

/**
 * Pattern for one bar. 4/4 bars of full length use the groove; anything else
 * gets the fallback: kick on beat 1, snare on every other beat, hi-hat on
 * every step. Pickup bars play the end of the pattern.
 */
export function barPattern(groove: Groove, bar: BarSpec): BarPattern {
  const fullLength = (TICKS_PER_QUARTER * 4 * bar.numerator) / bar.denominator;
  let pattern: BarPattern;
  if (bar.numerator === 4 && bar.denominator === 4) {
    pattern = {
      stepTicks: TICKS_PER_QUARTER / groove.stepsPerBeat,
      triplet: groove.stepsPerBeat === 3,
      steps: groove.steps.map((s) => [...s]),
    };
  } else {
    pattern = fallbackPattern(bar.numerator, bar.denominator);
  }

  if (bar.durationTicks < fullLength) {
    pattern = tail(pattern, bar.durationTicks);
  }
  if (bar.crash && pattern.steps.length > 0) {
    // Crash replaces the hi-hat on the first step.
    const first = pattern.steps[0]!.filter((d) => d !== H && d !== O);
    pattern.steps[0] = [...first, 'crashmediumhit'];
  }
  return pattern;
}

function fallbackPattern(numerator: number, denominator: number): BarPattern {
  // Eighth-note steps, or sixteenths in x/16 meters.
  const stepNote = Math.max(8, denominator);
  const stepTicks = (TICKS_PER_QUARTER * 4) / stepNote;
  const stepCount = (numerator * stepNote) / denominator;
  // Compound meters (6/8, 9/8, 12/8) group steps in threes, others in twos.
  const compound = denominator === 8 && numerator % 3 === 0 && numerator > 3;
  const beatSteps = compound
    ? 3
    : denominator === 8 || denominator === 16
      ? 2
      : stepNote / denominator;
  const steps: Drum[][] = [];
  for (let i = 0; i < stepCount; i++) {
    const step: Drum[] = [H];
    if (i % beatSteps === 0) {
      const beat = i / beatSteps;
      if (beat === 0) step.unshift(K);
      else if (beat % 2 === 1) step.unshift(S);
    }
    steps.push(step);
  }
  return { stepTicks, triplet: false, steps };
}

/** The last `durationTicks` of a pattern (for pickup bars), padded with rests if needed. */
function tail(pattern: BarPattern, durationTicks: number): BarPattern {
  const keep = Math.floor(durationTicks / pattern.stepTicks);
  const remainder = durationTicks - keep * pattern.stepTicks;
  if (remainder !== 0 || pattern.triplet) {
    // Doesn't divide evenly, or would cut a triplet group: fall back to a
    // hi-hat on every 16th. (Pickups that aren't a whole number of 16ths are
    // left slightly short; they're very rare.)
    const sixteenth = TICKS_PER_QUARTER / 4;
    const count = Math.floor(durationTicks / sixteenth);
    return {
      stepTicks: sixteenth,
      triplet: false,
      steps: Array.from({ length: count }, () => [H]),
    };
  }
  return { ...pattern, steps: pattern.steps.slice(pattern.steps.length - keep) };
}
