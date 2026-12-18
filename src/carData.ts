import data from './data/carData.json';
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

const DATA = data as unknown as Record<string, { perf: Record<string, number | null>; scores: CarScores; laps: Record<string, LapRecord> }>;
const cache = new Map<string, CarRecord>();

/**
 * Measured data of a car: precomputed by `npm run cars:data` (the physics
 * is deterministic), measured on the spot if missing (e.g. a car just added).
 */
export function carRecord(c: CarEntry): CarRecord {
  let r = cache.get(c.id);
  if (r) return r;
  const d = DATA[c.id];
  if (d) {
    const perf = Object.fromEntries(Object.entries(d.perf).map(([k, v]) => [k, v ?? NaN])) as unknown as CarPerformance;
    r = { perf, scores: d.scores, laps: d.laps };
  } else {
    const perf = measureCar(c.params);
    r = { perf, scores: carScores(perf), laps: {} };
  }
  cache.set(c.id, r);
  return r;
}

/** ids present in the precomputed data */
export function hasCarData(id: string): boolean {
  return id in DATA;
}

/** all cars ranked by AI lap time on a track (completed laps first) */
export function lapRanking(cars: CarEntry[], trackKey: string): { car: CarEntry; lap: LapRecord }[] {
  return cars
    .map((car) => ({ car, lap: carRecord(car).laps[trackKey] }))
    .filter((x) => x.lap?.lap != null)
    .sort((a, b) => a.lap.lap! - b.lap.lap!);
}
