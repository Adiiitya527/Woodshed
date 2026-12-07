import { readFileSync } from 'node:fs';
import { importer, Settings } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { defaultInstrumentTrack, describeTrack, type TrackInstrument } from './trackInstrument';

const sample = importer.ScoreLoader.loadScoreFromBytes(
  new Uint8Array(
    readFileSync(new URL('../../public/samples/woodshed-etude.atex', import.meta.url)),
  ),
  new Settings(),
);

describe('describeTrack', () => {
  it('describes the sample guitar track', () => {
    expect(describeTrack(sample.tracks[0]!)).toEqual({
      trackIndex: 0,
      name: 'Guitar',
      isPercussion: false,
      isStringed: true,
      tuning: [64, 59, 55, 50, 45, 40],
      capo: 0,
      highestFret: 8,
      pitchRange: { low: 36, high: 71 }, // the song spans E2..E4 → C2..B4
    });
  });

  it('describes the 4-string bass', () => {
    const bass = describeTrack(sample.tracks[1]!);
    expect(bass.tuning).toEqual([43, 38, 33, 28]);
    expect(bass.highestFret).toBe(3);
    expect(bass.isStringed).toBe(true);
  });
});

describe('defaultInstrumentTrack', () => {
  const base: TrackInstrument = {
    trackIndex: 0,
    name: '',
    isPercussion: false,
    isStringed: false,
    tuning: [],
    capo: 0,
    highestFret: 0,
    pitchRange: { low: 48, high: 83 },
  };

  it('prefers the first stringed track', () => {
    const tracks = [
      { ...base, trackIndex: 0, isPercussion: true },
      { ...base, trackIndex: 1 },
      { ...base, trackIndex: 2, isStringed: true },
    ];
    expect(defaultInstrumentTrack(tracks)).toBe(2);
  });

  it('falls back to a pitched track, then null', () => {
    expect(defaultInstrumentTrack([{ ...base, trackIndex: 3 }])).toBe(3);
    expect(defaultInstrumentTrack([{ ...base, isPercussion: true }])).toBeNull();
  });
});
