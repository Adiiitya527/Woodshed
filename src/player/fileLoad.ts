import { importer, Settings, type model } from '@coderline/alphatab';

/** Extensions offered in the file picker. alphaTab detects the format from the content, not the name. */
export const SUPPORTED_EXTENSIONS = [
  '.gp',
  '.gp3',
  '.gp4',
  '.gp5',
  '.gpx',
  '.xml',
  '.musicxml',
  '.mxl',
  '.capx',
  '.atex',
  '.alphatex',
] as const;

const FORMATS_HINT =
  'Supported: Guitar Pro (.gp, .gp3, .gp4, .gp5, .gpx), MusicXML (.xml, .musicxml, .mxl), Capella (.capx) and alphaTex.';

/** A load failure with a message that can be shown to the user as-is. */
export class ScoreLoadError extends Error {
  override name = 'ScoreLoadError';
}

const ALPHATEX_EXTENSIONS = ['.atex', '.alphatex'];

export function isAlphaTexFileName(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ALPHATEX_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Parses score bytes with alphaTab's importers. Throws ScoreLoadError with a
 * readable message. Runs synchronously on the calling thread; that is what
 * `api.load(bytes)` does internally too.
 *
 * alphaTex files (by extension) go straight to the alphaTex importer: the
 * generic ScoreLoader reports alphaTex *syntax* errors only as "no compatible
 * importer", which hides the line number.
 */
export function parseScore(
  bytes: Uint8Array,
  settings: Settings = new Settings(),
  fileName = '',
): model.Score {
  if (bytes.length === 0) throw new ScoreLoadError('The file is empty.');
  let score: model.Score;
  try {
    if (isAlphaTexFileName(fileName)) {
      score = parseAlphaTex(new TextDecoder().decode(bytes), settings);
    } else {
      score = importer.ScoreLoader.loadScoreFromBytes(bytes, settings);
    }
  } catch (err) {
    throw new ScoreLoadError(describeImportError(err), { cause: err });
  }
  if (!hasAnyNotes(score)) {
    // Random bytes can occasionally "parse" into an empty score.
    throw new ScoreLoadError(
      'The file was read but contains no notes. It may be corrupt or not a tab file.',
    );
  }
  return score;
}

interface DiagnosticSource {
  lexerDiagnostics?: { items: importer.alphaTex.AlphaTexDiagnostic[] };
  parserDiagnostics?: { items: importer.alphaTex.AlphaTexDiagnostic[] };
  semanticDiagnostics?: { items: importer.alphaTex.AlphaTexDiagnostic[] };
}

function firstDiagnosticMessage(source: DiagnosticSource): string | null {
  const first = [
    ...(source.lexerDiagnostics?.items ?? []),
    ...(source.parserDiagnostics?.items ?? []),
    ...(source.semanticDiagnostics?.items ?? []),
  ][0];
  if (!first) return null;
  const where = first.start ? ` on line ${first.start.line}` : '';
  // Some messages append a multi-line list of signatures; the first line is enough.
  const message = first.message.split('\n')[0]!.replace(/[\s.:]*Signatures:?$/i, '');
  return `alphaTex error${where}: ${truncate(message, 160)}`;
}

function parseAlphaTex(text: string, settings: Settings): model.Score {
  const tex = new importer.AlphaTexImporter();
  tex.logErrors = false;
  tex.initFromString(text, settings);
  try {
    return tex.readScore();
  } catch (err) {
    // On syntax errors the importer throws UnsupportedFormatError ("this isn't
    // alphaTex") but keeps the lexer/parser diagnostics on the instance.
    const message = firstDiagnosticMessage(tex);
    throw message ? new ScoreLoadError(message, { cause: err }) : err;
  }
}

export function describeImportError(err: unknown): string {
  if (err instanceof ScoreLoadError) return err.message;
  if (err instanceof importer.AlphaTexErrorWithDiagnostics) {
    return firstDiagnosticMessage(err) ?? 'The alphaTex file has errors.';
  }
  if (err instanceof importer.UnsupportedFormatError) {
    return `This file format isn't recognised. ${FORMATS_HINT}`;
  }
  const detail = err instanceof Error && err.message ? ` (${truncate(err.message, 120)})` : '';
  return `Couldn't read this file. It may be corrupt, truncated or not a tab file${detail}.`;
}

function hasAnyNotes(score: model.Score): boolean {
  return score.tracks.some((track) =>
    track.staves.some((staff) =>
      staff.bars.some((bar) =>
        bar.voices.some((voice) => voice.beats.some((beat) => beat.notes.length > 0)),
      ),
    ),
  );
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
