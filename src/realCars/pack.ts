import type { LapRecord } from '../carData';
import { CATEGORIES, type Category } from './spec';
import type { CarData, CarMeasures, CarSource, ModelCredit } from './source';

/**
 * From the hand-written cars to what the game downloads. Run by the build
 * (tools/carPlugin.ts), never by a page: no page may import this module or
 * src/realCars/catalogue.ts (tests/menuBundle.test.ts checks it).
 *
 *  - the index: a line per car, in the start-up code. What every page needs at
 *    once: who the cars are and their order of pace
 *  - a file per car: everything else about it, downloaded when it is shown or driven
 *  - the lap table: the reference laps of all the cars, for the rankings and the championships
 *  - the credits of the 3D models
 */
const SOURCES = import.meta.glob<CarSource>('./cars/*.ts', { import: 'default', eager: true });
const MEASURES = import.meta.glob<CarMeasures>('../data/carData/*.json', { import: 'default', eager: true });
const LINES = import.meta.glob<{ credit?: ModelCredit }>('../data/carLines/*.json', { import: 'default', eager: true });

const categoryIndex = (key: Category): number => CATEGORIES.findIndex((c) => c.key === key);

/** every car, by category in menu order, then by name */
export const CAR_SOURCES: readonly CarSource[] = Object.entries(SOURCES)
  .map(([path, s]) => {
    if (path !== `./cars/${s.spec.id}.ts`) throw new Error(`src/realCars/${path.slice(2)}: its id is "${s.spec.id}", not the name of the file`);
    return s;
  })
  .sort(({ spec: a }, { spec: b }) => categoryIndex(a.category) - categoryIndex(b.category) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

export const measuresOf = (id: string): CarMeasures | undefined => MEASURES[`../data/carData/${id}.json`];
const creditOf = (id: string): ModelCredit | undefined => LINES[`../data/carLines/${id}.json`]?.credit;

/** the file of a car */
export function carData(s: CarSource): CarData {
  const { notes: _notes, ...spec } = s.spec;
  const m = measuresOf(spec.id), credit = creditOf(spec.id);
  return {
    spec, color: s.color, shape: s.shape, en: { trait: s.en.trait, description: s.en.description },
    ...(m && { perf: m.perf, laps: Object.fromEntries(Object.entries(m.laps).map(([k, l]) => [k, [l.lap, l.clean ? 1 : 0, l.vmax, l.wallHits]])) }),
    ...(credit && { credit }),
  };
}

/** a line of the index; category: its place in CATEGORIES; laps in seconds, 0 = none */
export type CarRow = [id: string, name: string, year: number, category: number, monaco: number, monza: number];

/** the lap table: per car, for each track in turn, the lap in hundredths (negative = not clean, 0 = none) and the top speed */
export interface LapFile { tracks: string[]; cars: Record<string, number[]> }

export interface CarCredit extends ModelCredit { car: string; name: string }

/** the flat ring is measured only for the tests (tests/realCars.test.ts) */
const inGame = (track: string): boolean => track !== 'anello';
const unclean = (l: LapRecord | undefined): boolean => !l || l.lap === null || !l.clean;

/** everything the build writes */
export function packCars() {
  const cars = CAR_SOURCES.map(({ spec }) => ({ spec, laps: measuresOf(spec.id)?.laps ?? {} }));
  const tracks = [...new Set(cars.flatMap((c) => Object.keys(c.laps)))].filter(inGame);
  const laps: LapFile = {
    tracks,
    cars: Object.fromEntries(cars.map((c) => [c.spec.id, tracks.flatMap((t) => {
      const l = c.laps[t];
      return l?.lap ? [Math.round(l.lap * 100) * (l.clean ? 1 : -1), l.vmax] : [0, 0];
    })])),
  };
  return {
    rows: cars.map(({ spec: s, laps: l }): CarRow => [s.id, s.name, s.year, categoryIndex(s.category), l.monaco?.lap ?? 0, l.monza?.lap ?? 0]),
    /** length of the longest car (m): every drawing of the menu is at the scale that makes it fit */
    longest: Math.max(...cars.map((c) => c.spec.dims.length)),
    /** per track, how many cars left the road, touched a wall or did not complete the reference lap */
    unclean: Object.fromEntries(tracks.map((t) => [t, cars.filter((c) => unclean(c.laps[t])).length])),
    files: CAR_SOURCES.map((s) => ({ id: s.spec.id, data: carData(s) })),
    laps,
    credits: cars.flatMap(({ spec: { id, name } }): CarCredit[] => { const c = creditOf(id); return c ? [{ car: id, name, ...c }] : []; }),
  };
}
