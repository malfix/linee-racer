import { describe, expect, it } from 'vitest';
import { CARS, CARS_EN, REAL_CARS } from '../src/realCars/catalogue';
import { carRecord } from '../src/carData';
import { measureCar } from '../src/carStats';
import { carScores } from '../src/carScores';
import { aiLap } from '../src/lapSim';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { LapTable } from '../src/carFiles';
import { measuresOf, packCars } from '../src/realCars/pack';
import { buildParams, CATEGORIES, gearing } from '../src/realCars/spec';
import { GARAGE_TRACKS, RANKED_TRACKS } from '../src/tracks';
import { carsSection } from '../tools/carDocs';

const REAL = CARS.filter((c) => c.real);
const rec = (id: string) => carRecord(CARS.find((c) => c.id === id)!);

/** the cars with no declared 0-100, though they pass 100 km/h, and why: a figure shown as declared is published, never an estimate */
const NO_0_100: Record<string, string> = {
  'bugatti-type-35': 'a car of the 1920s: nobody measured it',
  'citroen-ds': 'for this version only times to 60 mph were found, and its notes say so',
  'chevrolet-chevelle-ss': 'only a time to 60 mph, of the El Camino with the same engine, was found, and its notes give it',
  'pontiac-gto': 'for the Tri-Power engine only times to 60 mph were found, and its notes say so',
  'trabant-601': 'the one figure found (21 s) cannot stand next to the 22.5 s published from 0 to 80 km/h, and its notes say so',
  'audi-r18': 'no published figure was found for the racing car',
  'lotus-49': 'no published figure was found for the racing car',
  'ferrari-f1-75': 'no published figure was found for the racing car',
  'porsche-917k': 'no published figure was found for the racing car',
  'jeep-willys': 'no published figure was found, and its notes say so',
  'lotus-seven': 'only times to 60 mph were found, and its notes say so',
  'chaparral-2j': 'no published figure was found for the racing car',
  'porsche-959-dakar': 'no published figure was found for the rally raid car',
  'chevrolet-corvette-c1': 'only times to 60 mph were found, and its notes give them',
  'porsche-550-spyder': 'only a time to 60 mph was found, and its notes give it',
  'ferrari-250-gto': 'only a time to 60 mph was found, and its notes give it',
  'dodge-charger-rt-1969': 'only a time to 60 mph was found, and its notes give it',
  'alfa-giulia-gta': 'no published figure was found for the racing car',
  'buick-gnx': 'only a time to 60 mph was found, and its notes give it',
  'toyota-mr2': 'only a time to 60 mph is sure: the one 0-100 found repeats its number, and its notes say so',
  'ford-mustang-1965': 'for this version only times to 60 mph were found, and its notes say so',
  'hummer-h1': 'for this version only times to 60 mph were found, and its notes give them',
  'tesla-cybertruck': 'the figures were seen only in search results, one with a footnote nobody read (a rollout, perhaps), and its notes give them',
};

