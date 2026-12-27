/**
 * From a thumb (or a phone held like a wheel) to the steering of the car:
 * plain arithmetic, no page (src/touch.ts has the fingers and the drawing).
 *
 * A road car at 200 km/h corners at half its grip with the front wheels
 * turned by one degree, out of thirty. With the whole lock spread evenly over
 * the travel of a thumb that is 2 mm, and the steering is a switch. So the
 * travel is laid out on what the car can use at its speed (`reachOf`):
 *   - up to `hold`, the bends it can hold: the travel is the share of the grip
 *     asked for, and stays that as the speed changes under a still thumb;
 *   - up to `useful`, the front tyres to the slip angle of their peak: what
 *     turns the car in at once, and as far as there is any grip to be had;
 *   - up to `full`, the whole lock, at any speed: to catch a slide.
 * At parking speed the lock is the limit, not the tyres: `useful` has it all.
 *
 * It is the feel of an input device and nothing more: the car is read for its
 * speed and its tyres, never for where it is on the road.
 */
import { at, envelopeOf } from './ai/envelope';
import type { CarParams } from './physics/car';
import type { SteerSense } from './steerSense';

/** travel of each choice of SENSIBILITÀ STERZO, against MEDIA */
const TRAVEL: Record<SteerSense, number> = { bassa: 1.35, media: 1, alta: 0.65 };

/** how far the thumb goes (CSS px, about 0.16 mm on a phone and 0.19 on a tablet) or the phone turns (degrees), from the centre */
export interface Travel {
  /** all the grip there is, in a steady bend */
  hold: number;
  /** the front tyres at the slip angle of their peak */
  useful: number;
  /** the full lock */
  full: number;
  /** nothing happens this near the centre */
  dead: number;
}
export const DRAG: Travel = { hold: 64, useful: 96, full: 136, dead: 0 };
export const TILT: Travel = { hold: 18, useful: 27, full: 38, dead: 1 };

export function travelOf(base: Travel, sense: SteerSense): Travel {
  const k = TRAVEL[sense];
  return { hold: base.hold * k, useful: base.useful * k, full: base.full * k, dead: base.dead };
}

/** sensitivity at the centre, against a straight line to the end of `hold` */
const CENTRE = 0.7;
/** slip angle the front tyres need over the rear ones at all the grip of a steady bend, as a share of the one of their peak (measured on five cars, 50-300 km/h) */
const HOLD_SLIP = 0.28;
/** the car is sliding from this share of the front tyres' peak slip between where its front goes and where it points, fully so at all of it */
const SLIDE_FROM = 0.6;
/** the finger may go this far past the last point that does something before the centre follows it (px) */
const SLACK = 10;
/** smoothing of the steps between one touch event and the next (s) */
const SMOOTH = 0.01;
/** the wheels turn no faster than this (full locks per second) */
const RATE = 8;
/** finger lifted: time constant of the return to straight (s) */
const RETURN = 0.04;
/** nearer straight than this it is straight */
const STRAIGHT = 0.002;
/** smoothing of the tilt sensor: cut-off frequency on a still phone (Hz), and what each degree per second adds */
const TILT_HZ = 2.2;
const TILT_HZ_PER_SPEED = 0.09;
/** cut-off for the speed of the phone itself (Hz) */
const TILT_SPEED_HZ = 1.5;

/** what the steering needs to know of a car (`Car` is one) */
export interface SteeredCar {
  readonly vx: number;
  readonly vy: number;
  readonly yawRate: number;
  readonly alphaPeak: number;
  readonly weatherGrip: number;
  readonly p: CarParams;
}

/** what the front wheels have use for, as shares of the lock: the arc of the tightest bend, and the slip of the tyres on top of it */
export interface Reach {
  bend: number;
  slip: number;
}
/** the whole lock: no car to know the speed of */
const ALL: Reach = { bend: 1, slip: 0 };

/** `side`: the one the hand is on (+ = left). It matters in a slide only: there the use of the wheels is to point where the car is going */
export function reachOf(car: SteeredCar, side = 0): Reach {
  const { p } = car;
  const v = Math.abs(car.vx);
  const slip = Math.min(1, car.alphaPeak / p.maxSteer);
  const grip = at(envelopeOf(p, car.weatherGrip).lat, v);
  // length of the car over the radius of the tightest bend it can hold at this speed
  let bend = ((p.a + p.b) * grip) / Math.max(v * v, 1) / p.maxSteer;
  if (car.vx > 2) {
    // where the front axle is really going, on the side of the hand: more than a tyre's slip away from the nose is a slide
    const going = (Math.atan2(car.vy + p.a * car.yawRate, car.vx) * Math.sign(side)) / p.maxSteer;
    const slide = Math.max(0, Math.min(1, (going / slip - SLIDE_FROM) / (1 - SLIDE_FROM)));
    if (going > bend) bend += (going - bend) * slide;
  }
  return { bend: Math.min(bend, 1 - slip), slip };
}

/** steering (-1..1 of the lock) asked by a travel from straight ahead */
export function steerAt(travel: number, t: Travel, r: Reach): number {
  const far = Math.abs(travel);
  const part = (from: number, to: number) => Math.max(0, Math.min(1, (far - from) / (to - from)));
  const x = part(t.dead, t.hold), turnIn = part(t.hold, t.useful), over = part(t.useful, t.full);
  const grip = x * (CENTRE + (1 - CENTRE) * x);
  const steer = r.bend * grip + r.slip * (HOLD_SLIP * grip * grip + (1 - HOLD_SLIP) * turnIn * turnIn) + (1 - r.bend - r.slip) * over * over;
  return Math.sign(travel) * steer;
}

