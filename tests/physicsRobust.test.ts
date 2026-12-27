import { describe, expect, it } from 'vitest';
import { Car, DEFAULT_CAR, DIFFS, TYRES, type CarInput, type CarParams, type DiffType } from '../src/physics/car';
import { CARS, carById } from '../src/realCars/catalogue';
import { DRIVERS, applyDriver, driverById, reapplyDriverTyres, withDriver } from '../src/drivers';

const DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const G = 9.81;

const finite = (car: Car): boolean =>
  [car.x, car.z, car.vx, car.vy, car.yawRate, car.heading, car.bodyY, ...car.wheels.map((w) => w.omega), ...car.wheels.map((w) => w.temp)].every(Number.isFinite);

describe('differentials', () => {
  // the locked differential used to be an explicit coupling too stiff for light
  // wheels (Mini Cooper S: 0.52 kg m2): the wheel speeds diverged to NaN in 2 s
  it('every car with every differential stays finite under abuse', () => {
    for (const e of CARS) {
      for (const diff of DIFFS) {
        const car = new Car({ ...e.params, diff });
        car.assists = { tc: false, abs: false };
        for (let i = 0; i < 5000; i++) {
          const t = i * DT;
          // launch, steering wiggle, a lock-up, a handbrake pull, a gear change under load
          const input: CarInput = {
            throttle: t < 2.5 || t > 3.5 ? 1 : 0,
            brake: t > 2.5 && t < 3 ? 1 : 0,
            steer: Math.sin(t * 9) * (t < 1.5 ? 0.3 : 0.8),
            handbrake: t > 3 && t < 3.5 ? 1 : 0,
          };
          car.step(DT, input);
          if (!finite(car)) break;
        }
        expect(finite(car), `${e.id} ${diff}`).toBe(true);
        expect(Math.abs(car.vx), `${e.id} ${diff}`).toBeLessThan(150);
      }
    }
  }, 120_000);

  it('only the driven axle has a differential: free-rolling wheels carry no drive force', () => {
    const corner = (base: CarParams, diff: DiffType): { undriven: number; ay: number } => {
      const car = new Car({ ...base, diff });
      car.setSpeed(18);
      car.gear = 3;
      car.manual = true;
      let undriven = 0;
      for (let i = 0; i < 6000; i++) {
        car.step(DT, { ...idle, throttle: Math.max(0, Math.min(1, (18 - car.vx) * 0.5)), steer: car.assistSteer(0.5) });
        if (i >= 5000) for (const w of car.wheels) if (!w.driven) undriven = Math.max(undriven, Math.abs(w.fx));
      }
      return { undriven, ay: car.ay / G };
    };
    for (const id of ['ferrari-f40', 'mini-cooper-s']) {
      const base = carById(id).params;
      for (const diff of DIFFS) {
        const r = corner(base, diff);
        expect(r.undriven, `${id} ${diff}`).toBeLessThan(10);
      }
    }
    // a locked rear differential resists the turn (real understeer), but it no longer
    // drags the front wheels against each other: that used to cost 0.1 g more
    const locked = corner(DEFAULT_CAR, 'bloccato');
    expect(locked.undriven).toBeLessThan(10);
    expect(locked.ay).toBeGreaterThan(0.86);
  });

  it('a locked differential still keeps the driven wheels together', () => {
    for (const id of ['mini-cooper-s', 'ferrari-f40']) {
      const car = new Car({ ...carById(id).params, diff: 'bloccato' });
      car.setSpeed(15);
      car.gear = 2;
      car.manual = true;
      let worst = 0;
      for (let i = 0; i < 4000; i++) {
        car.step(DT, { ...idle, throttle: 0.6, steer: car.assistSteer(0.6) });
        const d = car.wheels.filter((w) => w.driven);
        if (i > 500) worst = Math.max(worst, Math.abs(d[0].omega - d[1].omega));
      }
      expect(worst, id).toBeLessThan(1.5); // rad/s: under 0.5 m/s at the tread
    }
  });
});

describe('engine braking', () => {
  it('rolling backwards in a forward gear coasts down instead of speeding up', () => {
    for (const p of [DEFAULT_CAR, carById('ferrari-f40').params, carById('bugatti-veyron-ss').params, carById('mini-cooper-s').params]) {
      const car = new Car(p);
      car.setSpeed(-10);
      let fastest = 0;
      for (let i = 0; i < 20000; i++) {
        car.step(DT, idle);
        fastest = Math.min(fastest, car.vx);
      }
      expect(fastest).toBeGreaterThan(-10.05);
      expect(car.vx).toBeGreaterThan(-9);
      expect(car.gear).toBe(1);
      expect(car.rpm).toBeLessThan(p.idleRpm + 1);
    }
  });

  it('rolling forwards in reverse coasts down too', () => {
    const car = new Car();
    car.manual = true;
    car.gear = -1;
    car.setSpeed(10);
    for (let i = 0; i < 10000; i++) car.step(DT, idle);
    expect(car.vx).toBeLessThan(10);
    expect(car.vx).toBeGreaterThan(0);
  });

  it('on a 10% uphill a car left in first never rolls back faster than gravity allows', () => {
    const car = new Car();
    car.ground = (_x, z) => 0.1 * z;
    car.reset(0, 0, 0);
    let prev = 0, worst = 0;
    for (let i = 0; i < 8000; i++) {
      car.step(DT, idle);
      if (i % 100 === 99) { worst = Math.min(worst, (car.vx - prev) / 0.1); prev = car.vx; }
    }
    expect(car.vx).toBeLessThan(-1);
    expect(worst).toBeGreaterThan(-G * 0.1 * 1.02);
  });

  it('forward coasting is unchanged: the engine still brakes the car', () => {
    const coast = (engineBrake: number): number => {
      const car = new Car({ ...DEFAULT_CAR, engineBrake });
      car.setSpeed(40);
      car.gear = 4;
      car.manual = true;
      for (let i = 0; i < 8000; i++) car.step(DT, idle);
      return car.vx;
    };
    expect(coast(DEFAULT_CAR.engineBrake)).toBeLessThan(coast(0) - 2);
  });
});

