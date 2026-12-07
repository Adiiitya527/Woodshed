import { isBlackKey, type MidiRange } from './theory';

export interface PianoKey {
  midi: number;
  black: boolean;
  x: number;
  width: number;
}

export const BLACK_KEY_RATIO = 0.6;

/** Range snapped so it starts and ends on white keys (black keys sit between whites). */
function snapToWhite(range: MidiRange): MidiRange {
  let { low, high } = range;
  if (isBlackKey(low)) low -= 1;
  if (isBlackKey(high)) high += 1;
  return { low, high };
}

/**
 * Key rectangles for a range. White keys are laid side by side; each black key
 * is centred on the line between its two neighbouring white keys.
 * White keys come first in the result so black keys can be drawn on top.
 */
export function pianoKeys(range: MidiRange, whiteWidth: number): PianoKey[] {
  const { low, high } = snapToWhite(range);
  const whites: PianoKey[] = [];
  const blacks: PianoKey[] = [];
  const blackWidth = whiteWidth * BLACK_KEY_RATIO;
  let whiteIndex = 0;
  for (let midi = low; midi <= high; midi++) {
    if (isBlackKey(midi)) {
      blacks.push({
        midi,
        black: true,
        x: whiteIndex * whiteWidth - blackWidth / 2,
        width: blackWidth,
      });
    } else {
      whites.push({ midi, black: false, x: whiteIndex * whiteWidth, width: whiteWidth });
      whiteIndex++;
    }
  }
  return [...whites, ...blacks];
}

/** Total width of the white keys in a range. */
export function pianoWidth(range: MidiRange, whiteWidth: number): number {
  return pianoKeys(range, whiteWidth).filter((k) => !k.black).length * whiteWidth;
}
