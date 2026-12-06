import { describe, expect, it } from 'vitest';
import { clampSpeed, formatSpeed } from './speed';

describe('clampSpeed', () => {
  it('keeps in-range values', () => {
    expect(clampSpeed(1)).toBe(1);
    expect(clampSpeed(0.75)).toBe(0.75);
  });

  it('clamps to 25%..150%', () => {
    expect(clampSpeed(0.1)).toBe(0.25);
    expect(clampSpeed(0)).toBe(0.25);
    expect(clampSpeed(-3)).toBe(0.25);
    expect(clampSpeed(2)).toBe(1.5);
  });

  it('snaps to 5% steps without float noise', () => {
    expect(clampSpeed(0.62)).toBe(0.6);
    expect(clampSpeed(0.63)).toBe(0.65);
    expect(clampSpeed(0.15 + 0.15)).toBe(0.3);
  });

  it('falls back to 100% for invalid input', () => {
    expect(clampSpeed(Number.NaN)).toBe(1);
    expect(clampSpeed(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe('formatSpeed', () => {
  it('shows a whole percentage', () => {
    expect(formatSpeed(0.75)).toBe('75%');
    expect(formatSpeed(1.5)).toBe('150%');
  });
});
