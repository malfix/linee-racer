import { CARS, type CarEntry } from './cars';
import { carRecord } from './carData';
import type { Difficulty } from './opponents';
import { saveItem } from './race/storage';

/**
 * The garage: every car in order of pace, slowest first, and one garage for
 * every track. The first FREE_CARS are open from the start; the others open
 * one at a time, slowest first, every CAR_COST points.
 *
 * Points are kilometres of valid laps: a lap is worth its length in km, on
 * any track and with any open car. A race against the AI taken to the flag
 * multiplies its kilometres by the finishing position and the difficulty
 * (raceMultiplier), so racing well is the quick way and a short race pays
 * per kilometre exactly like a long one.
 *
 * The order comes from simulated laps, so it moves whenever the physics, the
 * AI or a spec sheet changes. An unlocked car is therefore saved by id and
 * stays unlocked wherever the car ends up in a later order: unlocks only grow.
 */

/** cars open from the start */
export const FREE_CARS = 10;
/** points that open one more car */
export const CAR_COST = 15;

/** how far each difficulty reaches down the order of arrival: one more place pays at each level */
const LEVEL: Record<Difficulty, number> = { facile: 1, medio: 2, difficile: 3 };

/** points of a valid lap: its length in km */
export function lapPoints(lengthM: number): number {
  return Number.isFinite(lengthM) && lengthM > 0 ? lengthM / 1000 : 0;
}

/**
 * What a kilometre of a finished race is worth, against 1 for a lap alone:
 * facile 2 for the win; medio 3, 2; difficile 4, 3, 2; 1 for the other places.
 */
export function raceMultiplier(position: number, difficulty: Difficulty): number {
  const level = LEVEL[difficulty] ?? LEVEL.facile;
  return 1 + Math.max(0, level - (Math.max(1, Math.round(position)) - 1));
}

/** the points a race result adds to those of its laps (each valid lap is counted as it is made) */
export function raceBonusPoints(position: number, difficulty: Difficulty, laps: number, lengthM: number): number {
  return (raceMultiplier(position, difficulty) - 1) * Math.max(0, laps) * lapPoints(lengthM);
}

/** pace of a car: AI flying laps on Monaco + Monza (s), lower = faster */
function paceOf(c: CarEntry): number {
  const laps = carRecord(c).laps;
  const m = laps.monaco?.lap, z = laps.monza?.lap;
  return m != null && z != null ? m + z : Infinity; // no lap data: counted among the slowest
}

/** all cars, slowest first */
export const GARAGE: CarEntry[] = [...CARS].sort((a, b) => paceOf(b) - paceOf(a) || a.name.localeCompare(b.name));

/** { track: [car ids with a valid lap there] }: the tick on the car cards */
const KEY = 'linee-racer:completate-pista';
/** { track: [car ids unlocked there] }: save version 1, when each track had its own garage (read once, by the migration) */
const UNLOCKED_KEY = 'linee-racer:sbloccate-pista';
/** { punti, auto: [ids of the open cars] }: the points earned and what they opened, whatever the order is today */
const PROGRESS_KEY = 'linee-racer:garage';
/** how many cars were open when the player last saw the garage (src/menu/garageNews.ts) */
export const GARAGE_SEEN_KEY = 'linee-racer:garage-visto';
/** the entry of GARAGE_SEEN_KEY for the one garage */
export const GARAGE_SEEN = 'garage';
/** version of the saved data (absent = 0, before unlocks were saved; 1 = a garage per track) */
const VERSION_KEY = 'linee-racer:versione';
export const SAVE_VERSION = 2;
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

/** every statistics entry saved, with its track and car */
function allStats(ls: Storage | null = storage()): { track: string; car: string | null; s: Record<string, unknown> }[] {
  const out: { track: string; car: string | null; s: Record<string, unknown> }[] = [];
  if (!ls) return out;
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    const p = k ? parseStatsKey(k) : null;
    if (!p) continue;
    try {
      const s = JSON.parse(ls.getItem(k!) ?? '{}');
      if (s && typeof s === 'object') out.push({ ...p, s });
    } catch {
      /* unreadable entry */
    }
  }
  return out;
}

/** each statistics entry saved for a track, with its car */
const statsOf = (track: string, ls: Storage | null = storage()) => allStats(ls).filter((e) => e.track === track);

/**
 * Cars with at least one valid lap on a track (the tick on the car cards).
 * Saved explicitly; laps made before that are found in the per-track statistics.
 */
export function completedCars(track: string, ls: Storage | null = storage()): Set<string> {
  const out = new Set<string>();
  if (!ls) return out;
  for (const id of loadIds(ls, KEY)[track] ?? []) out.add(id);
  for (const { car, s } of statsOf(track, ls)) if (car && Number(s.laps) > 0) out.add(car);
  return out;
}

