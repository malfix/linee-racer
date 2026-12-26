import { LONGEST, ROWS, UNCLEAN } from 'virtual:cars';
import { CATEGORIES, type Category } from './realCars/spec';

/**
 * The cars as every page knows them: a line each, part of the start-up code.
 * What a car is made of (specs, shape, texts, measures) is a file of its own,
 * downloaded when the car is shown or driven (src/carFiles.ts).
 */
export interface CarInfo {
  id: string;
  name: string;
  year: number;
  category: Category;
  /** reference laps on the two tracks of the garage (s), null when there is none */
  laps: { monaco: number | null; monza: number | null };
  /** part of the name of its file */
  hash: string;
}

export const CAR_INDEX: readonly CarInfo[] = ROWS.map(([id, name, year, cat, monaco, monza, hash]) => (
  { id, name, year, category: CATEGORIES[cat].key, laps: { monaco: monaco || null, monza: monza || null }, hash }));

const BY_ID = new Map(CAR_INDEX.map((c) => [c.id, c]));
export const carInfo = (id: string | null | undefined): CarInfo | undefined => (id ? BY_ID.get(id) : undefined);

/** length of the longest car (m) */
export const LONGEST_CAR = LONGEST;

/** the categories that have cars, in menu order */
export const CAR_CATEGORIES = CATEGORIES.filter((c) => CAR_INDEX.some((e) => e.category === c.key));

/** share of the cars whose reference AI lap of a circuit left the road, touched a wall or was not completed */
export function uncleanShare(trackKey: string): number {
  return (UNCLEAN[trackKey] ?? CAR_INDEX.length) / CAR_INDEX.length;
}

/** place of a car among all by reference lap on a track of the garage, and how many have one; null without a lap */
export function garageRank(c: CarInfo, track: keyof CarInfo['laps'], cars: readonly CarInfo[] = CAR_INDEX): { place: number; of: number } | null {
  const mine = c.laps[track];
  if (mine === null) return null;
  const laps = cars.flatMap((e) => e.laps[track] ?? []);
  return { place: 1 + laps.filter((l) => l < mine).length, of: laps.length };
}
