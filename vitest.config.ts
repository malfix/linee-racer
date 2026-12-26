import { configDefaults, defineConfig } from 'vitest/config';
import { carFiles } from './tools/carPlugin';

/**
 * The test suite: only tests/. Without this, vitest collects every *.test.ts
 * under the checkout (the generators in tools/, scratch files and the copies
 * of the suite that tools keep in hidden folders of the checkout).
 * The generators have their own configuration: tools/vitest.gen.config.ts.
 */
export default defineConfig({
  // the index of the cars (virtual:cars)
  plugins: [carFiles()],
  test: {
    include: ['tests/**/*.test.ts'],
    // the English texts, which the game loads on demand: there before any test asks for a translation
    setupFiles: ['tests/helpers/english.ts'],
    exclude: [...configDefaults.exclude, '.claude/**', 'dist/**'],
    // simulation tests are CPU-heavy: the default 5 s fails them on a busy machine
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // generated data, not logic
      exclude: ['src/track/circuits/**', 'src/data/**'],
      reporter: ['text-summary', 'html'],
      reportsDirectory: 'node_modules/.coverage',
    },
  },
});
