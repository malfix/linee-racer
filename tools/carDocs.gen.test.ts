// Rewrites the table of every car in docs/AUTO.md from the game's data.
// Run: npm run cars:docs   (GEN_DOCS=1 npx vitest run --config tools/vitest.gen.config.ts tools/carDocs.gen.test.ts)
import { it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { withCarsSection } from './carDocs';

it.runIf(process.env.GEN_DOCS)('writes the cars of docs/AUTO.md', () => {
  const path = 'docs/AUTO.md';
  writeFileSync(path, withCarsSection(readFileSync(path, 'utf8')));
});
