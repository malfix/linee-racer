import { CAR_INDEX } from '../carIndex';
import { DRIVERS } from '../drivers';
import { awardPoints, GARAGE } from '../garage';
import { lineup, type Entrant } from '../lineup';
import { PLAIN_RULES, sanitizeRules, type RaceRules } from '../raceRules';
import { DIFFICULTIES, type Difficulty } from '../difficulty';
import { KEYS } from '../storage/keys';
import { browserStore, loadJson, removeItem, saveItem, type Store } from '../storage/store';
import { TRACKS } from '../tracks';
import { CHAMPION_BONUS, CHAMPIONSHIPS, type Round } from './series';
import { pickRivals, PLAYER, playerPlace, seeded, standings, type Standing } from './standings';

/**
 * The championship in progress and the record of the ones finished, as they
 * are saved in the browser. One championship at a time: it is saved when it
 * starts and after every round, so closing the page loses at most the race
 * being driven.
 */

/** version of the saved championship; a save of a later one is left alone (see parseSave). 2 = with the rules and the cars of the rivals */
export const SAVE_FORMAT = 2;

export interface ChampionshipSave {
  /** which championship (CHAMPIONSHIPS) */
  id: string;
  /** the difficulty it was entered at: the same for every round */
  level: Difficulty;
  /** the car and the driver entered: the same for every round */
  car: string;
  driver: string;
  /** what the rivals and their form are drawn from */
  seed: number;
  /** driver ids of the rivals, strongest first: those the points are shared with */
  rivals: string[];
  /** the rules it was entered with, and the car of each rival (in the order of `rivals`) */
  rules: RaceRules;
  cars: string[];
  /** cars of the other classes: they race, and are not in the table */
  guests: Entrant[];
  /** the calendar as it was when the championship started: a later version of the game does not move its rounds */
  rounds: Round[];
  /** order of arrival of each round driven (PLAYER or a rival's driver id) */
  results: string[][];
  /** the final table has been entered in the record and its prize paid */
  settled: boolean;
  /** garage points paid for the title (0 without one) */
  prize: number;
}

export type SavedChampionship =
  | { kind: 'none' }
  /** written by a later version of the game: not read, and not written over until the player starts another */
  | { kind: 'future' }
  | { kind: 'running' | 'finished'; save: ChampionshipSave };

/** the ids a save may name */
export interface Known {
  championships: ReadonlySet<string>;
  tracks: ReadonlySet<string>;
  cars: ReadonlySet<string>;
  drivers: ReadonlySet<string>;
}

const KNOWN: Known = {
  championships: new Set(CHAMPIONSHIPS.map((c) => c.id)),
  tracks: new Set(TRACKS.map((t) => t.key)),
  cars: new Set(CAR_INDEX.map((c) => c.id)),
  drivers: new Set(DRIVERS.map((d) => d.id)),
};

const isLevel = (v: unknown): v is Difficulty => DIFFICULTIES.includes(v as Difficulty);
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const wholeIn = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
/** rounds a saved calendar may hold; how many rivals a championship has at least, and cars on a grid beside the player's at most */
const MAX_ROUNDS = 12, MIN_RIVALS = 3, MAX_OTHERS = 7;

/** the entrants of a championship, the player first */
export const entrants = (save: Pick<ChampionshipSave, 'rivals'>): string[] => [PLAYER, ...save.rivals];

/** true when `order` is an order of arrival of these entrants: each of them once, nobody else */
function isResult(order: unknown, who: readonly string[]): order is string[] {
  return Array.isArray(order) && order.length === who.length && who.every((w) => order.includes(w));
}

/**
 * A saved championship as the game can use it. What is stored may be
 * damaged, edited by hand or written by another version:
 *  - anything that is not a championship of this game (no version, an
 *    unknown series, car, driver or circuit, rivals that are not three or
 *    more different drivers other than the player's) is no championship at all;
 *  - one of the first format has no rules: it goes on as the plain race it
 *    was, everybody in the player's car;
 *  - a save of a later format is not guessed at: it is reported as such;
 *  - a result that cannot be an order of arrival ends the list there: the
 *    rounds before it stand, that round and the ones after are driven again.
 */
