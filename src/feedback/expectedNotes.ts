import { model } from '@coderline/alphatab';

/** One note the player should play, at one place in the playback. */
export interface ExpectedNote {
  /** Unique per playback occurrence: a note inside a repeat appears once per pass. */
  key: string;
  /** alphaTab note id: the same for every pass, used to mark the note on the tab. */
  noteId: number;
  /** Master bar index (0-based). */
  barIndex: number;
  /** Playback (MIDI) tick where the note starts. */
  tick: number;
  midi: number;
}

/** Where each master bar is played, from alphaTab's tick lookup (one entry per pass). */
export interface BarPass {
  start: number;
  barIndex: number;
}

export interface ExpectedNotes {
  notes: ExpectedNote[];
  /** Beats left out because they're chords (the detector hears one note at a time). */
  skippedChords: number;
}

/**
 * The single notes of a track in playback order, ready for scoring. Leaves out
 * tied continuations, dead notes, grace notes and chords.
 */
export function expectedNotes(track: model.Track, passes: readonly BarPass[]): ExpectedNotes {
  const notes: ExpectedNote[] = [];
  let skippedChords = 0;
  if (track.isPercussion) return { notes, skippedChords };

  passes.forEach((pass, passIndex) => {
    for (const staff of track.staves) {
      const bar = staff.bars[pass.barIndex];
      if (!bar) continue;
      for (const voice of bar.voices) {
        for (const beat of voice.beats) {
          if (beat.isRest || beat.graceType !== model.GraceType.None) continue;
          const played = beat.notes.filter((n) => !n.isTieDestination && !n.isDead);
          if (played.length > 1) {
            if (passIndex === 0 || !isRepeatOf(passes, passIndex)) skippedChords++;
            continue;
          }
          const note = played[0];
          if (!note) continue;
          notes.push({
            key: `${passIndex}:${note.id}`,
            noteId: note.id,
            barIndex: pass.barIndex,
            tick: pass.start + beat.playbackStart,
            midi: note.realValue,
          });
        }
      }
    }
  });
  notes.sort((a, b) => a.tick - b.tick);
  return { notes, skippedChords };
}

/** True if this pass plays a bar that an earlier pass already played. */
function isRepeatOf(passes: readonly BarPass[], passIndex: number): boolean {
  const barIndex = passes[passIndex]!.barIndex;
  return passes.slice(0, passIndex).some((p) => p.barIndex === barIndex);
}
