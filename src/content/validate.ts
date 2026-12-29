import type { Content, Level } from './types';

/** Questions shown on a normal level. A level needs at least this many of its own. */
export const QUESTIONS_PER_LEVEL = 20;
/** Questions shown on a boss level, drawn from the other levels of its block. */
export const QUESTIONS_PER_BOSS = 25;

/**
 * Checks the rules a JSON schema cannot express: references between files and
 * the consistency of each question. Returns one message per problem; empty means valid.
 */
export function validateContent({ courses, blocks, levels }: Content): string[] {
  const errors: string[] = [];

  if (courses.length === 0) errors.push('courses.json is empty');
  if (new Set(courses).size !== courses.length) errors.push('courses.json has duplicates');

  const blockIds = blocks.map((block) => block.id);
  if (new Set(blockIds).size !== blockIds.length) errors.push('blocks.json has duplicate ids');

  const seenIds = new Set<number>();
  for (const level of levels) {
    if (seenIds.has(level.id)) errors.push(`level ${level.id}: id is used by more than one file`);
    seenIds.add(level.id);
    if (!blockIds.includes(level.block))
      errors.push(`level ${level.id}: block ${level.block} is not in blocks.json`);
    errors.push(...validateLevel(level).map((message) => `level ${level.id}: ${message}`));
  }

  for (const block of blocks) {
    const inBlock = levels.filter((level) => level.block === block.id).sort((a, b) => a.id - b.id);
    if (inBlock.length === 0) {
      errors.push(`block ${block.id}: has no levels`);
      continue;
    }
    const first = inBlock[0].id;
    const last = inBlock[inBlock.length - 1];
    if (last.id - first + 1 !== inBlock.length) {
      errors.push(`block ${block.id}: level ids must be consecutive (${first} to ${last.id})`);
    }
    const bosses = inBlock.filter((level) => level.boss);
    if (bosses.length !== 1 || !last.boss) {
      errors.push(`block ${block.id}: must have exactly one boss level and it must have the highest id`);
    }
    const pool = inBlock.reduce((total, level) => total + level.questions.length, 0);
    if (pool < QUESTIONS_PER_BOSS) {
      errors.push(
        `block ${block.id}: only ${pool} questions for its boss level, needs ${QUESTIONS_PER_BOSS}`,
      );
    }
  }

  return errors;
}

function validateLevel(level: Level): string[] {
  const errors: string[] = [];

  if (level.boss) {
    if (level.questions.length > 0) errors.push('a boss level must not have its own questions');
    return errors;
  }

  if (level.questions.length < QUESTIONS_PER_LEVEL) {
    errors.push(`has ${level.questions.length} questions, needs at least ${QUESTIONS_PER_LEVEL}`);
  }

  level.questions.forEach((question, index) => {
    const where = `question ${index + 1}`;
    if (question.type === 'error') {
      const matches = question.sentence
        .split(' ')
        .filter((word) => word.trim() === question.errorWord.trim());
      if (matches.length !== 1) {
        errors.push(
          `${where}: errorWord "${question.errorWord}" must match exactly one word of the sentence, found ${matches.length}`,
        );
      }
      return;
    }
    if (!question.options.includes(question.answer)) {
      errors.push(`${where}: answer "${question.answer}" is not among the options`);
    }
    if (new Set(question.options).size !== question.options.length) {
      errors.push(`${where}: options are repeated`);
    }
    if (question.type === 'fill' && !question.prompt?.includes('___')) {
      errors.push(`${where}: a fill question needs a gap (___) in its prompt`);
    }
  });

  return errors;
}
