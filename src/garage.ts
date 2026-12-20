import { CARS, type CarEntry } from './cars';
import { carRecord } from './carData';

/**
 * The garage: every car in order of pace, slowest first. Unlocks are per
 * track: on each track the first FREE_CARS are open from the start, and each
 * further car unlocks when a valid lap of that track has been completed with
 * the car before it. A lap at Monaco opens nothing at Monza.
 */

/** cars open from the start, on every track */
export const FREE_CARS = 10;

/** pace of a car: AI flying laps on Monaco + Monza (s), lower = faster */
function paceOf(c: CarEntry): number {
  const laps = carRecord(c).laps;
  const m = laps.monaco?.lap, z = laps.monza?.lap;
  return m != null && z != null ? m + z : Infinity; // no lap data: counted among the slowest
}

/** all cars, slowest first */
export const GARAGE: CarEntry[] = [...CARS].sort((a, b) => paceOf(b) - paceOf(a) || a.name.localeCompare(b.name));

/** { track: [car ids with a valid lap there] } */
const KEY = 'linee-racer:completate-pista';
const STATS_PREFIX = 'linee-racer:stats:';

function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

function loadSaved(ls: Storage): Record<string, string[]> {
  try {
    const v = JSON.parse(ls.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/**
 * Split a statistics key "<track>", "<track>@<car>" or "<track>@<car>#<driver>"
 * (the formats of legacyRecordKey / recordKey) into track and car.
 */
export function parseStatsKey(storageKey: string): { track: string; car: string | null } | null {
  if (!storageKey.startsWith(STATS_PREFIX)) return null;
  const m = /^([^@#]+)(?:@([^#]+))?(?:#.*)?$/.exec(storageKey.slice(STATS_PREFIX.length));
  return m ? { track: m[1], car: m[2] ?? null } : null;
}

/** each statistics entry saved for a track, with its car */
function statsOf(track: string): { car: string | null; s: Record<string, unknown> }[] {
  const out: { car: string | null; s: Record<string, unknown> }[] = [];
  const ls = storage();
  if (!ls) return out;
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    const p = k ? parseStatsKey(k) : null;
    if (!p || p.track !== track) continue;
    try {
      const s = JSON.parse(ls.getItem(k!) ?? '{}');
      if (s && typeof s === 'object') out.push({ car: p.car, s });
    } catch {
      /* unreadable entry */
    }
  }
  return out;
}

/**
 * Cars with at least one valid lap on a track. Saved explicitly from now on;
 * laps made before are found in the per-track statistics.
 */
export function completedCars(track: string): Set<string> {
  const out = new Set<string>();
  const ls = storage();
  if (!ls) return out;
  for (const id of loadSaved(ls)[track] ?? []) if (typeof id === 'string') out.add(id);
  for (const { car, s } of statsOf(track)) if (car && Number(s.laps) > 0) out.add(car);
  return out;
}

/** how many cars of the garage are open on a track, from the first one */
export function unlockedCount(track: string, done = completedCars(track)): number {
  let n = Math.min(FREE_CARS, GARAGE.length);
  while (n < GARAGE.length && done.has(GARAGE[n - 1].id)) n++;
  return n;
}

export function isUnlocked(track: string, carId: string, done = completedCars(track)): boolean {
  const i = GARAGE.findIndex((c) => c.id === carId);
  return i >= 0 && i < unlockedCount(track, done);
}

/**
 * Record a valid lap of a track with a car. Returns the car this unlocks on
 * that track, if any (the next one in the garage, when it was still locked).
 */
export function markCompleted(track: string, carId: string): CarEntry | null {
  const done = completedCars(track);
  if (done.has(carId)) return null;
  const before = unlockedCount(track, done);
  done.add(carId);
  const ls = storage();
  if (ls) {
    try {
      const saved = loadSaved(ls);
      const list = Array.isArray(saved[track]) ? saved[track] : [];
      if (!list.includes(carId)) list.push(carId);
      saved[track] = list;
      ls.setItem(KEY, JSON.stringify(saved));
    } catch {
      /* storage disabled: progress lasts for this session */
    }
  }
  const after = unlockedCount(track, done);
  return after > before ? GARAGE[after - 1] : null;
}

/** everything driven on a track, all cars and drivers together */
export interface TrackTotals {
  laps: number;
  distanceKm: number;
  minutes: number;
  /** best clean lap (s) and the car it was made with */
  best: { lap: number; carId: string | null } | null;
}

export function trackTotals(track: string): TrackTotals {
  const t: TrackTotals = { laps: 0, distanceKm: 0, minutes: 0, best: null };
  for (const { car, s } of statsOf(track)) {
    t.laps += Number(s.laps) || 0;
    t.distanceKm += Number(s.distanceKm) || 0;
    t.minutes += Number(s.minutes) || 0;
    const b = s.bestLap;
    if (typeof b === 'number' && b > 0 && (!t.best || b < t.best.lap)) t.best = { lap: b, carId: car };
  }
  return t;
}