export function parseSave(raw: unknown, known: Known = KNOWN): SavedChampionship {
  const none: SavedChampionship = { kind: 'none' };
  if (!isObject(raw) || !wholeIn(raw.v, 1, Number.MAX_SAFE_INTEGER)) return none;
  if (raw.v > SAVE_FORMAT) return { kind: 'future' };
  const { id, livello, auto, pilota, seme, rivali, gare, risultati } = raw;
  if (typeof id !== 'string' || !known.championships.has(id) || !isLevel(livello)) return none;
  if (typeof auto !== 'string' || !known.cars.has(auto) || typeof pilota !== 'string' || !known.drivers.has(pilota)) return none;
  if (!wholeIn(seme, 0, 0xffffffff)) return none;
  if (!Array.isArray(rivali) || rivali.length < MIN_RIVALS || rivali.length > MAX_OTHERS || new Set(rivali).size !== rivali.length) return none;
  if (!rivali.every((r): r is string => typeof r === 'string' && known.drivers.has(r) && r !== pilota)) return none;
  if (!Array.isArray(gare) || gare.length < 1 || gare.length > MAX_ROUNDS) return none;
  const rounds: Round[] = [];
  for (const g of gare) {
    if (!isObject(g) || typeof g.pista !== 'string' || !known.tracks.has(g.pista) || !wholeIn(g.giri, 1, 99)) return none;
    rounds.push({ track: g.pista, laps: g.giri, ...(g.variabile === true && { changeable: true }) });
  }
  const isCar = (c: unknown): c is string => typeof c === 'string' && known.cars.has(c);
  // a car that is not in the game any more is driven as the player's
  const cars = rivali.map((_, i) => { const c: unknown = Array.isArray(raw.vetture) ? raw.vetture[i] : null; return isCar(c) ? c : auto; });
  const guests: Entrant[] = (Array.isArray(raw.ospiti) ? raw.ospiti : [])
    .filter((g): g is { auto: string; classe: number } => isObject(g) && isCar(g.auto) && wholeIn(g.classe, -4, 4) && g.classe !== 0)
    .slice(0, MAX_OTHERS - rivali.length).map((g) => ({ id: g.auto, cls: g.classe }));
  const who = [PLAYER, ...rivali];
  const results: string[][] = [];
  for (const order of Array.isArray(risultati) ? risultati.slice(0, rounds.length) : []) {
    if (!isResult(order, who)) break;
    results.push([...order]);
  }
  const finished = results.length === rounds.length;
  const settled = finished && raw.saldato === true;
  const save: ChampionshipSave = {
    id, level: livello, car: auto, driver: pilota, seed: seme, rivals: [...rivali], rules: sanitizeRules(raw.regole), cars, guests, rounds, results, settled,
    prize: settled && typeof raw.premio === 'number' && Number.isFinite(raw.premio) && raw.premio > 0 ? raw.premio : 0,
  };
  return { kind: finished ? 'finished' : 'running', save };
}

/** a championship as it is stored (the names of the save format are Italian, like the rest of the save) */
export function encodeSave(save: ChampionshipSave): Record<string, unknown> {
  return {
    v: SAVE_FORMAT, id: save.id, livello: save.level, auto: save.car, pilota: save.driver, seme: save.seed, rivali: save.rivals,
    regole: save.rules, vetture: save.cars, ospiti: save.guests.map((g) => ({ auto: g.id, classe: g.cls })),
    gare: save.rounds.map((r) => ({ pista: r.track, giri: r.laps, ...(r.changeable && { variabile: true }) })),
    risultati: save.results, saldato: save.settled, premio: save.prize,
  };
}

/** a championship about to start: the rivals and their cars are drawn here, once */
export function newChampionship(
  entry: { id: string; level: Difficulty; car: string; driver: string; rounds: Round[]; seed: number; rules?: RaceRules },
  driverIds: readonly string[] = DRIVERS.map((d) => d.id),
): ChampionshipSave {
  const seed = Math.trunc(entry.seed) >>> 0;
  const rules = entry.rules ?? PLAIN_RULES;
  const own = CAR_INDEX.find((c) => c.id === entry.car);
  let k = 0;
  const field = own ? lineup(own, rules, GARAGE, () => seeded(seed, 13, k++)) : Array.from({ length: rules.opponents }, (): Entrant => ({ id: entry.car, cls: 0 }));
  const cars = field.filter((e) => e.cls === 0).map((e) => e.id);
  return {
    id: entry.id, level: entry.level, car: entry.car, driver: entry.driver, seed,
    rivals: pickRivals(seed, driverIds, entry.driver, cars.length), rules, cars, guests: field.filter((e) => e.cls !== 0),
    rounds: entry.rounds.map((r) => ({ ...r })), results: [], settled: false, prize: 0,
  };
}

/** the drivers of the cars of the other classes: whoever is not in the championship, the same all through it */
export function guestDrivers(save: Pick<ChampionshipSave, 'seed' | 'driver' | 'rivals' | 'guests'>, driverIds: readonly string[] = DRIVERS.map((d) => d.id)): string[] {
  return pickRivals(save.seed, driverIds, save.driver, driverIds.length).filter((id) => !save.rivals.includes(id)).slice(0, save.guests.length);
}

/** the table of a saved championship as it stands */
export const tableOf = (save: ChampionshipSave): Standing[] => standings(entrants(save), save.results);

// ---------- storage ----------
export function loadChampionship(store: Store | null = browserStore()): SavedChampionship {
  return parseSave(loadJson(KEYS.championship, store));
}

/** false when it could not be stored (storage full or disabled) */
export function saveChampionship(save: ChampionshipSave, store: Store | null = browserStore()): boolean {
  return saveItem(KEYS.championship, JSON.stringify(encodeSave(save)), store);
}

