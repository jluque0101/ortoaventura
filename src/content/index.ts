import blocksJson from './blocks.json';
import coursesJson from './courses.json';
import type { Block, Content, Level, Question } from './types';

export type * from './types';

/** Prompt used for a `choice` question that does not set its own. */
export const DEFAULT_CHOICE_PROMPT = 'Elige la opción escrita correctamente según la norma de la RAE:';

const levelFiles = import.meta.glob<Level>('./levels/*.json', { eager: true, import: 'default' });

export const courses: string[] = coursesJson;
export const blocks: Block[] = blocksJson;
export const levels: Level[] = Object.values(levelFiles)
  .map(({ id, block, title, boss, rule, questions }) => ({ id, block, title, boss, rule, questions }))
  .sort((a, b) => a.id - b.id);

export const content: Content = { courses, blocks, levels };

const levelsById = new Map(levels.map((level) => [level.id, level]));

export function getLevel(levelId: number): Level | undefined {
  return levelsById.get(levelId);
}

/** The level's own questions, with the default prompt filled in. Empty for a boss level. */
export function getQuestionPool(levelId: number): Question[] {
  const level = levelsById.get(levelId);
  if (!level) return [];
  return level.questions.map((q) =>
    q.type === 'error' ? q : { ...q, prompt: q.prompt ?? DEFAULT_CHOICE_PROMPT },
  );
}

/** First and last level id of a block, derived from the level files. */
export function getBlockRange(blockId: number): [number, number] {
  const ids = levels.filter((level) => level.block === blockId).map((level) => level.id);
  return [Math.min(...ids), Math.max(...ids)];
}
