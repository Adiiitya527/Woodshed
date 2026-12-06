import { readFileSync } from 'node:fs';
import { LogLevel, Settings } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { isAlphaTexFileName, parseScore, ScoreLoadError } from './fileLoad';

const quiet = new Settings();
quiet.core.logLevel = LogLevel.None;

const text = (s: string) => new TextEncoder().encode(s);
// The GP3-5 importer runs first and reads a length-prefixed string; very short
// inputs make it fail before alphaTex is tried, so pad test input with a comment.
const pad = `// ${'x'.repeat(400)}\n`;

describe('parseScore', () => {
  it('parses the bundled sample', () => {
    const bytes = readFileSync(
      new URL('../../public/samples/woodshed-etude.atex', import.meta.url),
    );
    const score = parseScore(new Uint8Array(bytes), quiet);
    expect(score.title).toBe('Woodshed Etude No. 1');
  });

  it('rejects an empty file', () => {
    expect(() => parseScore(new Uint8Array(0), quiet)).toThrow('The file is empty.');
  });

  it('reports unrecognised formats', () => {
    expect(() => parseScore(text('Lorem ipsum dolor sit amet. '.repeat(50)), quiet)).toThrow(
      /isn't recognised/,
    );
  });

  it('reports alphaTex semantic errors with a line number', () => {
    const bad = `${pad}\\title "x"\n:4 0.9 0.3 0.3 0.3 |`;
    expect(() => parseScore(text(bad), quiet)).toThrow(
      /alphaTex error on line 3: Note string is out of range/,
    );
  });

  it('reports alphaTex syntax errors with a line number for .atex files', () => {
    const bad = `\\title "x"\n:4 0.3{h 0.3 0.3 0.3 |`;
    expect(() => parseScore(text(bad), quiet, 'riff.atex')).toThrow(/alphaTex error on line \d+/);
  });

  it('accepts alphaTex extensions case-insensitively', () => {
    expect(isAlphaTexFileName('Riff.ATEX')).toBe(true);
    expect(isAlphaTexFileName('song.gp5')).toBe(false);
  });

  it('rejects bytes that parse into a score with no notes', () => {
    const garbage = Uint8Array.from({ length: 2000 }, (_, i) => (i * 37) % 256);
    expect(() => parseScore(garbage, quiet)).toThrow(/contains no notes/);
  });

  it('throws ScoreLoadError for short garbage', () => {
    expect(() => parseScore(new Uint8Array([1, 2, 3, 4]), quiet)).toThrow(ScoreLoadError);
  });
});
