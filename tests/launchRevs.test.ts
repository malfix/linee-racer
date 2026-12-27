import { describe, expect, it } from 'vitest';
import { envelopeOf } from '../src/ai/envelope';
import { Car, launchClutchRpm } from '../src/physics/car';
import { CARS, carById } from '../src/realCars/catalogue';

/** the clutch slipping in first holds the engine at idle + throttle x 2500 rpm, but never where the engine gives nothing */
describe('revs of the launch in first', () => {
  it('the cap at 0.9 of the redline acts on the Ford Model T alone: every other car keeps the very same number', () => {
    const capped = CARS.filter(({ params: p }) => {
      for (let i = 0; i <= 100; i++) if (launchClutchRpm(p, i / 100) !== p.idleRpm + (i / 100) * 2500) return true;
      return false;
    });
    expect(capped.map((c) => c.id)).toEqual(['ford-model-t']);
  });

  it('it holds an engine that ends early at 0.9 of its redline', () => {
    expect(launchClutchRpm({ idleRpm: 400, redlineRpm: 2000 }, 1)).toBe(1800);
    expect(launchClutchRpm({ idleRpm: 400, redlineRpm: 2000 }, 0)).toBe(400);
    expect(launchClutchRpm({ idleRpm: 900, redlineRpm: 6000 }, 1)).toBe(3400);
  });

  it('the Model T pulls away under full throttle, and the AI plans with the same pull', () => {
    const p = carById('ford-model-t').params, car = new Car(p);
    for (let i = 0; i < 10_000; i++) car.step(1 / 1000, { throttle: 1, brake: 0, steer: 0, handbrake: 0 });
    expect(car.speed * 3.6).toBeGreaterThan(20);
    expect(envelopeOf(p).engine[0]).toBeGreaterThan(0.5);
  });
});
