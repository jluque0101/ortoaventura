export const MAX_LIVES = 3;

const BASE_SCORE = 1000;
const BOSS_BASE_SCORE = 1500;
const ALL_LIVES_BONUS = 300;
const ONE_LIFE_LOST_BONUS = 100;

/** Points for completing a level with the given lives left. */
export function calculateLevelScore(livesLeft: number, isBoss: boolean): number {
  const base = isBoss ? BOSS_BASE_SCORE : BASE_SCORE;
  if (livesLeft >= MAX_LIVES) return base + ALL_LIVES_BONUS;
  if (livesLeft === MAX_LIVES - 1) return base + ONE_LIFE_LOST_BONUS;
  return base;
}
