import { loadGhost } from '../ghost';
import { loadStats } from '../stats';

/**
 * The best lap of a track + car + driver is stored twice: with the ghost of
 * that lap and in the driving statistics. The ghost is big and can fail to
 * save (or be dropped to make room), so neither copy alone is the record:
 * the record is the faster of the two.
 */
export function bestLapOf(...laps: (number | null | undefined)[]): number | null {
  let best: number | null = null;
  for (const lap of laps) {
    if (typeof lap !== 'number' || !Number.isFinite(lap) || lap <= 0) continue;
    if (best === null || lap < best) best = lap;
  }
  return best;
}

/** the stored record for a record key (what the race and the menus should show) */
export function storedBestLap(recKey: string): number | null {
  return bestLapOf(loadGhost(recKey)?.lapTime, loadStats(recKey).bestLap);
}

/** a lap is a new record only below the stored one */
export function isNewBest(lap: number, best: number | null): boolean {
  return best === null || lap < best;
}

/** a lap time as m:ss.mmm (1:23.456) */
export function formatLap(t: number): string {
  const ms = Math.round(t * 1000);
  const m = Math.floor(ms / 60000);
  return `${m}:${((ms - m * 60000) / 1000).toFixed(3).padStart(6, '0')}`;
}