/** record a valid lap of a track with a car */
export function markCompleted(track: string, carId: string): void {
  const ls = storage();
  if (!ls || completedCars(track, ls).has(carId)) return;
  const saved = loadIds(ls, KEY);
  saved[track] = [...new Set([...(saved[track] ?? []), carId])];
  saveItem(KEY, JSON.stringify(saved), ls);
}

// ---------- points and what they open ----------
interface Progress { points: number; cars: string[] }

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** the saved progress; anything of another shape (edited or damaged data) counts as nothing */
function loadProgress(ls: Storage | null): Progress {
  const out: Progress = { points: 0, cars: [] };
  if (!ls) return out;
  try {
    const v: unknown = JSON.parse(ls.getItem(PROGRESS_KEY) ?? 'null');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    const o = v as Record<string, unknown>;
    if (typeof o.punti === 'number' && Number.isFinite(o.punti) && o.punti > 0) out.points = o.punti;
    if (Array.isArray(o.auto)) out.cars = o.auto.filter((id): id is string => typeof id === 'string');
  } catch {
    /* unreadable: as if nothing was saved */
  }
  return out;
}

const saveProgress = (ls: Storage, p: Progress): boolean =>
  saveItem(PROGRESS_KEY, JSON.stringify({ punti: round3(p.points), auto: p.cars }), ls);

/**
 * The open cars of an order: those saved as open, the free ones, and as many
 * more as the points pay for, slowest first.
 */
function openCars(p: Progress, order: readonly string[]): Set<string> {
  const known = new Set(order);
  const open = new Set([...p.cars.filter((id) => known.has(id)), ...order.slice(0, FREE_CARS)]);
  const target = Math.min(order.length, FREE_CARS + Math.floor(p.points / CAR_COST + 1e-9));
  for (const id of order) {
    if (open.size >= target) break;
    open.add(id);
  }
  return open;
}

/** where the player stands: what is open, what opens next and how far it is */
export interface GarageProgress {
  /** points earned so far */
  points: number;
  /** ids of the open cars */
  open: Set<string>;
  /** the car that opens next (the slowest one still locked), null when everything is open */
  next: CarEntry | null;
  /** points of the current step already earned, 0..CAR_COST */
  have: number;
  /** points still missing for `next` */
  need: number;
}

function progressOf(p: Progress, garage: readonly CarEntry[]): GarageProgress {
  const open = openCars(p, garage.map((c) => c.id));
  const next = garage.find((c) => !open.has(c.id)) ?? null;
  // cars kept from an older save or order can be more than the points pay for: the next one waits for them
  const need = next ? Math.max(0, (open.size - FREE_CARS + 1) * CAR_COST - p.points) : 0;
  return { points: p.points, open, next, need, have: next ? Math.max(0, CAR_COST - need) : CAR_COST };
}

/** `garage` is the order to use (the current one; another one in the tests) */
export function garageProgress(garage: readonly CarEntry[] = GARAGE): GarageProgress {
  const ls = storage();
  migrateSave(ls);
  return progressOf(loadProgress(ls), garage);
}

/** how many cars are open */
export function unlockedCount(garage: readonly CarEntry[] = GARAGE): number {
  return garageProgress(garage).open.size;
}

/** the ids of every open car */
export function unlockedIds(garage: readonly CarEntry[] = GARAGE): Set<string> {
  return garageProgress(garage).open;
}

/** "PROSSIMA AUTO: <name> · 9 / 15 PUNTI", the one line every screen uses for the way to the next car */
export function nextCarLine(g: GarageProgress = garageProgress()): string {
  return g.next
    ? `PROSSIMA AUTO: ${g.next.name.toUpperCase()} · ${Math.floor(g.have + 1e-9)} / ${CAR_COST} PUNTI`
    : 'TUTTE LE AUTO SBLOCCATE';
}

/** whether a car can be driven */
export function isUnlocked(carId: string, garage: readonly CarEntry[] = GARAGE): boolean {
  return garageProgress(garage).open.has(carId);
}

/**
 * Add points (lapPoints, raceBonusPoints). Returns the cars they open, slowest
 * first, or null when the progress could not be saved: a car is never
 * announced and then found locked again.
 */
export function awardPoints(points: number, garage: readonly CarEntry[] = GARAGE): CarEntry[] | null {
  const ls = storage();
  if (!ls || !Number.isFinite(points) || points < 0) return null;
  migrateSave(ls);
  const p = loadProgress(ls);
  const order = garage.map((c) => c.id);
  const before = openCars(p, order);
  p.points += points;
  const after = openCars(p, order);
  // what is open now stays open: saved by id (ids of cars not in this order are kept too)
  p.cars = [...new Set([...p.cars, ...after])];
  if (!saveProgress(ls, p)) return null;
  return garage.filter((c) => after.has(c.id) && !before.has(c.id));
}

// ---------- older saves ----------
/** version 1 and before: the open run at the start of an order, the free cars, then one more per lap with the car before */
function chain(order: readonly string[], done: ReadonlySet<string>, kept: ReadonlySet<string> = new Set()): number {
  let n = Math.min(FREE_CARS, order.length);
  while (n < order.length && (done.has(order[n - 1]) || kept.has(order[n]))) n++;
  return n;
}

