import { readFileSync } from 'node:fs';
import { importer, midi, model, Settings } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { attachDrumTrack, detachTrack, GENERATED_DRUMS_NAME } from './drumTrack';
import { GROOVES } from './grooves';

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

/** Ticks covered by the beats of each bar of a track's first staff. */
function barLengths(track: model.Track): number[] {
  return track.staves[0]!.bars.map((bar) => {
    const beats = bar.voices[0]!.beats;
    const last = beats[beats.length - 1]!;
    return last.playbackStart + last.playbackDuration;
  });
}

/** Note-on events as "channel:tick:key" strings. */
function noteOns(score: model.Score): string[] {
  const file = new midi.MidiFile();
  new midi.MidiFileGenerator(score, settings, new midi.AlphaSynthMidiFileHandler(file)).generate();
  return file.events
    .filter((e) => e.type === midi.MidiEventType.NoteOn)
    .map((e) => {
      const n = e as midi.NoteOnEvent;
      return `${n.channel}:${n.tick}:${n.noteKey}`;
    });
}

describe('attachDrumTrack', () => {
  it('adds a percussion track that fills every bar of the song', () => {
    const score = loadSample();
    const drums = attachDrumTrack(score, 'rock8', settings);
    expect(score.tracks.map((t) => t.name)).toEqual(['Guitar', 'Bass', GENERATED_DRUMS_NAME]);
    expect(drums.index).toBe(2);
    expect(drums.isPercussion).toBe(true);
    expect(drums.staves[0]!.bars[0]!.clef).toBe(model.Clef.Neutral);
    expect(drums.staves[0]!.bars).toHaveLength(score.masterBars.length);
    expect(barLengths(drums)).toEqual(score.masterBars.map((mb) => mb.calculateDuration(true)));
  });

  it.each(GROOVES.map((g) => g.id))('generates valid bars for %s', (id) => {
    const score = loadSample();
    const drums = attachDrumTrack(score, id, settings);
    expect(barLengths(drums)).toEqual(score.masterBars.map((mb) => mb.calculateDuration(true)));
  });

  it('links drum bars to the song bars', () => {
    const score = loadSample();
    const drums = attachDrumTrack(score, 'rock8', settings);
    drums.staves[0]!.bars.forEach((bar, i) => expect(bar.masterBar).toBe(score.masterBars[i]));
  });

  it('plays drums on MIDI channel 10 and leaves the other tracks unchanged', () => {
    const score = loadSample();
    const before = noteOns(score);
    attachDrumTrack(score, 'rock8', settings);
    const after = noteOns(score);
    expect(after.filter((e) => !e.startsWith('9:'))).toEqual(before);
    const drumHits = after.filter((e) => e.startsWith('9:'));
    // Rock 8ths: 8 hi-hats (or crash), 3 kicks and 2 snares per bar, 10 bars.
    expect(drumHits).toHaveLength(13 * 10);
    // "crash medium (hit)" is General MIDI 57 (Crash Cymbal 2); kick is 35.
    expect(drumHits).toContain('9:0:57');
    expect(drumHits).toContain('9:0:35');
  });

  it('puts a crash at the start of each section', () => {
    const score = loadSample(); // sections at bars 1, 5 and 9
    const drums = attachDrumTrack(score, 'rock8', settings);
    const crashBars = drums.staves[0]!.bars.filter((bar) =>
      bar.voices[0]!.beats[0]!.notes.some((n) => n.realValue === 57),
    ).map((bar) => bar.index + 1);
    expect(crashBars).toEqual([1, 5, 9]);
  });

  it.each(GROOVES.map((g) => g.id))('handles odd meters and a pickup bar (%s)', (id) => {
    const score = parseTex(
      [
        '\\track "G" \\staff {tabs}',
        '\\ts (4 4) \\ac :4 0.3 |', // one-beat pickup
        ':1 0.3 |',
        '\\ts (3 4) :2 0.3 :4 0.3 |',
        '\\ts (6 8) :4 0.3 {d} 0.3 {d} |',
        '\\ts (7 8) :8 0.3 0.3 0.3 0.3 0.3 0.3 0.3',
      ].join('\n'),
    );
    const expected = [960, 3840, 2880, 2880, 3360];
    expect(score.masterBars.map((mb) => mb.calculateDuration(true))).toEqual(expected);
    expect(barLengths(attachDrumTrack(score, id, settings))).toEqual(expected);
  });
});

describe('detachTrack', () => {
  it('removes the generated track and restores the MIDI', () => {
    const score = loadSample();
    const before = noteOns(score);
    const drums = attachDrumTrack(score, 'shuffle', settings);
    detachTrack(score, drums);
    expect(score.tracks.map((t) => t.index)).toEqual([0, 1]);
    expect(noteOns(score)).toEqual(before);
  });
});
