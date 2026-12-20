import { CARS, type CarEntry } from './cars';
import { carRecord } from './carData';

/**
 * The garage: every car in order of pace, slowest first. The first
 * FREE_CARS are open from the start; each further car unlocks when a valid
 * lap has been completed, on any track, with the car before it.
 */

/** cars open from the start */
export const FREE_CARS = 10;

/** pace of a car: AI flying laps on Monaco + Monza (s), lower = faster */
function paceOf(c: CarEntry): number {
  const laps = carRecord(c).laps;
  const m = laps.monaco?.lap, z = laps.monza?.lap;
  return m != null && z != null ? m + z : Infinity; // no lap data: counted among the slowest
}

/** all cars, slowest first */
export const GARAGE: CarEntry[] = [...CARS].sort((a, b) => paceOf(b) - paceOf(a) || a.name.localeCompare(b.name));

const KEY = 'linee-racer:completate';
const STATS_PREFIX = 'linee-racer:stats:';

function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/**
 * Cars with at least one valid lap. Saved explicitly from now on; laps made
 * before the garage existed are found in the per-track statistics, whose keys
 * read "<track>@<car>" or "<track>@<car>#<driver>".
 */
export function completedCars(): Set<string> {
  const out = new Set<string>();
  const ls = storage();
  if (!ls) return out;
  try {
    const saved = JSON.parse(ls.getItem(KEY) ?? '[]');
    if (Array.isArray(saved)) for (const id of saved) if (typeof id === 'string') out.add(id);
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (!k?.startsWith(STATS_PREFIX)) continue;
      const car = /@([^#]+)/.exec(k.slice(STATS_PREFIX.length))?.[1];
      if (!car || out.has(car)) continue;
      const laps = Number(JSON.parse(ls.getItem(k) ?? '{}')?.laps ?? 0);
      if (laps > 0) out.add(car);
    }
  } catch {
    /* unreadable storage: only what was parsed so far */
  }
  return out;
}

/** how many cars of the garage are open, from the first one */
export function unlockedCount(done = completedCars()): number {
  let n = Math.min(FREE_CARS, GARAGE.length);
  while (n < GARAGE.length && done.has(GARAGE[n - 1].id)) n++;
  return n;
}

export function isUnlocked(carId: string, done = completedCars()): boolean {
  const i = GARAGE.findIndex((c) => c.id === carId);
  return i >= 0 && i < unlockedCount(done);
}

/**
 * Record a valid lap with a car. Returns the car this unlocks, if any
 * (the next one in the garage, when it was still locked).
 */
export function markCompleted(carId: string): CarEntry | null {
  const done = completedCars();
  if (done.has(carId)) return null;
  const before = unlockedCount(done);
  done.add(carId);
  const ls = storage();
  try {
    const saved = JSON.parse(ls?.getItem(KEY) ?? '[]');
    const list = Array.isArray(saved) ? saved : [];
    if (!list.includes(carId)) list.push(carId);
    ls?.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage disabled: progress lasts for this session */
  }
  const after = unlockedCount(done);
  return after > before ? GARAGE[after - 1] : null;
}
