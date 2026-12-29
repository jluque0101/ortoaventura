// The content as the game uses it: numbered titles, block ranges and level counts,
// all derived from the files in src/content.
import { blocks, courses, getBlockRange, levels } from '../content';
import type { LevelRule } from '../content';

export interface LevelInfo {
  id: number;
  block: number;
  /** Title with its number, e.g. "8. Uso de b y v". */
  title: string;
  isBoss: boolean;
}

export const COURSES = courses;
export const DEFAULT_COURSE = courses.includes('1º ESO') ? '1º ESO' : courses[0];

export const BLOCKS = blocks.map((block) => ({ ...block, range: getBlockRange(block.id) }));

export const LEVELS: LevelInfo[] = levels.map((level) => ({
  id: level.id,
  block: level.block,
  title: `${level.id}. ${level.title}`,
  isBoss: level.boss,
}));

export const RULES_BY_LEVEL: Record<number, LevelRule> = Object.fromEntries(
  levels.map((level) => [level.id, level.rule]),
);

export const FIRST_LEVEL_ID = LEVELS[0].id;
export const LAST_LEVEL_ID = LEVELS[LEVELS.length - 1].id;
/** Value of `currentLevel` once every level is beaten. */
export const FINISHED_LEVEL_ID = LAST_LEVEL_ID + 1;
export const LEVEL_COUNT = LEVELS.length;

export function getLevelInfo(levelId: number): LevelInfo {
  return LEVELS.find((level) => level.id === levelId) ?? LEVELS[0];
}
