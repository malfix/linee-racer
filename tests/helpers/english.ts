import { loadEnglish } from '../../src/i18n';

/**
 * The English texts are a chunk the game downloads only when it is shown in
 * English (src/i18n/index.ts). The tests read translations as they go, so the
 * suite has them from the start (vitest: setupFiles).
 */
await loadEnglish();
