import { CREDITS, LAPS } from 'virtual:cars';
import { carInfo } from './carIndex';
import { carEntry, type CarEntry } from './cars';
import type { CarCredit, LapFile } from './realCars/pack';
import type { CarData } from './realCars/source';

/**
 * What the pages download about the cars, when they need it (the build writes
 * the files, tools/carPlugin.ts):
 *  - a car: specs, silhouette, colour, texts in both languages, measures (about 1.5 kB)
 *  - the lap table: every car on every circuit, for the rankings and the championships
 *  - the credits of the 3D models
 *
 * Each is asked for once and kept for the page. The names carry a hash of the
 * content, and the service worker stores them all with the rest of the build:
 * a car never opened online is there offline.
 *
 * A download that fails is tried again once. Unlike a line drawing, a car can
 * not do without its file: then the promise rejects and whoever asked says so
 * (the menu where the car would be, the race with the panel of src/boot.ts).
 * The next request starts over.
 */
export type Get = (url: string) => Promise<unknown>;

/** a file is waited for this long (ms), twice */
const PATIENCE = 8000;

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * A JSON file of the build, tried again once (src/render/lineModels.ts has it too).
 * "failed to fetch": the words by which src/boot.ts knows a download that failed.
 */
export const download: Get = (url) => fetchJson(url).catch(() => fetchJson(url)).catch((err: unknown) => {
  throw new Error(`failed to fetch ${url.slice(url.lastIndexOf('/') + 1)} (${err instanceof Error ? err.message : String(err)})`);
});

const fileUrl = (name: string, hash: string): string => `${import.meta.env.BASE_URL}assets/${name}-${hash}.json`;

/** asks once; a failure is forgotten, so the next request tries again */
export function once<T>(run: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => (p ??= run().catch((err: unknown) => { p = null; throw err; }));
}

// ---------- cars ----------
const ready = new Map<string, CarEntry>();
const asking = new Map<string, Promise<CarEntry>>();

/** a car, if it is already here */
export const loadedCar = (id: string): CarEntry | null => ready.get(id) ?? null;

/** a car; rejects when its file can not be had */
export function loadCar(id: string, get: Get = download): Promise<CarEntry> {
  const info = carInfo(id);
  if (!info) return Promise.reject(new Error(`no car "${id}"`));
  let p = asking.get(id);
  if (!p) {
    p = get(fileUrl(`car-${id}`, info.hash)).then((data) => {
      const c = carEntry(data as CarData);
      ready.set(id, c);
      return c;
    });
    asking.set(id, p);
    p.catch(() => { asking.delete(id); });
  }
  return p;
}

// ---------- the lap table ----------
export interface RefLap { lap: number; clean: boolean; vmax: number }

export class LapTable {
  private readonly at: Map<string, number>;
  constructor(private readonly file: LapFile) { this.at = new Map(file.tracks.map((t, i) => [t, 2 * i])); }

  /** the reference lap of a car on a built-in track; null where it has none */
  lap(carId: string, track: string): RefLap | null {
    const row = this.file.cars[carId], i = this.at.get(track);
    return row && i !== undefined && row[i] ? { lap: Math.abs(row[i]) / 100, clean: row[i] > 0, vmax: row[i + 1] } : null;
  }

  /** the cars that have a lap on a track, the fastest first */
  ranking<C extends { id: string }>(cars: readonly C[], track: string): { car: C; lap: RefLap }[] {
    return cars
      .flatMap((car) => { const lap = this.lap(car.id, track); return lap ? [{ car, lap }] : []; })
      .sort((a, b) => a.lap.lap - b.lap.lap);
  }
}

let table: LapTable | null = null;
export const loadedLaps = (): LapTable | null => table;
export const loadLaps = once(async () => (table = new LapTable(await download(fileUrl('laps', LAPS)) as LapFile)));

// ---------- the credits ----------
export const loadCredits = once(() => download(fileUrl('credits', CREDITS)) as Promise<CarCredit[]>);
