import { CHAMPIONSHIPS, type Championship } from '../championship/series';
import { loadChampionship, recordRound, type ChampionshipSave } from '../championship/save';
import { PLAYER, roundGrid } from '../championship/standings';
import { driverById, type DriverEntry } from '../drivers';
import { isUnlocked } from '../garage';
import { DIFFICULTY } from '../opponents';
import { browserStore, type Store } from '../storage/store';

/**
 * A race that is a round of the championship in progress (?campionato=N):
 * who the rivals are and how fast each drives this round, and where the
 * order of arrival is entered. Everything else is the race of any other day.
 */
export interface ChampionshipRace {
  def: Championship;
  /** the round being driven, 0 = the first */
  round: number;
  /** the championship as last saved: with this round's result once it is entered */
  save: ChampionshipSave;
  /** the rivals in grid order (the slowest of the day on pole), and the grip share each drives at */
  drivers: DriverEntry[];
  skills: number[];
  /** this round's order of arrival has been entered */
  recorded: boolean;
  /** enter the order of arrival (PLAYER or a rival's driver id, first to last); again as the cars behind come in */
  record(order: readonly string[]): void;
}

/**
 * The championship round a session is, from its address and the save:
 *  - null: not a championship race (no ?campionato=, or a demo);
 *  - 'gone': the address names a round that is not the next one to drive
 *    (a page reloaded after its flag, an old link, a save that changed): the
 *    caller goes back to the menu, where the championship stands as saved;
 *  - else the round, and `params` now say what the save says: its car,
 *    driver, laps and difficulty, whatever the address carried.
 */
export function championshipRace(params: URLSearchParams, store: Store | null = browserStore()): ChampionshipRace | 'gone' | null {
  if (!params.has('campionato') || params.has('demo')) return null;
  const saved = loadChampionship(store);
  if (saved.kind !== 'running') return 'gone';
  const first = saved.save;
  const round = first.results.length;
  const def = CHAMPIONSHIPS.find((c) => c.id === first.id);
  if (!def || params.get('campionato') !== String(round + 1) || params.get('pista') !== first.rounds[round].track) return 'gone';
  // a car that is not open is driven as a guest, and a guest's race is nobody's result
  if (!isUnlocked(first.car)) return 'gone';
  params.set('auto', first.car);
  params.set('pilota', first.driver);
  params.set('gara', String(first.rounds[round].laps));
  params.set('difficolta', first.level);
  const level = DIFFICULTY[first.level];
  const grid = roundGrid(first.seed, first.rivals, round);
  const race: ChampionshipRace = {
    def, round, save: first,
    drivers: grid.map((g) => driverById(g.driver)),
    skills: grid.map((g) => level.min + (level.max - level.min) * g.form),
    recorded: false,
    record(order) {
      const after = recordRound(round, order, store);
      if (!after) return; // the storage refused, or another tab moved the championship on: nothing is claimed
      race.save = after;
      race.recorded = true;
    },
  };
  return race;
}

/** the order of arrival as the championship enters it: the player, or each rival's driver */
export function arrivalOrder<R extends { driver: { id: string } }>(order: readonly R[], me: R): string[] {
  return order.map((r) => (r === me ? PLAYER : r.driver.id));
}
