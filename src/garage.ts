import { CARS, type CarEntry } from './cars';
import { carRecord } from './carData';

/**
 * The garage: every car in order of pace, slowest first. Unlocks are per
 * track: on each track the first FREE_CARS are open from the start, and each
 * further car unlocks when a valid lap of that track has been completed with
 * the car before it. A lap at Monaco opens nothing at Monza.
 *
 * The order comes from simulated laps, so it moves whenever the physics, the
 * AI or a spec sheet changes. An unlocked car is therefore saved by id and
 * stays unlocked wherever the car ends up in a later order: unlocks only grow.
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
/** { track: [car ids unlocked there] }: what was earned, whatever the order is today */
const UNLOCKED_KEY = 'linee-racer:sbloccate-pista';
/** version of the saved data (absent = 0, before unlocks were saved) */
const VERSION_KEY = 'linee-racer:versione';
export const SAVE_VERSION = 1;
const STATS_PREFIX = 'linee-racer:stats:';

/**
 * The garage order of save version 0, when unlocks were not saved but derived
 * from the order: used once, to save what each player had unlocked then.
 */
const ORDER_V0 = [
  'mini-cooper-s', 'mercedes-300sl', 'mercedes-g63-6x6', 'porsche-959-dakar', 'mustang-boss-302', 'jaguar-e-type',
  'shelby-gt500-1967', 'vw-golf-gti-mk1', 'shelby-cobra-427', 'renault-5-turbo-2', 'bmw-m3-e30', 'lancia-stratos',
  'detomaso-pantera', 'lotus-elise-s1', 'lancia-delta-evo', 'lamborghini-miura-sv', 'mazda-rx7-fd', 'honda-nsx',
  'toyota-supra-mk4', 'mitsubishi-evo6-tme', 'subaru-impreza-22b', 'nissan-skyline-r34', 'dodge-viper-gts', 'alpine-a110',
  'ferrari-f40', 'dodge-challenger-redeye', 'mclaren-f1', 'ferrari-250-gto', 'ford-gt40-mk2', 'corvette-c8-z06',
  'camaro-zl1-1le', 'porsche-917k', 'tesla-model-s-plaid', 'bugatti-veyron-ss', 'porsche-911-gt3-rs',
  'lamborghini-aventador-svj', 'pagani-zonda-cinque', 'audi-s1-e2', 'ferrari-laferrari', 'porsche-918',
  'koenigsegg-agera-rs', 'mercedes-amg-one', 'bmw-m1-procar', 'rimac-nevera', 'mercedes-clk-gtr', 'porsche-956',
  'peugeot-905-evo1bis', 'lotus-79', 'mclaren-mp4-4', 'ferrari-f2004',
];

function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/** a saved { track: [car ids] }; anything of another shape (edited or damaged data) is dropped */
function loadIds(ls: Storage, key: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  try {
    const v: unknown = JSON.parse(ls.getItem(key) ?? '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    for (const [track, ids] of Object.entries(v)) {
      if (Array.isArray(ids)) out[track] = ids.filter((id): id is string => typeof id === 'string');
    }
  } catch {
    /* unreadable: as if nothing was saved */
  }
  return out;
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
  for (const id of loadIds(ls, KEY)[track] ?? []) out.add(id);
  for (const { car, s } of statsOf(track)) if (car && Number(s.laps) > 0) out.add(car);
  return out;
}

/** length of the open run at the start of an order: the free cars, then one more per lap with the car before */
function chain(order: readonly string[], done: ReadonlySet<string>, kept: ReadonlySet<string> = new Set()): number {
  let n = Math.min(FREE_CARS, order.length);
  while (n < order.length && (done.has(order[n - 1]) || kept.has(order[n]))) n++;
  return n;
}

const migrated = new WeakSet<Storage>();

/**
 * Bring the saved data to SAVE_VERSION. Runs by itself before the first read
 * of the unlocks; safe to call again. Version 0 → 1: the cars each player had
 * open on each driven track, by the garage order of that version, are saved,
 * so that the order of this and later versions cannot lock them again.
 */
