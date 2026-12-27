import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../src/input';
import { axleRoll, axleSprings, Car, type CarInput, type CarParams } from '../src/physics/car';
import { CARS, carById, REAL_CARS } from '../src/realCars/catalogue';
import { decodeLineModel } from '../src/render/lineModel';
import { applySetup, DEFAULT_SETUP } from '../src/setup';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { installPage, type Page } from './helpers/racePage';

/** wheels with a travel of their own, on tyres that give (src/physics/car.ts, src/realCars/suspension.ts) */

const DT = 1 / 1000, G = 9.81;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const params = (id: string): CarParams => carById(id).params;
const RAW = import.meta.glob<string>('../src/data/carLines/*.json', { query: '?raw', import: 'default', eager: true });
const nearRest = (p: CarParams, front: boolean): number => axleSprings(p, front).rest;

/** a car in a bend, with all the steering it can use, at the speed `v` */
function bend(p: CarParams, v: number, seconds: number, each: (car: Car, t: number) => void, input: (car: Car, t: number) => Partial<CarInput> = () => ({})): Car {
  const car = new Car(p);
  car.setSpeed(v);
  car.manual = true;
  car.gear = 1;
  while (car.gear < p.gears.length && car.wheelRpm() > p.shiftUpRpm * 0.75) car.gear++;
  for (let i = 0; i < seconds / DT; i++) {
    const t = i * DT;
    car.step(DT, { ...idle, throttle: Math.max(0, Math.min(1, (v - car.vx) * 0.5)), steer: car.assistSteer(1), ...input(car, t) });
    each(car, t);
  }
  return car;
}

/** the same car off a ramp */
function fly(p: CarParams, v: number, each: (car: Car, i: number) => void, steps = 4000, set?: (car: Car) => void): Car {
  const car = new Car(p);
  car.ground = (_x, z) => (z > 10 && z < 22 ? 0.05 * (z - 10) : 0);
  car.reset(0, 0, 0);
  set?.(car);
  car.setSpeed(v);
  car.gear = Math.min(3, p.gears.length);
  for (let i = 0; i < steps; i++) { car.step(DT, idle); each(car, i); }
  return car;
}

