import { describe, expect, it } from 'vitest';
import { Car, type CarInput } from '../src/physics/car';

const DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const deg = (r: number) => (r * 180) / Math.PI;

function run(car: Car, seconds: number, input: CarInput, each?: (c: Car) => void): void {
  for (let t = 0; t < seconds; t += DT) {
    car.step(DT, input);
    each?.(car);
  }
}

describe('suspension and slopes', () => {
  it('at rest: body settles, loads equal the static weight', () => {
    const car = new Car();
    run(car, 3, idle);
    const total = car.wheels.reduce((s, w) => s + w.Fz, 0);
    expect(Math.abs(car.bodyY)).toBeLessThan(0.002);
    expect(Math.abs(total - car.p.mass * 9.81)).toBeLessThan(50);
  });

  it('braking dives the nose and loads the front', () => {
    const car = new Car();
    car.setSpeed(25);
    car.gear = 3;
    const static_ = car.wheels[0].Fz;
    run(car, 0.6, { ...idle, brake: 1 });
    console.log(`braking: pitch ${deg(car.bodyPitch).toFixed(2)}°, front load ${static_.toFixed(0)} → ${car.wheels[0].Fz.toFixed(0)} N`);
    expect(car.bodyPitch).toBeLessThan(-0.005); // nose down
    expect(car.wheels[0].Fz).toBeGreaterThan(static_ * 1.2);
  });

  it('cornering rolls the body 1–3.5° at ~1 g, outside wheels loaded', () => {
    const car = new Car();
    car.setSpeed(20);
    car.gear = 3;
    for (let i = 0; i < 4000; i++) {
      car.step(DT, { ...idle, throttle: Math.max(0, (20 - car.vx) * 0.5), steer: car.assistSteer(0.6) });
    }
    console.log(`corner: ay ${(car.ay / 9.81).toFixed(2)} g, roll ${deg(car.bodyRoll).toFixed(2)}°`);
    // turning left → body leans right → left side up → roll > 0
    expect(deg(car.bodyRoll)).toBeGreaterThan(1);
    expect(deg(car.bodyRoll)).toBeLessThan(3.5);
    expect(car.wheels[1].Fz).toBeGreaterThan(car.wheels[0].Fz); // FR (outside) > FL
  });

  it('on a 10% uphill, a car at rest without brakes rolls backwards', () => {
    const car = new Car();
    car.ground = (_x, z) => 0.1 * z; // heading 0 = +z = uphill
    car.reset(0, 0, 0);
    run(car, 3, idle);
    console.log(`10% slope after 3 s: vx ${car.vx.toFixed(2)} m/s`);
    expect(car.vx).toBeLessThan(-1);
  });

  it('a bump unloads then reloads the wheels and settles', () => {
    const car = new Car();
    car.ground = (_x, z) => (z > 30 && z < 36 ? 0.12 * Math.sin(((z - 30) / 6) * Math.PI) : 0);
    car.reset(0, 0, 0);
    car.setSpeed(20);
    car.gear = 3;
    let minF = Infinity, maxF = 0;
    run(car, 3, { ...idle, throttle: 0.3 }, (c) => {
      minF = Math.min(minF, c.wheels[0].Fz);
      maxF = Math.max(maxF, c.wheels[0].Fz);
    });
    console.log(`bump: front-left load ${minF.toFixed(0)}–${maxF.toFixed(0)} N`);
    expect(Number.isFinite(car.bodyY)).toBe(true);
    expect(minF).toBeLessThan(2000);
    expect(maxF).toBeGreaterThan(5000);
    expect(Math.abs(car.bodyPitch)).toBeLessThan(0.02);
  });

  it('a bump higher than its travel throws the car up, off its bump stops, and it settles all the same', () => {
    const car = new Car();
    car.ground = (_x, z) => (z > 30 && z < 36 ? 0.25 * Math.sin(((z - 30) / 6) * Math.PI) : 0);
    car.reset(0, 0, 0);
    car.setSpeed(20);
    car.gear = 3;
    let deepest = 0, high = 0, hops = 0, up = false;
    run(car, 5, { ...idle, throttle: 0.3 }, (c) => {
      deepest = Math.max(deepest, c.wheels[0].comp / c.p.bumpTravel);
      high = Math.max(high, c.bodyY);
      const now = c.wheels.every((w) => w.Fz === 0);
      if (now && !up) hops++;
      up = now;
    });
    expect(deepest).toBeGreaterThan(car.p.stopAt);
    expect(high).toBeLessThan(0.7);
    expect(hops).toBeLessThanOrEqual(2);
    expect(Math.abs(car.bodyPitch)).toBeLessThan(0.005);
    expect(Math.abs(car.bodyY)).toBeLessThan(0.005);
  });
});
