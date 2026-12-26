import { uncleanShare } from '../carIndex';
import { isFreeCar } from '../garage';
import type { Difficulty } from '../opponents';
import { lapsForMinutes, ROUND_MINUTES } from '../race/formats';

/**
 * The championships: five series of races, from the slowest cars on the
 * simplest circuits to the fastest on the most demanding ones. Nothing here
 * is a list written by hand except the names: the classes are the garage
 * order (the pace measured in src/data/carData) cut in about equal parts, and the
 * calendars are the circuits sorted by how much they ask of a driver
 * (trackDemand), each circuit raced once.
 *
 * Every round is one-make: the three rivals drive the car the player
 * entered, like in any race of the game, so a series is decided by the
 * drivers. The class says which cars may be entered, and with them how fast
 * the series is and how long its rounds are.
 */
export interface Championship {
  /** saved with the progress and the records: never rename one */
  id: string;
  name: string;
  description: string;
  /** races of the series */
  rounds: number;
}

export const CHAMPIONSHIPS: readonly Championship[] = [
  { id: 'primi-passi', name: 'Trofeo Primi Passi', rounds: 4,
    description: 'Le auto più lente sulle piste più semplici: per imparare a correre in gruppo.' },
  { id: 'sabato', name: 'Coppa del Sabato', rounds: 4,
    description: 'Sportive più svelte su piste scorrevoli: si frena più tardi, si sorpassa di più.' },
  { id: 'cordoli', name: 'Sfida dei Cordoli', rounds: 5,
    description: 'Auto veloci su piste tecniche: ogni curva sbagliata costa una posizione.' },
  { id: 'trecento', name: 'Caccia ai Trecento', rounds: 5,
    description: 'Le supercar su piste impegnative: velocità alte e frenate lunghe.' },
  { id: 'corona', name: 'Corona delle Linee', rounds: 5,
    description: 'Le più veloci di tutte sulle piste più difficili, tra i muri: il titolo più alto.' },
];

// ---------- classes ----------
/** how much larger than an equal part the first class may grow to take in the free cars and everything slower */
const FIRST_CLASS_MAX = 1.5;

/**
 * The cars that may be entered in championship `index`: the garage order,
 * slowest first, cut in as many equal parts as there are championships (one
 * car more or less when it does not divide), but every car open from the
 * start is in the first class, however many cars slower than it are added:
 *  - the first class goes on to the last of the free cars, and the others share
 *    what is left (60 cars: 14, then 11 or 12 each);
 *  - when that would make it more than FIRST_CLASS_MAX times an equal part, it
 *    stays equal: the free cars and, to fill it, the slowest of the others.
 * Cars added later move the cuts: a championship in progress keeps the car it
 * was entered with (it is in the save, src/championship/save.ts), whatever
 * class that car is in now, and a title belongs to the championship, not to
 * the car it was won with.
 */
export function classCars<C>(index: number, garage: readonly C[]): C[] {
  if (index < 0 || index >= CHAMPIONSHIPS.length) return [];
  const isFree = (c: C) => isFreeCar((c as { id?: string }).id ?? '');
  const equal = garage.length / CHAMPIONSHIPS.length;
  const free = garage.filter(isFree), toLastFree = garage.reduce((at, c, i) => (isFree(c) ? i + 1 : at), 0);
  const first = toLastFree <= equal * FIRST_CLASS_MAX
    ? garage.slice(0, Math.max(Math.round(equal), toLastFree))
    : [...free, ...garage.filter((c) => !isFree(c)).slice(0, Math.max(0, Math.round(equal) - free.length))];
  const inFirst = new Set(first);
  if (index === 0) return garage.filter((c) => inFirst.has(c));
  const rest = garage.filter((c) => !inFirst.has(c));
  const cut = (k: number) => Math.floor((k * rest.length) / (CHAMPIONSHIPS.length - 1));
  return rest.slice(cut(index - 1), cut(index));
}

