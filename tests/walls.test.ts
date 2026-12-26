import { describe, expect, it } from 'vitest';
import { Car, type CarInput } from '../src/physics/car';
import { CARS, carById } from '../src/realCars/catalogue';
import { Sim } from '../src/sim';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { trackByKey } from '../src/tracks';
import { Autopilot } from '../src/ai/autopilot';

const DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const track = new Track(trackByKey('monaco').data);
const deg = (r: number) => (r * 180) / Math.PI;

/** start of the straightest 100 samples of the track */
function straightIndex(): number {
  const n = track.samples.length;
  let best = 0, bestK = Infinity;
  for (let i = 0; i < n; i += 5) {
    let k = 0;
    for (let j = 0; j < 100; j++) k = Math.max(k, Math.abs(track.samples[(i + j) % n].k));
    if (k < bestK) { bestK = k; best = i; }
  }
  return best;
}
const I0 = straightIndex();

/** a car on the straight, its centre `gap` metres from the right-hand wall (0.96: its side 1 cm clear), turned `angle` degrees into it */
function atWall(carId: string, angle: number, speed: number, gap = 0.96): { car: Car; sim: Sim } {
  const car = new Car(carById(carId).params);
  const sim = new Sim(car, track);
  const s = track.samples[I0];
  const lat = -(track.wallOffset(I0) - gap);
  car.reset(s.x + s.nx * lat, s.z + s.nz * lat, track.headingAt(I0) - (angle * Math.PI) / 180);
  if (speed > 0) { car.setSpeed(speed); car.gear = speed > 20 ? 2 : 1; }
  return { car, sim };
}

/** angle of the nose into the right-hand wall (deg), and clearance of the centre circle (m) */
function toWall(car: Car, hint: number): { into: number; clearance: number; index: number } {
  const q = track.closest(car.x, car.z, hint);
  let into = deg(track.headingAt(q.index) - car.heading);
  into = ((into + 540) % 360) - 180;
  return { into, clearance: track.wallOffset(q.index) - 0.95 - Math.abs(q.lateral), index: q.index };
}

describe('walls', () => {
  it('a glancing hit at speed turns the car along the wall instead of grinding it to a halt', () => {
    const { car, sim } = atWall('ferrari-f40', 15, 30);
    let contact = 0, hint = I0, maxYaw = 0;
    for (let i = 0; i < 3000; i++) {
      sim.step(DT, { ...idle, throttle: 0.3 });
      if (sim.scraping) contact++;
      maxYaw = Math.max(maxYaw, Math.abs(car.yawRate));
    }
    const w = toWall(car, hint);
    hint = w.index;
    console.log(`15 deg hit at 108 km/h: ${(car.speed * 3.6).toFixed(0)} km/h after 3 s, ${w.into.toFixed(1)} deg to the wall, ${contact} ms in contact, peak yaw ${maxYaw.toFixed(1)} rad/s`);
    expect(car.speed * 3.6).toBeGreaterThan(85);
    expect(contact).toBeLessThan(1000);
    expect(Math.abs(w.into)).toBeLessThan(8);
    expect(sim.hits).toBe(1);
    // a hard hit turns the car, it does not spin it like a top
    expect(maxYaw).toBeLessThan(10);
  });

  it('a car leaning nose-in on a wall can steer away under power', () => {
    for (const [id, angle, throttle] of [['ferrari-f40', 30, 0.5], ['ferrari-f40', 45, 0.5], ['bugatti-veyron-ss', 30, 0.5], ['ferrari-f2004', 30, 0.3], ['mini-cooper-s', 30, 0.6]] as const) {
      const { car, sim } = atWall(id, angle, 0);
      let hint = I0, free = -1;
      for (let i = 0; i < 6000 && free < 0; i++) {
        const w = toWall(car, hint);
        hint = w.index;
        const raw = w.into > -2 ? 1 : w.into < -6 ? -0.3 : 0;
        sim.step(DT, { ...idle, throttle, steer: car.assistSteer(raw) });
        if (w.clearance > 0.5 && w.into < 3) free = i / 1000;
      }
      expect(free, `${id} ${angle} deg`).toBeGreaterThan(0);
    }
  });

  it('a head-on hit stops the car, counts once and keeps it inside', () => {
    const { car, sim } = atWall('ferrari-f40', 80, 25);
    let worst = -Infinity, hint = I0, impact = 0;
    for (let i = 0; i < 4000; i++) {
      sim.step(DT, idle);
      impact = Math.max(impact, sim.lastImpact);
      if (i % 10 === 0) {
        const q = track.closest(car.x, car.z, hint);
        hint = q.index;
        worst = Math.max(worst, Math.abs(q.lateral) - track.wallOffset(q.index));
      }
    }
    expect(impact).toBeGreaterThan(15);
    expect(sim.hits).toBe(1);
    expect(car.speed).toBeLessThan(6);
    expect(worst).toBeLessThan(0);
    expect(sim.impactPoint.nx ** 2 + sim.impactPoint.nz ** 2).toBeCloseTo(1, 3);
  });

  it('a contact never adds energy, and random driving stays finite and inside', () => {
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (const e of CARS.filter((_, i) => i % 5 === 0)) {
      const car = new Car(e.params);
      const sim = new Sim(car, track);
      const i0 = Math.floor(rnd() * track.samples.length);
      car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
      let hint = i0, input: CarInput = { ...idle, throttle: 1 };
      let worstOut = -Infinity, worstGain = 0;
      for (let k = 0; k < 15000; k++) {
        if (k % 400 === 0) input = { throttle: rnd() < 0.8 ? 1 : 0, brake: rnd() < 0.15 ? 1 : 0, steer: (rnd() * 2 - 1) * (rnd() < 0.5 ? 1 : 0.3), handbrake: rnd() < 0.05 ? 1 : 0 };
        // a corner that hits can turn spin into speed: what must not grow is the energy
        const energy = () => 0.5 * car.p.mass * car.speed ** 2 + 0.5 * car.p.Iz * car.yawRate ** 2;
        const before = energy();
        sim.step(DT, input);
        if (sim.scraping) worstGain = Math.max(worstGain, energy() - before);
        if (k % 20 === 0) {
          const q = track.closest(car.x, car.z, hint);
          hint = q.index;
          worstOut = Math.max(worstOut, Math.abs(q.lateral) - track.wallOffset(q.index));
        }
      }
      expect(car.finite, e.id).toBe(true);
      expect(sim.recoveries, e.id).toBe(0);
      expect(worstOut, e.id).toBeLessThan(0);
      // one step of engine power at most (1 MW for 1 ms): the wall itself gives nothing
      expect(worstGain, e.id).toBeLessThan(1000);
    }
  }, 120_000);
});

