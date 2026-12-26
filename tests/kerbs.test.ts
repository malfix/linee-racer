import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { Sim } from '../src/sim';

const DT = 1 / 1000;

describe('kerbs and per-wheel surface', () => {
  const track = new Track(TRACK_ANELLO);

  it('terrain: asphalt / kerb / grass across the road in a corner', () => {
    const i = track.samples.findIndex((_, k) => track.hasKerb(k));
    const s = track.samples[i];
    const at = (lat: number) => track.terrainAt(s.x + s.nx * lat, s.z + s.nz * lat, [i]);
    expect(at(0).mu).toBe(1);
    expect(at(s.hw + 0.5).kerb).toBe(1);
    expect(at(s.hw + 0.5).mu).toBeLessThan(1);
    expect(at(s.hw + 5).mu).toBeLessThan(0.7); // grass
  });

  it('driving on a kerb: ribs shake the wheel loads', () => {
    // a straight line along the kerb: place the car so its left wheels ride the kerb
    const i = track.samples.findIndex((_, k) => track.hasKerb(k) && track.hasKerb(k + 10) && track.hasKerb(k + 20));
    const s = track.samples[i];
    const car = new Car();
    const sim = new Sim(car, track);
    const lat = s.hw + 0.4 - car.p.trackWidth / 2;
    car.reset(s.x + s.nx * lat, s.z + s.nz * lat, track.headingAt(i));
    car.setSpeed(12);
    car.gear = 2;
    let minF = Infinity, maxF = 0, onKerb = 0;
    for (let k = 0; k < 600; k++) {
      sim.step(DT, { throttle: 0.2, brake: 0, steer: car.assistSteer(0), handbrake: 0 });
      if (car.wheels[0].kerb) { onKerb++; minF = Math.min(minF, car.wheels[0].Fz); maxF = Math.max(maxF, car.wheels[0].Fz); }
    }
    console.log(`kerb: FL on kerb ${onKerb} ms, load ${minF.toFixed(0)}–${maxF.toFixed(0)} N`);
    expect(onKerb).toBeGreaterThan(100);
    expect(maxF - minF).toBeGreaterThan(800);
  });

  it('braking with the left wheels on grass pulls the car (yaw)', () => {
    // find a straight bit (no kerb) and put the left wheels on the grass
    const i = track.samples.findIndex((s, k) => k > 50 && Math.abs(s.k) < 1e-3);
    const s = track.samples[i];
    const run = (onGrass: boolean) => {
      const car = new Car();
      const sim = new Sim(car, track);
      const lat = onGrass ? s.hw + 0.6 + car.p.trackWidth / 2 - 0.3 : 0;
      car.reset(s.x + s.nx * lat, s.z + s.nz * lat, track.headingAt(i));
      car.setSpeed(25);
      car.gear = 4;
      car.assists.abs = false;
      // the strongest yaw rate of the stop: the pull peaks about 0.4 s in and swings back as the car
      // turns, so its value at one fixed instant says little (at 0.8 s it is near zero)
      let peak = 0;
      for (let k = 0; k < 800; k++) {
        sim.step(DT, { throttle: 0, brake: 0.9, steer: 0, handbrake: 0 });
        if (Math.abs(car.yawRate) > Math.abs(peak)) peak = car.yawRate;
      }
      return peak;
    };
    const straight = run(false), split = run(true);
    console.log(`split-mu braking yaw rate: asphalt ${straight.toFixed(3)} · left wheels on grass ${split.toFixed(3)} rad/s`);
    expect(Math.abs(straight)).toBeLessThan(0.01);
    // a clear pull towards the asphalt, many times the asphalt run (0.17 rad/s; 0.14 with an open differential)
    expect(split).toBeLessThan(-0.1);
  });
});
