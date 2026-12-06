import { describe, expect, it } from 'vitest';
import { formatTime } from './format';

describe('formatTime', () => {
  it('formats m:ss', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(9_999)).toBe('0:09');
    expect(formatTime(65_000)).toBe('1:05');
    expect(formatTime(600_000)).toBe('10:00');
  });

  it('treats negative and invalid values as zero', () => {
    expect(formatTime(-500)).toBe('0:00');
    expect(formatTime(Number.NaN)).toBe('0:00');
  });
});
