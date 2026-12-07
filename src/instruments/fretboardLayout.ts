// Geometry for the fretboard SVG. Pure numbers, so it can be unit-tested.
//
// Frets are spaced like a real neck: the distance from the nut to fret n is
// scale * (1 - 2^(-n/12)), stretched so the last fret reaches the right edge.

export const MIN_FRETS = 15;
export const MAX_FRETS = 24;
/** Frets with an inlay dot; 12 and 24 get two. */
export const INLAY_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24] as const;

export interface FretboardOptions {
  /** Number of frets drawn (last fret line). */
  fretCount: number;
  stringCount: number;
  width: number;
  height: number;
  /** Space left of the nut for open-string markers. */
  openWidth: number;
  /** Mirror horizontally (nut on the right). */
  leftHanded: boolean;
}

/** How many frets to draw: at least MIN_FRETS, enough for the highest fret used, at most MAX_FRETS. */
export function fretCountFor(highestFret: number): number {
  return Math.min(MAX_FRETS, Math.max(MIN_FRETS, highestFret + 1));
}

/** Distance from the nut to fret n as a fraction of the distance to the last fret. */
function fretFraction(n: number, fretCount: number): number {
  return (1 - 2 ** (-n / 12)) / (1 - 2 ** (-fretCount / 12));
}

function mirror(x: number, o: FretboardOptions): number {
  return o.leftHanded ? o.width - x : x;
}

/** x of fret line n (0 = nut). */
export function fretLineX(n: number, o: FretboardOptions): number {
  const neck = o.width - o.openWidth;
  return mirror(o.openWidth + neck * fretFraction(n, o.fretCount), o);
}

/** x of a note marker: in the open area for fret 0, otherwise just behind the fret wire. */
export function markerX(fret: number, o: FretboardOptions): number {
  if (fret <= 0) return mirror(o.openWidth / 2, o);
  const prev = fretLineX(fret - 1, o);
  const cur = fretLineX(fret, o);
  // 60% of the way towards the fret wire, where a finger goes.
  return prev + (cur - prev) * 0.6;
}

/**
 * y of a string. Like tab, the highest string is at the top.
 * `string` uses alphaTab's numbering: 1 = lowest string.
 */
export function stringY(string: number, o: FretboardOptions): number {
  const gap = o.height / o.stringCount;
  const fromTop = o.stringCount - string;
  return gap / 2 + fromTop * gap;
}

/** x of the middle of a fret space (for inlay dots and fret numbers). */
export function fretCenterX(fret: number, o: FretboardOptions): number {
  return (fretLineX(fret - 1, o) + fretLineX(fret, o)) / 2;
}
