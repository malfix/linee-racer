import { CAR_INDEX, type CarInfo } from './carIndex';
import { isOldPhysics, physicsEraOf } from './physicsEra';
import type { Difficulty } from './opponents';
import { KEYS, recordPrefix } from './storage/keys';
import { browserStore, loadItem, loadJson, saveItem, storedKeys, type Store } from './storage/store';

/**
 * The garage: every car in order of pace, slowest first, and one garage for
 * every track. Ten cars are open from the start (FREE_IDS); the others open
 * one at a time, slowest first, every so many points (carCost).
 *
 * Points are kilometres of valid laps: a lap is worth its length in km, on
 * any track and with any open car. A race against the AI taken to the flag
 * multiplies its kilometres by the finishing position and the difficulty
 * (raceMultiplier), so racing well is the quick way and a short race pays
 * per kilometre exactly like a long one.
 *
 * The order comes from simulated laps, so it moves whenever the physics, the
 * AI or a spec sheet changes, and new cars slip in anywhere. An open car is
 * therefore saved by id and stays open wherever it ends up in a later order:
 * what is open only grows, and points are never taken back.
 */

/** cars open from the start */
export const FREE_CARS = 10;
/**
 * Which ones: a list, not "the first ten of the order", so that a slower car
 * added later opens with the points like the others and locks none of these.
 * They were the ten slowest when the garage was first published with one order
 * for every track.
 */
const FREE_IDS = [
  'mini-cooper-s', 'mercedes-g63-6x6', 'vw-golf-gti-mk1', 'mustang-boss-302', 'porsche-959-dakar',
  'mercedes-300sl', 'jaguar-e-type', 'shelby-gt500-1967', 'renault-5-turbo-2', 'bmw-m3-e30',
];
/** whether a car is open from the start */
export const isFreeCar = (id: string): boolean => FREE_IDS.includes(id);

/** a car never costs more than this (points) */
const TOP_COST = 15;
/** what a large garage costs in all, about (points): some 175 clean laps, or 20 three-lap wins on MEDIO */
const WHOLE_GARAGE = 880;

/**
 * Points that open one more car. The whole garage asks for about the same
 * driving however many cars it has, so with more cars each costs less: 15
 * points up to 70 cars, 12 with 84 (888 in all), 10 with 100, 8 with 124 (912).
 * It never goes up when cars are added: points already earned open more, never fewer.
 */
export function carCost(cars: number): number {
  return Math.max(1, Math.min(TOP_COST, Math.round(WHOLE_GARAGE / Math.max(1, cars - FREE_CARS))));
}

/** how far each difficulty reaches down the order of arrival: one more place pays at each level */
const LEVEL: Record<Difficulty, number> = { facile: 1, medio: 2, difficile: 3, esperto: 4 };

/** points of a valid lap: its length in km */
export function lapPoints(lengthM: number): number {
  return Number.isFinite(lengthM) && lengthM > 0 ? lengthM / 1000 : 0;
}

/**
 * What a kilometre of a finished race is worth, against 1 for a lap alone:
 * facile 2 for the win; medio 3, 2; difficile 4, 3, 2; esperto 5, 4, 3, 2; 1 for the other places.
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
function paceOf({ laps: { monaco, monza } }: CarInfo): number {
  return monaco !== null && monza !== null ? monaco + monza : Infinity; // no lap data: counted among the slowest
}

/** all cars, slowest first */
export const GARAGE: readonly CarInfo[] = [...CAR_INDEX].sort((a, b) => (paceOf(a) === paceOf(b) ? 0 : paceOf(b) - paceOf(a)) || a.name.localeCompare(b.name));
/** points that open one more car today */
export const CAR_COST = carCost(GARAGE.length);

