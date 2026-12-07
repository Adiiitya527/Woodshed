import { readFileSync } from 'node:fs';
import { importer, Settings, type model } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { notesForTrack, upcomingNotesForTrack } from './activeNotes';

function parseTex(tex: string): model.Score {
  const imp = new importer.AlphaTexImporter();
  imp.logErrors = false;
  imp.initFromString(tex, new Settings());
  return imp.readScore();
}

const sample = importer.ScoreLoader.loadScoreFromBytes(
  new Uint8Array(
    readFileSync(new URL('../../public/samples/woodshed-etude.atex', import.meta.url)),
  ),
  new Settings(),
);
const beatsOf = (score: model.Score, track: number, bar: number) =>
  score.tracks[track]!.staves[0]!.bars[bar]!.voices[0]!.beats;

describe('notesForTrack', () => {
  it('converts the first sample beat (open A string)', () => {
    const first = beatsOf(sample, 0, 0)[0]!;
    // alphaTex "0.5" = 5th string from the top = string 2 from the bottom in alphaTab's model.
    expect(notesForTrack([first], 0)).toEqual([
      { midi: 45, string: 2, fret: 0, tied: false, dead: false },
    ]);
  });

  it('returns every note of a chord', () => {
    const am = beatsOf(sample, 0, 8)[0]!; // Outro: x02210
    const notes = notesForTrack([am], 0);
    expect(notes.map((n) => [n.string, n.fret, n.midi])).toEqual([
      [2, 0, 45],
      [3, 2, 52],
      [4, 2, 57],
      [5, 1, 60],
      [6, 0, 64],
    ]);
  });

  it('only includes the requested track', () => {
    const guitar = beatsOf(sample, 0, 0)[0]!;
    const bass = beatsOf(sample, 1, 0)[0]!;
    expect(notesForTrack([guitar, bass], 1)).toEqual([
      { midi: 33, string: 2, fret: 0, tied: false, dead: false },
    ]);
  });

  it('adds the capo to the fret and the pitch', () => {
    const score = parseTex(
      '\\track "G" \\staff {tabs} \\tuning (E4 B3 G3 D3 A2 E2) \\capo 2\n:4 0.6 3.6 r r',
    );
    const [open, third] = beatsOf(score, 0, 0);
    expect(notesForTrack([open!], 0)[0]).toMatchObject({ string: 1, fret: 2, midi: 42 });
    expect(notesForTrack([third!], 0)[0]).toMatchObject({ string: 1, fret: 5, midi: 45 });
  });

  it('marks ties and dead notes', () => {
    const score = parseTex('\\track "G" \\staff {tabs}\n:4 3.3 -.3 3.3{x} r');
    const [, tie, dead] = beatsOf(score, 0, 0);
    expect(notesForTrack([tie!], 0)[0]).toMatchObject({ tied: true, fret: 3 });
    expect(notesForTrack([dead!], 0)[0]).toMatchObject({ dead: true });
  });

  it('returns nothing for rests', () => {
    const score = parseTex('\\track "G" \\staff {tabs}\n:4 r r r r');
    expect(notesForTrack(beatsOf(score, 0, 0), 0)).toEqual([]);
  });
});

describe('upcomingNotesForTrack', () => {
  it('gives the next beat, across the bar line', () => {
    const bar1 = beatsOf(sample, 0, 0);
    const last = bar1[bar1.length - 1]!; // 2.4 at the end of bar 1
    // Bar 2 starts with alphaTex 3.4 → string 3 (D), fret 3 = F3 (53).
    expect(upcomingNotesForTrack([last], 0)).toEqual([
      { midi: 53, string: 3, fret: 3, tied: false, dead: false },
    ]);
  });

  it('is empty at the end of the song', () => {
    const bars = sample.tracks[0]!.staves[0]!.bars;
    const lastBeat = bars[bars.length - 1]!.voices[0]!.beats.at(-1)!;
    expect(upcomingNotesForTrack([lastBeat], 0)).toEqual([]);
  });

  it('leaves out tied continuations', () => {
    const score = parseTex('\\track "G" \\staff {tabs}\n:4 3.3 -.3 5.3 r');
    const [first] = beatsOf(score, 0, 0);
    expect(upcomingNotesForTrack([first!], 0)).toEqual([]);
  });
});
