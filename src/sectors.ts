import { recordStorageKey } from './storage/keys';
import { loadItem, saveItem } from './storage/store';

/**
 * Sector timing: the lap is split into equal sectors. Tracks per-sector bests,
 * the splits of the best lap (for live comparison) and the ideal lap.
 * Pure logic + localStorage persistence.
 */

export interface SectorEvent {
  /** 0-based sector just completed */
  sector: number;
  /** time of this sector (s) */
  time: number;
  /** vs the same sector of the best lap (s, + = slower), null if no best lap */
  vsBestLap: number | null;
  /** new personal best for this sector */
  personalBest: boolean;
}

interface Saved {
  best: (number | null)[];
  bestLapSectors: number[] | null;
}

export class SectorTimer {
  readonly count: number;
  readonly bounds: number[];
  best: (number | null)[];
  bestLapSectors: number[] | null;
  /** sector times of the current lap so far */
  current: number[] = [];
  private lastSplitT = 0;
  private active = false;

  /**
   * `persist` false: the saved bests are read but never written (a demo lap
   * driven by the autopilot is not the player's).
   */
  constructor(readonly trackLength: number, readonly key: string | null, count = 3, private persist = true) {
    this.count = count;
    this.bounds = Array.from({ length: count - 1 }, (_, i) => ((i + 1) * trackLength) / count);
    const saved = key ? SectorTimer.load(key) : null;
    this.best = saved?.best?.length === count ? saved.best : Array(count).fill(null);
    this.bestLapSectors = saved?.bestLapSectors?.length === count ? saved.bestLapSectors : null;
  }

  get ideal(): number | null {
    return this.best.every((b) => b !== null) ? (this.best as number[]).reduce((a, b) => a + b, 0) : null;
  }

  /** called when the car crosses the line (lap start) */
  startLap(): void {
    this.current = [];
    this.lastSplitT = 0;
    this.active = true;
  }

  /** a reset/teleport invalidates the lap: stop timing until the next line crossing */
  invalidate(): void {
    this.active = false;
  }

  private close(lapT: number): SectorEvent {
    const sector = this.current.length;
    const time = lapT - this.lastSplitT;
    this.lastSplitT = lapT;
    this.current.push(time);
    const ref = this.bestLapSectors?.[sector];
    const prevBest = this.best[sector];
    const personalBest = prevBest === null || time < prevBest;
    return { sector, time, vsBestLap: ref === undefined ? null : time - ref, personalBest };
  }

  /** call every frame during a lap: returns an event when an intermediate sector line is crossed */
  update(s: number, lapT: number): SectorEvent | null {
    if (!this.active || this.current.length >= this.count - 1) return null;
    const b = this.bounds[this.current.length];
    // progress between the line and the boundary (ignore the wrap right after the start)
    if (s >= b && s < b + this.trackLength / this.count) return this.close(lapT);
    return null;
  }

  /** lap completed (clean): last sector + update bests. Returns the last sector's event. */
  finishLap(lapT: number, newBestLap: boolean): SectorEvent | null {
    if (!this.active || this.current.length !== this.count - 1) return null;
    const ev = this.close(lapT);
    this.current.forEach((t, i) => {
      const b = this.best[i];
      if (b === null || t < b) this.best[i] = t;
    });
    if (newBestLap) this.bestLapSectors = [...this.current];
    this.save();
    return ev;
  }

  private save(): void {
    if (!this.key || !this.persist) return;
    const data: Saved = { best: this.best, bestLapSectors: this.bestLapSectors };
    saveItem(recordStorageKey('sectors', this.key), JSON.stringify(data));
  }

  /** the saved bests, or null; a damaged save (wrong kinds of values) counts as none */
  static load(key: string): Saved | null {
    return parseSectors(loadItem(recordStorageKey('sectors', key)));
  }
}

const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** only lists of times (or null for "no time yet") are accepted */
export function parseSectors(json: string | null): Saved | null {
  try {
    const o: unknown = json ? JSON.parse(json) : null;
    if (!o || typeof o !== 'object') return null;
    const { best, bestLapSectors } = o as Record<string, unknown>;
    if (!Array.isArray(best) || !best.every((b) => b === null || time(b))) return null;
    const lap = Array.isArray(bestLapSectors) && bestLapSectors.every(time) ? (bestLapSectors as number[]) : null;
    return { best: best as (number | null)[], bestLapSectors: lap };
  } catch {
    return null;
  }
}
