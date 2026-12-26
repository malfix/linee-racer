import { beforeEach, describe, expect, it } from 'vitest';
import { newChampionship, loadChampionship, saveChampionship } from '../src/championship/save';
import { CHAMPIONSHIPS, classCars, roundsFor } from '../src/championship/series';
import { CAR_INDEX, garageRank, type CarInfo } from '../src/carIndex';
import { LapTable, loadCar, loadedCar, once } from '../src/carFiles';
import { DRIVERS } from '../src/drivers';
import { awardPoints, carCost, FREE_CARS, GARAGE, garageProgress, missingPoints, raceMultiplier } from '../src/garage';
import { Nav, pageStep, type NavItem } from '../src/menu/nav';
import { carById } from '../src/realCars/catalogue';
import { carData, CAR_SOURCES, packCars } from '../src/realCars/pack';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { carOutput } from '../tools/carPlugin';
import { memoryStore } from './helpers/racePage';

/**
 * The garage to come: what holds with 54 cars must hold with 124, reached a
 * batch at a time. The cars added here are copies of the present ones under
 * other ids, with other laps (tools/simGarage.mjs builds the whole game so).
 */
const paceOf = (c: CarInfo): number => c.laps.monaco! + c.laps.monza!;
const inOrder = (cars: readonly CarInfo[]): CarInfo[] => [...cars].sort((a, b) => paceOf(b) - paceOf(a) || a.name.localeCompare(b.name));

/** the garage grown to `n` cars, the new ones anywhere in the order: from slower than all to faster than all */
function grown(n: number): CarInfo[] {
  const extra = Array.from({ length: Math.max(0, n - CAR_INDEX.length) }, (_, i): CarInfo => {
    const from = CAR_INDEX[(i * 17) % CAR_INDEX.length], k = 0.9 + ((i * 37) % 21) / 100;
    return { ...from, id: `sim-${i}`, name: `Sim ${i}`, laps: { monaco: from.laps.monaco! * k, monza: from.laps.monza! * k } };
  });
  return inOrder([...CAR_INDEX, ...extra]);
}

/** the free cars, as they have been since the versions already published */
const FREE = GARAGE.filter((c) => garageProgressFresh().has(c.id)).map((c) => c.id);
function garageProgressFresh(): ReadonlySet<string> {
  (globalThis as { localStorage?: Storage }).localStorage = memoryStore() as unknown as Storage;
  return garageProgress().open;
}
const save = (points: number, cars: readonly string[]): void => {
  localStorage.setItem('linee-racer:versione', '2');
  localStorage.setItem('linee-racer:garage', JSON.stringify({ punti: points, auto: cars }));
};

