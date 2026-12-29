import { loadCar, loadedCar } from '../carFiles';
import { carInfo } from '../carIndex';
import type { CarEntry } from '../cars';
import type { DriverEntry } from '../drivers';
import { GARAGE } from '../garage';
import { lineup, type Entrant } from '../lineup';
import type { RaceRules } from '../raceRules';
import { lineModelWithin } from '../render/lineModels';

/** the opponents of a race, decided before anything is downloaded: their cars are asked for with the player's */
export interface GridPlan {
  entrants: Entrant[];
  /** the drivers in the same order; undefined = drawn at the start */
  drivers?: DriverEntry[];
  /** the grip share of each, in the same order: a championship round; undefined = spread over the level */
  skills?: number[];
}

/** `fixed`: the grid of the race of the day or of a championship round, which is not drawn */
export function planGrid(carId: string, rules: RaceRules, fixed: GridPlan | null): GridPlan {
  if (fixed) return fixed;
  const own = carInfo(carId);
  return { entrants: own ? lineup(own, rules, GARAGE) : Array.from({ length: rules.opponents }, () => ({ id: carId, cls: 0 })) };
}

/**
 * The cars of the opponents that are not the player's: data and drawing. One
 * whose data cannot be had is replaced by the player's own car: the race goes on.
 */
export async function loadGrid(plan: GridPlan, own: string, patience: number): Promise<void> {
  const ids = [...new Set(plan.entrants.map((e) => e.id))].filter((id) => id !== own);
  const missing = new Set<string>();
  await Promise.all(ids.map((id) => Promise.all([loadCar(id), lineModelWithin(id, patience)]).catch(() => { missing.add(id); })));
  // (in a championship the class stays: it says who the points are shared with)
  for (const e of plan.entrants) if (missing.has(e.id)) { e.id = own; if (!plan.skills) e.cls = 0; }
}

/** the entries of a loaded grid */
export function entriesOf(plan: GridPlan, own: CarEntry): CarEntry[] {
  return plan.entrants.map((e) => loadedCar(e.id) ?? own);
}
