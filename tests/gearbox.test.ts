import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';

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

describe('automatic gearbox at a launch with wheelspin', () => {
  // F40 as it comes (no TC), cold tyres, full throttle from rest (a gamepad
  // trigger): the driven wheels spin up to the limiter. The gearbox must not
  // upshift on the spinning wheels and then fall back to first: it used to hunt
  // 1↔2 at ~20 km/h and the car barely moved.
  it('does not hunt between 1st and 2nd and reaches 100 km/h', () => {
    const car = new Car(carById('ferrari-f40').params);
    car.assists.tc = false;
    car.startTemp = car.p.ambientTemp;
    car.reset(0, 0, 0);
    let downs = 0, prev = car.gear, t = 0;
    while (t < 12 && car.vx < 100 / 3.6) {
      car.step(DT, full);
      if (car.gear < prev) downs++;
      prev = car.gear;
      t += DT;
    }
    expect(downs).toBe(0);
    expect(car.vx).toBeGreaterThanOrEqual(100 / 3.6);
    expect(t).toBeLessThan(6); // real F40: ~4.1 s; cold tyres and no TC cost a little
  });
});
