import { describe, expect, it } from 'vitest';
import { Car, type CarInput } from '../src/physics/car';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { Autopilot } from '../src/ai/autopilot';

const DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

function run(car: Car, seconds: number, input: CarInput, stop?: (c: Car) => boolean): number {
  let t = 0;
  while (t < seconds) {
    car.step(DT, input);
    t += DT;
    if (stop?.(car)) break;
  }
  return t;
}

describe('car physics', () => {
  it('0-100 km/h in a plausible time (4–9 s)', () => {
    const car = new Car();
    const t = run(car, 20, { ...idle, throttle: 1 }, (c) => c.vx >= 100 / 3.6);
    console.log(`0-100: ${t.toFixed(2)} s, gear ${car.gear}`);
    expect(t).toBeGreaterThan(4);
    expect(t).toBeLessThan(9);
  });

  it('top speed plausible (200–290 km/h)', () => {
    const car = new Car();
    run(car, 90, { ...idle, throttle: 1 });
    const kmh = car.vx * 3.6;
    console.log(`top speed: ${kmh.toFixed(0)} km/h`);
    expect(kmh).toBeGreaterThan(200);
    expect(kmh).toBeLessThan(290);
  });

  it('brakes 100→0 in 30–50 m with ABS', () => {
    const car = new Car();
    car.vx = 100 / 3.6;
    car.gear = 3;
    const z0 = car.z;
    run(car, 10, { ...idle, brake: 1 }, (c) => c.vx < 0.1);
    const dist = car.z - z0;
    console.log(`100-0: ${dist.toFixed(1)} m`);
    expect(dist).toBeGreaterThan(30);
    expect(dist).toBeLessThan(50);
  });

  it('steady cornering: lateral accel bounded by grip, no NaN', () => {
    const car = new Car();
    car.vx = 20;
    car.gear = 3;
    run(car, 8, { ...idle, throttle: 0.3, steer: 0.3 });
    const ay = car.yawRate * car.speed;
    console.log(`steady corner: ${car.speed.toFixed(1)} m/s, ay ${(ay / 9.81).toFixed(2)} g`);
    expect(Number.isFinite(car.x)).toBe(true);
    expect(car.yawRate).toBeGreaterThan(0); // steer left → turn left
    expect(Math.abs(ay)).toBeLessThan(car.p.mu * 1.08 * 9.81);
  });

  it('steering assist: full keyboard lock at speed keeps tyres at peak, no spin', () => {
    const hold = (assist: boolean) => {
      const car = new Car();
      car.vx = 30;
      car.gear = 4;
      let maxBeta = 0;
      for (let i = 0; i < 4000; i++) {
        const thr = Math.max(0, Math.min(1, (30 - car.vx) * 0.5));
        const steer = assist ? car.assistSteer(1) : 1;
        car.step(DT, { throttle: thr, brake: 0, steer, handbrake: 0 });
        maxBeta = Math.max(maxBeta, Math.abs(Math.atan2(car.vy, car.vx)));
      }
      return { car, maxBeta, ay: Math.abs(car.yawRate * car.speed) / 9.81 };
    };
    const on = hold(true);
    const off = hold(false);
    console.log(
      `assist ON: alphaF ${(on.car.tel.alphaF * 57.3).toFixed(1)}° ay ${on.ay.toFixed(2)} g beta ${(on.maxBeta * 57.3).toFixed(1)}° | ` +
        `OFF: alphaF ${(off.car.tel.alphaF * 57.3).toFixed(1)}° ay ${off.ay.toFixed(2)} g beta ${(off.maxBeta * 57.3).toFixed(1)}°`,
    );
    expect(Math.abs(on.car.tel.alphaF)).toBeLessThan(on.car.alphaPeak * 1.05);
    expect(on.maxBeta).toBeLessThan(0.15);
    expect(on.ay).toBeGreaterThan(0.9); // near max grip, not timid
  });

  it('stays still when idle', () => {
    const car = new Car();
    run(car, 5, idle);
    expect(Math.hypot(car.x, car.z)).toBeLessThan(0.01);
  });

  it('holding brake at standstill engages reverse and moves backwards', () => {
    const car = new Car();
    run(car, 3, { ...idle, brake: 1 });
    expect(car.gear).toBe(-1);
    expect(car.vx).toBeLessThan(-1);
  });

  it('lift-off/handbrake in a fast corner makes the rear step out', () => {
    const car = new Car();
    car.vx = 25;
    car.gear = 3;
    run(car, 1, { ...idle, throttle: 0.4, steer: 0.25 });
    run(car, 0.6, { ...idle, steer: 0.25, handbrake: 1 });
    // rear slip larger than front → oversteer
    expect(Math.abs(car.tel.alphaR)).toBeGreaterThan(Math.abs(car.tel.alphaF));
  });
});

describe('track', () => {
  const track = new Track(TRACK_ANELLO);

  it('has a sensible length', () => {
    console.log(`track length: ${track.length.toFixed(0)} m, samples ${track.samples.length}`);
    expect(track.length).toBeGreaterThan(1500);
    expect(track.length).toBeLessThan(4000);
  });

  it('autopilot completes a lap staying on the road', () => {
    const car = new Car();
    const start = track.indexAtS(track.length - 40);
    const smp = track.samples[start];
    car.reset(smp.x, smp.z, track.headingAt(start));
    const ai = new Autopilot(track);
    let hint = start;
    let maxLat = 0;
    let crossed: number | null = null;
    let lastS = track.closest(car.x, car.z, hint).s;
    let t = 0;
    let ctl = ai.drive(car, hint, 0.016);
    for (let i = 0; i < 200_000; i++) {
      if (i % 16 === 0) {
        const q = track.closest(car.x, car.z, hint);
        hint = q.index;
        maxLat = Math.max(maxLat, Math.abs(q.lateral));
        if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) {
          if (crossed === null) crossed = t;
          else break;
        }
        lastS = q.s;
        ctl = ai.drive(car, hint, 0.016);
      }
      car.step(DT, ctl);
      t += DT;
    }
    const lap = crossed === null ? NaN : t - crossed;
    console.log(`autopilot lap: ${lap.toFixed(2)} s, max lateral ${maxLat.toFixed(1)} m`);
    expect(lap).toBeGreaterThan(30);
    expect(lap).toBeLessThan(120);
    expect(maxLat).toBeLessThan(TRACK_ANELLO.width / 2);
  });

  it('closest() finds samples and lateral offsets', () => {
    const smp = track.samples[100];
    const q = track.closest(smp.x + smp.nx * 3, smp.z + smp.nz * 3);
    expect(q.index).toBe(100);
    expect(q.lateral).toBeCloseTo(3, 1);
  });
});
