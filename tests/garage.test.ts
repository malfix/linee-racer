import { beforeEach, describe, expect, it } from 'vitest';
import { CARS } from '../src/cars';
import { carRecord } from '../src/carData';
import { completedCars, FREE_CARS, GARAGE, isUnlocked, markCompleted, migrateSave, parseStatsKey, SAVE_VERSION, trackTotals, unlockedCount, unlockedIds } from '../src/garage';
import { TRACKS } from '../src/tracks';
import { TRACK_GEO } from '../src/track/geo';
import { globeSvg } from '../src/menu/globe';

/** minimal localStorage for node */
class MemStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

const pace = (id: string) => {
  const l = carRecord(CARS.find((c) => c.id === id)!).laps;
  return l.monaco.lap! + l.monza.lap!;
};

describe('garage', () => {
  beforeEach(() => { (globalThis as { localStorage?: Storage }).localStorage = new MemStorage() as unknown as Storage; });

  it('holds every car once, slowest first', () => {
    expect(GARAGE).toHaveLength(CARS.length);
    expect(new Set(GARAGE.map((c) => c.id)).size).toBe(CARS.length);
    for (let i = 1; i < GARAGE.length; i++) expect(pace(GARAGE[i].id)).toBeLessThanOrEqual(pace(GARAGE[i - 1].id));
    expect(GARAGE[GARAGE.length - 1].category).toBe('formula');
  });

  it('opens the 10 slowest cars at the start, on every track', () => {
    for (const t of ['monaco', 'monza']) {
      expect(unlockedCount(t)).toBe(FREE_CARS);
      expect(isUnlocked(t, GARAGE[9].id)).toBe(true);
      expect(isUnlocked(t, GARAGE[10].id)).toBe(false);
    }
  });

  it('a lap with the last open car opens the next one, one at a time', () => {
    expect(markCompleted('monaco', GARAGE[0].id)).toBeNull(); // already open: nothing new
    expect(unlockedCount('monaco')).toBe(FREE_CARS);
    expect(markCompleted('monaco', GARAGE[9].id)?.id).toBe(GARAGE[10].id);
    expect(unlockedCount('monaco')).toBe(11);
    expect(markCompleted('monaco', GARAGE[9].id)).toBeNull(); // counted once
    // a lap with a car further on does not skip the chain
    markCompleted('monaco', GARAGE[20].id);
    expect(unlockedCount('monaco')).toBe(11);
    expect(markCompleted('monaco', GARAGE[10].id)?.id).toBe(GARAGE[11].id);
    expect(completedCars('monaco').has(GARAGE[20].id)).toBe(true);
  });

  it('unlocks are per track: a lap at Monaco opens nothing at Monza', () => {
    markCompleted('monaco', GARAGE[9].id);
    expect(isUnlocked('monaco', GARAGE[10].id)).toBe(true);
    expect(isUnlocked('monza', GARAGE[10].id)).toBe(false);
    expect(unlockedCount('monza')).toBe(FREE_CARS);
    expect(completedCars('monza').size).toBe(0);
  });

  it('laps saved before the garage existed count, on their own track', () => {
    localStorage.setItem(`linee-racer:stats:monza@${GARAGE[9].id}#nauda`, JSON.stringify({ laps: 2, distanceKm: 11.6, minutes: 4, bestLap: 101.5 }));
    localStorage.setItem(`linee-racer:stats:monza@${GARAGE[3].id}`, JSON.stringify({ laps: 1, distanceKm: 5.8, minutes: 2, bestLap: 120 }));
    localStorage.setItem(`linee-racer:stats:monaco@${GARAGE[10].id}`, JSON.stringify({ laps: 0 }));
    expect(completedCars('monza').has(GARAGE[9].id)).toBe(true);
    expect(unlockedCount('monza')).toBe(11);
    expect(unlockedCount('monaco')).toBe(FREE_CARS);
    expect(completedCars('monaco').has(GARAGE[10].id)).toBe(false);
    const tot = trackTotals('monza');
    expect(tot.laps).toBe(3);
    expect(tot.distanceKm).toBeCloseTo(17.4, 5);
    expect(tot.best).toEqual({ lap: 101.5, carId: GARAGE[9].id });
    expect(trackTotals('monaco').best).toBeNull();
  });

  describe('unlocks are kept when the order changes', () => {
    const ids = (track: string, garage = GARAGE) => unlockedIds(track, completedCars(track), garage);
    /** a lap at Monza with each of the first n cars, in order */
    const drive = (n: number) => { for (let i = 0; i < n; i++) markCompleted('monza', GARAGE[i].id); };
    const move = (from: number, to: number) => {
      const g = [...GARAGE];
      g.splice(to, 0, ...g.splice(from, 1));
      return g;
    };

    it('a free car never driven that moves up the order stays open, and so does everything else', () => {
      drive(3); drive(20); // laps with cars 0-2, then 0-19: car 20 is the last one open, cars 3.. were driven
      localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ monza: GARAGE.slice(0, 20).filter((_, i) => i !== 3).map((c) => c.id) }));
      const had = ids('monza');
      expect(had.size).toBe(21);
      const g = move(3, 25); // the undriven free car is now beyond the frontier
      const now = ids('monza', g);
      for (const id of had) expect(now.has(id), id).toBe(true);
      expect(isUnlocked('monza', GARAGE[3].id, completedCars('monza'), g)).toBe(true);
      expect(isUnlocked('monza', g[24].id, completedCars('monza'), g)).toBe(false);
    });

    it('neighbours swapping at the frontier lock nothing', () => {
      drive(19); // car 19 is the last one open, not driven yet
      const had = ids('monza');
      expect(had.has(GARAGE[19].id)).toBe(true);
      const g = move(19, 18);
      const now = ids('monza', g);
      for (const id of had) expect(now.has(id), id).toBe(true);
      expect(unlockedCount('monza', completedCars('monza'), g)).toBeGreaterThanOrEqual(20);
    });

    it('a new car, wherever it lands, locks nothing that was open', () => {
      drive(GARAGE.length);
      const fresh = { ...GARAGE[0], id: 'new-car', name: 'New car' };
      for (const at of [0, 5, 30, GARAGE.length]) {
        const g = [...GARAGE];
        g.splice(at, 0, fresh);
        const now = ids('monza', g);
        for (const c of GARAGE) expect(now.has(c.id), `${c.id} with the new car at ${at}`).toBe(true);
        // the new car follows the usual rule: open after a lap with the car before it
        expect(now.has('new-car')).toBe(true);
      }
      // Monaco, never driven: the first ten of the order, the new car among them
      expect([...ids('monaco', [fresh, ...GARAGE])]).toEqual(['new-car', ...GARAGE.slice(0, FREE_CARS - 1).map((c) => c.id)]);
    });

    it('a locked new car in the middle does not hide the cars unlocked after it', () => {
      drive(15); // cars 0-15 open
      const g = [...GARAGE];
      // a new car right after an undriven one: locked, with open cars behind it
      localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ monza: GARAGE.slice(0, 15).filter((_, i) => i !== 12).map((c) => c.id) }));
      g.splice(13, 0, { ...GARAGE[0], id: 'new-car', name: 'New car' });
      const done = completedCars('monza');
      expect(isUnlocked('monza', 'new-car', done, g)).toBe(false);
      expect(isUnlocked('monza', GARAGE[15].id, done, g)).toBe(true);
      expect(unlockedCount('monza', done, g)).toBe(13); // the run without a gap stops at the new car
      expect(unlockedIds('monza', done, g).size).toBe(16);
    });

    it('data saved before unlocks were stored is brought over once, by the order of that version', () => {
      // version 0: only the laps were saved; the first 12 cars of that order driven at Spa
      const v0 = ['mini-cooper-s', 'mercedes-300sl', 'mercedes-g63-6x6', 'porsche-959-dakar', 'mustang-boss-302', 'jaguar-e-type',
        'shelby-gt500-1967', 'vw-golf-gti-mk1', 'shelby-cobra-427', 'renault-5-turbo-2', 'bmw-m3-e30', 'lancia-stratos', 'detomaso-pantera'];
      localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ spa: v0.slice(8, 10) }));
      localStorage.setItem(`linee-racer:stats:spa@${v0[10]}#nauda`, JSON.stringify({ laps: 1 }));
      localStorage.setItem(`linee-racer:stats:spa@${v0[11]}`, JSON.stringify({ laps: 3 }));
      expect(localStorage.getItem('linee-racer:versione')).toBeNull();
      const reversed = [...GARAGE].reverse(); // any order at all
      const now = unlockedIds('spa', completedCars('spa'), reversed);
      for (const id of v0) expect(now.has(id), id).toBe(true);
      expect(localStorage.getItem('linee-racer:versione')).toBe(String(SAVE_VERSION));
      expect(JSON.parse(localStorage.getItem('linee-racer:sbloccate-pista')!)).toEqual({ spa: v0 });
      // a track never driven gets no entry: its free cars are those of the current order
      expect(unlockedCount('monza')).toBe(FREE_CARS);
    });

    it('the migration runs once and does not touch newer data', () => {
      localStorage.setItem('linee-racer:versione', String(SAVE_VERSION));
      localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ spa: [GARAGE[9].id] }));
      migrateSave();
      expect(localStorage.getItem('linee-racer:sbloccate-pista')).toBeNull();
      expect(unlockedCount('spa')).toBe(FREE_CARS + 1);
    });
  });

  it('damaged or edited save data never throws', () => {
    const shapes = ['{"monza":5}', '{"monza":"ferrari-f40"}', '{"monza":{"a":1}}', '{"monza":[1,null,{"x":2}]}', '[]', 'null', '7', '"x"', '{bad', ''];
    for (const key of ['linee-racer:completate-pista', 'linee-racer:sbloccate-pista']) {
      for (const shape of shapes) {
        (globalThis as { localStorage?: Storage }).localStorage = new MemStorage() as unknown as Storage;
        localStorage.setItem(key, shape);
        expect(completedCars('monza').size, shape).toBe(0);
        expect(unlockedCount('monza'), shape).toBe(FREE_CARS);
        expect(isUnlocked('monza', GARAGE[0].id), shape).toBe(true);
        expect(markCompleted('monza', GARAGE[9].id)?.id, shape).toBe(GARAGE[10].id);
        expect(unlockedCount('monza'), shape).toBe(FREE_CARS + 1);
      }
    }
    localStorage.setItem('linee-racer:completate-pista', JSON.stringify({ monza: [GARAGE[9].id, 5, null] }));
    expect([...completedCars('monza')]).toEqual([GARAGE[9].id]);
  });

  it('reads the statistics keys of every format', () => {
    expect(parseStatsKey('linee-racer:stats:monza')).toEqual({ track: 'monza', car: null });
    expect(parseStatsKey('linee-racer:stats:monza@ferrari-f40')).toEqual({ track: 'monza', car: 'ferrari-f40' });
    expect(parseStatsKey('linee-racer:stats:custom-abc@ferrari-f40#nauda')).toEqual({ track: 'custom-abc', car: 'ferrari-f40' });
    expect(parseStatsKey('linee-racer:setup')).toBeNull();
  });
});

describe('globe', () => {
  it('every circuit of the game has its place on the globe', () => {
    for (const t of TRACKS) expect(TRACK_GEO[t.key], t.key).toBeDefined();
  });

  it('puts the circuit near the middle of the visible side', () => {
    const svg = globeSvg(...TRACK_GEO.monza);
    const dot = /class="g-dot" cx="([-\d.]+)" cy="([-\d.]+)"/.exec(svg)!;
    expect(Math.hypot(Number(dot[1]), Number(dot[2]))).toBeLessThan(15);
    expect(svg).toContain('class="g-land"');
    expect(svg.length).toBeLessThan(60_000);
  });
});
