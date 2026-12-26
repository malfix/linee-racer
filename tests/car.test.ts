import { describe, expect, it } from 'vitest';
import { Car, splitAxleTorque, TYRES, type CarInput, type DiffType } from '../src/physics/car';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { Autopilot } from '../src/ai/autopilot';

const DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

function run(car: Car, seconds: number, input: CarInput, stop?: (c: Car) => boolean): number {
  let t = 0;
  while (t < seconds) {
    car.step(DT, input);
    t += DT;
    if (stop?.(car)) break;
  }
  return t;
}

describe('car physics', () => {
  it('0-100 km/h in a plausible time (4–9 s)', () => {
    const car = new Car();
    const t = run(car, 20, { ...idle, throttle: 1 }, (c) => c.vx >= 100 / 3.6);
    console.log(`0-100: ${t.toFixed(2)} s, gear ${car.gear}`);
    expect(t).toBeGreaterThan(4);
    expect(t).toBeLessThan(9);
  });

  it('top speed plausible (200–290 km/h)', () => {
    const car = new Car();
    run(car, 90, { ...idle, throttle: 1 });
    const kmh = car.vx * 3.6;
    console.log(`top speed: ${kmh.toFixed(0)} km/h`);
    expect(kmh).toBeGreaterThan(200);
    expect(kmh).toBeLessThan(290);
  });

  it('brakes 100→0 in 30–50 m with ABS', () => {
    const car = new Car();
    car.setSpeed(100 / 3.6);
    car.gear = 3;
    const z0 = car.z;
    run(car, 10, { ...idle, brake: 1 }, (c) => c.vx < 0.1);
    const dist = car.z - z0;
    console.log(`100-0: ${dist.toFixed(1)} m`);
    expect(dist).toBeGreaterThan(30);
    expect(dist).toBeLessThan(50);
  });

  it('steady cornering: lateral accel bounded by grip, no NaN', () => {
    const car = new Car();
    car.setSpeed(20);
    car.gear = 3;
    run(car, 8, { ...idle, throttle: 0.3, steer: 0.3 });
    const ay = car.yawRate * car.speed;
    console.log(`steady corner: ${car.speed.toFixed(1)} m/s, ay ${(ay / 9.81).toFixed(2)} g`);
    expect(Number.isFinite(car.x)).toBe(true);
    expect(car.yawRate).toBeGreaterThan(0); // steer left → turn left
    expect(Math.abs(ay)).toBeLessThan(car.p.mu * 1.08 * 9.81);
  });

  it('steering assist: full keyboard lock at speed keeps tyres at peak, no spin', () => {
    const hold = (assist: boolean) => {
      const car = new Car();
      car.setSpeed(30);
      car.gear = 4;
      let maxBeta = 0;
      for (let i = 0; i < 4000; i++) {
        const thr = Math.max(0, Math.min(1, (30 - car.vx) * 0.5));
        const steer = assist ? car.assistSteer(1) : 1;
        car.step(DT, { throttle: thr, brake: 0, steer, handbrake: 0 });
        maxBeta = Math.max(maxBeta, Math.abs(Math.atan2(car.vy, car.vx)));
      }
      return { car, maxBeta, ay: Math.abs(car.yawRate * car.speed) / 9.81 };
    };
    const on = hold(true);
    const off = hold(false);
    console.log(
      `assist ON: alphaF ${(on.car.tel.alphaF * 57.3).toFixed(1)}° ay ${on.ay.toFixed(2)} g beta ${(on.maxBeta * 57.3).toFixed(1)}° | ` +
        `OFF: alphaF ${(off.car.tel.alphaF * 57.3).toFixed(1)}° ay ${off.ay.toFixed(2)} g beta ${(off.maxBeta * 57.3).toFixed(1)}°`,
    );
    expect(Math.abs(on.car.tel.alphaF)).toBeLessThan(on.car.alphaPeak * 1.05);
    expect(on.maxBeta).toBeLessThan(0.15);
    expect(on.ay).toBeGreaterThan(0.9); // near max grip, not timid
  });

  it('stays still when idle', () => {
    const car = new Car();
    run(car, 5, idle);
    expect(Math.hypot(car.x, car.z)).toBeLessThan(0.01);
  });

  it('holding brake at standstill engages reverse and moves backwards', () => {
    const car = new Car();
    run(car, 3, { ...idle, brake: 1 });
    expect(car.gear).toBe(-1);
    expect(car.vx).toBeLessThan(-1);
  });

  it('lift-off/handbrake in a fast corner makes the rear step out', () => {
    const car = new Car();
    car.setSpeed(25);
    car.gear = 3;
    run(car, 1, { ...idle, throttle: 0.4, steer: 0.25 });
    run(car, 0.6, { ...idle, steer: 0.25, handbrake: 1 });
    // rear slip larger than front → oversteer
    expect(Math.abs(car.tel.alphaR)).toBeGreaterThan(Math.abs(car.tel.alphaF));
  });
});

