import { beforeEach, describe, expect, it } from 'vitest';
import { CARS } from '../src/cars';
import { carRecord } from '../src/carData';
import { completedCars, FREE_CARS, GARAGE, isUnlocked, markCompleted, unlockedCount } from '../src/garage';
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

  it('opens the 10 slowest cars at the start', () => {
    expect(unlockedCount()).toBe(FREE_CARS);
    expect(isUnlocked(GARAGE[9].id)).toBe(true);
    expect(isUnlocked(GARAGE[10].id)).toBe(false);
  });

  it('a lap with the last open car opens the next one, one at a time', () => {
    expect(markCompleted(GARAGE[0].id)).toBeNull(); // already open: nothing new
    expect(unlockedCount()).toBe(FREE_CARS);
    expect(markCompleted(GARAGE[9].id)?.id).toBe(GARAGE[10].id);
    expect(unlockedCount()).toBe(11);
    expect(markCompleted(GARAGE[9].id)).toBeNull(); // counted once
    // a lap with a car further on does not skip the chain
    markCompleted(GARAGE[20].id);
    expect(unlockedCount()).toBe(11);
    expect(markCompleted(GARAGE[10].id)?.id).toBe(GARAGE[11].id);
    expect(completedCars().has(GARAGE[20].id)).toBe(true);
  });

  it('laps saved before the garage existed count (per-track stats)', () => {
    localStorage.setItem(`linee-racer:stats:monza@${GARAGE[9].id}#nauda`, JSON.stringify({ laps: 2 }));
    localStorage.setItem(`linee-racer:stats:monaco@${GARAGE[10].id}`, JSON.stringify({ laps: 0 }));
    expect(completedCars().has(GARAGE[9].id)).toBe(true);
    expect(completedCars().has(GARAGE[10].id)).toBe(false);
    expect(unlockedCount()).toBe(11);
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
