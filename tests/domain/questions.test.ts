import { describe, expect, it } from 'vitest';

import { getQuestionPool } from '../../src/content';
import { BLOCKS, LEVELS } from '../../src/domain/catalog';
import { buildLevelQuestions, isCorrectAnswer, splitSentence } from '../../src/domain/questions';

describe('buildLevelQuestions', () => {
  it.each(LEVELS.filter((level) => !level.isBoss))('level $id has 20 of its own questions', ({ id }) => {
    const questions = buildLevelQuestions(id);
    expect(questions).toHaveLength(20);
    expect(new Set(questions.map((q) => q.uid)).size).toBe(20);
  });

  it.each(LEVELS.filter((level) => level.isBoss))(
    'boss level $id draws 25 from its block',
    ({ id, block }) => {
      const questions = buildLevelQuestions(id);
      const titlesInBlock = LEVELS.filter((level) => level.block === block && !level.isBoss).map(
        (l) => l.title,
      );
      expect(questions).toHaveLength(25);
      for (const question of questions) expect(titlesInBlock).toContain(question.topicTag);
    },
  );

  it('picks the same questions in the same order every time', () => {
    const prompts = (levelId: number) => buildLevelQuestions(levelId).map((q) => q.explanation);
    expect(prompts(8)).toEqual(prompts(8));
    expect(prompts(BLOCKS[1].range[1])).toEqual(prompts(BLOCKS[1].range[1]));
  });

  it('shuffles options without losing the answer', () => {
    for (const question of buildLevelQuestions(1, () => 0)) {
      if (question.type !== 'error') expect(question.options).toContain(question.answer);
    }
  });
});

describe('isCorrectAnswer', () => {
  it('accepts exactly the right option or word', () => {
    for (const question of getQuestionPool(1)) {
      if (question.type === 'error') {
        expect(isCorrectAnswer(question, question.errorWord)).toBe(true);
        const other = splitSentence(question.sentence).find((word) => word !== question.errorWord)!;
        expect(isCorrectAnswer(question, other)).toBe(false);
      } else {
        expect(isCorrectAnswer(question, question.answer)).toBe(true);
        expect(
          isCorrectAnswer(
            question,
            question.options.find((o) => o !== question.answer)!,
          ),
        ).toBe(false);
      }
    }
  });
});
