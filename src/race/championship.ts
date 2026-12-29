import { CHAMPIONSHIPS, type Championship } from '../championship/series';
import { guestDrivers, loadChampionship, recordRound, type ChampionshipSave } from '../championship/save';
import { PLAYER, roundForm, roundGrid } from '../championship/standings';
import { driverById } from '../drivers';
import { isUnlocked } from '../garage';
import { DIFFICULTY } from '../opponents';
import { setRules } from '../raceRules';
import { browserStore, type Store } from '../storage/store';
import type { GridPlan } from './grid';

/**
 * A race that is a round of the championship in progress (?campionato=N):
 * who is on the grid, in what and how fast each drives this round, and where
 * the order of arrival is entered. Everything else is the race of any other day.
 */
export interface ChampionshipRace {
  def: Championship;
  /** the round being driven, 0 = the first */
  round: number;
  /** the championship as last saved: with this round's result once it is entered */
  save: ChampionshipSave;
  /** the opponents, class by class and the fastest of the day first, with the grip share each drives at */
  grid: GridPlan;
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
 *    driver, laps, difficulty and rules, whatever the address carried.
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
  setRules(params, first.rules);
  if (first.rounds[round].changeable) params.set('meteo', 'variabile');
  const level = DIFFICULTY[first.level];
  const guests = guestDrivers(first);
  const field = [
    ...first.guests.map((g, i) => ({ ...g, driver: guests[i], form: roundForm(first.seed, first.rivals.length + i, round) })),
    ...roundGrid(first.seed, first.rivals, round).map((g) => ({ id: first.cars[first.rivals.indexOf(g.driver)], cls: 0, ...g })),
  ].sort((a, b) => a.cls - b.cls);
  const race: ChampionshipRace = {
    def, round, save: first,
    grid: {
      entrants: field.map(({ id, cls }) => ({ id, cls })),
      drivers: field.map((f) => driverById(f.driver)),
      skills: field.map((f) => level.min + (level.max - level.min) * f.form),
    },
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

/** the order of arrival as the championship enters it: the player, or each rival's driver; not the cars of the other classes */
export function arrivalOrder<R extends { driver: { id: string }; cls?: number }>(order: readonly R[], me: R): string[] {
  return order.filter((r) => (r.cls ?? 0) === (me.cls ?? 0)).map((r) => (r === me ? PLAYER : r.driver.id));
}
