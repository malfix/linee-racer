/**
 * A person driving on a touch screen, or with the phone held like a wheel:
 * what they see is a fifth of a second old, the hand takes its time and
 * misses by a few pixels, trembles, and the screen tells where it is 60 times
 * a second. The steering then goes through the game's own chain (the curve of
 * the device, the steering assist, the physics at 1000 Hz).
 *
 * The person is the same whatever the device does with the travel, and knows
 * the device: which travel gives which steering. What a device changes is
 * what the errors of the hand become at the wheels.
 */
import { at, envelopeOf } from '../../src/ai/envelope';
import { Autopilot } from '../../src/ai/autopilot';
import { Car, type CarParams } from '../../src/physics/car';
import { Sim } from '../../src/sim';
import { DRAG, TILT, TouchSteer, travelFor, travelOf, reachOf } from '../../src/touchSteer';
import type { SteerSense } from '../../src/steerSense';
import type { Track } from '../../src/track/track';

export const FRAME = 1 / 60;
const STEPS = 16;
const DT = FRAME / STEPS;

/** repeatable noise */
export function noise(seed: number): { flat: () => number; bell: () => number } {
  let a = seed >>> 0;
  const flat = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { flat, bell: () => Math.sqrt(-2 * Math.log(1 - flat())) * Math.cos(2 * Math.PI * flat()) };
}

/** a way of steering with a hand: `hand` is px (+ = right) or degrees of roll (+ = left), as the device reports them */
export interface Device {
  kind: 'thumb' | 'tilt' | 'direct';
  /** the hand is here now (null = lifted): the steering asked, before the assist */
  frame(hand: number | null, car: Car): number;
  /** what the assist let through */
  limit(applied: number): void;
  /** where the person puts the hand to get this steering */
  handFor(steer: number, car: Car): number;
}

/** the steering as it was: a share of the screen width gives the full lock at any speed, raw */
export const oldThumb = (width = 844): Device => ({
  kind: 'thumb',
  frame: (x) => {
    if (x === null) return 0;
    const s = Math.max(-1, Math.min(1, x / (width * 0.16)));
    return -Math.sign(s) * Math.abs(s) ** 1.4;
  },
  limit() {},
  handFor: (s) => -Math.sign(s) * Math.min(1, Math.abs(s)) ** (1 / 1.4) * width * 0.16,
});
export const oldTilt = (): Device => ({
  kind: 'tilt',
  frame: (x) => {
    const s = Math.max(-1, Math.min(1, (x ?? 0) / 32));
    return Math.sign(s) * Math.abs(s) ** 1.3;
  },
  limit() {},
  handFor: (s) => Math.sign(s) * Math.min(1, Math.abs(s)) ** (1 / 1.3) * 32,
});

/** a hand that puts the steering exactly where it is meant, with no error of its own: what is left is the driver's */
export const direct = (): Device => ({ kind: 'direct', frame: (x) => x ?? 0, limit() {}, handFor: (s) => s });

/** the steering of the game */
export function newThumb(sense: SteerSense = 'media'): Device {
  const t = new TouchSteer();
  t.sense = sense;
  let on = false;
  return {
    kind: 'thumb',
    frame: (x, car) => {
      if (x === null) t.up();
      else {
        if (!on) t.down();
        t.move(x);
      }
      on = x !== null;
      return t.frame(FRAME, car);
    },
    limit: (a) => t.limit(a),
    handFor: (s, car) => t.ring.centre - travelFor(s, travelOf(DRAG, sense), reachOf(car, s)),
  };
}
export function newTilt(sense: SteerSense = 'media'): Device {
  const t = new TouchSteer();
  t.sense = sense;
  return {
    kind: 'tilt',
    frame: (x, car) => { t.tilt(x); return t.frame(FRAME, car); },
    limit: (a) => t.limit(a),
    handFor: (s, car) => travelFor(s, travelOf(TILT, sense), reachOf(car, s)),
  };
}

/** what a hand is capable of: a thumb in px, two hands on a phone in degrees */
const HANDS = {
  thumb: { reach: 170, speed: 700, lag: 0.05, aim: 2.5, aimShare: 0.07, tremor: 0.7, sensor: 0, grain: 1, enough: 2 },
  tilt: { reach: 60, speed: 160, lag: 0.08, aim: 0.7, aimShare: 0.07, tremor: 0.25, sensor: 0.35, grain: 0, enough: 0.5 },
  direct: { reach: 1, speed: 6, lag: 0.05, aim: 0, aimShare: 0, tremor: 0, sensor: 0, grain: 0, enough: 0 },
};
/** time between seeing and moving, and between one correction and the next (s) */
const REACTION = 0.2;
const CORRECT_EVERY = 0.12;

