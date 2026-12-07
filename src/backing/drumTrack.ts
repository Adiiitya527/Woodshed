import { importer, Settings, type model } from '@coderline/alphatab';
import { barPattern, grooveById, type BarPattern, type Drum, type GrooveId } from './grooves';

export const GENERATED_DRUMS_NAME = 'Drums (generated)';

const DURATION_BY_TICKS: Record<number, string> = {
  1920: ':2',
  960: ':4',
  480: ':8',
  240: ':16',
  120: ':32',
};

function stepToken(drums: Drum[]): string {
  if (drums.length === 0) return 'r';
  if (drums.length === 1) return drums[0]!;
  return `(${drums.join(' ')})`;
}

function barToTex(pattern: BarPattern): string {
  if (pattern.triplet) {
    // Eighth-note triplets: each beat is an eighth with the triplet property.
    return `:8 ${pattern.steps.map((s) => `${stepToken(s)} {tu 3}`).join(' ')}`;
  }
  const duration = DURATION_BY_TICKS[pattern.stepTicks];
  if (!duration) throw new Error(`No alphaTex duration for ${pattern.stepTicks} ticks`);
  return `${duration} ${pattern.steps.map(stepToken).join(' ')}`;
}

/** alphaTex for a drum track that plays `grooveId` over every bar of `score`. */
export function drumTrackTex(score: model.Score, grooveId: GrooveId): string {
  const groove = grooveById(grooveId);
  const bars = score.masterBars.map((mb, i) => {
    const prev = score.masterBars[i - 1];
    const tsChanged =
      !prev ||
      prev.timeSignatureNumerator !== mb.timeSignatureNumerator ||
      prev.timeSignatureDenominator !== mb.timeSignatureDenominator;
    const ts = tsChanged
      ? `\\ts (${mb.timeSignatureNumerator} ${mb.timeSignatureDenominator}) `
      : '';
    const pattern = barPattern(groove, {
      numerator: mb.timeSignatureNumerator,
      denominator: mb.timeSignatureDenominator,
      durationTicks: mb.calculateDuration(true),
      crash: i === 0 || mb.section !== null,
    });
    return ts + barToTex(pattern);
  });
  return [
    `\\track "${GENERATED_DRUMS_NAME}"`,
    '\\staff { score }',
    '\\instrument percussion',
    '\\articulation defaults',
    // Percussion staves use the neutral clef.
    `\\clef neutral ${bars.join(' |\n')}`,
  ].join('\n');
}

/**
 * Builds a drum track for `score` and appends it to the score.
 * Only the new track is finished; the existing tracks are left untouched.
 */
export function attachDrumTrack(
  score: model.Score,
  grooveId: GrooveId,
  settings: Settings = new Settings(),
): model.Track {
  const tex = new importer.AlphaTexImporter();
  tex.logErrors = false;
  tex.initFromString(drumTrackTex(score, grooveId), settings);
  const track = tex.readScore().tracks[0];
  if (!track) throw new Error('Drum track generation produced no track');
  // Move the track over: its bars look up their master bar through
  // track.score, so they now use the song's bars, tempo and sections.
  score.addTrack(track);
  track.finish(settings, new Map());
  return track;
}

/** Removes a track added by attachDrumTrack. */
export function detachTrack(score: model.Score, track: model.Track): void {
  const i = score.tracks.indexOf(track);
  if (i < 0) return;
  score.tracks.splice(i, 1);
  score.tracks.forEach((t, index) => (t.index = index));
}
