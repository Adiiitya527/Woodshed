import { describe, expect, it } from 'vitest';
import { DRUM_PADS, padForKey } from './drumPads';

const key = (
  code: string,
  mods: Partial<{ ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {},
) => ({
  code,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
});

describe('padForKey', () => {
  it('maps home-row keys to pads', () => {
    expect(padForKey(key('KeyA'))?.voice).toBe('kick');
    expect(padForKey(key('KeyS'))?.voice).toBe('snare');
    expect(padForKey(key('Semicolon'))?.voice).toBe('crash');
  });

  it('ignores other keys and shortcuts', () => {
    expect(padForKey(key('KeyQ'))).toBeNull();
    expect(padForKey(key('Space'))).toBeNull();
    expect(padForKey(key('KeyS', { ctrlKey: true }))).toBeNull();
    expect(padForKey(key('KeyA', { metaKey: true }))).toBeNull();
  });
});

describe('DRUM_PADS', () => {
  it('has eight pads with distinct keys and voices', () => {
    expect(DRUM_PADS).toHaveLength(8);
    expect(new Set(DRUM_PADS.map((p) => p.code)).size).toBe(8);
    expect(new Set(DRUM_PADS.map((p) => p.voice)).size).toBe(8);
  });
});
