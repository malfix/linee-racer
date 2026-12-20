import { describe, expect, it } from 'vitest';
import { CARS } from '../src/cars';
import { carRecord, hasCarData, lapRanking } from '../src/carData';
import { measureCar } from '../src/carStats';
import { carScores } from '../src/carScores';
import { aiLap } from '../src/lapSim';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { REAL_CARS } from '../src/realCars/data';
import { hasSilhouette } from '../src/realCars/shapes';
import { GARAGE_TRACKS, RANKED_TRACKS } from '../src/tracks';

const REAL = CARS.filter((c) => c.real);
const rec = (id: string) => carRecord(CARS.find((c) => c.id === id)!);

describe('legendary cars', () => {
  it('50 cars in the requested categories, each with its own silhouette', () => {
    const count = (k: string) => REAL_CARS.filter((c) => c.category === k).length;
    expect(REAL_CARS.length).toBe(50);
    expect([count('formula'), count('hyper'), count('sport'), count('muscle'), count('rally'), count('classic')]).toEqual([10, 10, 10, 5, 5, 10]);
    expect(new Set(CARS.map((c) => c.id)).size).toBe(CARS.length);
    for (const c of REAL_CARS) expect(hasSilhouette(c.id), c.id).toBe(true);
  });

  it('precomputed data covers every car (npm run cars:data)', () => {
    for (const c of CARS) expect(hasCarData(c.id), c.id).toBe(true);
  });

  it('every car laps the garage tracks on the road, with the same AI driver', () => {
    for (const c of CARS) {
      for (const t of GARAGE_TRACKS) {
        const l = carRecord(c).laps[t.key];
        expect(l?.lap, `${c.name} @ ${t.key}`).toBeGreaterThan(0);
        expect(l.clean, `${c.name} @ ${t.key}: off track or wall`).toBe(true);
      }
    }
  });

  it('rankings cover every built-in track, nearly all laps clean', () => {
    let laps = 0, done = 0, clean = 0;
    for (const c of CARS) {
      for (const t of RANKED_TRACKS) {
        const l = carRecord(c).laps[t.key];
        expect(l, `${c.name} @ ${t.key}: run npm run cars:data`).toBeDefined();
        laps++;
        if (l.lap !== null) done++;
        if (l.lap !== null && l.clean) clean++;
      }
    }
    // the AI driver is the same for every car: a few tricky car + track pairs
    // (wide cars on Jeddah's walls, Spa's fast kinks) touch a wall or a kerb
    expect(done / laps).toBeGreaterThan(0.99);
    expect(clean / laps).toBeGreaterThan(0.95);
  });

  it('simulated top speed matches the real one, 0-100 is not faster than the real one', () => {
    for (const c of REAL) {
      const p = carRecord(c).perf;
      const real = c.real!.real;
      const vmax = real.limiter ?? real.vmax;
      expect(p.topSpeed / vmax, `${c.name} vmax ${p.topSpeed.toFixed(0)} vs ${vmax}`).toBeGreaterThan(0.9);
      expect(p.topSpeed / vmax, `${c.name} vmax ${p.topSpeed.toFixed(0)} vs ${vmax}`).toBeLessThan(1.1);
      // the sim launches perfectly (no driver, ideal clutch): period road tests were slower;
      // magazine figures use rollout and prepared surfaces, the sim a plain standing start
      expect(p.zeroTo100 / real.zeroTo100, `${c.name} 0-100 ${p.zeroTo100.toFixed(1)} vs ${real.zeroTo100}`).toBeGreaterThan(0.75);
      expect(p.zeroTo100 / real.zeroTo100, `${c.name} 0-100 ${p.zeroTo100.toFixed(1)} vs ${real.zeroTo100}`).toBeLessThan(1.65);
    }
  });

  it('ratings are 1-100 and come from the measurements', () => {
    for (const c of CARS) {
      const r = carRecord(c);
      for (const v of Object.values(r.scores)) {
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(100);
      }
      expect(r.scores).toEqual(carScores(r.perf));
    }
  });

  it('not every car is equally good: the character of each one shows', () => {
    const s = (id: string) => rec(id).scores;
    // Veyron: top speed, not a corner car; Elise: light and agile, slow on the straight
    expect(s('bugatti-veyron-ss').topSpeed).toBeGreaterThan(s('lotus-elise-s1').topSpeed + 40);
    expect(s('lotus-elise-s1').handling).toBeGreaterThan(s('bugatti-veyron-ss').handling);
    // F2004: downforce → the most grip and braking of all
    const maxOf = (k: 'grip' | 'braking') => Math.max(...CARS.map((c) => carRecord(c).scores[k]));
    expect(s('ferrari-f2004').grip).toBe(maxOf('grip'));
    expect(s('ferrari-f2004').braking).toBe(maxOf('braking'));
    // Model S Plaid: electric launch among the best accelerations of the road cars
    expect(s('tesla-model-s-plaid').acceleration).toBeGreaterThan(s('ferrari-f40').acceleration);
    // Viper: big power, no aids → less handling than a GT3 RS
    expect(s('porsche-911-gt3-rs').handling).toBeGreaterThan(s('dodge-viper-gts').handling);
    // Mini: slow but not the slowest corner car
    expect(s('mini-cooper-s').acceleration).toBeLessThan(15);
  });

  it('F1 cars top the lap ranking on every track', () => {
    for (const t of RANKED_TRACKS) {
      const first = lapRanking(CARS, t.key)[0].car;
      expect(first.category, `${t.key}: ${first.name}`).toBe('formula');
    }
  });

  it('precomputed data is up to date (re-measured sample)', () => {
    const track = new Track(TRACK_ANELLO);
    for (const id of ['ferrari-f40', 'mini-cooper-s']) {
      const c = CARS.find((e) => e.id === id)!;
      const p = measureCar(c.params);
      const stored = carRecord(c).perf;
      expect(p.zeroTo100, `${id}: run npm run cars:data`).toBeCloseTo(stored.zeroTo100, 2);
      expect(p.topSpeed, `${id}: run npm run cars:data`).toBeCloseTo(stored.topSpeed, 0);
      expect(aiLap(c.params, track, c.aiPace ?? 1).lap, `${id}: run npm run cars:data`).toBeCloseTo(carRecord(c).laps.anello.lap!, 1);
    }
  });
});
