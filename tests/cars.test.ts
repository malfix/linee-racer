import { describe, expect, it } from 'vitest';
import { CARS } from '../src/cars';
import { measureCar } from '../src/carStats';
import { Car } from '../src/physics/car';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { Autopilot } from '../src/ai/autopilot';

describe('car catalog', () => {
  const perf = Object.fromEntries(CARS.map((c) => [c.id, measureCar(c.params)]));
  for (const c of CARS) {
    const p = perf[c.id];
    console.log(
      `${c.name.padEnd(12)} ${c.params.drive} ${(p.powerKw * 1.36).toFixed(0)} CV, ${p.massKg} kg: 0-100 ${p.zeroTo100.toFixed(1)} s, ` +
        `vmax ${p.topSpeed.toFixed(0)}, 100-0 ${p.brake100.toFixed(1)} m, ${p.lateralG.toFixed(2)} g`,
    );
  }

  it('each car is plausible and different', () => {
    expect(perf['linea-hatch'].zeroTo100).toBeGreaterThan(7);
    expect(perf['linea-hatch'].zeroTo100).toBeLessThan(10.5);
    expect(perf['linea-r4'].zeroTo100).toBeLessThan(perf['linea-gt'].zeroTo100);
    expect(perf['linea-500'].topSpeed).toBeGreaterThan(perf['linea-gt'].topSpeed + 20);
    expect(perf['linea-500'].zeroTo100).toBeLessThan(5);
  });

  it('driven wheels follow the layout', () => {
    expect(new Car(CARS[1].params).wheels.map((w) => w.driven)).toEqual([true, true, false, false]); // FWD
    expect(new Car(CARS[2].params).wheels.every((w) => w.driven)).toBe(true); // AWD
  });

  it('downforce loads the tyres at speed', () => {
    const car = new Car(CARS[3].params);
    car.setSpeed(70);
    car.gear = 6;
    for (let i = 0; i < 2000; i++) car.step(1 / 1000, { throttle: 0.6, brake: 0, steer: 0, handbrake: 0 });
    const load = car.wheels.reduce((a, w) => a + w.Fz, 0);
    console.log(`Linea 500 at ${(car.vx * 3.6).toFixed(0)} km/h: total load ${(load / 9.81).toFixed(0)} kg-f vs mass ${car.p.mass}`);
    expect(load).toBeGreaterThan(car.p.mass * 9.81 * 1.15);
  });

  it('every car completes an autopilot lap on Anello', () => {
    const track = new Track(TRACK_ANELLO);
    for (const c of CARS) {
      const car = new Car(c.params);
      const i0 = track.indexAtS(track.length - 40);
      car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
      const ai = new Autopilot(track);
      let hint = i0, ctl = ai.drive(car, hint, 0.016), maxLat = 0, lastS = track.length, crossings = 0, t = 0, lap = NaN, t0 = 0;
      for (let i = 0; i < 150_000 && crossings < 2; i++) {
        if (i % 16 === 0) {
          const q = track.closest(car.x, car.z, hint);
          hint = q.index;
          maxLat = Math.max(maxLat, Math.abs(q.lateral));
          if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) { crossings++; if (crossings === 1) t0 = t; else lap = t - t0; }
          lastS = q.s;
          ctl = ai.drive(car, hint, 0.016);
        }
        car.step(1 / 1000, ctl);
        t += 1 / 1000;
      }
      console.log(`${c.name}: autopilot lap ${lap.toFixed(1)} s, max lateral ${maxLat.toFixed(1)} m`);
      expect(maxLat).toBeLessThan(track.width / 2 + 1);
    }
  });
});
