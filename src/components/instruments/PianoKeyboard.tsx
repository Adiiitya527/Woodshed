import type { ActiveNote } from '../../instruments/activeNotes';
import { pianoKeys, pianoWidth } from '../../instruments/pianoLayout';
import { midiToName, noteName, pitchClass, type MidiRange } from '../../instruments/theory';

interface Props {
  range: MidiRange;
  active: ActiveNote[];
  upcoming: ActiveNote[];
  showNames: boolean;
  label: string;
}

const WHITE_WIDTH = 24;
const WHITE_HEIGHT = 96;
const BLACK_HEIGHT = 58;

export function PianoKeyboard({ range, active, upcoming, showNames, label }: Props) {
  const keys = pianoKeys(range, WHITE_WIDTH);
  const width = pianoWidth(range, WHITE_WIDTH);
  const activeMidi = new Set(active.filter((n) => !n.dead).map((n) => n.midi));
  const upcomingMidi = new Set(upcoming.map((n) => n.midi));

  const keyClass = (midi: number, black: boolean) => {
    const classes = ['key', black ? 'black' : 'white'];
    if (activeMidi.has(midi)) classes.push('active');
    else if (upcomingMidi.has(midi)) classes.push('upcoming');
    return classes.join(' ');
  };

  return (
    <svg
      className="piano"
      viewBox={`0 0 ${width} ${WHITE_HEIGHT}`}
      width={width}
      height={WHITE_HEIGHT}
      role="img"
      aria-label={`Piano for ${label}`}
    >
      {keys.map((k) => (
        <g key={k.midi}>
          <rect
            className={keyClass(k.midi, k.black)}
            x={k.x}
            y={0}
            width={k.width}
            height={k.black ? BLACK_HEIGHT : WHITE_HEIGHT}
            rx={2}
          >
            <title>{midiToName(k.midi)}</title>
          </rect>
          {showNames && activeMidi.has(k.midi) && (
            <text
              className="key-name active"
              x={k.x + k.width / 2}
              y={(k.black ? BLACK_HEIGHT : WHITE_HEIGHT) - 22}
            >
              {noteName(k.midi)}
            </text>
          )}
          {!k.black && pitchClass(k.midi) === 0 && (
            <text className="key-name" x={k.x + k.width / 2} y={WHITE_HEIGHT - 6}>
              {midiToName(k.midi)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