describe('legendary cars', () => {
  it('every category has its cars, every car a file of its own and a silhouette', () => {
    const files = Object.keys(import.meta.glob('../src/realCars/cars/*.ts'));
    expect(REAL_CARS).toHaveLength(files.length);
    for (const { key } of CATEGORIES) expect(REAL_CARS.filter((c) => c.category === key).length, key).toBeGreaterThanOrEqual(5);
    expect(new Set(CARS.map((c) => c.id)).size).toBe(files.length);
    for (const c of CARS) expect(c.data.shape.b.length, c.id).toBeGreaterThan(3);
  });

  it('precomputed data covers every car (npm run cars:data)', () => {
    for (const c of CARS) expect(measuresOf(c.id), c.id).toBeDefined();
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
      // GT40 Mk II: its declared 330 km/h contradicts its own published drag. 933 lb at 200 mph (CdA 0.848 m²) takes
      // 400 kW at the wheels at 330 km/h, and the engine gives 362 at the crank: 297 km/h is what the two allow
      const least = c.id === 'ford-gt40-mk2' ? 0.89 : 0.9;
      expect(p.topSpeed / vmax, `${c.name} vmax ${p.topSpeed.toFixed(0)} vs ${vmax}`).toBeGreaterThan(least);
      expect(p.topSpeed / vmax, `${c.name} vmax ${p.topSpeed.toFixed(0)} vs ${vmax}`).toBeLessThan(1.1);
      // a car whose maker gives less than 100 km/h has no such time, and nobody made one up; nor for those of NO_0_100
      expect(real.zeroTo100 === null, c.name).toBe(real.vmax < 100 || c.id in NO_0_100);
      if (real.zeroTo100 === null) continue;
      // the sim launches perfectly (no driver, ideal clutch): period road tests were slower;
      // magazine figures use rollout and prepared surfaces, the sim a plain standing start
      expect(p.zeroTo100 / real.zeroTo100, `${c.name} 0-100 ${p.zeroTo100.toFixed(1)} vs ${real.zeroTo100}`).toBeGreaterThan(0.75);
      expect(p.zeroTo100 / real.zeroTo100, `${c.name} 0-100 ${p.zeroTo100.toFixed(1)} vs ${real.zeroTo100}`).toBeLessThan(1.65);
    }
  });

  it('a top speed that is an estimate is not shown as declared, and the notes say so in both languages', () => {
    const estimated = CARS.filter((c) => c.real?.real.vmaxEstimated);
    expect(estimated.map((c) => c.id).sort()).toEqual(['chaparral-2j', 'lotus-49']);
    for (const c of estimated) {
      expect(REAL_CARS.find((r) => r.id === c.id)!.notes, c.id).toMatch(/stima/);
      expect(CARS_EN[c.id].notes, c.id).toMatch(/estimate/);
      expect(carsSection().split('\n').find((l) => l.startsWith(`| ${c.name} |`)), c.id).toMatch(/ \| \d+ \(—\) \| /);
    }
  });

  it('ratings are 1-100 and come from the measurements', () => {
    for (const c of CARS) {
      const r = carRecord(c);
      expect(r.scores, `${c.id}: run npm run cars:data`).toEqual(measuresOf(c.id)!.scores);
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
    // F1-75: ground effect, twice the downforce of the F2004 → the most grip of all; after it, the F2004
    const byGrip = [...CARS].sort((a, b) => carRecord(b).perf.lateralG - carRecord(a).perf.lateralG).map((c) => c.id);
    expect(byGrip.slice(0, 2)).toEqual(['ferrari-f1-75', 'ferrari-f2004']);
    const maxOf = (k: 'grip' | 'braking') => Math.max(...CARS.map((c) => carRecord(c).scores[k]));
    expect(s('ferrari-f1-75').grip).toBe(maxOf('grip'));
    expect(s('ferrari-f1-75').braking).toBe(maxOf('braking'));
    // Model S Plaid: electric launch among the best accelerations of the road cars
    expect(s('tesla-model-s-plaid').acceleration).toBeGreaterThan(s('ferrari-f40').acceleration);
    // Viper: big power, no aids → less handling than a GT3 RS
    expect(s('porsche-911-gt3-rs').handling).toBeGreaterThan(s('dodge-viper-gts').handling);
    // Mini: slow but not the slowest corner car
    expect(s('mini-cooper-s').acceleration).toBeLessThan(15);
  });

  it('F1 cars top the lap ranking on every track', () => {
    const table = new LapTable(packCars().laps);
    for (const t of RANKED_TRACKS) {
      const first = table.ranking(CARS, t.key)[0].car;
      expect(first.category, `${t.key}: ${first.name}`).toBe('formula');
    }
  });

  it('racing set-up comes from the car, not from the category it is listed in', () => {
    const car = (id: string) => CARS.find((c) => c.id === id)!;
    /** front ride frequency (Hz) of the built parameters */
    const rideHz = (id: string) => {
      const p = car(id).params;
      return Math.sqrt(p.springFront / ((p.mass * (p.b / (p.a + p.b))) / 2)) / (2 * Math.PI);
    };
    // the road-going Delta sits among the competition cars: road suspension, lock and exhaust
    const delta = car('lancia-delta-evo');
    expect(delta.category).toBe('formula');
    expect(delta.real!.race).toBeFalsy();
    expect(rideHz('lancia-delta-evo')).toBeCloseTo(1.6, 2);
    expect(delta.params.maxSteer).toBe(0.55);
    expect(delta.engine.exhaust).toBe(0.4);
    // real racing cars listed among the classics: racing lock and an open exhaust
    for (const id of ['bmw-m1-procar', 'ferrari-250-gto']) {
      expect(car(id).real!.race, id).toBe(true);
      expect(car(id).params.maxSteer, id).toBe(0.42);
      expect(car(id).engine.exhaust, id).toBe(0.9);
    }
    // every other road car keeps the ride of its category, every racing car its own
    expect(rideHz('ferrari-f40')).toBeCloseTo(1.8, 2);
    expect(rideHz('shelby-cobra-427')).toBeCloseTo(1.25, 2);
    expect(rideHz('ferrari-f2004')).toBeCloseTo(4, 2);
    for (const c of REAL) {
      if (c.real!.race) expect(c.engine.exhaust === 0.9 || c.real!.engine.kind === 'elettrico', c.id).toBe(true);
      else expect(c.engine.exhaust, c.id).toBeLessThan(0.9);
    }
  });

  it('published gear ratios are used exactly as they are, and a declared top speed never moves the gears', () => {
    const viper = REAL_CARS.find((c) => c.id === 'dodge-viper-gts')!;
    const p = buildParams(viper);
    expect(p.gears).toEqual([2.66, 1.78, 1.3, 1, 0.74, 0.5]);
    expect(p.finalDrive).toBe(3.07);
    for (const c of REAL_CARS) {
      const g = gearing(c);
      expect(g.gears.length, c.id).toBe(c.gearbox.gears);
      for (let i = 1; i < g.gears.length; i++) expect(g.gears[i], `${c.id} gear ${i + 1}`).toBeLessThan(g.gears[i - 1]);
      expect(gearing({ ...c, real: { ...c.real, vmax: c.real.vmax * 1.2 } }), c.id).toEqual(g);
      // rebuilt or published, first gear is a first gear: from the Fiat 500's (23 km/h at peak power, as published) to the Le Mans cars'
      const first = ((c.engine.redline * 2 * Math.PI) / 60 / (g.gears[0] * g.finalDrive)) * buildParams(c).wheelRadius * 3.6;
      if (g.gears.length > 1) { expect(first, c.id).toBeGreaterThan(c.id === 'fiat-500' ? 20 : 25); expect(first, c.id).toBeLessThan(180); }
    }
    // the ratios without an axle: the final drive is the one that gives the speed at the redline
    const f40 = REAL_CARS.find((c) => c.id === 'ferrari-f40')!, g = gearing(f40);
    expect(g.gears).toEqual([2.77, 1.71, 1.23, 0.96, 0.77]);
    expect(((f40.engine.redline * 2 * Math.PI) / 60 / (0.77 * g.finalDrive)) * buildParams(f40).wheelRadius * 3.6).toBeCloseTo(f40.gearbox.topKmh!, 6);
  });

  it('a rear grip factor of its own only with a physical reason: the swing axles of the 300 SL', () => {
    expect(REAL_CARS.filter((c) => c.rearGrip !== undefined).map((c) => c.id)).toEqual(['mercedes-300sl']);
  });

  it('racing tyres of the 1960s by period: each class grips more than the one before', () => {
    const mu = (id: string) => CARS.find((c) => c.id === id)!.params.mu;
    expect([mu('ferrari-250-gto'), mu('ford-gt40-mk2'), mu('porsche-917k')]).toEqual([1.15, 1.25, 1.35]);
  });

  it('V8 voice: flat-plane where the spec says so, cross-plane on the big American ones', () => {
    const crank = (id: string) => CARS.find((c) => c.id === id)!.engine.crossplane;
    expect(crank('corvette-c8-z06')).toBe(false); // LT6: 5.5 l, flat-plane
    expect(crank('audi-rs6-c5')).toBe(true); // 4.2 l, cross-plane: small, and not American
    expect(crank('ferrari-f40')).toBe(false);
    expect(crank('camaro-zl1-1le')).toBe(true);
    expect(crank('shelby-cobra-427')).toBe(true);
    expect(crank('ford-gt40-mk2')).toBe(true);
    expect(crank('honda-nsx')).toBeUndefined();
  });

  it('an electric motor holds its torque to the base speed, then constant power', () => {
    for (const id of ['rimac-nevera', 'tesla-model-s-plaid']) {
      const c = CARS.find((e) => e.id === id)!;
      const e = c.real!.engine;
      const P = e.cv * 735.5;
      const base = (P / e.nm) * 60 / (2 * Math.PI); // rpm where peak torque × speed = peak power
      const curve = c.params.torqueCurve;
      const at = (rpm: number) => {
        const i = curve.findIndex(([n]) => n >= rpm);
        const [n0, t0] = curve[Math.max(0, i - 1)], [n1, t1] = curve[i];
        return n1 === n0 ? t1 : t0 + ((t1 - t0) * (rpm - n0)) / (n1 - n0);
      };
      expect(base, id).toBeGreaterThan(4000);
      expect(base, id).toBeLessThan(e.redline / 2);
      for (const rpm of [600, base * 0.5, base * 0.95]) expect(at(rpm), `${id} @ ${rpm.toFixed(0)}`).toBeGreaterThan(e.nm * 0.99);
      for (const [n, tq] of curve) {
        const power = tq * n * 2 * Math.PI / 60;
        expect(power, `${id} @ ${n}`).toBeLessThanOrEqual(P * 1.002); // torque is stored in whole Nm
        expect(tq, `${id} @ ${n}`).toBeLessThanOrEqual(e.nm);
        // above the base speed the motor gives its full power, not a fraction of it
        if (n > base * 1.05) expect(power, `${id} @ ${n}`).toBeGreaterThan(P * 0.97);
      }
      expect(c.layout).toContain('· elettrica ·');
      expect(c.layout).not.toContain('motore');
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
      expect(aiLap(c.params, track).lap, `${id}: run npm run cars:data`).toBeCloseTo(carRecord(c).laps.anello.lap!, 1);
    }
  });
});