export function migrateSave(ls: Storage | null = storage()): void {
  if (!ls || migrated.has(ls)) return;
  migrated.add(ls);
  try {
    const version = Number(ls.getItem(VERSION_KEY)) || 0;
    if (version >= SAVE_VERSION) return;
    const tracks = new Set(Object.keys(loadIds(ls, KEY)));
    for (let i = 0; i < ls.length; i++) {
      const p = parseStatsKey(ls.key(i) ?? '');
      if (p) tracks.add(p.track);
    }
    const kept = loadIds(ls, UNLOCKED_KEY);
    for (const track of tracks) {
      const done = completedCars(track);
      if (!done.size) continue;
      const open = ORDER_V0.slice(0, chain(ORDER_V0, done));
      kept[track] = [...new Set([...(kept[track] ?? []), ...open])];
    }
    if (Object.keys(kept).length) ls.setItem(UNLOCKED_KEY, JSON.stringify(kept));
    ls.setItem(VERSION_KEY, String(SAVE_VERSION));
  } catch {
    /* storage disabled or full: the unlocks follow the current order, as before */
  }
}

/** ids saved as unlocked on a track */
function keptUnlocked(track: string): Set<string> {
  const ls = storage();
  if (!ls) return new Set();
  migrateSave(ls);
  return new Set(loadIds(ls, UNLOCKED_KEY)[track] ?? []);
}

/**
 * How many cars are open on a track from the first one, without a gap: every
 * car before this index is unlocked. Cars saved as unlocked extend the run.
 * `garage` is the order to use (the current one; another one in the tests).
 */
export function unlockedCount(track: string, done = completedCars(track), garage: readonly CarEntry[] = GARAGE): number {
  return chain(garage.map((c) => c.id), done, keptUnlocked(track));
}

/**
 * Whether a car can be driven on a track: inside the open run, or unlocked
 * before (a car saved as unlocked stays so even if a new car, still locked,
 * now sits before it in the order).
 */
export function isUnlocked(track: string, carId: string, done = completedCars(track), garage: readonly CarEntry[] = GARAGE): boolean {
  return unlockedIds(track, done, garage).has(carId);
}

/** the ids of every car of the garage open on a track */
export function unlockedIds(track: string, done = completedCars(track), garage: readonly CarEntry[] = GARAGE): Set<string> {
  const kept = keptUnlocked(track);
  const order = garage.map((c) => c.id);
  const out = new Set(order.slice(0, chain(order, done, kept)));
  for (const id of order) if (kept.has(id)) out.add(id);
  return out;
}

/**
 * Record a valid lap of a track with a car. Returns the car this unlocks on
 * that track, if any (the next one in the garage, when it was still locked).
 */
export function markCompleted(track: string, carId: string, garage: readonly CarEntry[] = GARAGE): CarEntry | null {
  const done = completedCars(track);
  const before = unlockedIds(track, done, garage);
  const isNew = !done.has(carId);
  done.add(carId);
  const after = unlockedIds(track, done, garage);
  const ls = storage();
  if (ls) {
    try {
      if (isNew) {
        const saved = loadIds(ls, KEY);
        saved[track] = [...new Set([...(saved[track] ?? []), carId])];
        ls.setItem(KEY, JSON.stringify(saved));
      }
      // what is open now stays open: saved by id, also the first time a lap is seen here
      const kept = loadIds(ls, UNLOCKED_KEY);
      const had = new Set(kept[track] ?? []);
      const add = [...after].filter((id) => !had.has(id));
      if (add.length) {
        kept[track] = [...had, ...add];
        ls.setItem(UNLOCKED_KEY, JSON.stringify(kept));
      }
    } catch {
      /* storage disabled: progress lasts for this session */
    }
  }
  if (!isNew) return null;
  let opened: CarEntry | null = null;
  for (const c of garage) if (after.has(c.id) && !before.has(c.id)) opened = c;
  return opened;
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
