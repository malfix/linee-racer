import { download, type Get } from '../carFiles';
import { decodeLineModel, type LineModel } from './lineModel';

/**
 * The line models of the cars, and how one is fetched: a small file per car,
 * downloaded when that car is about to be shown and kept for the page. The
 * files are part of the build (a name with a hash, stored by the service
 * worker with everything else), so a car never opened online is there offline.
 *
 * A file that does not arrive or is not readable is never an error: the car
 * is shown as the plain stand-in of its size (src/render/standIn.ts), the file
 * is asked for again now and then (`lineModelLater`), and whoever shows the car
 * puts the drawing in its place when it comes.
 */
const FILES = import.meta.glob<string>('../data/carLines/*.json', { query: '?url&no-inline', import: 'default', eager: true });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]));

const ready = new Map<string, LineModel>();
const asked = new Map<string, Promise<LineModel | null>>();
const later = new Map<string, Promise<LineModel | null>>();
const missed = new Set<string>();

export const hasLineModel = (id: string): boolean => URLS.has(id);

/** the model of a car if it is here; null when it is not (yet) */
export function lineModelOf(id: string): LineModel | null {
  return ready.get(id) ?? null;
}

/** the model of a car was asked for and did not come: show the stand-in, there is nothing to wait for */
export const lineModelMissed = (id: string): boolean => missed.has(id) || !hasLineModel(id);

/** Fetch the model of a car (once); resolves to null, never rejects, when there is none to be had. */
export const loadLineModel = (id: string, get: Get = download): Promise<LineModel | null> => request(id, get, false);

/** `quiet`: one more attempt at a file already said to be missing */
function request(id: string, get: Get, quiet: boolean): Promise<LineModel | null> {
  const url = URLS.get(id);
  if (!url) return Promise.resolve(null);
  let p = asked.get(id);
  if (!p) {
    p = get(url).then((raw) => {
      const m = decodeLineModel(raw);
      ready.set(id, m);
      missed.delete(id);
      return m;
    }).catch((err: unknown) => {
      if (!quiet) console.warn(`line model of ${id}: ${err instanceof Error ? err.message : String(err)}`);
      missed.add(id);
      asked.delete(id); // it may be asked for again
      return null;
    });
    asked.set(id, p);
  }
  return p;
}

/** a file that did not come is asked for again after so long (ms), each time counted from the answer before */
const AGAIN = [3000, 8000, 20000, 45000, 90000];

/**
 * The model of a car that is being shown without it: what a request still
 * under way brings or, one after the other, a few more. Null when none did:
 * the next screen that shows the car starts over.
 */
export function lineModelLater(id: string, get: Get = download, waits: readonly number[] = AGAIN): Promise<LineModel | null> {
  if (!hasLineModel(id)) return Promise.resolve(null);
  let p = later.get(id);
  if (!p) {
    p = (async () => {
      let m = await (asked.get(id) ?? null);
      for (const wait of waits) {
        if (m) break;
        await new Promise((r) => { setTimeout(r, wait); });
        m = await request(id, get, true);
      }
      return m;
    })().finally(() => later.delete(id));
    later.set(id, p);
  }
  return p;
}

/** the model of a car if it comes within so long (ms), else null: the request goes on, for `lineModelLater` */
export function lineModelWithin(id: string, patience: number): Promise<LineModel | null> {
  return Promise.race([loadLineModel(id), new Promise<null>((r) => { setTimeout(() => r(null), patience); })]);
}
