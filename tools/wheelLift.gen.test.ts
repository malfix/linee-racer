// How light the wheels get, and how far off the road they are drawn (src/render/wheelHang.ts): in a steady bend, over a crest, on whole laps.
// Run: npm run wheels:measure   (WHEELS=1 npx vitest run --config tools/vitest.gen.config.ts --disableConsoleIntercept tools/wheelLift.gen.test.ts)
// WHEEL_CARS, WHEEL_TRACKS: comma-separated; without tracks the laps are Monaco, Spielberg, Singapore, Spa.
import { it } from 'vitest';
import { AI_TICK_STEPS, Autopilot } from '../src/ai/autopilot';
import { Car } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';
import { wheelGaps } from '../src/render/wheelHang';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

const IDS = (process.env.WHEEL_CARS ?? 'mini-cooper-s,vw-golf-gti-mk1,fiat-uno-turbo,porsche-911-gt3-rs,porsche-930-turbo,ferrari-f40,ferrari-f2004,citroen-2cv,mercedes-g63-6x6,ford-mustang-1965').split(',');
const KEYS = (process.env.WHEEL_TRACKS ?? 'monaco,spielberg,singapore,spa').split(',');
const G = 9.81, NAMES = ['FL', 'FR', 'RL', 'RR'];
const cm = (v: number) => (100 * v).toFixed(1).padStart(5);
const gapsOf = (car: Car, droop: number, out: number[]) => wheelGaps(car.p, droop, car.wheels.map((w) => w.comp), out);

it.runIf(process.env.WHEELS)('steady bend to the left, 20 m/s, more and more lock: load of the inner wheels at the most grip', () => {
  for (const id of IDS) {
    const { params, size } = carById(id);
    const car = new Car(params), gaps = [0, 0, 0, 0];
    car.assists = { tc: false, abs: false };
    car.reset(0, 0, 0);
    car.setSpeed(20);
    car.gear = Math.min(3, params.gears.length);
    const rest = car.wheels.map((w) => w.Fz);
    let best = { ay: 0, text: '' };
    for (let t = 0; t < 20; t += 0.001) {
      const steer = Math.min(1, t / 20);
      car.step(0.001, { throttle: Math.max(0, Math.min(1, (20 - car.vx) * 0.6)), brake: 0, handbrake: 0, steer });
      if (Math.abs(car.vy) > 8) break;
      if (car.ay > best.ay) {
        gapsOf(car, size.droop, gaps);
        best = { ay: car.ay, text: `${(car.ay / G).toFixed(2)} g, roll ${(car.bodyRoll * 57.3).toFixed(1)} deg, load of rest: ${car.wheels.map((w, i) => `${NAMES[i]} ${((100 * w.Fz) / rest[i]).toFixed(0)}%`).join(' ')}, off the road cm ${gaps.map(cm).join('')}` };
      }
    }
    console.log(`bend   ${id.padEnd(20)} ${best.text}`);
  }
}, 600_000);

it.runIf(process.env.WHEELS)('a ramp 12 m long and 60 cm high with a drop behind it, at 25 m/s', () => {
  for (const id of IDS) {
    const { params, size } = carById(id);
    const car = new Car(params), gaps = [0, 0, 0, 0];
    car.ground = (_x, z) => (z > 30 && z < 42 ? 0.6 * (z - 30) / 12 : 0);
    car.reset(0, 0, 0);
    car.setSpeed(25);
    car.gear = Math.min(3, params.gears.length);
    let air = 0, peak = 0, most = 0, early = 0, earlyGap = 0, nose = 0;
    for (let t = 0; t < 3; t += 0.001) {
      car.step(0.001, { throttle: 0.2, brake: 0, steer: 0, handbrake: 0 });
      gapsOf(car, size.droop, gaps);
      const load = car.wheels.reduce((s, w) => s + w.Fz, 0) / (params.mass * G);
      if (load === 0) { air++; nose = Math.min(nose, car.pitch); }
      else if (car.z > 42 + params.b) peak = Math.max(peak, load);
      most = Math.max(most, ...gaps);
      const pushed = gaps.map((g, i) => (car.wheels[i].Fz > 0 ? g : 0));
      if (Math.max(...pushed) > 0.01) { early++; earlyGap = Math.max(earlyGap, ...pushed); }
    }
    console.log(`ramp   ${id.padEnd(20)} no load at all for ${air} ms, highest wheel ${cm(most)} cm, nose down ${(-nose * 57.3).toFixed(1)} deg, lands with ${peak.toFixed(1)} times the weight; loaded before it is down: ${early} ms, up to ${cm(earlyGap)} cm`);
  }
}, 600_000);

it.runIf(process.env.WHEELS)('laps of the autopilot', () => {
  for (const key of KEYS) {
    const track = new Track(TRACKS.find((t) => t.key === key)!.data);
    for (const id of IDS) {
      const { params, size } = carById(id);
      const car = new Car(params), sim = new Sim(car, track), gaps = [0, 0, 0, 0];
      sim.autoReverse = true;
      let hint = track.indexAtS(track.length - 40);
      car.reset(track.samples[hint].x, track.samples[hint].z, track.headingAt(hint));
      const ai = new Autopilot(track);
      let ctl = ai.drive(car, hint, 0.016), lastS = track.length, lines = 0, steps = 0, air = 0, early = 0, unshown = 0;
      const off = [0, 0, 0, 0], most = [0, 0, 0, 0], where = [0, 0, 0, 0];
      for (let i = 0; i < 400_000; i++) {
        if (i % AI_TICK_STEPS === 0) {
          const q = track.closest(car.x, car.z, hint);
          hint = q.index;
          if (lastS > 0.8 * track.length && q.s < 0.2 * track.length && ++lines === 2) break;
          lastS = q.s;
          ctl = ai.drive(car, hint, 0.016);
        }
        sim.step(0.001, ctl);
        steps++;
        gapsOf(car, size.droop, gaps);
        let light = 0;
        car.wheels.forEach((w, k) => {
          if (w.Fz === 0) { off[k]++; light++; if (gaps[k] === 0) unshown++; } else if (gaps[k] > 0.01) early++;
          if (gaps[k] > most[k]) { most[k] = gaps[k]; where[k] = track.samples[hint].s; }
        });
        if (light === 4) air++;
      }
      console.log(`${key.padEnd(10)} ${id.padEnd(20)} ${(steps / 1000).toFixed(0)} s, no load ms ${off.map((n) => String(n).padStart(5)).join('')}, all four ${air} ms | highest cm ${most.map((g, k) => `${cm(g)}${g > 0.005 ? `@${where[k].toFixed(0)}` : ''}`).join(' ')} | wheel-ms loaded but drawn off ${early}, unloaded but drawn on ${unshown}`);
    }
  }
}, 3_000_000);
