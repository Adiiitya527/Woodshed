import { readFileSync } from 'node:fs';
import { importer, Settings } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';

// Parses the bundled sample with alphaTab's real importer (no browser needed),
// so a typo in the alphaTex shows up here instead of as a blank page.
describe('bundled sample tab', () => {
  const bytes = readFileSync(new URL('../public/samples/woodshed-etude.atex', import.meta.url));
  const score = importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes), new Settings());

  it('has a guitar and a bass track', () => {
    expect(score.tracks.map((t) => t.name)).toEqual(['Guitar', 'Bass']);
  });

  it('has 10 bars in 4/4 at 90 bpm', () => {
    expect(score.masterBars).toHaveLength(10);
    expect(score.tempo).toBe(90);
    for (const mb of score.masterBars) {
      expect([mb.timeSignatureNumerator, mb.timeSignatureDenominator]).toEqual([4, 4]);
    }
  });

  it('fills every bar of both tracks exactly (no short or overlong bars)', () => {
    for (const track of score.tracks) {
      for (const bar of track.staves[0]!.bars) {
        const expected = bar.masterBar.calculateDuration();
        const voice = bar.voices[0]!;
        const last = voice.beats[voice.beats.length - 1]!;
        expect(
          last.playbackStart + last.playbackDuration,
          `${track.name} bar ${bar.index + 1}`,
        ).toBe(expected);
      }
    }
  });
});
