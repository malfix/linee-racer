import { carEntry, type CarEntry } from '../cars';
import { CAR_SOURCES, carData } from './pack';
import { CATEGORIES, type Category, type RealCarSpec } from './spec';

/**
 * Every car, complete and at once: for the tests and the tools. The game does
 * not have this list: it knows the index (src/carIndex.ts) and downloads the
 * cars it shows (src/carFiles.ts). The entries are built from the very data
 * the files hold, so what is tested here is what is driven there.
 */
export const CARS: CarEntry[] = CAR_SOURCES.map((s) => carEntry(carData(s)));

/** the specs as written, notes included */
export const REAL_CARS: RealCarSpec[] = CAR_SOURCES.map((s) => s.spec);

/** the English texts as written, by car id */
export const CARS_EN = Object.fromEntries(CAR_SOURCES.map((s) => [s.spec.id, s.en]));

export function carById(id: string): CarEntry {
  const c = CARS.find((e) => e.id === id);
  if (!c) throw new Error(`no car "${id}"`);
  return c;
}

/** the categories in menu order, each with its cars */
export function catalogueByCategory(): { key: Category; name: string; cars: CarEntry[] }[] {
  return CATEGORIES.map((c) => ({ ...c, cars: CARS.filter((e) => e.category === c.key) })).filter((c) => c.cars.length);
}
