import { describe, expect, it } from 'vitest';
import { Autopilot } from '../src/ai/autopilot';
import { at, envelopeOf } from '../src/ai/envelope';
import { Car, DEFAULT_CAR, type CarInput } from '../src/physics/car';
import { CARS, carById } from '../src/realCars/catalogue';
import { Track, TRACK_ANELLO } from '../src/track/track';

/** The constant downforce of the fans of the Chaparral 2J (CarParams.suction). */
const G = 9.81, DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const p = carById('chaparral-2j').params;
const load = (c: Car) => c.wheels.reduce((s, w) => s + w.Fz, 0);

/** mean load over the last second of three at a held speed */
function loadAt(q: typeof p, v: number, draft = 0): number {
  const car = new Car(q);
  car.setSpeed(v);
  car.gear = q.gears.length;
  car.draft = draft;
  let sum = 0;
  for (let i = 0; i < 3000; i++) {
    car.step(DT, { ...idle, throttle: Math.max(0, Math.min(1, v - car.vx)) });
    if (i >= 2000) sum += load(car);
  }
  return sum / 1000;
}

describe('suction of the fans', () => {
  it('only the Chaparral 2J has it: 2,220 lb', () => {
    expect(DEFAULT_CAR.suction).toBe(0);
    expect(CARS.filter((c) => c.params.suction !== 0).map((c) => c.id)).toEqual(['chaparral-2j']);
    expect(p.suction).toBeCloseTo(2220 * 0.45359 * 9.80665, -1);
    expect(p.downforce).toBe(0);
  });

  it('at rest: weight and suction on the wheels, shared as declared, and the car neither sinks, jumps nor leans', () => {
    const car = new Car(p);
    for (let i = 0; i < 5000; i++) {
      car.step(DT, idle);
      expect(Math.abs(car.bodyY)).toBeLessThan(1e-6);
      expect(Math.abs(car.pitch)).toBeLessThan(1e-6);
    }
    expect(car.vx).toBe(0);
    expect(load(car)).toBeCloseTo(p.mass * G + p.suction, 3);
    expect(car.tel.FzF).toBeCloseTo((p.mass * G * p.b) / (p.a + p.b) + p.suction * p.suctionFront, 3);
  });

  it('dropped on the road it settles level at its ride height', () => {
    const car = new Car(p);
    car.bodyY = 0.05;
    for (let i = 0; i < 3000; i++) car.step(DT, idle);
    expect(Math.abs(car.bodyY)).toBeLessThan(1e-4);
    expect(Math.abs(car.bodyPitch)).toBeLessThan(1e-4);
  });

  it('is the same at any speed and in the wake of another car', () => {
    const all = p.mass * G + p.suction;
    for (const v of [5, 30, 80]) expect(loadAt(p, v) / all, `${v} m/s`).toBeCloseTo(1, 3);
    expect(loadAt(p, 60, 0.5) / all).toBeCloseTo(1, 3);
    // while the downforce of the air does lose some there
    const f1 = carById('ferrari-f2004').params;
    expect(loadAt(f1, 60, 0.5)).toBeLessThan(loadAt(f1, 60) * 0.98);
  });

  it('the envelope the drivers plan with has it at every speed, apart from what a wake takes', () => {
    const e = envelopeOf(p);
    expect(e.suction).toBeCloseTo(p.suction / p.mass, 9);
    for (const v of [0, 20, 80]) expect(at(e.down, v)).toBeCloseTo(e.suction, 4);
    const without = envelopeOf({ ...p, suction: 0 });
    expect(without.suction).toBe(0);
    for (const v of [4, 20, 60]) {
      // twice the load, less what the tyres lose to it: more grip by half, not by double
      expect(at(e.lat, v) / at(without.lat, v)).toBeGreaterThan(1.3);
      expect(at(e.lat, v) / at(without.lat, v)).toBeLessThan(2);
      expect(at(e.brake, v)).toBeGreaterThan(at(without.brake, v) * 1.3);
    }
  });

  it('the autopilot slows for a wake in a bend only by the downforce a wake takes', () => {
    const track = new Track(TRACK_ANELLO);
    const n = track.samples.length;
    /** pedals after one step on the line in the tightest bend, at the planned speed */
    const pedals = (q: typeof p, draft: number) => {
      const ai = new Autopilot(track), car = new Car(q);
      let i = 0;
      for (let j = 0; j < n; j++) if (Math.abs(ai.line.k[j]) > Math.abs(ai.line.k[i])) i = j;
      const s = track.samples[i], o = ai.line.offset[i];
      car.reset(s.x + s.nx * o, s.z + s.nz * o, Math.atan2(s.tx, s.tz));
      car.setSpeed(ai.plannedSpeed(car, i));
      car.draft = draft;
      const { throttle, brake } = ai.drive(car, i, 1);
      return throttle - brake;
    };
    expect(pedals(p, 0.5)).toBe(pedals(p, 0));
    const winged = { ...p, suction: 0, downforce: 12 };
    expect(pedals(winged, 0.5)).toBeLessThan(pedals(winged, 0));
  });
});
