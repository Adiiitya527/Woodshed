import type { ActiveNote } from '../../instruments/activeNotes';
import {
  fretCenterX,
  fretCountFor,
  fretLineX,
  INLAY_FRETS,
  markerX,
  stringY,
  type FretboardOptions,
} from '../../instruments/fretboardLayout';
import { noteName } from '../../instruments/theory';
import type { TrackInstrument } from '../../instruments/trackInstrument';

interface Props {
  instrument: TrackInstrument;
  active: ActiveNote[];
  upcoming: ActiveNote[];
  showNames: boolean;
  leftHanded: boolean;
}

const WIDTH = 1000;
const STRING_GAP = 22;
const NUMBERS_HEIGHT = 16;
const RADIUS = 9;

export function Fretboard({ instrument, active, upcoming, showNames, leftHanded }: Props) {
  const stringCount = instrument.tuning.length;
  const o: FretboardOptions = {
    fretCount: fretCountFor(instrument.highestFret),
    stringCount,
    width: WIDTH,
    height: stringCount * STRING_GAP,
    openWidth: 36,
    leftHanded,
  };
  const neckTop = 0;
  const neckBottom = o.height;
  const frets = Array.from({ length: o.fretCount + 1 }, (_, n) => n);
  const strings = Array.from({ length: stringCount }, (_, i) => i + 1); // 1 = lowest
  const nutX = fretLineX(0, o);
  const endX = fretLineX(o.fretCount, o);
  const onBoard = (n: ActiveNote) =>
    n.string !== null && n.fret !== null && n.string <= stringCount && n.fret <= o.fretCount;

  return (
    <svg
      className="fretboard"
      viewBox={`0 0 ${WIDTH} ${o.height + NUMBERS_HEIGHT}`}
      role="img"
      aria-label={`Fretboard for ${instrument.name}`}
    >
      <rect
        className="neck"
        x={Math.min(nutX, endX)}
        y={neckTop}
        width={Math.abs(endX - nutX)}
        height={neckBottom - neckTop}
      />
      {INLAY_FRETS.filter((f) => f <= o.fretCount).map((f) => {
        const x = fretCenterX(f, o);
        const ys = f % 12 === 0 ? [o.height * 0.3, o.height * 0.7] : [o.height / 2];
        return ys.map((y) => <circle key={`${f}-${y}`} className="inlay" cx={x} cy={y} r={5} />);
      })}
      {frets.map((n) => (
        <line
          key={n}
          className={n === 0 ? 'nut' : 'fret'}
          x1={fretLineX(n, o)}
          x2={fretLineX(n, o)}
          y1={neckTop}
          y2={neckBottom}
        />
      ))}
      {strings.map((s) => (
        <line
          key={s}
          className="string"
          // Lower strings (smaller numbers) are drawn thicker.
          strokeWidth={0.8 + (stringCount - s) * 0.35}
          x1={Math.min(nutX, endX) - (leftHanded ? 0 : o.openWidth)}
          x2={Math.max(nutX, endX) + (leftHanded ? o.openWidth : 0)}
          y1={stringY(s, o)}
          y2={stringY(s, o)}
        />
      ))}
      {INLAY_FRETS.filter((f) => f <= o.fretCount).map((f) => (
        <text key={f} className="fret-number" x={fretCenterX(f, o)} y={o.height + 13}>
          {f}
        </text>
      ))}

      {upcoming.filter(onBoard).map((n) => (
        <circle
          key={`u${n.string}:${n.fret}`}
          className="marker upcoming"
          cx={markerX(n.fret!, o)}
          cy={stringY(n.string!, o)}
          r={RADIUS}
        />
      ))}
      {active.filter(onBoard).map((n) => {
        const cx = markerX(n.fret!, o);
        const cy = stringY(n.string!, o);
        const key = `a${n.string}:${n.fret}`;
        if (n.dead) {
          return (
            <text key={key} className="marker-dead" x={cx} y={cy + 5}>
              ✕
            </text>
          );
        }
        return (
          <g key={key} className={`marker active ${n.tied ? 'tied' : ''}`}>
            <circle cx={cx} cy={cy} r={RADIUS} />
            {showNames && (
              <text x={cx} y={cy + 3.5}>
                {noteName(n.midi)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