describe('automatic gearbox with locked driven wheels', () => {
  it('a handbrake pull at speed does not drop the gear', () => {
    for (const id of ['bmw-m3-e30', 'ferrari-f40']) {
      const car = new Car(carById(id).params);
      car.setSpeed(40);
      car.gear = 4;
      for (let i = 0; i < 500; i++) car.step(DT, { ...idle, throttle: 0.3 });
      const g0 = car.gear;
      let lowest = g0;
      for (let i = 0; i < 1000; i++) {
        car.step(DT, { ...idle, handbrake: 1 });
        lowest = Math.min(lowest, car.gear);
      }
      expect(car.vx, id).toBeGreaterThan(25);
      expect(lowest, id).toBeGreaterThanOrEqual(g0 - 1);
    }
  });

  it('a full brake without ABS downshifts with the road speed, not with the locked wheels', () => {
    const car = new Car(carById('mini-cooper-s').params); // front drive: the brake bias locks the driven wheels
    car.assists.abs = false;
    car.setSpeed(45);
    car.gear = 4;
    for (let i = 0; i < 300; i++) car.step(DT, { ...idle, throttle: 0.3 });
    for (let i = 0; i < 1200 && car.vx > 28; i++) car.step(DT, { ...idle, brake: 1 });
    expect(car.vx).toBeGreaterThan(20);
    // ~100 km/h in the Mini is 3rd or 4th gear, never 1st or 2nd
    expect(car.gear).toBeGreaterThanOrEqual(3);
  });

  it('sliding sideways with the brake held does not select reverse', () => {
    const car = new Car();
    car.vx = 0.1;
    car.vy = 20;
    let reversed = false;
    for (let i = 0; i < 600; i++) {
      car.step(DT, { ...idle, brake: 1 });
      if (car.gear < 0 && car.speed > 3) reversed = true;
    }
    expect(reversed).toBe(false);
  });

  it('holding the brake at a standstill still selects reverse', () => {
    const car = new Car();
    for (let i = 0; i < 400; i++) car.step(DT, { ...idle, brake: 1 });
    expect(car.gear).toBe(-1);
    for (let i = 0; i < 2000; i++) car.step(DT, { ...idle, brake: 0.6 });
    expect(car.vx).toBeLessThan(-2);
  });
});

describe('bump stops', () => {
  const stepUp = (p: CarParams, h: number, v: number): { rise: number; peak: number } => {
    const car = new Car(p);
    car.ground = (_x, z) => (z > 20 ? h : 0);
    car.reset(0, 0, 0);
    car.setSpeed(v);
    car.gear = 4;
    car.manual = true;
    let rise = 0, peak = 0;
    for (let i = 0; i < 6000; i++) {
      car.step(DT, idle);
      rise = Math.max(rise, car.bodyY - h);
      for (const w of car.wheels) peak = Math.max(peak, w.Fz);
    }
    expect(finite(car)).toBe(true);
    return { rise, peak };
  };

  it('a step in the ground bottoms the suspension out instead of launching the car', () => {
    const f40 = carById('ferrari-f40').params, f1 = carById('ferrari-f2004').params;
    expect(stepUp(f40, 0.5, 50).rise).toBeLessThan(0.6);
    expect(stepUp(f1, 0.5, 50).rise).toBeLessThan(0.6);
    expect(stepUp(f1, 3, 50).rise).toBeLessThan(4);
    const r = stepUp(f40, 1, 50);
    // the cap: one and a half times the weight on the road on one wheel, downforce at 180 km/h included
    expect(r.peak).toBeLessThanOrEqual(1.5 * (f40.mass * G + Math.max(0, f40.downforce) * 50 * 50) + 1);
  });

  it('ordinary bumps never reach the bump stop', () => {
    // half as high as the travel of the wheels: they take it all
    const car = new Car();
    car.ground = (_x, z) => (z > 30 && z < 36 ? 0.04 * Math.sin(((z - 30) / 6) * Math.PI) : 0);
    car.reset(0, 0, 0);
    car.setSpeed(20);
    car.gear = 3;
    let peak = 0, comp = 0;
    for (let i = 0; i < 3000; i++) {
      car.step(DT, { ...idle, throttle: 0.3 });
      for (const w of car.wheels) { peak = Math.max(peak, w.Fz); comp = Math.max(comp, w.comp); }
    }
    expect(peak).toBeLessThan(1.5 * car.p.mass * G * 0.8);
    expect(comp).toBeLessThan(car.p.stopAt * car.p.bumpTravel);
  });
});