/** a win saved before the difficulty and the length of a race were: counted as the smallest one, a lap of a short track on facile */
const LEGACY_WIN_POINTS = 3;

const migrated = new WeakSet<Storage>();

/**
 * Bring the saved data to SAVE_VERSION. Runs by itself before the first read
 * of the garage; safe to call again.
 *
 * Version 0 → 1: the cars each player had open on each driven track, by the
 * garage order of that version, are saved by id.
 *
 * Version 1 → 2: one garage for every track, opened by points. Every car that
 * was open on any track is open everywhere. The points are what the player
 * already drove (the kilometres of the statistics, and the wins), and never
 * less than what the open cars cost: the next car is then one step away, not
 * behind a debt. Cars that those points open on top are announced as new.
 */
export function migrateSave(ls: Storage | null = storage()): void {
  if (!ls || migrated.has(ls)) return;
  migrated.add(ls);
  try {
    const version = Number(ls.getItem(VERSION_KEY)) || 0;
    if (version >= SAVE_VERSION) return;
    const stats = allStats(ls);
    const tracks = new Set([...Object.keys(loadIds(ls, KEY)), ...stats.map((e) => e.track)]);
    const kept = loadIds(ls, UNLOCKED_KEY);
    if (version < 1) {
      for (const track of tracks) {
        const done = completedCars(track, ls);
        if (!done.size) continue;
        const open = ORDER_V0.slice(0, chain(ORDER_V0, done));
        kept[track] = [...new Set([...(kept[track] ?? []), ...open])];
      }
      if (Object.keys(kept).length) ls.setItem(UNLOCKED_KEY, JSON.stringify(kept));
    }
    if (ls.getItem(PROGRESS_KEY) === null) {
      const order = GARAGE.map((c) => c.id);
      const known = new Set(order);
      const had = new Set<string>();
      for (const track of new Set([...tracks, ...Object.keys(kept)])) {
        const mine = new Set(kept[track] ?? []);
        const done = completedCars(track, ls);
        if (!mine.size && !done.size) continue;
        for (const id of order.slice(0, chain(order, done, mine))) had.add(id);
        for (const id of mine) had.add(id);
      }
      const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
      const driven = stats.reduce((sum, { s }) => sum + num(s.distanceKm) + Math.round(num(s.wins)) * LEGACY_WIN_POINTS, 0);
      if (had.size || driven > 0) {
        const cars = new Set([...had, ...order.slice(0, FREE_CARS)]);
        const before = [...cars].filter((id) => known.has(id)).length;
        const p: Progress = { points: round3(Math.max(driven, (before - FREE_CARS) * CAR_COST)), cars: [...cars] };
        const now = openCars(p, order);
        p.cars = [...new Set([...p.cars, ...now])];
        ls.setItem(PROGRESS_KEY, JSON.stringify({ punti: p.points, auto: p.cars }));
        if (now.size > before) {
          // the garage shows the cars that the points already driven open as new, once
          let seen: Record<string, unknown> = {};
          try {
            const v: unknown = JSON.parse(ls.getItem(GARAGE_SEEN_KEY) ?? '{}');
            if (v && typeof v === 'object' && !Array.isArray(v)) seen = v as Record<string, unknown>;
          } catch { /* unreadable: replaced */ }
          ls.setItem(GARAGE_SEEN_KEY, JSON.stringify({ ...seen, [GARAGE_SEEN]: before }));
        }
      }
    }
    ls.setItem(VERSION_KEY, String(SAVE_VERSION));
  } catch {
    /* storage disabled or full: nothing is lost, the next start tries again */
    migrated.delete(ls);
  }
}

/** everything driven on a track, all cars and drivers together */
export interface TrackTotals {
  laps: number;
  distanceKm: number;
  minutes: number;
  /** best clean lap (s) and the car it was made with */
  best: { lap: number; carId: string | null } | null;
  /** races against the AI taken to the flag, and those won */
  races: number;
  wins: number;
  /** best finishing position (1 = first), null if no race finished yet */
  bestFinish: number | null;
}

export function trackTotals(track: string): TrackTotals {
  const t: TrackTotals = { laps: 0, distanceKm: 0, minutes: 0, best: null, races: 0, wins: 0, bestFinish: null };
  for (const { car, s } of statsOf(track)) {
    t.laps += Number(s.laps) || 0;
    t.distanceKm += Number(s.distanceKm) || 0;
    t.minutes += Number(s.minutes) || 0;
    t.races += Number(s.races) || 0;
    t.wins += Number(s.wins) || 0;
    const f = s.bestFinish;
    if (typeof f === 'number' && f >= 1 && (t.bestFinish === null || f < t.bestFinish)) t.bestFinish = f;
    const b = s.bestLap;
    if (typeof b === 'number' && b > 0 && (!t.best || b < t.best.lap)) t.best = { lap: b, carId: car };
  }
  return t;
}