describe('a garage of any size', () => {
  beforeEach(() => { (globalThis as { localStorage?: Storage }).localStorage = memoryStore() as unknown as Storage; });

  it('the price of a car follows the number of cars: the whole garage asks for 1 to 1.5 times the 660 points of 54 cars', () => {
    expect([54, 70, 80, 90, 100, 124].map(carCost)).toEqual([15, 15, 13, 11, 10, 8]);
    for (let n = 54; n <= 250; n++) {
      const total = (n - FREE_CARS) * carCost(n);
      expect(total, `${n} cars`).toBeGreaterThanOrEqual(660);
      expect(total, `${n} cars`).toBeLessThanOrEqual(990);
      // never dearer when cars are added
      expect(carCost(n + 1), `${n} cars`).toBeLessThanOrEqual(carCost(n));
    }
    expect([FREE_CARS, FREE_CARS + 1, 1000, 5000].map(carCost)).toEqual([15, 15, 1, 1]);
  });

  it('with 124 cars a car opens at least every two laps of the average circuit', () => {
    const km = TRACKS.map((t) => new Track(t.data).length / 1000), avg = km.reduce((a, b) => a + b, 0) / km.length;
    expect(carCost(124)).toBeLessThanOrEqual(2 * avg);
    // a one-lap race won on MEDIO is worth one car, a three-lap one a handful
    expect(avg * raceMultiplier(1, 'medio')).toBeGreaterThan(carCost(124));
    const garage = grown(124);
    let laps = 0;
    while (garageProgress(garage).next) { expect(awardPoints(avg, garage)!.length).toBeLessThanOrEqual(1); laps++; }
    expect(laps).toBeLessThan(200);
    expect(garageProgress(garage).open.size).toBe(124);
  });

  it('the points shown for each locked car are the ones that open it', () => {
    const garage = grown(124);
    awardPoints(30, garage);
    const missing = missingPoints(garageProgress(garage), garage);
    const [id, points] = [...missing][7];
    awardPoints(points - 1, garage);
    expect(garageProgress(garage).open.has(id)).toBe(false);
    awardPoints(1, garage);
    expect(garageProgress(garage).open.has(id)).toBe(true);
  });

  // 4887787 had 50 cars, 91bf420 has 54, both at 15 points a car: a save is the points and the cars open then
  it.each([['4887787', 50], ['91bf420', 54]] as const)('a save of %s keeps every car and point through any batches of new cars', (_version, cars) => {
    const then = [...FREE, ...GARAGE.map((c) => c.id).filter((id) => !FREE.includes(id))].slice(0, cars);
    for (const points of [0, 7, 15, 100, 333, 599.5, 660, 2000]) {
      for (const batches of [[60, 61, 80, 124], [124], [70, 95, 110, 124, 200]]) {
        const had = then.slice(0, Math.min(cars, FREE_CARS + Math.floor(points / 15)));
        save(points, had);
        let open: ReadonlySet<string> = garageProgress().open;
        for (const id of had) expect(open.has(id), id).toBe(true);
        for (const n of batches) {
          const g = garageProgress(grown(n));
          for (const id of open) expect(g.open.has(id), `${points} points, ${n} cars: ${id}`).toBe(true);
          expect(g.points).toBe(points);
          // the next car is never further than the price of one
          expect(g.need).toBeLessThanOrEqual(g.cost);
          open = g.open;
        }
      }
    }
  });

  it('a car added below the free ones does not open by itself, and locks none of them', () => {
    const slow: CarInfo = { ...GARAGE[0], id: 'sim-slow', name: 'Sim slow', laps: { monaco: 900, monza: 900 } };
    const g = garageProgress(inOrder([slow, ...GARAGE]));
    expect([...g.open].sort()).toEqual([...FREE].sort());
    expect(g.next?.id).toBe('sim-slow');
  });

  it('what is opened by the new cars themselves is saved at once: the batch after can not take it back', () => {
    save(300, FREE);
    const { open } = garageProgress(grown(124));
    expect(open.size).toBe(FREE_CARS + Math.floor(300 / carCost(124)));
    // the last ones opened are the news of the garage, wherever they are in the order
    expect([...open].slice(0, FREE_CARS).sort()).toEqual([...FREE].sort());
    expect(new Set(JSON.parse(localStorage.getItem('linee-racer:garage')!).auto)).toEqual(open);
  });

  it('the classes are balanced, and a championship in progress keeps its car and its rounds', () => {
    // thirty cars slower than all the others: every cut moves
    const garage = [...Array.from({ length: 30 }, (_, i): CarInfo => ({ ...GARAGE[0], id: `sim-slow-${i}` })), ...GARAGE];
    const sizes = CHAMPIONSHIPS.map((_, i) => classCars(i, garage).length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    // a car of the third class today that is of another class then
    const car = classCars(2, GARAGE).slice(-1)[0];
    expect(classCars(2, garage).some((c) => c.id === car.id)).toBe(false);
    const store = memoryStore();
    const s = newChampionship({ id: CHAMPIONSHIPS[2].id, level: 'medio', car: car.id, driver: DRIVERS[0].id, rounds: roundsFor(TRACKS.slice(0, CHAMPIONSHIPS[2].rounds).map((t) => t.key), () => 120), seed: 7 });
    expect(saveChampionship(s, store)).toBe(true);
    expect(loadChampionship(store)).toEqual({ kind: 'running', save: s });
  });
});

describe('the files of the cars', () => {
  it('a file holds what the source says without the notes, and its name changes with its content', () => {
    const pack = packCars(), { files, module } = carOutput(pack);
    expect(files.size).toBe(CAR_SOURCES.length + 2);
    expect([...files.keys()].every((n) => /^(car-[a-z0-9-]+|laps|credits)-[A-Za-z0-9]{6}\.json$/.test(n))).toBe(true);
    for (const text of files.values()) expect(text).not.toContain('"notes"');
    for (const c of CAR_INDEX) expect(module, c.id).toContain(`"${c.hash}"`);
    const [first] = pack.files;
    const other = carOutput({ ...pack, files: [{ ...first, data: { ...first.data, color: 1 } }, ...pack.files.slice(1)] });
    const name = (o: { files: Map<string, string> }) => [...o.files.keys()].find((n) => n.startsWith(`car-${first.id}-`));
    expect(name(other)).not.toBe(name({ files }));
  });

  it('a car is asked for once; a failure is said, forgotten, and asked for again', async () => {
    const src = CAR_SOURCES.find((s) => s.spec.id === 'honda-nsx')!;
    await expect(loadCar('honda-nsx', () => Promise.reject(new Error('failed to fetch')))).rejects.toThrow(/failed to fetch/);
    expect(loadedCar('honda-nsx')).toBeNull();
    let asked = 0;
    const ok = () => { asked++; return Promise.resolve(JSON.parse(JSON.stringify(carData(src))) as unknown); };
    const [a, b] = await Promise.all([loadCar('honda-nsx', ok), loadCar('honda-nsx', ok)]);
    expect(a).toBe(b);
    expect(asked).toBe(1);
    expect(loadedCar('honda-nsx')).toBe(a);
    expect(a.params).toEqual(carById('honda-nsx').params);
    await expect(loadCar('no-such-car')).rejects.toThrow('no car');
    let calls = 0;
    const get = once(async () => { calls++; if (calls === 1) throw new Error('x'); return carData(src); });
    await expect(get()).rejects.toThrow('x');
    await get(); await get();
    expect(calls).toBe(2);
  });

  it('the lap table says what the measures say, and ranks by it', () => {
    const table = new LapTable(packCars().laps);
    const src = CAR_SOURCES[0], stored = carData(src).laps!;
    for (const [track, [lap, clean, vmax]] of Object.entries(stored)) {
      if (track === 'anello') continue;
      expect(table.lap(src.spec.id, track)).toEqual(lap === null ? null : { lap, clean: clean === 1, vmax });
    }
    expect(table.lap('no-such-car', 'monza')).toBeNull();
    expect(table.lap(src.spec.id, 'custom-x')).toBeNull();
    const monza = table.ranking(CAR_INDEX, 'monza');
    expect(monza).toHaveLength(CAR_INDEX.length);
    monza.forEach(({ car }, i) => expect(garageRank(car, 'monza')!.place).toBeLessThanOrEqual(i + 1));
  });
});

describe('moving ten cars at a time', () => {
  /** an element that only has to be focused */
  const el = () => ({ classList: { toggle: () => undefined, add: () => undefined, remove: () => undefined }, addEventListener: () => undefined, querySelector: () => null, scrollIntoView: () => undefined, setAttribute: () => undefined, removeAttribute: () => undefined }) as unknown as HTMLElement;

  it('stops at the ends, where one more step goes round', () => {
    expect([pageStep(0, 1, 124), pageStep(120, 1, 124), pageStep(5, -1, 124), pageStep(0, 1, 3)]).toEqual([10, 123, 0, 2]);
    const nav = new Nav();
    nav.set(Array.from({ length: 124 }, (): NavItem => ({ el: el() })), { horizontal: true });
    nav.ready();
    nav.handle('pageDown'); nav.handle('pageDown');
    expect(nav.index).toBe(20);
    nav.handle('pageUp');
    expect(nav.index).toBe(10);
  });

  it('a value with many choices pages by itself', () => {
    const nav = new Nav(), went: number[] = [];
    nav.set([{ el: el(), page: (d) => { went.push(d); } }, { el: el() }]);
    nav.ready();
    nav.handle('pageDown'); nav.handle('pageUp');
    expect(went).toEqual([1, -1]);
    expect(nav.index).toBe(0);
  });
});
