import { getQuestionPool } from '../content';
import type { Question } from '../content';
import { QUESTIONS_PER_BOSS, QUESTIONS_PER_LEVEL } from '../content/validate';
import { BLOCKS, getLevelInfo } from './catalog';

/** A question as shown during a level. */
export type PlayQuestion = Question & {
  uid: string;
  /** Title of the level the question comes from (differs from the level played on a boss level). */
  topicTag: string;
};

/** The words of an `error` question's sentence, as the player can click them. */
export function splitSentence(sentence: string): string[] {
  return sentence.split(' ');
}

export function isCorrectAnswer(question: Question, choice: string): boolean {
  return question.type === 'error' ? choice.trim() === question.errorWord.trim() : choice === question.answer;
}

/**
 * The questions for one playthrough of a level. Which questions and in which order is fixed
 * per level; only the order of the options is shuffled. A boss level draws from the other
 * levels of its block.
 */
export function buildLevelQuestions(levelId: number, random: () => number = Math.random): PlayQuestion[] {
  const level = getLevelInfo(levelId);
  const block = BLOCKS.find((b) => b.id === level.block) ?? BLOCKS[0];
  const targetCount = level.isBoss ? QUESTIONS_PER_BOSS : QUESTIONS_PER_LEVEL;

  const pool: { question: Question; topicTag: string; orderKey: number }[] = [];
  if (level.isBoss) {
    for (let id = block.range[0]; id < levelId; id++) {
      const topicTag = getLevelInfo(id).title;
      getQuestionPool(id).forEach((question, index) => {
        pool.push({ question, topicTag, orderKey: (index * 31 + id * 17) % 997 });
      });
    }
  } else {
    getQuestionPool(levelId).forEach((question, index) => {
      pool.push({ question, topicTag: level.title, orderKey: (index * 13 + levelId * 7) % 101 });
    });
  }
  pool.sort((a, b) => a.orderKey - b.orderKey);

  return pool.slice(0, targetCount).map(({ question, topicTag }, index) => {
    if (question.type === 'error') {
      return { ...question, topicTag, uid: `${levelId}-${index}-${question.errorWord}` };
    }
    return {
      ...question,
      topicTag,
      uid: `${levelId}-${index}-${question.answer}`,
      options: shuffle(question.options, random),
    };
  });
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let j = result.length - 1; j > 0; j--) {
    const k = Math.floor(random() * (j + 1));
    [result[j], result[k]] = [result[k], result[j]];
  }
  return result;
}
