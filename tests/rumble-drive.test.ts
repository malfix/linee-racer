import { expect, it } from 'vitest';
import { Car } from '../src/physics/car';

/** the "bump" signal must stay ~0 in normal driving on a flat road, and fire on a real bump */
function bumpSignal(car: Car, inputs: (t: number) => { throttle: number; brake: number; steer: number }, seconds: number) {
  const frameDt = 1 / 60;
  let prev = car.wheels.map((w) => w.Fz);
  const values: number[] = [];
  for (let t = 0; t < seconds; t += frameDt) {
    for (let k = 0; k < 16; k++) car.step(1 / 1000, { ...inputs(t), handbrake: 0 });
    let dFz = 0;
    car.wheels.forEach((w, i) => { dFz += Math.abs(w.Fz - prev[i]); });
    prev = car.wheels.map((w) => w.Fz);
    values.push(Math.max(0, (dFz / (car.p.mass * 9.81) / frameDt) * 0.1 - 0.06));
  }
  return values;
}

it('bump rumble: quiet in normal driving, strong on a bump', () => {
  const flat = new Car();
  flat.setSpeed(20);
  flat.gear = 3;
  const normal = bumpSignal(flat, (t) => ({ throttle: t < 3 ? 0.6 : 0, brake: t > 4 && t < 5 ? 0.6 : 0, steer: Math.sin(t) * 0.3 }), 6);
  const avg = normal.reduce((a, b) => a + b, 0) / normal.length;

  const bumpy = new Car();
  bumpy.ground = (_x, z) => (z > 30 && z < 36 ? 0.15 * Math.sin(((z - 30) / 6) * Math.PI) : 0);
  bumpy.reset(0, 0, 0);
  bumpy.setSpeed(20);
  bumpy.gear = 3;
  const peak = Math.max(...bumpSignal(bumpy, () => ({ throttle: 0.3, brake: 0, steer: 0 }), 3));
  console.log(`bump signal: normal avg ${avg.toFixed(3)} max ${Math.max(...normal).toFixed(3)} · 15 cm bump peak ${peak.toFixed(2)}`);
  expect(avg).toBeLessThan(0.05);
  expect(peak).toBeGreaterThan(0.3);
});