describe('a wheel and the road', () => {
  it('no load without contact, no wheel lower than its travel, and none in the air that is pushed up from below', () => {
    for (const { id, params: p } of CARS) {
      let wrong = 0, low = 0, flown = 0;
      fly(p, 25, (car) => {
        for (const w of car.wheels) {
          const { end, squeeze } = axleSprings(p, w.front);
          // how far the tyre, hanging from the body where the physics has it, is over the road
          const over = w.comp - (w.ground - (car.bodyY + car.pitch * w.x + car.roll * w.y)) - squeeze;
          if (w.Fz < 0 || (w.Fz > 0 && w.gap > 0)) wrong++;
          if (w.Fz === 0 && Math.abs(Math.max(0, over) - w.gap) > 0.006) wrong++; // (the body has moved on by a step)
          low = Math.min(low, w.comp - end);
        }
        if (car.wheels.every((w) => w.gap > 0.02)) flown++;
      });
      expect(wrong, id).toBe(0);
      expect(low, id).toBeGreaterThan(-0.012); // into the rubber at the end of the travel
      expect(flown, id).toBeGreaterThan(50);
    }
  }, 60_000);

  it('landing, a wheel carries nothing until it is down', () => {
    for (const id of ['ferrari-f2004', 'vw-golf-gti-mk1', 'citroen-2cv', 'mercedes-g63-6x6']) {
      const p = params(id);
      let early = 0, up = false, landed = 0;
      fly(p, 25, (car) => {
        const w = car.wheels[0];
        // the body falls towards the road, the wheel hangs under it: the damper alone would have pushed on the road already
        const body = car.bodyY + car.pitch * w.x + car.roll * w.y - w.ground;
        if (w.gap > 0.03) up = true;
        else if (up && w.Fz > 0) { up = false; landed++; }
        if (up && body > p.droop + axleSprings(p, true).squeeze + 0.005 && w.Fz > 0) early++;
      });
      expect(landed, id).toBeGreaterThan(0);
      expect(early, id).toBe(0);
    }
  });

  it('a bar twists against nothing when the other wheel hangs: the one on the road gets no more than its spring gives', () => {
    // the left wheels over a hole deeper than their travel: they hang, and the right ones hold the car up
    let seen = 0;
    for (const id of ['vw-golf-gti-mk1', 'porsche-911-gt3-rs', 'ferrari-f40']) {
      const p = params(id), car = new Car(p);
      car.reset(0, 0, 0);
      car.ground = (x) => (x > 0 ? -1 : 0);
      for (const w of car.wheels) w.ground = car.ground(w.y, 0);
      const { rest, end } = axleSprings(p, true);
      for (let i = 0; i < 60; i++) {
        const was = car.wheels.map((w) => w.comp);
        car.step(DT, idle);
        const [FL, FR] = car.wheels;
        // (off its rubbers at both ends: there spring and damper are all there is)
        if (FL.gap === 0 || FL.comp < end + 0.02 || FR.comp > p.stopAt * p.bumpTravel) continue;
        seen++;
        const damper = (now: number, before: number): number => ((now > before ? 2 : 4) / 3) * p.damperFront * Math.abs(now - before) / DT;
        // the bar twists until the hanging wheel pulls on it with all its own spring has: no more than that comes over
        const own = rest + p.springFront * FR.comp + damper(FR.comp, was[1]);
        const across = rest + p.springFront * FL.comp + damper(FL.comp, was[0]);
        expect(FL.Fz, id).toBe(0);
        expect(FR.Fz, id).toBeLessThan((own + across) * 1.02);
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('the bar of a car in the air pushes no wheel down past its travel, however far apart the two sides are', () => {
    const p = { ...params('vw-golf-gti-mk1'), arbRear: 200_000 }, car = new Car(p);
    car.reset(0, 0, 0);
    car.bodyY = 1.5;
    for (let i = 0; i < 100; i++) { car.step(DT, idle); car.roll = 0.3; car.rollRate = 0; }
    for (const w of car.wheels) {
      expect(w.Fz).toBe(0);
      expect(w.comp).toBeCloseTo(axleSprings(p, w.front).end, 2);
    }
  });
});

describe('in flight', () => {
  it('nothing turns the nose down but what it left the road with, and the slope below does not pull', () => {
    const p = params('ferrari-f40');
    const after = (slope: number): Car => {
      const car = new Car({ ...p, downforce: 0 });
      car.ground = (x) => slope * x;
      car.reset(0, 0, 0);
      car.setSpeed(60);
      for (const w of car.wheels) w.omega = 60 / p.wheelRadius;
      car.bodyY = 8;
      car.pitch = car.roll = car.pitchRate = car.rollRate = car.bodyVy = 0;
      // the steps that find the road far below
      for (let i = 0; i < 20; i++) { car.step(DT, idle); car.pitchRate = car.rollRate = 0; }
      const vy = car.vy;
      for (let i = 0; i < 600; i++) car.step(DT, idle);
      expect(car.wheels.every((w) => w.Fz === 0)).toBe(true);
      car.vy -= vy;
      return car;
    };
    const flat = after(0), side = after(0.1);
    expect(Math.abs(flat.pitch)).toBeLessThan(0.01); // it was 0.06: the drag, taken as if the tyres held against it
    expect(Math.abs(side.vy)).toBeLessThan(0.05); // 0.6 s of a slope of a tenth would give it 0.6 m/s: it does not touch it
  });
});

describe('a driven wheel in the air', () => {
  /** thrust of a car on full throttle with its left driven wheels held off the road, over that with all of them down */
  const thrust = (id: string, diff?: CarParams['diff']): number => {
    const run = (up: boolean): number => {
      const p = { ...params(id), ...(diff ? { diff } : {}) }, car = new Car(p);
      car.manual = true;
      car.reset(0, 0, 0);
      car.setSpeed(8);
      car.gear = 2;
      const v0 = car.vx;
      for (let i = 0; i < 1200; i++) {
        // a hole that follows the left driven wheels, deeper than they can reach
        car.ground = (x, z) => {
          const f = Math.sin(car.heading) * (x - car.x) + Math.cos(car.heading) * (z - car.z), l = Math.cos(car.heading) * (x - car.x) - Math.sin(car.heading) * (z - car.z);
          const w = car.wheels.find((q) => Math.abs(q.x - f) < 0.3 && Math.abs(q.y - l) < 0.3);
          return up && w?.driven && w.y > 0 ? -1 : 0;
        };
        car.step(DT, { ...idle, throttle: 0.7 });
        // held level by hand: only the drive is in question
        car.roll = car.rollRate = car.yawRate = car.vy = 0;
      }
      return car.vx - v0;
    };
    return run(true) / run(false);
  };

  it('with an open differential the other loses nearly all its drive; a limited-slip keeps a part of it, a locked one the most', () => {
    for (const id of ['mini-cooper-s', 'vw-golf-gti-mk1', 'porsche-930-turbo']) {
      const open = thrust(id, 'aperto'), lsd = thrust(id, 'autobloccante'), locked = thrust(id, 'bloccato');
      expect(open, `${id} open`).toBeLessThan(0.15);
      expect(lsd, `${id} limited-slip`).toBeGreaterThan(open);
      expect(locked, `${id} locked`).toBeGreaterThan(lsd);
      expect(locked, `${id} locked`).toBeGreaterThan(open + 0.2);
    }
  });
});

describe('the end of the travel', () => {
  it('bump stops push harder and harder, the floor strikes and holds, nothing flies off', () => {
    for (const { id, params: p } of CARS) {
      const car = new Car(p);
      car.reset(0, 0, 0);
      car.bodyY = 0.5; // dropped from half a metre
      let deep = 0, floor = 0, high = 0, falling = true;
      for (let i = 0; i < 6000; i++) {
        car.step(DT, idle);
        deep = Math.max(deep, ...car.wheels.map((w) => w.comp / p.bumpTravel));
        floor = Math.max(floor, -(car.bodyY + p.clearance));
        if (falling && car.bodyVy > 0) falling = false;
        if (!falling) high = Math.max(high, car.bodyY);
      }
      expect(Number.isFinite(car.bodyY + car.pitch + car.roll), id).toBe(true);
      expect(deep, id).toBeGreaterThan(p.stopAt); // on the stops
      expect(deep, id).toBeLessThan(1.5); // and no further
      expect(floor, id).toBeLessThan(0.05); // the floor is not under the road
      expect(high, id).toBeLessThan(0.25); // gives back half of the height at most
      expect(Math.abs(car.bodyVy), id).toBeLessThan(0.02);
    }
  }, 60_000);

  it('at rest nothing trembles, for any car', () => {
    for (const { id, params: p } of CARS) {
      const car = new Car(p);
      car.reset(0, 0, 0);
      for (let i = 0; i < 4000; i++) car.step(DT, idle);
      let fast = 0;
      for (let i = 0; i < 500; i++) { car.step(DT, idle); fast = Math.max(fast, Math.abs(car.bodyVy), Math.abs(car.pitchRate), Math.abs(car.rollRate)); }
      expect(fast, id).toBeLessThan(5e-4);
      const load = car.wheels.reduce((s, w) => s + w.Fz, 0);
      expect(load / (p.mass * G + p.suction), id).toBeCloseTo(1, 3);
    }
  }, 60_000);
});

describe('thrown across the country', () => {
  it('no car rolls over and over, nor does a slope it hardly touches send it off', () => {
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const key of ['suzuka', 'spa', 'interlagos']) {
      const track = new Track(TRACKS.find((t) => t.key === key)!.data);
      for (let n = 0; n < 12; n++) {
        const c = CARS[Math.floor(rnd() * CARS.length)], car = new Car(c.params), sim = new Sim(car, track), v = 15 + rnd() * 40;
        const at = Math.floor(rnd() * track.samples.length), q = track.samples[at], what = `${key} ${c.id} ${v.toFixed(0)} m/s`;
        car.reset(q.x, q.z, track.headingAt(at) + (rnd() - 0.5) * 3);
        car.setSpeed(v);
        let fast = car.speed, lean = 0;
        for (let i = 0; i < 9000; i++) {
          sim.step(DT, idle);
          fast = Math.max(fast, car.speed);
          lean = Math.max(lean, Math.abs(car.bodyRoll));
        }
        expect(Number.isFinite(car.x + car.bodyY + car.yawRate), what).toBe(true);
        expect(lean, what).toBeLessThan(2); // (the ground can tilt under a car in the air: it comes back)
        expect(fast, what).toBeLessThan(v + 12); // it only rolls: a hill gives it some speed, no more
      }
    }
  }, 60_000);
});

describe('which wheel comes up in a bend', () => {
  /** least load on the inner wheels (share of that at rest) and the highest they get (m), in a left-hand bend */
  const inner = (id: string, v: number, input?: (car: Car, t: number) => Partial<CarInput>) => {
    const p = params(id);
    const out = { front: 1, rear: 1, frontUp: 0, rearUp: 0, roll: 0, outside: 9 };
    bend(p, v, 5, (car, t) => {
      if (t < 1) return;
      const [FL, FR, RL, RR] = car.wheels;
      out.front = Math.min(out.front, FL.Fz / nearRest(p, true));
      out.rear = Math.min(out.rear, RL.Fz / nearRest(p, false));
      out.frontUp = Math.max(out.frontUp, FL.gap);
      out.rearUp = Math.max(out.rearUp, RL.gap);
      out.outside = Math.min(out.outside, FR.Fz, RR.Fz);
      out.roll = Math.max(out.roll, Math.abs(car.roll));
    }, input);
    return out;
  };
  /** off the throttle and on the brake, two fifths of it, on the way in */
  const trail = (_: Car, t: number): Partial<CarInput> => (t > 2.5 && t < 3.2 ? { throttle: 0, brake: 0.4 } : {});

  it('the inner rear one of a front-drive hatch', () => {
    for (const id of ['vw-golf-gti-mk1', 'mini-cooper-s', 'fiat-uno-turbo']) {
      // at a steady throttle it is nearly off the road, well before the front one (it had 55 to 60% of its load, the front one a quarter)
      const steady = inner(id, 20);
      expect(steady.rear, id).toBeLessThan(0.27);
      expect(steady.front, id).toBeGreaterThan(steady.rear + 0.08);
      // braked into the bend, and it is up
      const r = inner(id, 25, trail);
      expect(r.rear, id).toBe(0);
      expect(r.rearUp, id).toBeGreaterThan(0.003);
      expect(r.front, id).toBeGreaterThan(0.2);
    }
  });

  it('the inner front one of a car with the engine at the back, when the power comes in', () => {
    for (const id of ['porsche-930-turbo', 'porsche-911-gt3-rs']) {
      const r = inner(id, 16, (_, t) => (t > 2 ? { throttle: 1 } : {}));
      expect(r.front, id).toBe(0);
      expect(r.frontUp, id).toBeGreaterThan(0.004);
      expect(r.rear, id).toBeGreaterThan(0.2);
    }
  });

  it('none of a saloon', () => {
    for (const id of ['volvo-240', 'saab-99', 'ford-sierra-rs500', 'audi-rs6-c5']) {
      const r = inner(id, 20);
      expect(Math.min(r.front, r.rear), id).toBeGreaterThan(0.08);
      expect(Math.max(r.frontUp, r.rearUp), id).toBe(0);
    }
  });

  it('a 2CV leans a lot and keeps all four down', () => {
    const r = inner('citroen-2cv', 18), volvo = inner('volvo-240', 18);
    expect((r.roll * 180) / Math.PI).toBeGreaterThan(5.5);
    expect(r.roll).toBeGreaterThan(2 * volvo.roll);
    expect(Math.max(r.frontUp, r.rearUp)).toBe(0);
  });
});

describe('the set-up of each car', () => {
  it('steered at once and held there, at a steady throttle, no car spins', () => {
    for (const { id, params: p } of CARS) {
      let tail = 0;
      bend(p, 22, 5, (car) => { if (car.vx > 4) tail = Math.max(tail, Math.abs(Math.atan2(car.vy, car.vx))); });
      expect((tail * 180) / Math.PI, id).toBeLessThan(15);
    }
  }, 60_000);

  /**
   * The left arrow held on a keyboard, the speed held for two seconds, and the throttle let go with the steering still
   * there: the most the car then slides (degrees).
   */
  function lift(p: CarParams, kmh: number): number {
    const inp = new Input(), car = new Car(p), v = kmh / 3.6;
    car.setSpeed(v);
    while (car.gear < p.gears.length && car.wheelRpm() > p.shiftUpRpm * 0.75) car.gear++;
    page.key('ArrowLeft');
    let tail = 0;
    for (let t = 0; t < 5; t += 0.016) {
      page.key('ArrowUp', t < 2 && car.vx < v ? 'keydown' : 'keyup');
      const r = inp.read(0.016), steer = car.assistSteer(r.steer);
      inp.limitSteer(steer);
      for (let k = 0; k < 16; k++) car.step(DT, { throttle: r.throttle, brake: r.brake, steer, handbrake: 0 });
      if (car.vx > 4) tail = Math.max(tail, Math.abs(Math.atan2(car.vy, car.vx)));
      else if (Math.abs(car.vy) > 4) tail = 2;
    }
    page.key('ArrowLeft', 'keyup');
    return (tail * 180) / Math.PI;
  }
  let page: Page;
  beforeEach(() => { page = installPage(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('a front-drive car whose throttle is only lifted runs on through the bend: it does not spin, up to 130 km/h', () => {
    const front = CARS.filter((c) => c.params.drive === 'FWD');
    expect(front.map((c) => c.id)).toContain('vw-golf-gti-mk1');
    for (const { id, params: p } of front) for (const kmh of [80, 90, 101, 115, 130]) {
      if (kmh > REAL_CARS.find((c) => c.id === id)!.real.vmax) continue;
      // (from the fastest the tail may come round, and goes back by itself)
      expect(lift(p, kmh), `${id} at ${kmh} km/h`).toBeLessThan(kmh > 115 ? 26 : 12);
    }
  });

  it('nor do the others, but the ones that always did: old, on tyres narrow for their weight or their power', () => {
    const spun = CARS.filter(({ id, params: p }) => {
      const top = REAL_CARS.find((c) => c.id === id)!.real.vmax;
      return [80, 90, 101, 115, 130].some((kmh) => kmh <= top && lift(p, kmh) > 26);
    }).map((c) => c.id).sort();
    expect(spun).toEqual([
      'alfa-giulia-gta', 'chevrolet-chevelle-ss', 'chevrolet-corvette-c1', 'dodge-charger-rt-1969', 'ford-mustang-1965', 'ford-sierra-rs500', 'jaguar-e-type',
      'lotus-seven', 'mercedes-300sl', 'mustang-boss-302', 'pontiac-gto', 'porsche-550-spyder', 'shelby-cobra-427', 'shelby-gt500-1967',
    ]);
  }, 60_000);

  it('a step of the anti-roll balance always does something, on every car', () => {
    for (const { id, params } of CARS) {
      let was = Infinity;
      for (const balance of [-2, -1, 0, 1, 2]) {
        const car = new Car(params);
        applySetup(car, { ...DEFAULT_SETUP, balance });
        const front = axleRoll(car.p, true) / (axleRoll(car.p, true) + axleRoll(car.p, false));
        expect(front, `${id} ${balance}`).toBeLessThan(was - 0.01);
        expect(Math.min(car.p.arbFront, car.p.arbRear), `${id} ${balance}`).toBeGreaterThan(0);
        was = front;
      }
    }
  });

  it('springs, bars, tyres and travel are all there', () => {
    for (const { id, params: p } of CARS) {
      for (const k of ['springFront', 'springRear', 'damperFront', 'damperRear', 'tyreRateFront', 'tyreRateRear', 'bumpTravel', 'droop', 'stopLoadFront', 'stopLoadRear', 'clearance'] as const) expect(p[k], `${id} ${k}`).toBeGreaterThan(0);
      expect(Math.min(p.arbFront, p.arbRear), id).toBeGreaterThanOrEqual(0);
      const front = axleRoll(p, true) / (axleRoll(p, true) + axleRoll(p, false));
      expect(front, id).toBeGreaterThan(0.35);
      expect(front, id).toBeLessThan(0.75);
      expect(p.bumpTravel, id).toBeLessThan(0.16);
      expect(p.droop, id).toBeLessThan(0.17);
    }
    // short on a racing car, long off the road
    expect(params('ferrari-f2004').bumpTravel).toBeLessThan(0.03);
    expect(params('mercedes-g63-6x6').bumpTravel).toBeGreaterThan(0.12);
  });

  it('the floor that strikes the road is the one that is drawn', () => {
    // the skirts of these two reach the road: their floor is the one inside them
    const skirts = ['lotus-79', 'chaparral-2j'];
    for (const { id, params: p } of CARS) {
      let low = Infinity;
      for (const { pos } of decodeLineModel(JSON.parse(RAW[`../src/data/carLines/${id}.json`])).shells) for (let i = 1; i < pos.length; i += 3) low = Math.min(low, pos[i]);
      if (skirts.includes(id)) expect(low, id).toBeLessThan(p.clearance - 0.02);
      else expect(Math.abs(p.clearance - low), id).toBeLessThan(0.0011);
    }
  });
});