// what the garage saves, and where (src/storage/keys.ts)
const KEY = KEYS.completed;
const UNLOCKED_KEY = KEYS.unlockedV1;
const PROGRESS_KEY = KEYS.garage;
export const GARAGE_SEEN_KEY = KEYS.garageSeen;
/** the entry of GARAGE_SEEN_KEY for the one garage */
export const GARAGE_SEEN = 'garage';
const VERSION_KEY = KEYS.saveVersion;
export const SAVE_VERSION = 2;
const STATS_PREFIX = recordPrefix('stats');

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

const storage = browserStore;

/** a saved { track: [car ids] }; anything of another shape (edited or damaged data) is dropped */
function loadIds(ls: Store, key: typeof KEY | typeof UNLOCKED_KEY): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const v = loadJson(key, ls); // unreadable: as if nothing was saved
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [track, ids] of Object.entries(v)) {
    if (Array.isArray(ids)) out[track] = ids.filter((id): id is string => typeof id === 'string');
  }
  return out;
}

/**
 * Split a statistics key "<track>", "<track>@<car>" or "<track>@<car>#<driver>…"
 * (the formats of legacyRecordKey / recordKey) into track and car.
 */
export function parseStatsKey(storageKey: string): { track: string; car: string | null } | null {
  if (!storageKey.startsWith(STATS_PREFIX)) return null;
  const m = /^([^@#]+)(?:@([^#]+))?(?:#.*)?$/.exec(storageKey.slice(STATS_PREFIX.length));
  return m ? { track: m[1], car: m[2] ?? null } : null;
}

/** a statistics entry; `old`: its best lap was driven with an older physics */
interface StatsEntry { track: string; car: string | null; old: boolean; s: Record<string, unknown> }

/** every statistics entry saved, with its track and car */
function allStats(ls: Store | null = storage()): StatsEntry[] {
  const out: StatsEntry[] = [];
  if (!ls) return out;
  for (const k of storedKeys(ls)) {
    const p = parseStatsKey(k);
    if (!p) continue;
    const s = loadJson(k, ls); // an unreadable entry is left out
    if (s && typeof s === 'object') out.push({ ...p, old: isOldPhysics(physicsEraOf(k)), s: s as Record<string, unknown> });
  }
  return out;
}

/** each statistics entry saved for a track, with its car */
const statsOf = (track: string, ls: Store | null = storage()) => allStats(ls).filter((e) => e.track === track);

/**
 * Cars with at least one valid lap on a track (the tick on the car cards).
 * Saved explicitly; laps made before that are found in the per-track statistics.
 */
export function completedCars(track: string, ls: Store | null = storage()): Set<string> {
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
function loadProgress(ls: Store | null): Progress {
  const out: Progress = { points: 0, cars: [] };
  if (!ls) return out;
  const v = loadJson(PROGRESS_KEY, ls); // unreadable: as if nothing was saved
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  const o = v as Record<string, unknown>;
  if (typeof o.punti === 'number' && Number.isFinite(o.punti) && o.punti > 0) out.points = o.punti;
  if (Array.isArray(o.auto)) out.cars = o.auto.filter((id): id is string => typeof id === 'string');
  return out;
}

/** false while an older save could not be brought over */
const upToDate = (ls: Store): boolean => (Number(loadItem(VERSION_KEY, ls)) || 0) >= SAVE_VERSION;

const saveProgress = (ls: Store, p: Progress): boolean =>
  saveItem(PROGRESS_KEY, JSON.stringify({ punti: round3(p.points), auto: p.cars }), ls);

/** the cars of an order that are open from the start (an order without them: its slowest) */
function freeCars(order: readonly string[]): string[] {
  const free = FREE_IDS.filter((id) => order.includes(id));
  return [...free, ...order.filter((id) => !free.includes(id)).slice(0, FREE_CARS - free.length)];
}

/**
 * The open cars of an order, in the order they were opened: the free ones,
 * those saved as open, and as many more as the points pay for, slowest first.
 */
function openCars(p: Progress, order: readonly string[]): Set<string> {
  const known = new Set(order);
  const open = new Set([...freeCars(order), ...p.cars.filter((id) => known.has(id))]);
  const target = Math.min(order.length, FREE_CARS + Math.floor(p.points / carCost(order.length) + 1e-9));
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
  /** ids of the open cars, in the order they were opened */
  open: Set<string>;
  /** the car that opens next (the slowest one still locked), null when everything is open */
  next: CarInfo | null;
  /** points of a step: what one more car costs */
  cost: number;
  /** points of the current step already earned, 0..cost */
  have: number;
  /** points still missing for `next` */
  need: number;
}

function progressOf(p: Progress, garage: readonly CarInfo[]): GarageProgress {
  const open = openCars(p, garage.map((c) => c.id)), cost = carCost(garage.length);
  const next = garage.find((c) => !open.has(c.id)) ?? null;
  // cars kept from an older save or order can be more than the points pay for: the next one waits for them
  const need = next ? Math.max(0, (open.size - FREE_CARS + 1) * cost - p.points) : 0;
  return { points: p.points, open, next, cost, need, have: next ? Math.max(0, cost - need) : cost };
}

/** `garage` is the order to use (the current one; another one in the tests) */
export function garageProgress(garage: readonly CarInfo[] = GARAGE): GarageProgress {
  const ls = storage();
  migrateSave(ls);
  const p = loadProgress(ls), g = progressOf(p, garage);
  // More open than was saved: the game has more cars than when the points were earned, and each costs less.
  // What has been shown as open is saved at once, or the next cars added could take its place
  const had = new Set([...p.cars, ...freeCars(garage.map((c) => c.id))]);
  if (ls && upToDate(ls) && [...g.open].some((id) => !had.has(id))) saveProgress(ls, { points: p.points, cars: [...new Set([...p.cars, ...g.open])] });
  return g;
}

/** points still missing for each locked car: they open one at a time, slowest first */
export function missingPoints(g: GarageProgress, garage: readonly CarInfo[] = GARAGE): Map<string, number> {
  return new Map(garage.filter((c) => !g.open.has(c.id)).map((c, k) => [c.id, Math.ceil(g.need + k * g.cost - 1e-9)]));
}

/** how many cars are open */
export function unlockedCount(garage: readonly CarInfo[] = GARAGE): number {
  return garageProgress(garage).open.size;
}

/** the ids of every open car */
export function unlockedIds(garage: readonly CarInfo[] = GARAGE): Set<string> {
  return garageProgress(garage).open;
}

/**
 * The whole points a session added, as the bars count them: every screen
 * shows the total rounded down, so 6.6 points on an empty garage are "+6"
 * beside "6 / 15", never "+7".
 */
export function pointsGained(total: number, earned: number): number {
  const floor = (v: number) => Math.floor(v + 1e-9);
  return earned > 0 ? floor(total) - floor(Math.max(0, total - earned)) : 0;
}

/** "PROSSIMA AUTO: <name> · 9 / 15 PUNTI", the one line every screen uses for the way to the next car */
export function nextCarLine(g: GarageProgress = garageProgress()): string {
  return g.next
    ? `PROSSIMA AUTO: ${g.next.name.toUpperCase()} · ${Math.floor(g.have + 1e-9)} / ${g.cost} PUNTI`
    : 'TUTTE LE AUTO SBLOCCATE';
}

/** whether a car can be driven */
export function isUnlocked(carId: string, garage: readonly CarInfo[] = GARAGE): boolean {
  return garageProgress(garage).open.has(carId);
}

/**
 * Add points (lapPoints, raceBonusPoints). Returns the cars they open, slowest
 * first, or null when the progress could not be saved: a car is never
 * announced and then found locked again.
 */
export function awardPoints(points: number, garage: readonly CarInfo[] = GARAGE): CarInfo[] | null {
  const ls = storage();
  if (!ls || !Number.isFinite(points) || points < 0) return null;
  migrateSave(ls);
  // an older save that could not be brought over is not written on top of: the cars it holds would be lost
  if (!upToDate(ls)) return null;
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
/** and what a car cost then: a save that comes late is worth what it was worth to the others */
const LEGACY_CAR_COST = 15;

const migrated = new WeakSet<Store>();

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
export function migrateSave(ls: Store | null = storage()): void {
  if (!ls || migrated.has(ls)) return;
  migrated.add(ls);
  /**
   * A write of the migration: the first one refused stops it, and the next start tries again.
   * The garage is worth more than a ghost: in a full storage old ghosts make room for it.
   */
  const put = (key: Parameters<typeof saveItem>[0], value: string): void => {
    if (!saveItem(key, value, ls)) throw new Error('storage refused');
  };
  try {
    const version = Number(loadItem(VERSION_KEY, ls)) || 0;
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
      if (Object.keys(kept).length) put(UNLOCKED_KEY, JSON.stringify(kept));
    }
    if (loadItem(PROGRESS_KEY, ls) === null) {
      const order = GARAGE.map((c) => c.id);
      const known = new Set(order);
      // the run of open cars is read among the cars there were
      const then = order.filter((id) => ORDER_V0.includes(id));
      const had = new Set<string>();
      for (const track of new Set([...tracks, ...Object.keys(kept)])) {
        const mine = new Set(kept[track] ?? []);
        const done = completedCars(track, ls);
        if (!mine.size && !done.size) continue;
        for (const id of then.slice(0, chain(then, done, mine))) had.add(id);
        for (const id of mine) had.add(id);
      }
      const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
      const driven = stats.reduce((sum, { s }) => sum + num(s.distanceKm) + Math.round(num(s.wins)) * LEGACY_WIN_POINTS, 0);
      if (had.size || driven > 0) {
        const cars = new Set([...had, ...freeCars(order)]);
        const before = [...cars].filter((id) => known.has(id)).length;
        const p: Progress = { points: round3(Math.max(driven, (before - FREE_CARS) * LEGACY_CAR_COST)), cars: [...cars] };
        const now = openCars(p, order);
        p.cars = [...new Set([...p.cars, ...now])];
        put(PROGRESS_KEY, JSON.stringify({ punti: p.points, auto: p.cars }));
        if (now.size > before) {
          // the garage shows the cars that the points already driven open as new, once
          let seen: Record<string, unknown> = {};
          const v = loadJson(GARAGE_SEEN_KEY, ls); // unreadable: replaced
          if (v && typeof v === 'object' && !Array.isArray(v)) seen = v as Record<string, unknown>;
          put(GARAGE_SEEN_KEY, JSON.stringify({ ...seen, [GARAGE_SEEN]: before }));
        }
      }
    }
    put(VERSION_KEY, String(SAVE_VERSION));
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
  /** the best one driven with an older physics: shown apart, never compared with `best` */
  oldBest: { lap: number; carId: string | null } | null;
  /** races against the AI taken to the flag, and those won */
  races: number;
  wins: number;
  /** best finishing position (1 = first), null if no race finished yet */
  bestFinish: number | null;
}

export function trackTotals(track: string): TrackTotals {
  const t: TrackTotals = { laps: 0, distanceKm: 0, minutes: 0, best: null, oldBest: null, races: 0, wins: 0, bestFinish: null };
  for (const { car, old, s } of statsOf(track)) {
    t.laps += Number(s.laps) || 0;
    t.distanceKm += Number(s.distanceKm) || 0;
    t.minutes += Number(s.minutes) || 0;
    t.races += Number(s.races) || 0;
    t.wins += Number(s.wins) || 0;
    const f = s.bestFinish;
    if (typeof f === 'number' && f >= 1 && (t.bestFinish === null || f < t.bestFinish)) t.bestFinish = f;
    const b = s.bestLap;
    const which = old ? 'oldBest' : 'best';
    const than = t[which];
    if (typeof b === 'number' && b > 0 && (!than || b < than.lap)) t[which] = { lap: b, carId: car };
  }
  return t;
}
