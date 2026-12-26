import { measureCar, type CarPerformance } from './carStats';
import { carScores, type CarScores } from './carScores';
import type { CarEntry } from './cars';

export interface LapRecord {
  /** AI flying lap (s), null if not completed */
  lap: number | null;
  /** no off-track, no wall hits */
  clean: boolean;
  vmax: number;
  wallHits: number;
}

export interface CarRecord {
  perf: CarPerformance;
  scores: CarScores;
  /** per built-in track key */
  laps: Record<string, LapRecord>;
}

const cache = new WeakMap<CarEntry, CarRecord>();

/**
 * Measured data of a car: precomputed by `npm run cars:data` (the physics
 * is deterministic) and part of the car's file; measured on the spot if
 * missing (e.g. a car just added).
 */
export function carRecord(c: CarEntry): CarRecord {
  let r = cache.get(c);
  if (r) return r;
  const { perf: stored, laps = {} } = c.data;
  const perf = stored
    ? Object.fromEntries(Object.entries(stored).map(([k, v]) => [k, v ?? NaN])) as unknown as CarPerformance
    : measureCar(c.params);
  r = {
    perf,
    scores: carScores(perf),
    laps: Object.fromEntries(Object.entries(laps).map(([k, [lap, clean, vmax, wallHits]]) => [k, { lap, clean: clean === 1, vmax, wallHits }])),
  };
  cache.set(c, r);
  return r;
}
