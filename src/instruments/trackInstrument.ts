import type { model } from '@coderline/alphatab';
import { toActiveNote } from './activeNotes';
import { octaveRange, type MidiRange } from './theory';

/** What the instrument views need to know about a track, as plain data. */
export interface TrackInstrument {
  trackIndex: number;
  name: string;
  /** Drum tracks can't be shown on a fretboard or piano. */
  isPercussion: boolean;
  /** Has a string tuning, so it can be shown on a fretboard. */
  isStringed: boolean;
  /** Open-string pitches from the highest string to the lowest (alphaTab order). */
  tuning: number[];
  capo: number;
  /** Highest fret on the neck used in the song (capo included). */
  highestFret: number;
  /** Whole-octave piano range covering every pitch in the track. */
  pitchRange: MidiRange;
}

export function describeTrack(track: model.Track): TrackInstrument {
  const staff = track.staves[0];
  const midis: number[] = [];
  let highestFret = 0;
  for (const st of track.staves) {
    for (const bar of st.bars) {
      for (const voice of bar.voices) {
        for (const beat of voice.beats) {
          for (const note of beat.notes) {
            const n = toActiveNote(note);
            if (!n) continue;
            midis.push(n.midi);
            if (n.fret !== null) highestFret = Math.max(highestFret, n.fret);
          }
        }
      }
    }
  }
  return {
    trackIndex: track.index,
    name: track.name || `Track ${track.index + 1}`,
    isPercussion: track.isPercussion,
    isStringed: !track.isPercussion && (staff?.isStringed ?? false),
    tuning: staff ? [...staff.tuning] : [],
    capo: staff?.capo ?? 0,
    highestFret,
    pitchRange: octaveRange(midis),
  };
}

/** Default track for the instrument panel: first stringed track, else first pitched track. */
export function defaultInstrumentTrack(tracks: readonly TrackInstrument[]): number | null {
  return (
    tracks.find((t) => t.isStringed)?.trackIndex ??
    tracks.find((t) => !t.isPercussion)?.trackIndex ??
    null
  );
}
