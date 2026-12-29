// Writes supabase/schemas/02_level_catalog.sql from the level files, so the database
// knows which levels exist and which are boss levels. Run with `npm run db:levels`
// after adding or removing a level; a test fails if the file is out of date.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const levelsDir = join(root, 'src/content/levels');
const target = join(root, 'supabase/schemas/02_level_catalog.sql');

export function renderLevelCatalog() {
  const levels = readdirSync(levelsDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(join(levelsDir, file), 'utf8')))
    .sort((a, b) => a.id - b.id);
  const rows = levels.map((level) => `    (${level.id}, ${level.boss})`).join(',\n');
  return `-- Generated from src/content/levels by \`npm run db:levels\`. Do not edit by hand.
create function private.level_catalog()
returns table (id integer, is_boss boolean)
language sql
immutable
set search_path = ''
as $$
  values
${rows}
$$;
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(target, renderLevelCatalog());
  console.log(`Wrote ${target}`);
}
