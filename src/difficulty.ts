/**
 * The difficulty levels by name. On its own, away from the opponents that
 * drive them (src/opponents.ts), so that the menu can list the levels without
 * loading the physics.
 */
export type Difficulty = 'facile' | 'medio' | 'difficile' | 'esperto';

/** the levels, from the easiest */
export const DIFFICULTIES: readonly Difficulty[] = ['facile', 'medio', 'difficile', 'esperto'];
