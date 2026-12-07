import { readFileSync } from 'node:fs';
import { importer, midi, type model, Settings } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { expectedNotes, type BarPass } from './expectedNotes';

const settings = new Settings();

function loadSample(): model.Score {
  const bytes = readFileSync(new URL('../../public/samples/woodshed-etude.atex', import.meta.url));
  return importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes), settings);
}

function parseTex(tex: string): model.Score {
  const imp = new importer.AlphaTexImporter();
  imp.logErrors = false;
  imp.initFromString(tex, settings);
  return imp.readScore();
}

/** Bar passes as alphaTab's player would see them. */
function passes(score: model.Score): BarPass[] {
  const gen = new midi.MidiFileGenerator(
    score,
    settings,
    new midi.AlphaSynthMidiFileHandler(new midi.MidiFile()),
  );
  gen.generate();
  return gen.tickLookup.masterBars.map((l) => ({ start: l.start, barIndex: l.masterBar.index }));
}

describe('expectedNotes', () => {
  it('lists the single notes of the sample guitar part with their pitch and tick', () => {
    const score = loadSample();
    const { notes, skippedChords } = expectedNotes(score.tracks[0]!, passes(score));
    // Bars 1–8 are single notes: 8 eighths each, except bars 6 and 8 (6 eighths + a quarter).
    expect(notes).toHaveLength(6 * 8 + 2 * 7);
    expect(skippedChords).toBe(3);
    // Open A (A2), D string fret 2 (E3), G string fret 2 (A3).
    expect(notes.slice(0, 3).map((n) => [n.tick, n.midi])).toEqual([
      [0, 45],
      [480, 52],
      [960, 57],
    ]);
    // Bar 5 ("Riff") starts at 4 bars × 3840 ticks.
    const riff = notes.filter((n) => n.barIndex === 4);
    expect(riff[0]).toMatchObject({ tick: 4 * 3840, midi: 40 + 5 });
    expect(new Set(notes.map((n) => n.key)).size).toBe(notes.length);
  });

  it('lists repeated bars once per pass, with the same note id', () => {
    const score = parseTex(
      `\\tuning (E4 B3 G3 D3 A2 E2) . \\ro \\rc 2 :4 0.5 2.5 3.5 5.5 | :1 0.6`,
    );
    const ps = passes(score);
    expect(ps.map((p) => p.barIndex)).toEqual([0, 0, 1]);
    const { notes } = expectedNotes(score.tracks[0]!, ps);
    expect(notes.map((n) => n.tick)).toEqual([0, 960, 1920, 2880, 3840, 4800, 5760, 6720, 7680]);
    expect(notes.map((n) => n.barIndex)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(notes[0]!.noteId).toBe(notes[4]!.noteId);
    expect(notes[0]!.key).not.toBe(notes[4]!.key);
  });

  it('skips tied, dead and grace notes, and counts chords once', () => {
    const score = parseTex(
      `\\tuning (E4 B3 G3 D3 A2 E2) . :4 0.5 0.5{-} x.5 (0.5 2.4) | :4 3.5{gr} 5.5 r 5.5 7.5`,
    );
    const { notes, skippedChords } = expectedNotes(score.tracks[0]!, passes(score));
    expect(notes.map((n) => n.midi)).toEqual([45, 50, 50, 52]);
    expect(skippedChords).toBe(1);
  });

  it('returns nothing for percussion', () => {
    const score = parseTex(
      `\\track "D" \\instrument percussion \\articulation defaults . :4 kickhit*4`,
    );
    expect(expectedNotes(score.tracks[0]!, passes(score)).notes).toEqual([]);
  });
});