describe('autopilot pinned on a wall', () => {
  const drive = (autoReverse: boolean): { moved: number; sim: Sim } => {
    const { car, sim } = atWall('ferrari-f40', 75, 0, 3.5);
    sim.autoReverse = autoReverse;
    const ai = new Autopilot(track);
    let hint = I0, ctl = ai.drive(car, hint, 0.016);
    const s0 = track.closest(car.x, car.z, hint).s;
    for (let i = 0; i < 20000; i++) {
      if (i % 16 === 0) {
        hint = track.closest(car.x, car.z, hint).index;
        ctl = ai.drive(car, hint, 0.016);
      }
      sim.step(DT, ctl);
    }
    return { moved: (track.closest(car.x, car.z, hint).s - s0 + track.length) % track.length, sim };
  };

  it('with autoReverse it backs away and drives on', () => {
    const r = drive(true);
    expect(r.moved).toBeGreaterThan(50);
    expect(r.moved).toBeLessThan(track.length / 2); // forwards, not backwards round the track
    expect(r.sim.recoveries).toBe(0);
  });

  it('the input is never touched unless autoReverse is on', () => {
    const { car, sim } = atWall('ferrari-f40', 75, 0, 3.5);
    for (let i = 0; i < 6000; i++) sim.step(DT, { ...idle, throttle: 1 });
    expect(sim.pinned).toBeGreaterThan(3); // the hook is there for whoever drives the car
    expect(car.gear).toBeGreaterThan(0);
  });
});

describe('non-finite state', () => {
  it('a corrupted car is put back at its last sound position, at rest, and counted', () => {
    const car = new Car();
    const ring = new Track(TRACK_ANELLO);
    const sim = new Sim(car, ring);
    car.reset(ring.samples[0].x, ring.samples[0].z, ring.headingAt(0));
    for (let i = 0; i < 2000; i++) sim.step(DT, { ...idle, throttle: 1 });
    expect(sim.recoveries).toBe(0);
    const before = { x: car.x, z: car.z };
    car.wheels[2].omega = NaN;
    expect(() => { for (let i = 0; i < 50; i++) sim.step(DT, { ...idle, throttle: 1 }); }).not.toThrow();
    expect(sim.recoveries).toBe(1);
    expect(car.finite).toBe(true);
    expect(Math.hypot(car.x - before.x, car.z - before.z)).toBeLessThan(5);
    expect(car.speed).toBeLessThan(1);
    // and it drives on
    for (let i = 0; i < 3000; i++) sim.step(DT, { ...idle, throttle: 1 });
    expect(car.vx).toBeGreaterThan(5);
    expect(sim.recoveries).toBe(1);
  });

  it('works on a walled track too, even from the very first step', () => {
    const car = new Car();
    const sim = new Sim(car, track);
    car.reset(track.samples[10].x, track.samples[10].z, track.headingAt(10));
    car.vx = NaN;
    expect(() => sim.step(DT, idle)).not.toThrow();
    expect(sim.recoveries).toBe(1);
    expect(car.finite).toBe(true);
  });
});