/** how quickly a driver corrects (rad/s) and how well damped, and the most of the grip put into it */
const CORRECT = 1.1;
const DAMPED = 0.9;
const CORRECT_SHARE = 0.3;
/** the bend steered into is the one this far ahead (s): the time the hand and the car take to be there */
const AHEAD = 0.25;

/** drift of the car over what the bend asks for that a driver lets go (rad) */
const LOOSE = 0.04;
/** a drift that grows is met where it will be: this many times what it grew in 1/20 s, the reaction and the hand */
const LEAD = 5;

/** a point of the path to follow: its direction (rad) and its bend (1/m, + = left) */
interface Place { x: number; z: number; h: number; k: number }

/** the hand and the eye of one person */
export class Person {
  hand = 0;
  private aim = 0;
  private wait = 0;
  private t = 0;
  private seen: { x: number; z: number; heading: number; r: number; v: number; drift: number }[] = [];
  private rnd: ReturnType<typeof noise>;
  /** `rough`: how much worse than a careful one the hand is */
  constructor(readonly device: Device, seed = 1, private rough = 1) {
    this.rnd = noise(seed);
  }

  /** move the hand towards the steering wanted, as a hand does; returns what the device reports */
  reachFor(steer: number, car: Car): number {
    const H = HANDS[this.device.kind], { bell } = this.rnd;
    this.t += FRAME;
    this.wait -= FRAME;
    if (this.wait <= 0) {
      const to = Math.max(-H.reach, Math.min(H.reach, this.device.handFor(Math.max(-1, Math.min(1, steer)), car)));
      if (Math.abs(to - this.aim) > H.enough) {
        this.aim = to + this.rough * bell() * (H.aim + H.aimShare * Math.abs(to - this.hand));
        this.wait = CORRECT_EVERY;
      }
    }
    const step = (this.aim - this.hand) * (1 - Math.exp(-FRAME / H.lag));
    this.hand += Math.max(-H.speed * FRAME, Math.min(H.speed * FRAME, step));
    const shake = this.rough * H.tremor * (Math.sin(2 * Math.PI * 8.3 * this.t) + 0.6 * Math.sin(2 * Math.PI * 10.7 * this.t + 1));
    const told = this.hand + shake * 0.7 + H.sensor * bell();
    return H.grain ? Math.round(told / H.grain) * H.grain : told;
  }

  /**
   * The steering the person means, to follow a path. As drivers do (Donges,
   * 1978) in two parts: the bend that is coming, read ahead and steered into by
   * heart, and a calm correction of what is seen to be wrong with the car's
   * place and direction. What is seen is a reaction old, and taken forward to
   * now at the rate the car was turning.
   */
  means(car: Car, path: (ahead: number) => Place): number {
    this.seen.push({ x: car.x, z: car.z, heading: car.heading + Math.atan2(car.vy, Math.max(car.vx, 3)), r: car.yawRate, v: car.speed, drift: Math.atan2(car.vy, Math.max(car.vx, 3)) });
    if (this.seen.length > Math.round(REACTION / FRAME) + 1) this.seen.shift();
    const s = this.seen[0], late = (this.seen.length - 1) * FRAME;
    const h = s.heading + s.r * late, mid = s.heading + (s.r * late) / 2;
    const x = s.x + Math.sin(mid) * s.v * late, z = s.z + Math.cos(mid) * s.v * late;
    const here = path(0);
    /** out of the path, + = to the left of it, and pointing out of it */
    const aside = (x - here.x) * Math.cos(here.h) - (z - here.z) * Math.sin(here.h);
    const askew = Math.atan2(Math.sin(h - here.h), Math.cos(h - here.h));
    const v = Math.max(s.v, 1), lat = at(envelopeOf(car.p, car.weatherGrip).lat, s.v);
    const most = CORRECT_SHARE * lat;
    const correct = -Math.max(-most, Math.min(most, CORRECT * CORRECT * aside)) - 2 * DAMPED * CORRECT * v * askew;
    // the bend that goes there, no tighter than the car can hold, and the lock it takes
    const ay = Math.max(-lat, Math.min(lat, path(AHEAD * v).k * v * v + correct));
    const use = Math.abs(ay) / lat;
    const slip = Math.sign(ay) * car.alphaPeak * 0.28 * use * use;
    // the tail further out than the bend asks for: the wheels go where the car is going
    const next = this.seen[Math.min(3, this.seen.length - 1)];
    const drift = s.drift + (next.drift - s.drift) * LEAD;
    const loose = drift + (Math.sign(ay) * 0.6 * use * car.alphaPeak - (car.p.b * ay) / (v * v));
    const caught = v > 8 ? 0.6 * Math.sign(loose) * Math.max(0, Math.abs(loose) - LOOSE) : 0;
    return (((car.p.a + car.p.b) * ay) / (v * v) + slip + caught) / car.p.maxSteer;
  }
}

