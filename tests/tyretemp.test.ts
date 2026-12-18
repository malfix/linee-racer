import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { tyreTempFactor } from '../src/physics/tyre';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { Autopilot } from '../src/ai/autopilot';

const DT = 1 / 1000;

function skidpad(car: Car, seconds: number): number {
  car.setSpeed(20);
  car.gear = 3;
  let ay = 0;
  for (let i = 0; i < seconds * 1000; i++) {
    car.step(DT, { throttle: Math.max(0, Math.min(1, (20 - car.vx) * 0.5)), brake: 0, steer: car.assistSteer(1), handbrake: 0 });
    if (i > 1500 && i < 2500) ay = Math.max(ay, Math.abs(car.yawRate * car.speed));
  }
  return ay / 9.81;
}

const avgTemp = (c: Car) => c.wheels.reduce((a, w) => a + w.temp, 0) / 4;

describe('tyre temperature', () => {
  it('grip window: full inside, less when cold or overheated', () => {
    expect(tyreTempFactor(85, 70, 100)).toBe(1);
    expect(tyreTempFactor(20, 70, 100)).toBeCloseTo(0.88, 2);
    expect(tyreTempFactor(130, 70, 100)).toBeCloseTo(0.85, 2);
  });

  it('cold tyres: less grip; cornering hard warms them up', () => {
    const warm = new Car();
    const cold = new Car();
    cold.startTemp = 20;
    cold.reset(0, 0, 0);
    const gWarm = skidpad(warm, 3);
    const gCold = skidpad(cold, 3);
    console.log(`skidpad: warm ${gWarm.toFixed(2)} g, cold ${gCold.toFixed(2)} g`);
    expect(gCold).toBeLessThan(gWarm - 0.03);

    const heating = new Car();
    heating.startTemp = 20;
    heating.reset(0, 0, 0);
    skidpad(heating, 40);
    console.log(`after 40 s at the limit: ${heating.wheels.map((w) => w.temp.toFixed(0)).join(' / ')} °C`);
    // the hardest-working tyre (outside front: understeering car) warms up the most
    expect(Math.max(...heating.wheels.map((w) => w.temp))).toBeGreaterThan(55);
  });

  it('a long handbrake slide cooks the rear tyres', () => {
    const car = new Car();
    car.setSpeed(30);
    car.gear = 4;
    const r0 = (car.wheels[2].temp + car.wheels[3].temp) / 2;
    const f0 = (car.wheels[0].temp + car.wheels[1].temp) / 2;
    // locked rears sliding straight until the car stops
    for (let i = 0; i < 4000 && car.vx > 0.5; i++) car.step(DT, { throttle: 0, brake: 0, steer: 0, handbrake: 1 });
    const rear = (car.wheels[2].temp + car.wheels[3].temp) / 2 - r0;
    const front = (car.wheels[0].temp + car.wheels[1].temp) / 2 - f0;
    console.log(`handbrake slide from 108 km/h: front ${front.toFixed(1)} K, rear +${rear.toFixed(1)} K`);
    expect(rear).toBeGreaterThan(front + 8);
  });

  it('a normal autopilot lap keeps the tyres in a plausible range', () => {
    const track = new Track(TRACK_ANELLO);
    const car = new Car();
    car.startTemp = 20;
    const i0 = track.indexAtS(track.length - 40);
    car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
    const ai = new Autopilot(track);
    let hint = i0, ctl = ai.drive(car, hint, 0.016), maxT = 0;
    for (let i = 0; i < 70_000; i++) {
      if (i % 16 === 0) { hint = track.closest(car.x, car.z, hint).index; ctl = ai.drive(car, hint, 0.016); }
      car.step(DT, ctl);
      maxT = Math.max(maxT, ...car.wheels.map((w) => w.temp));
    }
    console.log(`autopilot lap from cold: end ${car.wheels.map((w) => w.temp.toFixed(0)).join(' / ')} °C, max ${maxT.toFixed(0)}`);
    expect(maxT).toBeLessThan(130);
    expect(avgTemp(car)).toBeGreaterThan(30);
  });
});