/** give up the championship in progress (or put away a finished one): the records of the ones finished stay */
export function abandonChampionship(store: Store | null = browserStore()): boolean {
  return removeItem(KEYS.championship, store);
}

/**
 * Enter the order of arrival of round `round` (0 = the first). It is the
 * next round to drive, or the one just entered by this same race: the cars
 * behind the player are still coming in when the place is settled, and
 * their order is entered again as they do. The player's own place, once
 * entered, does not move, and a round further back or further on is not
 * touched. Returns the championship as saved, or null when nothing was.
 */
export function recordRound(round: number, order: readonly string[], store: Store | null = browserStore()): ChampionshipSave | null {
  const saved = loadChampionship(store);
  if (saved.kind !== 'running' && saved.kind !== 'finished') return null;
  const save = saved.save;
  if (save.settled || !isResult(order, entrants(save))) return null;
  const again = round >= 0 && round === save.results.length - 1;
  if (round !== save.results.length && !again) return null;
  if (round >= save.rounds.length) return null;
  if (again && save.results[round].indexOf(PLAYER) !== order.indexOf(PLAYER)) return null;
  // the same order again (the results screen asks every second while cars are still racing): nothing to write
  if (again && save.results[round].every((who, i) => who === order[i])) return save;
  save.results[round] = [...order];
  return saveChampionship(save, store) ? save : null;
}

// ---------- the record of the championships finished ----------
export interface ChampionshipRecord {
  /** best final place in each championship, by difficulty */
  best: Record<string, Partial<Record<Difficulty, number>>>;
  /** titles whose prize has been paid, as "<championship>@<difficulty>": a prize is paid once */
  prizes: string[];
  /** championships taken to the last round, and those won */
  completed: number;
  won: number;
}

const prizeKey = (id: string, level: Difficulty) => `${id}@${level}`;

/** the saved record with every field of the right kind (damaged or edited saves included) */
export function parseRecord(raw: unknown): ChampionshipRecord {
  const out: ChampionshipRecord = { best: {}, prizes: [], completed: 0, won: 0 };
  if (!isObject(raw)) return out;
  const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
  if (isObject(raw.migliori)) {
    for (const [id, levels] of Object.entries(raw.migliori)) {
      if (!isObject(levels)) continue;
      const row: Partial<Record<Difficulty, number>> = {};
      for (const level of DIFFICULTIES) if (wholeIn(levels[level], 1, 99)) row[level] = levels[level];
      if (Object.keys(row).length) out.best[id] = row;
    }
  }
  if (Array.isArray(raw.premi)) out.prizes = [...new Set(raw.premi.filter((p): p is string => typeof p === 'string'))];
  out.completed = count(raw.conclusi);
  out.won = Math.min(out.completed, count(raw.vinti));
  return out;
}

export function loadRecord(store: Store | null = browserStore()): ChampionshipRecord {
  return parseRecord(loadJson(KEYS.championshipRecord, store));
}

/** whether winning a championship at a difficulty still pays its prize */
export function prizeOpen(record: ChampionshipRecord, id: string, level: Difficulty): boolean {
  return !record.prizes.includes(prizeKey(id, level));
}

/**
 * A championship driven to its last round is entered in the record, once:
 * the final place (the best one is kept, by championship and difficulty),
 * the count of those finished and won, and for a title the garage points of
 * CHAMPION_BONUS, the first time that championship is won at that
 * difficulty. Returns the championship as settled; null when there is
 * nothing to settle or the storage refused (it is tried again at the next
 * start; a prize is never paid twice).
 */
export function settleChampionship(
  store: Store | null = browserStore(),
  award: (points: number) => unknown[] | null = awardPoints,
): ChampionshipSave | null {
  const saved = loadChampionship(store);
  if (saved.kind !== 'finished' || saved.save.settled) return null;
  const save = saved.save;
  const place = playerPlace(tableOf(save));
  const record = loadRecord(store);
  const prize = place === 1 && prizeOpen(record, save.id, save.level) ? CHAMPION_BONUS[save.level] : 0;
  const write = (r: ChampionshipRecord): boolean =>
    saveItem(KEYS.championshipRecord, JSON.stringify({ migliori: r.best, premi: r.prizes, conclusi: r.completed, vinti: r.won }), store);
  const before = record.best[save.id]?.[save.level];
  const next: ChampionshipRecord = {
    best: { ...record.best, [save.id]: { ...record.best[save.id], [save.level]: before === undefined ? place : Math.min(before, place) } },
    prizes: prize > 0 ? [...record.prizes, prizeKey(save.id, save.level)] : record.prizes,
    completed: record.completed + 1,
    won: record.won + (place === 1 ? 1 : 0),
  };
  // the record first, the points after: a prize written down as paid is never paid again
  if (!write(next)) return null;
  if (prize > 0 && award(prize) === null) {
    write(record); // the points could not be saved: the title is not entered either, and is settled at the next start
    return null;
  }
  save.settled = true;
  save.prize = prize;
  return saveChampionship(save, store) ? save : null;
}
