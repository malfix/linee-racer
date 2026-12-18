import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';

const DT = 1 / 1000;
const full = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };

describe('manual gearbox', () => {
  it('stays in gear: hits the limiter instead of upshifting', () => {
    const car = new Car();
    car.manual = true;
    for (let i = 0; i < 6000; i++) car.step(DT, full);
    expect(car.gear).toBe(1);
    expect(car.rpm).toBeGreaterThan(car.p.redlineRpm - 300);
    const v1 = car.vx;
    car.shiftUp();
    for (let i = 0; i < 3000; i++) car.step(DT, full);
    expect(car.gear).toBe(2);
    expect(car.vx).toBeGreaterThan(v1 + 3);
  });

  it('refuses a downshift that would over-rev', () => {
    const car = new Car();
    car.manual = true;
    car.gear = 4;
    car.setSpeed(38); // ~137 km/h: 3rd ≈ 7080 rpm ok, 2nd ≈ 9730 rpm would blow the engine
    expect(car.shiftDown()).toBe(true); // 4 → 3
    expect(car.wheelRpm(car.gear)).toBeLessThan(car.p.redlineRpm + 200);
    expect(car.shiftDown()).toBe(false); // 3 → 2 refused
    expect(car.gear).toBe(3);
  });

  it('reverse only from a standstill; throttle drives backwards', () => {
    const car = new Car();
    car.manual = true;
    car.setSpeed(10);
    expect(car.shiftDown()).toBe(false); // moving in 1st
    const still = new Car();
    still.manual = true;
    expect(still.shiftDown()).toBe(true);
    expect(still.gear).toBe(-1);
    for (let i = 0; i < 2000; i++) still.step(DT, { ...full, throttle: 0.5 });
    expect(still.vx).toBeLessThan(-2);
  });
});
