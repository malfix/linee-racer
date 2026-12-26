import { describe, expect, it } from 'vitest';
import { CARS, carById } from '../src/realCars/catalogue';
import { Car } from '../src/physics/car';

describe('car catalog', () => {
  it('only the real cars, each with its published specs', () => {
    expect(CARS.length).toBeGreaterThan(0);
    for (const c of CARS) expect(c.real, c.id).toBeDefined();
    expect(CARS.some((c) => c.id.startsWith('linea-'))).toBe(false);
  });

  it('driven wheels follow the layout', () => {
    expect(new Car(carById('mini-cooper-s').params).wheels.map((w) => w.driven)).toEqual([true, true, false, false]); // FWD
    expect(new Car(carById('lancia-delta-evo').params).wheels.every((w) => w.driven)).toBe(true); // AWD
    expect(new Car(carById('ferrari-f40').params).wheels.map((w) => w.driven)).toEqual([false, false, true, true]); // RWD
  });

  it('downforce loads the tyres at speed', () => {
    const car = new Car(carById('ferrari-f2004').params);
    car.setSpeed(70);
    car.gear = 6;
    for (let i = 0; i < 2000; i++) car.step(1 / 1000, { throttle: 0.6, brake: 0, steer: 0, handbrake: 0 });
    const load = car.wheels.reduce((a, w) => a + w.Fz, 0);
    console.log(`F2004 at ${(car.vx * 3.6).toFixed(0)} km/h: total load ${(load / 9.81).toFixed(0)} kg-f vs mass ${car.p.mass}`);
    expect(load).toBeGreaterThan(car.p.mass * 9.81 * 1.15);
  });
});
