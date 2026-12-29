import { uncleanShare } from '../carIndex';
import { isFreeCar } from '../garage';
import type { Difficulty } from '../opponents';
import { lapsForMinutes, ROUND_MINUTES } from '../race/formats';
import { PLAIN_RULES, WEAR_MIN_LAPS, type RaceRules } from '../raceRules';

/**
 * The championships: five series of races, from the first cars of the garage on
 * the simplest circuits to the fastest on the most demanding ones. Nothing here
 * is a list written by hand except the names: the classes are equal parts of
 * the garage order (the pace measured in src/data/carData) with the cars open
 * from the start all in the first (classCars), and the calendars are the circuits sorted by how much they ask of a driver
 * (trackDemand), each circuit raced once.
 *
 * The class says which cars may be entered, and with them how fast the
 * series is. The rules get richer from one series to the next: the first is
 * one-make with three rivals, a race and nothing else; the last has three
 * classes on track, a qualifying, tyres to look after and weather that turns.
 * They are saved with the championship when it is entered, so one in progress
 * is finished with the rules it began with.
 */
export interface Championship {
  /** saved with the progress and the records: never rename one */
  id: string;
  name: string;
  description: string;
  /** races of the series */
  rounds: number;
  /** the rules of every race of it */
  rules: RaceRules;
  /** minutes a race aims for (ROUND_MINUTES without it): longer where tyres and fuel have to matter */
  minutes?: number;
  /** the rounds (0 = the first) where the weather turns during the race; the others have the weather of the settings */
  changeable?: readonly number[];
}

export const CHAMPIONSHIPS: readonly Championship[] = [
  { id: 'primi-passi', name: 'Trofeo Primi Passi', rounds: 4, rules: PLAIN_RULES,
    description: 'Le auto con cui si comincia e le più lente delle altre, sulle piste più semplici: per imparare a correre in gruppo.' },
  { id: 'sabato', name: 'Coppa del Sabato', rounds: 4, rules: { ...PLAIN_RULES, opponents: 5, lineup: 'classe' },
    description: 'Sportive di ogni epoca su piste scorrevoli: si frena più tardi, si sorpassa di più.' },
  { id: 'cordoli', name: 'Sfida dei Cordoli', rounds: 5, rules: { ...PLAIN_RULES, opponents: 5, lineup: 'classe', qualifying: true, damage: true },
    description: 'Auto veloci su piste tecniche: ogni curva sbagliata costa una posizione.' },
  { id: 'trecento', name: 'Caccia ai Trecento', rounds: 5, minutes: 9, changeable: [2],
    rules: { ...PLAIN_RULES, opponents: 5, lineup: 'classe', qualifying: true, rolling: true, wear: true },
    description: 'Le supercar su piste impegnative: velocità alte e frenate lunghe.' },
  { id: 'corona', name: 'Corona delle Linee', rounds: 5, minutes: 9, changeable: [1, 3],
    rules: { ...PLAIN_RULES, opponents: 7, lineup: 'multiclasse', qualifying: true, wear: true, damage: true },
    description: 'Le più veloci di tutte sulle piste più difficili, tra i muri: il titolo più alto.' },
];

// ---------- classes ----------
/**
 * The cars that may be entered in championship `index`, slowest first. Each
 * championship has an equal part of the garage, one car more or less:
 *  - the first: the free cars and, to fill it, the slowest of the others;
 *  - the other four: the cars that remain, in garage order, cut in equal parts.
 * So the first few cars a player opens fill the first class and the next one
 * opens the second championship, however many slow cars the garage has.
 *
 * Cars added later move the cuts: a championship in progress keeps the car it
 * was entered with (it is in the save, src/championship/save.ts), whatever
 * class that car is in now, and a title belongs to the championship, not to
 * the car it was won with.
 */
export function classCars<C extends { id: string }>(index: number, garage: readonly C[]): C[] {
  if (index < 0 || index >= CHAMPIONSHIPS.length) return [];
  const locked = garage.filter((c) => !isFreeCar(c.id));
  const free = garage.length - locked.length;
  /** how many cars that are not free the first class takes */
  const fill = Math.max(0, Math.floor(garage.length / CHAMPIONSHIPS.length) - free);
  if (index === 0) {
    const slowest = new Set(locked.slice(0, fill));
    return garage.filter((c) => isFreeCar(c.id) || slowest.has(c));
  }
  const rest = locked.slice(fill);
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
export interface Round {
  track: string;
  laps: number;
  /** the weather turns during the race; else it is the one of the settings */
  changeable?: boolean;
}

/** the rounds of a calendar for a car, from its reference laps: the laps that make each one last about as long as the series wants, and enough of them for its rules */
export function roundsFor(
  calendar: readonly string[], refLap: (track: string) => number | null | undefined,
  series: Pick<Championship, 'minutes' | 'rules' | 'changeable'> = CHAMPIONSHIPS[0],
): Round[] {
  return calendar.map((track, i) => {
    const turns = series.changeable?.includes(i) ?? false;
    const least = series.rules.wear || turns ? WEAR_MIN_LAPS : 1;
    return { track, laps: Math.max(least, lapsForMinutes(series.minutes ?? ROUND_MINUTES, refLap(track))), ...(turns && { changeable: true }) };
  });
}

// ---------- rules ----------
/** the rule of a round, in one line of the interface (the detail screen and the pause of a round show it) */
export const RESTART_RULE = 'LA GARA SI PUÒ RICOMINCIARE FINO ALLA BANDIERA: IL RISULTATO AL TRAGUARDO È DEFINITIVO';

// ---------- points ----------
/** championship points of a round, by finishing place among those entered: with four of them, and with more */
export const ROUND_POINTS: readonly number[] = [10, 6, 3, 1];
export const LONG_POINTS: readonly number[] = [15, 10, 7, 4, 2, 1];

export const pointsFor = (entrants: number): readonly number[] => (entrants > ROUND_POINTS.length ? LONG_POINTS : ROUND_POINTS);

export function roundPoints(position: number, entrants = ROUND_POINTS.length): number {
  return pointsFor(entrants)[Math.round(position) - 1] ?? 0;
}

/** who scores points in a series before its cars are drawn: in a race of three classes, those of the player's */
export const entrantsOf = (rules: RaceRules): number => (rules.lineup === 'multiclasse' ? 4 : rules.opponents + 1);

/**
 * Garage points for winning a championship, once per championship and
 * difficulty. All five won once on MEDIO are 75 points: about a tenth of the
 * whole garage (carCost, src/garage.ts).
 */
export const CHAMPION_BONUS: Readonly<Record<Difficulty, number>> = { facile: 10, medio: 15, difficile: 20, esperto: 25 };
