// How much the arcade car hops, leans and slides, beside the same car in the simulation (src/arcade.ts).
// Run: npm run arcade:measure   (ARCADE=1 npx vitest run --config tools/vitest.gen.config.ts --disableConsoleIntercept tools/arcadeFeel.gen.test.ts)
// ARCADE_CARS, ARCADE_TRACKS: comma-separated. ARCADE_GARAGE=1 instead: every car driven by the autopilot with the pace of the opponents (minutes).
import { it } from 'vitest';
import { AI_TICK_STEPS, Autopilot } from '../src/ai/autopilot';
import { ARCADE, makeArcade } from '../src/arcade';
import { Car } from '../src/physics/car';
import { CARS, carById } from '../src/realCars/catalogue';
import { aiLap } from '../src/lapSim';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

const IDS = (process.env.ARCADE_CARS ?? 'bmw-m3-e30,mini-cooper-s,lancia-delta-evo,ferrari-f40,porsche-911-gt3-rs,ford-mustang-1965,ferrari-f2004').split(',');
const KEYS = (process.env.ARCADE_TRACKS ?? 'monza,monaco,spa').split(',');
const DEG = 180 / Math.PI;
type Kind = 'simulation' | 'arcade';
const make = (car: Car, sim: Sim | null, kind: Kind) => { if (kind === 'arcade') makeArcade(car, sim, true); car.assists = { tc: true, abs: true }; };

/** what is felt as hopping, step by step */
class Hop {
  private n = 0; private vy = 0; private acc = 0; private rolls = 0; private pitches = 0;
  lifted = 0; air = 0; floor = 0; lean = 0; gap = 0;
  add(car: Car): void {
    const a = (car.bodyVy - this.vy) / 0.001;
    if (this.n++ > 0) this.acc += a * a;
    this.vy = car.bodyVy;
    this.rolls += car.rollRate ** 2; this.pitches += car.pitchRate ** 2;
    const up = car.wheels.filter((w) => w.Fz === 0).length;
    if (up > 0) this.lifted++;
    if (up === 4) this.air++;
    if (car.floorLoad > 0) this.floor++;
    this.lean = Math.max(this.lean, Math.abs(car.bodyRoll));
    this.gap = Math.max(this.gap, ...car.wheels.map((w) => w.gap));
  }
  get text(): string {
    const pc = (v: number) => `${((100 * v) / this.n).toFixed(1).padStart(5)}%`, rms = (v: number) => Math.sqrt(v / this.n);
    return `a wheel up ${pc(this.lifted)}, all four ${pc(this.air)}, floor down ${pc(this.floor)} | up-down ${(rms(this.acc) / 9.81).toFixed(2)} g, roll ${(rms(this.rolls) * DEG).toFixed(1).padStart(4)} deg/s, pitch ${(rms(this.pitches) * DEG).toFixed(1).padStart(4)} deg/s | most lean ${(this.lean * DEG).toFixed(1).padStart(4)} deg, wheel ${(100 * this.gap).toFixed(0).padStart(3)} cm`;
  }
}

it.runIf(process.env.ARCADE)('two laps of the autopilot', () => {
  for (const key of KEYS) {
    const track = new Track(TRACKS.find((t) => t.key === key)!.data);
    for (const id of IDS) for (const kind of ['simulation', 'arcade'] as const) {
      const car = new Car(carById(id).params), sim = new Sim(car, track), hop = new Hop();
      make(car, sim, kind);
      sim.autoReverse = true;
      let hint = track.indexAtS(track.length - 40);
      car.reset(track.samples[hint].x, track.samples[hint].z, track.headingAt(hint));
      const ai = new Autopilot(track);
      let ctl = ai.drive(car, hint, 0.016), lastS = track.length, lines = 0, i = 0;
      for (; i < 400_000; i++) {
        if (i % AI_TICK_STEPS === 0) {
          const q = track.closest(car.x, car.z, hint);
          hint = q.index;
          if (lastS > 0.8 * track.length && q.s < 0.2 * track.length && ++lines === 2) break;
          lastS = q.s;
          ctl = ai.drive(car, hint, 0.016);
        }
        sim.step(0.001, ctl);
        hop.add(car);
      }
      console.log(`${key.padEnd(7)} ${id.padEnd(19)} ${kind.padEnd(10)} ${(i / 1000).toFixed(1).padStart(6)} s, walls ${sim.hits} | ${hop.text}`);
    }
  }
}, 3_000_000);

