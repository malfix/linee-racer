import { recordStorageKey } from './storage/keys';
import { loadItem, saveItem } from './storage/store';

/** Driving statistics per track, saved in the browser. */
export interface DrivingStats {
  laps: number;
  /** km driven */
  distanceKm: number;
  /** minutes driven */
  minutes: number;
  /** km/h */
  topSpeed: number;
  /** seconds, null if no clean lap yet */
  bestLap: number | null;
  /** wall hits over 3 m/s */
  wallHits: number;
  /** races against the AI taken to the flag */
  races: number;
  /** of those, won */
  wins: number;
  /** best finishing position (1 = first), null if no race finished yet */
  bestFinish: number | null;
}

const EMPTY: DrivingStats = { laps: 0, distanceKm: 0, minutes: 0, topSpeed: 0, bestLap: null, wallHits: 0, races: 0, wins: 0, bestFinish: null };
const key = (track: string) => recordStorageKey('stats', track);

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const positive = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

/** a saved entry with every field of the right kind (damaged or older saves included) */
export function parseStats(json: string | null): DrivingStats {
  try {
    const o: unknown = json ? JSON.parse(json) : null;
    if (!o || typeof o !== 'object') return { ...EMPTY };
    const s = o as Record<string, unknown>;
    return {
      laps: count(s.laps), distanceKm: count(s.distanceKm), minutes: count(s.minutes), topSpeed: count(s.topSpeed),
      bestLap: positive(s.bestLap), wallHits: count(s.wallHits), races: count(s.races), wins: count(s.wins),
      bestFinish: positive(s.bestFinish),
    };
  } catch {
    return { ...EMPTY };
  }
}

/**
 * The driving done under two record keys as one (the records of a driver
 * start again when its bonus changes, see cars.ts; the kilometres do not).
 * The best lap is `now`'s alone: the old one is no longer the target.
 */
export function withOlderDriving(now: DrivingStats, old: DrivingStats): DrivingStats {
  return {
    laps: now.laps + old.laps,
    distanceKm: now.distanceKm + old.distanceKm,
    minutes: now.minutes + old.minutes,
    topSpeed: Math.max(now.topSpeed, old.topSpeed),
    bestLap: now.bestLap,
    wallHits: now.wallHits + old.wallHits,
    races: now.races + old.races,
    wins: now.wins + old.wins,
    bestFinish: now.bestFinish === null ? old.bestFinish : old.bestFinish === null ? now.bestFinish : Math.min(now.bestFinish, old.bestFinish),
  };
}

export function loadStats(track: string): DrivingStats {
  return parseStats(loadItem(key(track)));
}

/** the result of a finished race (position 1 = first) */
export function recordRace(st: DrivingStats, position: number): void {
  st.races++;
  if (position === 1) st.wins++;
  if (st.bestFinish === null || position < st.bestFinish) st.bestFinish = position;
}

/** false when the entry could not be stored (storage full or disabled) */
export function saveStats(track: string, st: DrivingStats): boolean {
  return saveItem(key(track), JSON.stringify(st));
}
