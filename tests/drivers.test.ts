import { describe, expect, it } from 'vitest';
import { Car, DEFAULT_CAR, TYRES, type CarParams } from '../src/physics/car';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { Autopilot } from '../src/ai/autopilot';
import { Sim } from '../src/sim';
import { CARS } from '../src/realCars/catalogue';
import { measureCar } from '../src/carStats';
import { applyDriver, DRIVERS, driverById, reapplyDriverTyres, withDriver } from '../src/drivers';

describe('drivers', () => {
  it('ten drivers with unique ids, names and two traits each', () => {
    expect(DRIVERS.length).toBe(10);
    expect(new Set(DRIVERS.map((d) => d.id)).size).toBe(10);
    expect(new Set(DRIVERS.map((d) => d.name)).size).toBe(10);
    for (const d of DRIVERS) expect(d.traits.length).toBe(2);
    expect(driverById('nessuno')).toBe(DRIVERS[0]);
    expect(driverById('nauda').short).toBe('L. NAUDA');
  });

  it('each bonus changes the car and leaves the base parameters untouched', () => {
    const before = JSON.stringify(DEFAULT_CAR);
    for (const d of DRIVERS) expect(JSON.stringify(withDriver(DEFAULT_CAR, d))).not.toBe(before);
    expect(JSON.stringify(DEFAULT_CAR)).toBe(before);
  });

  it('tyre bonuses survive a tyre change', () => {
    const d = driverById('mumacher');
    const car = new Car(DEFAULT_CAR);
    car.setTyres(TYRES[2]);
    applyDriver(car, d);
    expect(car.p.mu).toBeCloseTo(TYRES[2].mu * 1.02);
    car.setTyres(TYRES[0]);
    reapplyDriverTyres(car, d);
    expect(car.p.mu).toBeCloseTo(TYRES[0].mu * 1.02);
  });

  it('off-road bonus keeps more grip on grass but nothing changes on asphalt', () => {
    const grass = (offroadGrip: number) => {
      const car = new Car({ ...DEFAULT_CAR, offroadGrip });
      car.terrain = () => ({ y: 0, mu: 0.6, roll: 0, kerb: 0 });
      car.reset(0, 0, 0);
      car.step(1 / 1000, { throttle: 0, brake: 0, steer: 0, handbrake: 0 });
      return car.wheels[0].surfMu;
    };
    expect(grass(0)).toBeCloseTo(0.6);
    expect(grass(0.4)).toBeCloseTo(0.76);
    const car = new Car({ ...DEFAULT_CAR, offroadGrip: 0.4 });
    car.reset(0, 0, 0);
    car.step(1 / 1000, { throttle: 0, brake: 0, steer: 0, handbrake: 0 });
    expect(car.wheels[0].surfMu).toBe(1);
  });
});

/** the tracks the driver bonuses are balanced on (anello: the flat test ring, a fixture) */
const BALANCE_TRACKS = ['anello', 'monaco', 'monza'];

/** flying lap of the autopilot (s) */
function lap(trackKey: string, params: CarParams): number {
  const track = new Track(trackKey === 'anello' ? TRACK_ANELLO : TRACKS.find((t) => t.key === trackKey)!.data);
  const car = new Car(params);
  const sim = new Sim(car, track);
  const i0 = track.indexAtS(track.length - 30);
  car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
  const ai = new Autopilot(track);
  let hint = i0, crossed: number | null = null, t = 0;
  let lastS = track.closest(car.x, car.z, hint).s;
  let ctl = ai.drive(car, hint, 0.016);
  for (let i = 0; i < 400_000; i++) {
    if (i % 16 === 0) {
      const q = track.closest(car.x, car.z, hint);
      hint = q.index;
      if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) {
        if (crossed === null) crossed = t; else return t - crossed;
      }
      lastS = q.s;
      ctl = ai.drive(car, hint, 0.016);
    }
    sim.step(1 / 1000, ctl);
    t += 1 / 1000;
  }
  return NaN;
}

/** bonuses that only act in situations the autopilot never meets (cold tyres, off the asphalt) */
const SITUATIONAL = new Set(['arost', 'soeb']);

describe('braking bonus', () => {
  it('braking grip shortens the stop; brake force alone does not (ABS: the tyres are the limit)', () => {
    const base = measureCar(DEFAULT_CAR).brake100;
    const grip = measureCar(withDriver(DEFAULT_CAR, driverById('nauda'))).brake100;
    const force = measureCar({ ...DEFAULT_CAR, brakeForce: DEFAULT_CAR.brakeForce * 1.1 }).brake100;
    console.log(`100-0: base ${base.toFixed(2)} m, +7% braking grip ${grip.toFixed(2)} m, +10% brake force ${force.toFixed(2)} m`);
    expect(grip).toBeLessThan(base * 0.96);
    expect(Math.abs(force - base) / base).toBeLessThan(0.03);
  });
});

describe('downforce-aware autopilot', () => {
  it('a car with downforce (Porsche 956) still laps every balance track', () => {
    const c = CARS.find((x) => x.id === 'porsche-956')!;
    const laps = BALANCE_TRACKS.map((key) => lap(key, c.params));
    console.log(`Porsche 956 autopilot: ${laps.map((l) => l.toFixed(2)).join(' / ')}`);
    for (const l of laps) expect(Number.isFinite(l)).toBe(true);
  }, 60_000);
});

describe('driver balance', () => {
  it('every bonus is worth about the same lap time, and no driver is best everywhere', () => {
    const tracks = BALANCE_TRACKS;
    const base = tracks.map((ti) => lap(ti, DEFAULT_CAR));
    const gains = DRIVERS.map((d) => tracks.map((ti, k) => ((base[k] - lap(ti, withDriver(DEFAULT_CAR, d))) / base[k]) * 100));
    const avg = (g: number[]) => g.reduce((a, b) => a + b, 0) / g.length;
    console.log(DRIVERS.map((d, i) => `${d.id.padEnd(11)} ${gains[i].map((x) => x.toFixed(2).padStart(6)).join('')}  avg ${avg(gains[i]).toFixed(2)}`).join('\n'));

    DRIVERS.forEach((d, i) => {
      const g = gains[i];
      expect(g.every(Number.isFinite), d.id).toBe(true);
      // measured with the autopilot at the limit of the car, where a bonus counts for all it is worth:
      // none is worth more than 3% on any track or 1.6% on average, and each is worth something
      expect(Math.max(...g), d.id).toBeLessThan(3);
      expect(avg(g), d.id).toBeLessThan(1.6);
      if (!SITUATIONAL.has(d.id)) expect(avg(g), d.id).toBeGreaterThan(0.1);
    });
    // the best driver changes with the track
    const bestOn = tracks.map((_, k) => gains.reduce((b, g, i) => (g[k] > gains[b][k] ? i : b), 0));
    expect(new Set(bestOn).size).toBeGreaterThan(1);
  }, 120_000);
});