describe('holding the car on a slope', () => {
  const drift = (p: CarParams, ground: (x: number, z: number) => number, input: CarInput, seconds: number): number => {
    const car = new Car(p);
    car.ground = ground;
    car.manual = true; // the automatic would select reverse with the brake held
    car.reset(0, 0, 0);
    for (let i = 0; i < seconds * 1000; i++) car.step(DT, input);
    return Math.hypot(car.x, car.z);
  };

  it('brakes or handbrake hold a stopped car: under 1 cm of drift in 20 s', () => {
    for (const p of [DEFAULT_CAR, carById('mini-cooper-s').params, carById('ferrari-f2004').params]) {
      expect(drift(p, (_x, z) => 0.18 * z, { ...idle, handbrake: 1 }, 20)).toBeLessThan(0.01);
      expect(drift(p, (_x, z) => 0.1 * z, { ...idle, brake: 1 }, 20)).toBeLessThan(0.01);
      expect(drift(p, (x) => 0.08 * x, { ...idle, brake: 1 }, 20)).toBeLessThan(0.01);
    }
  });

  it('a slope steeper than the tyres can hold still slides', () => {
    const p = { ...DEFAULT_CAR, mu: 0.3 };
    expect(drift(p, (_x, z) => 0.6 * z, { ...idle, brake: 1, handbrake: 1 }, 5)).toBeGreaterThan(1);
  });

  it('releasing the brake lets the car go, and a launch is not held back', () => {
    const car = new Car();
    car.manual = true;
    car.ground = (_x, z) => 0.1 * z;
    car.reset(0, 0, 0);
    for (let i = 0; i < 2000; i++) car.step(DT, { ...idle, brake: 1 });
    expect(Math.abs(car.z)).toBeLessThan(0.01);
    for (let i = 0; i < 3000; i++) car.step(DT, idle);
    expect(car.vx).toBeLessThan(-1);

    const launch = (held: boolean): number => {
      const c = new Car();
      if (held) for (let i = 0; i < 1000; i++) c.step(DT, { ...idle, handbrake: 1 });
      for (let i = 0; i < 3000; i++) c.step(DT, { ...idle, throttle: 1 });
      return c.vx;
    };
    expect(launch(true)).toBeCloseTo(launch(false), 1);
  });
});

describe('braking skill (Nauda)', () => {
  const nauda = withDriver(carById('ferrari-f40').params, driverById('nauda'));
  const cornerG = (p: CarParams, brake: number): number => {
    const car = new Car(p);
    car.setSpeed(22);
    car.gear = 3;
    car.manual = true;
    let sum = 0, n = 0;
    for (let i = 0; i < 8000; i++) {
      car.step(DT, { ...idle, brake, throttle: Math.max(0, Math.min(1, (22 - car.vx) * 0.5 + 0.1)), steer: car.assistSteer(1) });
      if (i >= 6000) { sum += car.yawRate * car.speed; n++; }
    }
    return sum / n / G;
  };

  it('a light brake in a steady corner does not raise the lateral grip', () => {
    const none = cornerG(nauda, 0), light = cornerG(nauda, 0.06);
    expect(light).toBeLessThan(none * 1.005);
  });

  it('the bonus fades in with the pedal: no step in the tyre force at 5%', () => {
    const decel = (brake: number): number => {
      const car = new Car(nauda);
      car.setSpeed(40);
      car.gear = 4;
      car.manual = true;
      for (let i = 0; i < 500; i++) car.step(DT, { ...idle, brake });
      return (40 - car.vx) / 0.5;
    };
    expect(decel(0.055) / decel(0.045)).toBeLessThan(1.03 * (0.055 / 0.045));
  });
});

describe('driver bonuses and tyre changes', () => {
  it('cycling through the tyres any number of times gives the same car', () => {
    for (const d of DRIVERS) {
      const once = new Car(DEFAULT_CAR);
      once.setTyres(TYRES[0]);
      applyDriver(once, d);
      const many = new Car(DEFAULT_CAR);
      many.setTyres(TYRES[0]);
      applyDriver(many, d);
      for (let i = 1; i <= 8; i++) {
        many.setTyres(TYRES[i % TYRES.length]);
        reapplyDriverTyres(many, d);
      }
      many.setTyres(TYRES[0]);
      reapplyDriverTyres(many, d);
      expect(JSON.stringify(many.p), d.id).toBe(JSON.stringify(once.p));
    }
  });

  it('Lamilton still has 15% more rear grip', () => {
    const p = withDriver(DEFAULT_CAR, driverById('lamilton'));
    expect(p.rearGrip).toBeCloseTo(DEFAULT_CAR.rearGrip * 1.15);
  });
});
