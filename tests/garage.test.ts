import { beforeEach, describe, expect, it } from 'vitest';
import { CARS } from '../src/cars';
import { carRecord } from '../src/carData';
import { completedCars, FREE_CARS, GARAGE, isUnlocked, markCompleted, parseStatsKey, trackTotals, unlockedCount } from '../src/garage';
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