/** the least travel that asks for a steering: the inverse of `steerAt` */
export function travelFor(steer: number, t: Travel, r: Reach): number {
  const s = Math.min(1, Math.abs(steer)) - 1e-9;
  if (s <= 0) return 0;
  let lo = 0, hi = t.full;
  for (let i = 0; i < 24; i++) {
    const x = (lo + hi) / 2;
    if (steerAt(x, t, r) < s) lo = x; else hi = x;
  }
  return Math.sign(steer) * hi;
}

/** first-order smoothing: share of the way to the target covered in `dt` */
const towards = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);

export class TouchSteer {
  sense: SteerSense = 'media';
  /** the steering now, -1..1 of the lock, + = left */
  steer = 0;
  /** drag of the thumb from where it landed (px, + = right), null when it is up */
  private drag: number | null = null;
  /** where straight ahead is, from where the thumb landed (px): it follows a finger gone too far */
  private centre = 0;
  /** roll of the phone from its zero (degrees, + = left), null when it does not steer */
  private roll: number | null = null;
  private smoothRoll = 0;
  private lastRoll = 0;
  private rollSpeed = 0;
  /** the tilt filter starts from the next roll it is given */
  private fresh = true;
  private reach = ALL;
  /** the most the steering assist lets through on the side the thumb is on (1 = everything) */
  private most = 1;
  /** what the car was really given last frame, for the ring */
  private applied = 0;

  /** a thumb has landed: where it is now is straight ahead */
  down(): void {
    this.drag = 0;
    this.centre = 0;
    this.most = 1;
  }

  move(drag: number): void {
    this.drag = drag;
  }

  /** the thumb has lifted: the steering returns to straight by itself */
  up(): void {
    this.drag = null;
  }

  /** the phone is at this roll; null = tilt is off, or its zero is about to be taken again */
  tilt(roll: number | null): void {
    this.roll = roll;
    if (roll === null) this.fresh = true;
  }

  /** everything let go, at once (the page was left) */
  reset(): void {
    this.drag = null;
    this.tilt(null);
    this.steer = this.applied = 0;
  }

  /** once per frame of driving: the steering to send to the car */
  frame(dt: number, car: SteeredCar | null): number {
    if (dt <= 0) return this.steer;
    const side = this.roll !== null ? this.smoothRoll : this.drag !== null ? this.centre - this.drag : this.steer;
    this.reach = car ? reachOf(car, side) : ALL;
    const want = this.wanted(dt);
    const step = ((want ?? 0) - this.steer) * towards(dt, want === null ? RETURN : SMOOTH);
    this.steer += Math.max(-RATE * dt, Math.min(RATE * dt, step));
    if (!want && Math.abs(this.steer) < STRAIGHT) this.steer = 0;
    this.most = 1; // no assist: everything goes through, unless `limit` says otherwise
    return (this.applied = this.steer);
  }

  /**
   * The steering really sent to the car, after its steering assist. What the
   * assist holds back does not pile up behind it, in the smoothing or in the
   * thumb: the way back answers at once.
   */
  limit(applied: number): void {
    this.applied = applied;
    const held = this.steer * applied >= 0 && Math.abs(applied) < Math.abs(this.steer) - 1e-6;
    if (!held) return;
    this.steer = applied;
    this.most = Math.abs(applied);
  }

  /** where to draw, from where the thumb landed (px): straight ahead, and the travel that gives the steering the car really got */
  get ring(): { centre: number; applied: number } {
    return { centre: this.centre, applied: this.centre - travelFor(this.applied, travelOf(DRAG, this.sense), this.reach) };
  }

  private wanted(dt: number): number | null {
    if (this.roll !== null) return steerAt(this.filtered(this.roll, dt), travelOf(TILT, this.sense), this.reach);
    if (this.drag === null) return null;
    const t = travelOf(DRAG, this.sense);
    // Past the last point that does something the centre comes along, so that turning back answers at once. That
    // point is the end of the useful travel, or further when the car lets more through (a slide, or no assist)
    const end = travelFor(Math.max(this.reach.bend + this.reach.slip, this.most), t, this.reach) + SLACK;
    const off = this.drag - this.centre;
    if (Math.abs(off) > end) this.centre = this.drag - Math.sign(off) * end;
    return -steerAt(this.drag - this.centre, t, this.reach);
  }

  /**
   * The noise of the sensor and of the hands out of the roll: a smoothing that
   * is heavy on a phone held still and lets go as it turns (the "one euro" filter).
   */
  private filtered(roll: number, dt: number): number {
    if (this.fresh) { this.fresh = false; this.smoothRoll = this.lastRoll = roll; this.rollSpeed = 0; }
    const gain = (hz: number) => towards(dt, 1 / (2 * Math.PI * hz));
    this.rollSpeed += ((roll - this.lastRoll) / dt - this.rollSpeed) * gain(TILT_SPEED_HZ);
    this.lastRoll = roll;
    this.smoothRoll += (roll - this.smoothRoll) * gain(TILT_HZ + TILT_HZ_PER_SPEED * Math.abs(this.rollSpeed));
    return this.smoothRoll;
  }
}