/** one frame of the chain; returns the steering sent to the car */
export function chain(device: Device, hand: number | null, car: Car, assist: boolean): number {
  const asked = device.frame(hand, car);
  if (!assist) return asked;
  const applied = car.assistSteer(asked);
  device.limit(applied);
  return applied;
}

const rms = (a: number[]) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);

export interface Straight {
  /** distance from the middle of the lane: root mean square and full width used (m) */
  rms: number;
  width: number;
  /** how much the car swings (lateral acceleration, g rms) */
  g: number;
  /** changes of side of the steering per second */
  swings: number;
}
/** hold a lane on a straight for `seconds`, starting `aside` metres out of it, at a steady speed */
export function straight(params: CarParams, kmh: number, device: Device, o: { seconds?: number; seed?: number; rough?: number; aside?: number; assist?: boolean } = {}): Straight {
  const car = new Car(params), man = new Person(device, o.seed, o.rough);
  car.reset(o.aside ?? 1, 0, 0);
  car.setSpeed(kmh / 3.6);
  while (car.gear < params.gears.length && car.wheelRpm() > params.shiftUpRpm) car.gear++;
  const xs: number[] = [], gs: number[] = [];
  let side = 0, swings = 0;
  const frames = Math.round((o.seconds ?? 20) / FRAME), from = 3 / FRAME;
  for (let i = 0; i < frames; i++) {
    const hand = man.reachFor(man.means(car, () => ({ x: 0, z: car.z, h: 0, k: 0 })), car);
    const steer = chain(device, hand, car, o.assist ?? true);
    const push = Math.max(0, Math.min(1, 0.3 + (kmh / 3.6 - car.vx) * 0.5));
    for (let k = 0; k < STEPS; k++) car.step(DT, { throttle: push, brake: 0, steer, handbrake: 0 });
    if (i < from) continue;
    xs.push(car.x);
    gs.push((car.yawRate * car.vx) / 9.81);
    if (Math.abs(steer) > 0.004 && Math.sign(steer) !== side) { side = Math.sign(steer); swings++; }
  }
  return { rms: rms(xs), width: Math.max(...xs) - Math.min(...xs), g: rms(gs), swings: swings / ((frames - from) * FRAME) };
}

export interface HandLap {
  /** from a standing start (s), NaN if never there */
  time: number;
  /** distance from the line meant (m), root mean square and worst */
  rms: number;
  worst: number;
  /** share of the time with the car off the asphalt */
  off: number;
  hits: number;
  spins: number;
  /** how jerky the car is: change of the lateral acceleration from one frame to the next (m/s², rms) */
  jolt: number;
}
/** a lap from a standing start: the hand steers, the pedals are the ones of a driver at `pace` of the car's limit */
export function handLap(params: CarParams, track: Track, device: Device, o: { pace?: number; seed?: number; rough?: number; assist?: boolean; from?: number; metres?: number } = {}): HandLap {
  const car = new Car(params), sim = new Sim(car, track), feet = new Autopilot(track), man = new Person(device, o.seed, o.rough);
  const n = track.samples.length, gap = track.length / n;
  feet.aggression = o.pace ?? 0.65;
  feet.braking = 0.7;
  sim.autoReverse = true;
  const i0 = track.indexAtS(o.from ?? 10);
  const on = (i: number) => {
    const S = track.samples[((i % n) + n) % n], off = feet.line.offset[((i % n) + n) % n];
    return { x: S.x + S.nx * off, z: S.z + S.nz * off };
  };
  const P = on(i0);
  car.reset(P.x, P.z, track.headingAt(i0));
  sim.seedGround(i0);
  let hint = i0, gone = 0, last = track.samples[i0].s, t = 0, off = 0, spins = 0, spun = false, worst = 0, sum = 0, jolt = 0, lastR = 0;
  const goal = o.metres ?? track.length;
  let pedals = { throttle: 0, brake: 0 };
  while (gone < goal && t < 400) {
    const q = track.closest(car.x, car.z, hint);
    hint = q.index;
    let d = q.s - last;
    if (d < -track.length / 2) d += track.length;
    if (d > track.length / 2) d -= track.length;
    gone += d;
    last = q.s;
    const lat = q.lateral - feet.line.offset[hint];
    sum += lat * lat;
    worst = Math.max(worst, Math.abs(lat));
    if (Math.abs(q.lateral) > track.halfWidth(hint) + 0.3) off++;
    let turned = car.heading - track.headingAt(hint);
    turned = Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned)));
    if (turned > 1.6 && !spun) { spins++; spun = true; }
    if (turned < 0.5) spun = false;
    pedals = feet.drive(car, hint, FRAME);
    const wanted = man.means(car, (ahead) => {
      const S = track.samples[hint], along = (car.x - S.x) * S.tx + (car.z - S.z) * S.tz;
      const f = hint + (ahead + along) / gap, i = Math.floor(f), u = f - i, A = on(i), B = on(i + 1), C = on(i + 2);
      const h1 = Math.atan2(B.x - A.x, B.z - A.z), h2 = Math.atan2(C.x - B.x, C.z - B.z);
      const turn = Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1));
      return { x: A.x + (B.x - A.x) * u, z: A.z + (B.z - A.z) * u, h: h1 + turn * (u - 0.5), k: turn / Math.hypot(C.x - B.x, C.z - B.z) };
    });
    const hand = man.reachFor(wanted, car);
    const steer = chain(device, hand, car, o.assist ?? true);
    for (let k = 0; k < STEPS; k++) sim.step(DT, { throttle: pedals.throttle, brake: pedals.brake, steer, handbrake: 0 });
    jolt += ((car.yawRate - lastR) * car.vx) ** 2;
    lastR = car.yawRate;
    t += FRAME;
  }
  const frames = t / FRAME;
  return { time: gone >= goal ? t : NaN, rms: Math.sqrt(sum / frames), worst, off: off / frames, hits: sim.hits, spins, jolt: Math.sqrt(jolt / frames) };
}