describe('four wheels: TC, ABS, differential', () => {
  const peakSlip = new Car().p.kappaPeak;

  it('launch: without TC the rears spin, with TC slip stays near the peak', () => {
    const launch = (tc: boolean) => {
      const car = new Car();
      car.setTyres(TYRES[0]); // road tyres: 300 Nm is enough to break traction
      car.assists.tc = tc;
      let maxK = 0;
      for (let i = 0; i < 1500; i++) {
        car.step(DT, { ...idle, throttle: 1 });
        if (i > 300) maxK = Math.max(maxK, car.wheels[2].kappa, car.wheels[3].kappa);
      }
      return maxK;
    };
    const off = launch(false), on = launch(true);
    console.log(`launch slip ratio: TC off ${off.toFixed(2)}, TC on ${on.toFixed(2)} (peak ${peakSlip})`);
    expect(off).toBeGreaterThan(peakSlip * 2);
    expect(on).toBeLessThan(peakSlip * 2);
  });

  it('braking: without ABS wheels lock and the stop is longer', () => {
    const stop = (abs: boolean) => {
      const car = new Car();
      car.assists.abs = abs;
      car.setSpeed(100 / 3.6);
      car.gear = 3;
      let locked = false;
      run(car, 10, { ...idle, brake: 1 }, (c) => {
        if (c.wheels[0].omega === 0 && c.vx > 5) locked = true;
        return c.vx < 0.1;
      });
      return { dist: car.z, locked };
    };
    const on = stop(true), off = stop(false);
    console.log(`100-0: ABS on ${on.dist.toFixed(1)} m, ABS off ${off.dist.toFixed(1)} m (locked: ${off.locked})`);
    expect(off.locked).toBe(true);
    expect(on.locked).toBe(false);
    expect(off.dist).toBeGreaterThan(on.dist);
  });

  it('corner exit: open diff is limited by the unloaded inside wheel, LSD/locked put down more drive', () => {
    // An open diff sends equal torque to both wheels, so total drive is capped
    // by the inside (unloaded) wheel. LSD/locked send more to the outside one.
    const exit = (diff: DiffType) => {
      const car = new Car();
      car.setDiff(diff);
      car.assists.tc = false;
      car.setSpeed(16);
      car.gear = 2;
      run(car, 2, { ...idle, throttle: 0.15, steer: 0.35 });
      let drive = 0;
      let n = 0;
      run(car, 0.8, { ...idle, throttle: 1, steer: 0.35 }, (c) => {
        drive += c.wheels[2].fx + c.wheels[3].fx;
        n++;
        return false;
      });
      return drive / n;
    };
    const open = exit('aperto'), lsd = exit('autobloccante'), locked = exit('bloccato');
    console.log(`corner-exit drive force: open ${open.toFixed(0)} N, LSD ${lsd.toFixed(0)} N, locked ${locked.toFixed(0)} N`);
    expect(lsd).toBeGreaterThan(open);
    expect(locked).toBeGreaterThan(open);
  });

  it('limited-slip: the locking value is the difference between the wheels over their sum, as it is published', () => {
    // S = |ML - MR| / (ML + MR), 25-50% on real units; at the limit, with one wheel much faster than the other
    const p = { diff: 'autobloccante' as const, lsdPreload: 0, lsdRamp: 0.35 };
    for (const t of [400, 3000, -800]) {
      const [l, r] = splitAxleTorque(p, t, 20, 60); // the right wheel spins
      expect(l + r).toBeCloseTo(t, 9);
      expect(Math.abs(l - r) / Math.abs(l + r), `${t} Nm`).toBeCloseTo(0.35, 9);
      expect(l, 'the slower wheel gets more').toBeGreaterThan(r);
    }
    // the preload is a difference too, there without any drive torque
    const [l, r] = splitAxleTorque({ ...p, lsdPreload: 80 }, 0, 60, 20);
    expect(r - l).toBeCloseTo(80, 9);
    expect(splitAxleTorque({ ...p, diff: 'aperto' }, 1000, 20, 60)).toEqual([500, 500]);
  });
});

describe('track', () => {
  const track = new Track(TRACK_ANELLO);

  it('has a sensible length', () => {
    console.log(`track length: ${track.length.toFixed(0)} m, samples ${track.samples.length}`);
    expect(track.length).toBeGreaterThan(1500);
    expect(track.length).toBeLessThan(4000);
  });

  it('autopilot completes a lap staying on the road', () => {
    const car = new Car();
    const start = track.indexAtS(track.length - 40);
    const smp = track.samples[start];
    car.reset(smp.x, smp.z, track.headingAt(start));
    const ai = new Autopilot(track);
    let hint = start;
    let maxLat = 0;
    let crossed: number | null = null;
    let lastS = track.closest(car.x, car.z, hint).s;
    let t = 0;
    let ctl = ai.drive(car, hint, 0.016);
    for (let i = 0; i < 200_000; i++) {
      if (i % 16 === 0) {
        const q = track.closest(car.x, car.z, hint);
        hint = q.index;
        maxLat = Math.max(maxLat, Math.abs(q.lateral));
        if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) {
          if (crossed === null) crossed = t;
          else break;
        }
        lastS = q.s;
        ctl = ai.drive(car, hint, 0.016);
      }
      car.step(DT, ctl);
      t += DT;
    }
    const lap = crossed === null ? NaN : t - crossed;
    console.log(`autopilot lap: ${lap.toFixed(2)} s, max lateral ${maxLat.toFixed(1)} m`);
    expect(lap).toBeGreaterThan(30);
    expect(lap).toBeLessThan(120);
    expect(maxLat).toBeLessThan(TRACK_ANELLO.width / 2);
  });

  it('closest() finds samples and lateral offsets', () => {
    const smp = track.samples[100];
    const q = track.closest(smp.x + smp.nx * 3, smp.z + smp.nz * 3);
    expect(q.index).toBe(100);
    expect(q.lateral).toBeCloseTo(3, 1);
  });
});
