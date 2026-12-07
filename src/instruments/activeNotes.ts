import type { model } from '@coderline/alphatab';

/**
 * A note reduced to plain data, so instrument views (and later the mic
 * feedback) don't depend on alphaTab's model.
 */
export interface ActiveNote {
  /** Sounding pitch as MIDI number (includes capo and transposition). */
  midi: number;
  /** String number, 1 = lowest string (alphaTab model numbering). Null if not on a stringed staff. */
  string: number | null;
  /** Fret on the neck, counted from the nut (capo already added). Null if not on a stringed staff. */
  fret: number | null;
  /** Continues a note tied from earlier (not re-picked). */
  tied: boolean;
  /** Dead (muted) note. */
  dead: boolean;
}

/** Converts one alphaTab note. Percussion notes have no pitch on these instruments → null. */
export function toActiveNote(note: model.Note): ActiveNote | null {
  if (note.isPercussion) return null;
  const staff = note.beat.voice.bar.staff;
  const stringed = note.isStringed;
  return {
    midi: note.realValue,
    string: stringed ? note.string : null,
    fret: stringed ? staff.capo + note.fret : null,
    tied: note.isTieDestination,
    dead: note.isDead,
  };
}

function trackOf(beat: model.Beat): number {
  return beat.voice.bar.staff.track.index;
}

/** Notes of the given beats that belong to one track, without duplicates. */
export function notesForTrack(beats: readonly model.Beat[], trackIndex: number): ActiveNote[] {
  const seen = new Set<string>();
  const result: ActiveNote[] = [];
  for (const beat of beats) {
    if (trackOf(beat) !== trackIndex) continue;
    for (const note of beat.notes) {
      const active = toActiveNote(note);
      if (!active) continue;
      const key = `${active.midi}:${active.string}:${active.fret}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(active);
    }
  }
  return result;
}

/**
 * Notes of the beat that follows each active beat of the track (for the
 * "upcoming" preview). Crosses bar lines; empty at the end of the song.
 */
export function upcomingNotesForTrack(
  beats: readonly model.Beat[],
  trackIndex: number,
): ActiveNote[] {
  const next = beats
    .filter((b) => trackOf(b) === trackIndex)
    .map((b) => b.nextBeat)
    .filter((b): b is model.Beat => b !== null);
  // Tied continuations aren't new hand positions, so leave them out of the preview.
  return notesForTrack(next, trackIndex).filter((n) => !n.tied);
}
