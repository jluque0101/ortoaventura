import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';

import { content, getBlockRange, getQuestionPool, levels } from '../src/content';
import levelSchema from '../src/content/level.schema.json';
import type { ChoiceQuestion, Content, Level } from '../src/content/types';
import { validateContent } from '../src/content/validate';
import { renderLevelCatalog } from '../tools/gen-level-catalog.mjs';

const levelsDir = join(__dirname, '../src/content/levels');

describe('level files', () => {
  const validate = new Ajv({ allErrors: true }).compile(levelSchema);

  it.each(readdirSync(levelsDir).map((file) => [file]))('%s matches the schema and its file name', (file) => {
    const level = JSON.parse(readFileSync(join(levelsDir, file), 'utf8'));
    validate(level);
    expect(validate.errors ?? []).toEqual([]);
    expect(file).toMatch(new RegExp(`^${String(level.id).padStart(2, '0')}-[a-z0-9-]+\\.json$`));
  });
});

describe('content', () => {
  it('is consistent', () => {
    expect(validateContent(content)).toEqual([]);
  });

  it('is loaded in id order with derived block ranges', () => {
    expect(levels.map((level) => level.id)).toEqual(levels.map((_, index) => index + 1));
    expect(getBlockRange(1)[0]).toBe(1);
  });

  it('fills in the default prompt', () => {
    for (const question of getQuestionPool(1)) expect(question.prompt).toBeTruthy();
  });
});

describe('validateContent', () => {
  const level = (overrides: Partial<Level>): Level => ({ ...levels[0], ...overrides });
  const withLevel = (changed: Level): Content => ({
    ...content,
    levels: levels.map((l) => (l.id === changed.id ? changed : l)),
  });
  const choice = levels[0].questions.find((q): q is ChoiceQuestion => q.type === 'choice')!;

  it('reports an answer that is not among the options', () => {
    const broken = level({
      questions: [{ ...choice, answer: 'no existe' }, ...levels[0].questions.slice(1)],
    });
    expect(validateContent(withLevel(broken)).join('\n')).toContain('is not among the options');
  });

  it('reports an error word that appears twice', () => {
    const question = {
      type: 'error' as const,
      prompt: 'Pulsa la palabra mal escrita:',
      sentence: 'Mira allí, hay encima de la mesa hay una carta.',
      errorWord: 'hay',
      explanation: '...',
    };
    const broken = level({ questions: [question, ...levels[0].questions.slice(1)] });
    expect(validateContent(withLevel(broken)).join('\n')).toContain('must match exactly one word');
  });

  it('reports a level with too few questions', () => {
    const broken = level({ questions: levels[0].questions.slice(0, 5) });
    expect(validateContent(withLevel(broken)).join('\n')).toContain('needs at least 20');
  });

  it('reports a duplicated id', () => {
    const duplicated: Content = { ...content, levels: [...levels, levels[0]] };
    expect(validateContent(duplicated).join('\n')).toContain('used by more than one file');
  });
});

describe('database level catalog', () => {
  it('matches the level files (run `npm run db:levels` and create a migration if this fails)', () => {
    const file = readFileSync(join(__dirname, '../supabase/schemas/02_level_catalog.sql'), 'utf8');
    expect(file).toBe(renderLevelCatalog());
  });
});
