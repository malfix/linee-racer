import { describe, expect, it } from 'vitest';
import { Car, TYRES, wetFactor } from '../src/physics/car';
import { carById } from '../src/cars';
import { aiLap } from '../src/lapSim';
import { Track } from '../src/track/track';
import { trackByKey } from '../src/tracks';

describe('rain', () => {
  it('road tyres keep more of their grip than slicks; all compounds end up close', () => {
    const wet = TYRES.map((t) => t.mu * wetFactor(t.mu));
    expect(wetFactor(1.0)).toBeCloseTo(0.75, 2);
    expect(wetFactor(1.4)).toBeLessThan(wetFactor(1.2));
    expect(wetFactor(1.9)).toBeLessThan(0.45);
    expect(Math.max(...wet) - Math.min(...wet)).toBeLessThan(0.08);
  });

  it('a wet track only changes the grip when it rains', () => {
    const car = new Car();
    expect(car.weatherGrip).toBe(1);
    car.rain = true;
    expect(car.weatherGrip).toBeLessThan(0.8);
  });

  it('the AI still laps clean in the rain, and slower', () => {
    const track = new Track(trackByKey('monza').data);
    const c = carById('porsche-911-gt3-rs');
    const dry = aiLap(c.params, track, c.aiPace ?? 1);
    const wet = aiLap(c.params, track, c.aiPace ?? 1, 900, true);
    console.log(`Monza GT3 RS: dry ${dry.lap.toFixed(2)} s, wet ${wet.lap.toFixed(2)} s`);
    expect(wet.clean).toBe(true);
    expect(wet.lap).toBeGreaterThan(dry.lap * 1.05);
  }, 120_000);
});
