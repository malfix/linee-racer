/** Driving statistics per track, saved in the browser. */
export interface DrivingStats {
  laps: number;
  /** km driven */
  distanceKm: number;
  /** minutes driven */
  minutes: number;
  /** km/h */
  topSpeed: number;
  /** seconds, null if no clean lap yet */
  bestLap: number | null;
  /** wall hits over 3 m/s */
  wallHits: number;
}

const EMPTY: DrivingStats = { laps: 0, distanceKm: 0, minutes: 0, topSpeed: 0, bestLap: null, wallHits: 0 };
const key = (track: string) => `linee-racer:stats:${track}`;

export function loadStats(track: string): DrivingStats {
  try {
    const s = localStorage.getItem(key(track));
    return s ? { ...EMPTY, ...JSON.parse(s) } : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

export function saveStats(track: string, st: DrivingStats): void {
  try {
    localStorage.setItem(key(track), JSON.stringify(st));
  } catch {
    /* storage disabled */
  }
}
