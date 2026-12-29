import { describe, expect, it } from 'vitest';

import { calculateLevelScore } from '../../src/domain/scoring';

describe('calculateLevelScore', () => {
  it.each([
    [3, false, 1300],
    [2, false, 1100],
    [1, false, 1000],
    [3, true, 1800],
    [2, true, 1600],
    [1, true, 1500],
  ])('%i lives left, boss=%s gives %i', (livesLeft, isBoss, expected) => {
    expect(calculateLevelScore(livesLeft, isBoss)).toBe(expected);
  });
});