it.runIf(process.env.ARCADE)('a slalom with the keys: full left, full right, every 1.2 s, flat road, 120 km/h', () => {
  for (const id of IDS) for (const kind of ['simulation', 'arcade'] as const) {
    const car = new Car(carById(id).params), hop = new Hop();
    make(car, null, kind);
    car.reset(0, 0, 0); car.setSpeed(120 / 3.6);
    while (car.gear < car.p.gears.length && car.wheelRpm() > 0.8 * car.p.shiftUpRpm) car.gear++;
    let hand = 0, side = 0, turned = 0;
    for (let i = 0; i < 9600; i++) {
      const want = Math.floor(i / 1200) % 2 ? -1 : 1, rate = kind === 'arcade' ? 12 : 8;
      hand += Math.max(-rate * 0.001, Math.min(rate * 0.001, want - hand));
      car.steerWish = hand;
      car.step(0.001, { throttle: car.speed < 120 / 3.6 ? 0.6 : 0, brake: 0, handbrake: 0, steer: car.assistSteer(hand) });
      hop.add(car);
      side = Math.max(side, Math.abs(Math.atan2(car.vy, car.vx)) * DEG); turned = Math.max(turned, Math.abs(car.ay) / 9.81);
    }
    console.log(`slalom  ${id.padEnd(19)} ${kind.padEnd(10)} most ${turned.toFixed(2)} g, slip ${side.toFixed(0)} deg | ${hop.text}`);
  }
}, 600_000);

it.runIf(process.env.ARCADE)('steering held, no handbrake, on the throttle from 120 km/h: the angle it takes, the radius, the speed kept', () => {
  for (const id of IDS) for (const kind of ['simulation', 'arcade'] as const) {
    const car = new Car(carById(id).params);
    make(car, null, kind);
    car.reset(0, 0, 0); car.setSpeed(120 / 3.6);
    while (car.gear < car.p.gears.length && car.wheelRpm() > 0.8 * car.p.shiftUpRpm) car.gear++;
    const out: string[] = [];
    for (let i = 1; i <= 3000; i++) {
      car.steerWish = 1;
      car.step(0.001, { throttle: 1, brake: 0, handbrake: 0, steer: car.assistSteer(1) });
      if (i % 1000 === 0) out.push(`${i / 1000} s: slip ${(-Math.atan2(car.vy, car.vx) * DEG).toFixed(0).padStart(3)} deg, ${(car.speed * 3.6).toFixed(0).padStart(3)} km/h, ${(car.ay / 9.81).toFixed(2)} g${car.drifting ? ', sliding' : ''}`);
    }
    console.log(`bend    ${id.padEnd(19)} ${kind.padEnd(10)} ${out.join(' | ')}`);
  }
}, 600_000);

it.runIf(process.env.ARCADE_GARAGE)('the whole garage with the pace of the opponents: laps against the simulation, and who leaves the road', () => {
  for (const key of ['monza', 'monaco']) {
    const track = new Track(TRACKS.find((t) => t.key === key)!.data), dirty: string[] = [];
    let n = 0, laps = 0, tops = 0;
    for (const e of CARS) {
      const ref = e.data.laps?.[key];
      if (!ref?.[0]) continue;
      const lap = aiLap(e.params, track, 1, 900, false, undefined, (c, s) => makeArcade(c, s, false));
      if (!lap.clean) dirty.push(`${e.id} (${lap.wallHits} walls, ${lap.maxLateral.toFixed(1)} m)`);
      if (isNaN(lap.lap)) continue;
      n++; laps += lap.lap / ref[0]; tops += lap.vmax / ref[2];
    }
    console.log(`${key}: ${n} cars, laps x${(laps / n).toFixed(3)}, top speed x${(tops / n).toFixed(3)}; not clean: ${dirty.join(', ') || 'none'}`);
  }
}, 3_000_000);

it.runIf(process.env.ARCADE)('a straight, flat out: one touch of a key, then hands off: how far the car turns and slips, and whether it comes back', () => {
  for (const id of IDS) for (const kind of ['simulation', 'arcade'] as const) for (const kmh of [120, 180, 240]) {
    const out: string[] = [];
    for (const touch of [0.1, 0.25, 0.5]) {
      const car = new Car(carById(id).params);
      make(car, null, kind);
      car.reset(0, 0, 0); car.setSpeed(kmh / 3.6);
      while (car.gear < car.p.gears.length && car.wheelRpm() > 0.8 * car.p.shiftUpRpm) car.gear++;
      const keys = kind === 'arcade' ? ARCADE.keys : { turn: 2.2, back: 5 };
      let hand = 0, slip = 0, yaw = 0, slid = false, calm = 0;
      for (let i = 0; i < 3000; i++) {
        const want = i < touch * 1000 ? 1 : 0, step = (want ? keys.turn : keys.back) / 1000;
        hand += Math.max(-step, Math.min(step, want - hand));
        car.steerWish = hand;
        car.step(0.001, { throttle: 1, brake: 0, handbrake: 0, steer: car.assistSteer(hand) });
        slip = Math.max(slip, Math.abs(Math.atan2(car.vy, car.vx)) * DEG); yaw = Math.max(yaw, Math.abs(car.yawRate) * DEG); slid ||= car.drifting;
        if (Math.abs(car.yawRate) * DEG > 2) calm = i / 1000;
      }
      out.push(`${touch} s: turned ${(car.heading * DEG).toFixed(0).padStart(3)} deg, slip ${slip.toFixed(0).padStart(2)}, yaw ${yaw.toFixed(0).padStart(2)}/s, still at ${calm.toFixed(1)} s${slid ? ' SLID' : ''}`);
    }
    console.log(`touch   ${id.padEnd(19)} ${kind.padEnd(10)} ${kmh} km/h  ${out.join(' | ')}`);
  }
}, 600_000);
