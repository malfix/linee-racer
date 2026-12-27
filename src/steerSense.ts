/**
 * SENSIBILITÀ STERZO: how far the thumb goes, or the phone turns, for the same
 * steering (the travel itself is in src/touchSteer.ts). A choice of the
 * player's, in the pause menu and in the settings. Apart from the rest of the
 * steering so that the menu does not carry the physics of a car for a word.
 */
import { KEYS } from './storage/keys';
import { loadItem, putItem, type Store } from './storage/store';

export type SteerSense = 'bassa' | 'media' | 'alta';
const SENSES: readonly SteerSense[] = ['bassa', 'media', 'alta'];

/** the saved choice; anything else (never chosen, a damaged value) is MEDIA */
export function loadSense(store?: Store | null): SteerSense {
  const saved = loadItem(KEYS.touchSense, store);
  return SENSES.find((s) => s === saved) ?? 'media';
}

export function saveSense(s: SteerSense, store?: Store | null): void {
  putItem(KEYS.touchSense, s, store);
}

export function nextSense(s: SteerSense, by = 1): SteerSense {
  return SENSES[(SENSES.indexOf(s) + by + SENSES.length) % SENSES.length];
}