/** of those, the ones the player has open: a championship needs its cars, and nothing else */
export function eligibleCars<C extends { id: string }>(index: number, garage: readonly C[], open: ReadonlySet<string>): C[] {
  return classCars(index, garage).filter((c) => open.has(c.id));
}

// ---------- calendars ----------
/** what the calendar needs to know of a circuit (src/trackStats.ts measures it) */
export interface TrackFacts {
  key: string;
  /** m */
  length: number;
  corners: number;
  /** m */
  avgWidth: number;
  walls: boolean;
}

/** the widest road of the game (m): the width a circuit is compared with */
const WIDE_ROAD = 15;

/**
 * How much a circuit asks of a driver, from what is measured of it: corners
 * per kilometre, plus half a point for each metre the road is narrower than
 * the widest, two points where walls stand in place of the run-off, and up
 * to ten for the share of the cars whose reference AI lap leaves the road
 * there. Bahrain and Silverstone score 2.4 and 2.6, Monza 3.2, Suzuka 4.6,
 * Spa 5.5, Singapore 7.7, Monaco 11.
 */
export function trackDemand(t: TrackFacts, uncleanShare: number): number {
  const perKm = t.length > 0 ? t.corners / (t.length / 1000) : 0;
  return perKm + Math.max(0, WIDE_ROAD - t.avgWidth) * 0.5 + (t.walls ? 2 : 0) + 10 * uncleanShare;
}

/**
 * The circuits of each championship, in the order they are raced: all the
 * circuits sorted from the least to the most demanding and dealt out in
 * that order, so every series ends on its hardest round and the last one on
 * the hardest circuit of all. With as many circuits as rounds (23 today)
 * each is raced exactly once; with more some are left out evenly, with fewer
 * some come back.
 */
export function buildCalendars(
  tracks: readonly TrackFacts[],
  unclean: (trackKey: string) => number = uncleanShare,
  championships: readonly Championship[] = CHAMPIONSHIPS,
): string[][] {
  const sorted = tracks
    .map((t) => ({ key: t.key, demand: trackDemand(t, unclean(t.key)) }))
    .sort((a, b) => a.demand - b.demand || a.key.localeCompare(b.key));
  const total = championships.reduce((sum, c) => sum + c.rounds, 0);
  let slot = 0;
  return championships.map((c) => {
    const keys: string[] = [];
    for (let r = 0; r < c.rounds && sorted.length; r++, slot++) keys.push(sorted[Math.min(sorted.length - 1, Math.floor((slot * sorted.length) / total))].key);
    return keys;
  });
}

/** a round of a championship as it is driven */
export interface Round { track: string; laps: number }

/** the rounds of a calendar for a car, from its reference laps: the laps that make each one last about ROUND_MINUTES with it */
export function roundsFor(calendar: readonly string[], refLap: (track: string) => number | null | undefined): Round[] {
  return calendar.map((track) => ({ track, laps: lapsForMinutes(ROUND_MINUTES, refLap(track)) }));
}

// ---------- rules ----------
/** the rule of a round, in one line of the interface (the detail screen and the pause of a round show it) */
export const RESTART_RULE = 'LA GARA SI PUÒ RICOMINCIARE FINO ALLA BANDIERA: IL RISULTATO AL TRAGUARDO È DEFINITIVO';

// ---------- points ----------
/** championship points of a round, by finishing place (four cars race) */
export const ROUND_POINTS: readonly number[] = [10, 6, 3, 1];

export function roundPoints(position: number): number {
  return ROUND_POINTS[Math.round(position) - 1] ?? 0;
}

/**
 * Garage points for winning a championship, once per championship and
 * difficulty. All five won once on MEDIO are 75 points: about a tenth of the
 * whole garage (carCost, src/garage.ts).
 */
export const CHAMPION_BONUS: Readonly<Record<Difficulty, number>> = { facile: 10, medio: 15, difficile: 20, esperto: 25 };
