import { decodeLineModel, type LineModel } from './lineModel';

/**
 * Which cars have a line model, and how it is fetched: one small file per
 * car, downloaded when that car is about to be shown and kept for the page.
 * The files are part of the build (a name with a hash, stored by the service
 * worker with everything else), so a car never opened online is there offline.
 *
 * A car without a file, or whose file does not arrive or is not readable,
 * keeps the look it always had (src/realCars/shapes.ts): never an error.
 */
const FILES = import.meta.glob<string>('../data/carLines/*.json', { query: '?url&no-inline', import: 'default', eager: true });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]));

/** a car's file is waited for this long (ms), then the race starts with the old look */
const PATIENCE = 6000;

const ready = new Map<string, LineModel | null>();
const asked = new Map<string, Promise<LineModel | null>>();

export const hasLineModel = (id: string): boolean => URLS.has(id);

/** the model of a car if it has been loaded; null when it has none or it is not here yet */
export function lineModelOf(id: string): LineModel | null {
  return ready.get(id) ?? null;
}

async function download(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** fetch the model of a car (once); resolves to null, never rejects, when there is none to be had */
export function loadLineModel(id: string, get: (url: string) => Promise<unknown> = download): Promise<LineModel | null> {
  const url = URLS.get(id);
  if (!url) return Promise.resolve(null);
  let p = asked.get(id);
  if (!p) {
    p = get(url).then((raw) => {
      const m = decodeLineModel(raw);
      ready.set(id, m);
      return m;
    }).catch((err: unknown) => {
      console.warn(`line model of ${id}: ${err instanceof Error ? err.message : String(err)}`);
      asked.delete(id); // the next screen may try again
      return null;
    });
    asked.set(id, p);
  }
  return p;
}
