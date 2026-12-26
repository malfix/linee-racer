import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { carFiles } from './carPlugin';

/**
 * The generator scripts (tools/*.gen.test.ts): they run on vitest to share
 * the game's modules, but are not part of the test suite. Each one does its
 * work only when its environment variable is set (see package.json):
 *
 *   npx vitest run --config tools/vitest.gen.config.ts tools/<name>.gen.test.ts
 */
export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  plugins: [carFiles()],
  test: {
    include: ['tools/**/*.gen.test.ts'],
    testTimeout: 30_000,
  },
});