/** the tail has stepped out by `degrees` at a speed, on a straight: time until the car runs down the road again (s), NaN when it spins or never does */
export function catchSlide(params: CarParams, kmh: number, degrees: number, device: Device, o: { seed?: number; rough?: number; assist?: boolean } = {}): number {
  const car = new Car(params), man = new Person(device, o.seed, o.rough);
  const b = (degrees * Math.PI) / 180, v = kmh / 3.6;
  car.reset(0, 0, b); // the nose to the left of the road, the car still going down it
  car.setSpeed(v);
  car.setVelocityWorld(0, v);
  car.yawRate = 0.3;
  while (car.gear < params.gears.length && car.wheelRpm() > params.shiftUpRpm) car.gear++;
  let calm = 0;
  for (let i = 0; i < 480; i++) {
    const hand = man.reachFor(man.means(car, () => ({ x: 0, z: car.z, h: 0, k: 0 })), car);
    const steer = chain(device, hand, car, o.assist ?? true);
    for (let k = 0; k < STEPS; k++) car.step(DT, { throttle: 0.15, brake: 0, steer, handbrake: 0 });
    if (Math.abs(car.heading) > 1.4) return NaN;
    calm = Math.abs(car.heading) < 0.05 && Math.abs(Math.atan2(car.vy, car.vx)) < 0.035 ? calm + 1 : 0;
    if (calm >= 30) return (i - 29) * FRAME;
  }
  return NaN;
}

/** the steering that holds a steady bend at a share of the grip */
const holding = (car: Car, share: number) => {
  const v = car.speed, lat = at(envelopeOf(car.p, car.weatherGrip).lat, v);
  return (((car.p.a + car.p.b) * lat * share) / (v * v) + 0.28 * car.alphaPeak * share * share) / car.p.maxSteer;
};
/** travel of a hand from straight ahead for a steady bend at a share of the grip, at a speed (px or degrees) */
export function travelToGrip(params: CarParams, kmh: number, device: Device, share: number): number {
  const car = new Car(params);
  car.setSpeed(kmh / 3.6);
  return Math.abs(device.handFor(holding(car, share), car));
}

/** travel of a hand from straight ahead to where the assist holds the front tyres, on a straight at a speed (px or degrees) */
export function travelToLimit(params: CarParams, kmh: number, make: () => Device): number {
  const car = new Car(params);
  car.setSpeed(kmh / 3.6);
  const most = car.assistSteer(1), d = make();
  const left = d.kind === 'thumb' ? -1 : 1;
  for (let x = 0; x < 200; x += 0.5) {
    let s = 0;
    const one = make();
    for (let i = 0; i < 90; i++) s = one.frame(x * left, car);
    if (s >= most - 2e-3) return x;
  }
  return NaN;
}
