import type { Car, CarInput } from '../physics/car';
import type { Track } from '../track/track';
import { DIRTY_AIR } from '../slipstream';
import { at, driveAt, envelopeOf, trailAt, type Envelope } from './envelope';
import { racingLine, type RacingLine } from './racingLine';
import { profileLap, speedProfile } from './speedProfile';

/**
 * The AI driver. It drives the same physics as the player, through the same
 * three controls, and knows what a driver knows:
 *  - the racing line of the track (racingLine.ts): out, apex, out;
 *  - what its car can do at each speed (envelope.ts): cornering, braking and
 *    traction with the load on each tyre, downforce included;
 *  - from the two, the speed to be at everywhere on the lap (speedProfile.ts):
 *    it brakes where the lap says, trails the brake into the bend and feeds
 *    the throttle in as the steering unwinds.
 * How fast it is: `aggression`, the share of the car's limit it plans with.
 * Steering is pure pursuit of the line with a cross-track and a yaw-rate term,
 * the way back to the line never faster than the tyres can take the car there.
 */
const YAW_DAMP = 1.2;
const G = 9.81;

/**
 * The AI decides every 16 physics steps (16 ms of simulated time) wherever it
 * drives: the race, the reference laps, the tests. Never once per rendered frame.
 */
export const AI_TICK_STEPS = 16;
/** cosine between the car and the road below which the car is the wrong way round (100°) */
const WRONG_WAY = -0.17;
/** how far ahead of the car the pedals look on the speed profile (s): the time they take to move */
const PEDAL_LEAD = 0.12;
/** speed error to acceleration asked (1/s) */
const SPEED_GAIN = 2.2;
/** share of the driver's own pace kept on a wet road */
const WET_CARE = 0.9;
/** the same, slowing down for a car ahead */
const CAP_GAIN = 5;
/** pure pursuit looks this far ahead: a base distance (m) plus a time at the car's speed (s) */
const LOOK_BASE = 4;
const LOOK_TIME = 0.4;
/** cross-track error to steering (Stanley) */
const CROSS_GAIN = 0.8;
/**
 * The way back to the line, or over to another lane, asks for no more than this share of the car's grip, however far
 * it is. Both terms above grow with the distance and with the square of the speed, as if the tyres had no limit: 3 m
 * off the line at 150 km/h they asked for several times the grip there is. The tyres saturated, the car got to the
 * line going across it too fast to stop there, and swung from side to side down the straight, each swing a slide,
 * until it left the road. (A limited-slip differential that locked twice what it should had been holding the rear in
 * line through all this.) Asked for the grip there is, the car goes over at a steady pace and settles.
 */
const RETURN_GRIP = 1;
/** the same with another car beside: the room it needs is given at once, and the hands move first (measured: at RETURN_GRIP a quarter more touches) */
const BESIDE_GRIP = 3;
/** off the line by this much (m) the car starts planning with the tightest path, fully so ASTRAY_OVER further */
const ASTRAY_FROM = 0.5;
const ASTRAY_OVER = 2;
/** beside the line: how far ahead the bends are looked at (s), and the margin taken on what they ask */
const SHIFT_AHEAD = 1.5;
/** wide of the line by more than this (m) the way back to it is paid for with speed; a driver takes this long over it (s), and longer the further ahead the bend is */
const WIDE_FROM = 0.5;
const BACK_IN = 1.2;
const SHIFT_MARGIN = 1.3;
/** rear slip angle, as a share of the one of peak grip, from which the car is taken to be sliding, and over which fully so */
const SLIDE_FROM = 0.85;
const SLIDE_OVER = 0.5;
/** rear slip, as a share of the one of peak grip, from which the hands forget the line and catch the car, and over which fully so */
const CATCH_FROM = 2;
const CATCH_OVER = 3;
/** how long after a slide the foot stays light (s): full throttle at once starts the next one, the other way */
const SETTLE = 1;
/** share of the brake pedal given up in a full slide: not all of it, the corner is still coming */
const SLIDE_BRAKE = 0.6;
/** front slip angle, as a share of the one of peak grip, from which the throttle is held back (none left at 0.9, where the steering assist stops) */
const PUSH_FROM = 0.7;
/** the throttle is never held under this while the lap asks for speed: a trailing throttle keeps the car settled */
const MIN_THROTTLE = 0.12;
/** brake pedal the driver keeps on, whatever the bend takes of the tyres, when 10% or more over the speed planned */
const OVERSPEED_BRAKE = 0.5;
/** deceleration left to the engine and the drag before the brake is touched (m/s²) */
const COAST = 0.4;
/** the pace of the reference laps (CLASSIFICHE, src/data/carData): the fastest the AI drives cleanly everywhere */
export const REFERENCE_SHARE = 0.97;
export const REFERENCE_BRAKING = 0.97;

export class Autopilot {
  /** share of the car's cornering and traction limit the driver plans with (1 = all the tyres have) */
  aggression = REFERENCE_SHARE;
  /** share of the car's braking limit the driver plans with: lower = brakes earlier */
  braking = REFERENCE_BRAKING;
  /** how far to the side of the racing line to drive (m, + = left): overtaking, side by side */
  offset = 0;
  /** another car is beside, or about to be: the lane given in `offset` is wanted now */
  beside = false;
  /** speed cap (m/s), e.g. stuck behind a slower car; Infinity = none */
  speedCap = Infinity;

  /** current (smoothed) controls — humans can't move pedals/wheel instantly */
  private out: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

  /** how recent and how big the last slide is, 0..1 */
  private shaken = 0;

  readonly line: RacingLine;
  /** speed at each sample on the line, and on the tightest path along the road (off the line) */
  private vLine: Float32Array | null = null;
  private vEdge: Float32Array | null = null;
  private env: Envelope | null = null;
  /** what the speeds above were worked out for */
  private planned: { p: unknown; grip: number; aggression: number; braking: number } | null = null;

  constructor(private track: Track) {
    this.line = racingLine(track);
  }

  /** the speeds of the lap for this car now: worked out again when the car, the weather or the driver's pace change */
  private plan(car: Car): Envelope {
    const grip = car.roadGrip, was = this.planned;
    if (!was || was.p !== car.p || was.grip !== grip || was.aggression !== this.aggression || was.braking !== this.braking) {
      const env = (this.env = envelopeOf(car.p, grip));
      // on a wet road a driver keeps a margin in hand: the grip is lower and goes more suddenly
      const care = car.wet >= 1 ? WET_CARE : 1 - (1 - WET_CARE) * car.wet;
      const share = Math.max(0.05, this.aggression * care), braking = Math.max(0.05, this.braking * care);
      this.vLine = speedProfile(this.track, this.line, this.line.k, env, share, braking);
      this.vEdge = speedProfile(this.track, this.line, this.line.kEdge, env, share, braking);
      this.planned = { p: car.p, grip, aggression: this.aggression, braking: this.braking };
    }
    return this.env!;
  }

  /** the speed the driver means to have at a sample of the track, on the line (m/s) */
  plannedSpeed(car: Car, trackIndex: number): number {
    this.plan(car);
    return this.vLine![trackIndex];
  }

  /** the lap at the speeds this driver plans with (s): a driven one comes out a little longer */
  lapTime(car: Car): number {
    this.plan(car);
    return profileLap(this.line, this.vLine!);
  }

  /** share of the car's grip that the line asks for at a sample, at the speed planned there */
  cornering(car: Car, trackIndex: number): number {
    const v = this.plannedSpeed(car, trackIndex);
    return (v * v * Math.abs(this.line.k[trackIndex])) / (at(this.env!.lat, v) || 1);
  }

  drive(car: Car, trackIndex: number, dt: number): CarInput {
    const want = this.target(car, trackIndex);
    const approach = (cur: number, tgt: number, rate: number) =>
      cur + Math.max(-rate * dt, Math.min(rate * dt, tgt - cur));
    // oversteer: the rear slides more than the front → ease off the pedals
    // and let the hands catch it quicker (counter-steer), like a driver would
    // (each axle's slip against its own peak: the rear tyres are stiffer and peak sooner)
    const rear = (Math.abs(car.tel.alphaR) * car.p.rearStiffness) / car.alphaPeak, front = Math.abs(car.tel.alphaF) / car.alphaPeak;
    const slide = Math.max(0, Math.min(1, (rear - Math.max(SLIDE_FROM, front)) / SLIDE_OVER));
    if (slide > 0) {
      want.brake *= 1 - SLIDE_BRAKE * slide;
      want.throttle *= 1 - 0.7 * slide;
    }
    // a real slide: whatever the line asks for, the front wheels are pointed where they are going, so
    // that they stop turning the car round. Held into the bend at their peak (the car is wide of its
    // line, so the line asks for more lock) they feed the slide until it is a spin
    const catching = car.vx > 5 ? Math.max(0, Math.min(1, (rear - Math.max(CATCH_FROM, front)) / CATCH_OVER)) : 0;
    if (catching > 0) {
      const free = Math.atan2(car.vy + car.p.a * car.yawRate, car.vx) / car.p.maxSteer;
      if ((free - want.steer) * car.tel.alphaR > 0) want.steer += (free - want.steer) * catching;
    }
    this.shaken = Math.max(catching, this.shaken - dt / SETTLE);
    if (catching < this.shaken) want.throttle *= 1 - 0.6 * this.shaken;
    // (a foot comes off the throttle quicker than it goes down)
    this.out.throttle = approach(this.out.throttle, want.throttle, want.throttle < this.out.throttle ? 8 : 3);
    this.out.brake = approach(this.out.brake, want.brake, 6 + 20 * slide);
    this.out.steer = approach(this.out.steer, want.steer, 2.5 + 5 * slide);
    // a driver stops winding on lock at the front tyres' peak slip, like the player's steering assist
    return { ...this.out, steer: car.assistSteer(this.out.steer) };
  }

  /** deceleration this driver plans with on a straight at the car's current speed (m/s²) */
  plannedBraking(car: Car): number {
    return Math.max(0.05, this.braking) * at(this.plan(car).brake, car.speed);
  }

  /** where the driver means to be across the road at a sample (m from the centreline, + = left) */
  private pathOffset(i: number): number {
    const room = this.line.room[i];
    return Math.max(-room, Math.min(room, this.line.offset[i] + this.offset));
  }

  private target(car: Car, trackIndex: number): CarInput {
    const S = this.track.samples;
    const n = S.length;
    const spacing = this.track.length / n;
    const env = this.plan(car);

    const here = S[trackIndex];
    // facing the wrong way (after a spin, or backed away from a wall): pure pursuit
    // of a point behind the car steers straight on and drives the lap backwards.
    // Stop, then turn round on full lock, towards the middle of the road when the
    // car points straight back; against a wall the Sim's own reversing finishes
    // the three-point turn. Past the right angle the pursuit takes over again.
    const along = Math.sin(car.heading) * here.tx + Math.cos(car.heading) * here.tz;
    const side = (car.x - here.x) * here.nx + (car.z - here.z) * here.nz; // + = left of the centreline
    if (along < WRONG_WAY) {
      if (car.vx > 8) return { throttle: 0, brake: 1, steer: 0, handbrake: 0 };
      // + = the nose has to swing left to face down the road again
      const swing = Math.cos(car.heading) * here.tx - Math.sin(car.heading) * here.tz;
      const turn = along < -0.94 ? (side > 0 ? 1 : -1) : swing > 0 ? 1 : -1;
      return { throttle: car.vx > 6 ? 0 : 0.5, brake: 0, steer: turn, handbrake: 0 };
    }
    // off the road (spin, contact): aim a bit further ahead, so the target is
    // never inside the turning circle — otherwise the car circles on the grass
    const offRoad = Math.max(0, Math.abs(side) - here.hw);
    // pure pursuit: look ahead proportional to speed
    const look = Math.max(2, Math.round((LOOK_BASE + car.speed * LOOK_TIME + Math.min(25, 3 * offRoad)) / spacing));
    const ti = (trackIndex + look) % n;
    const tgt = S[ti];
    // where the car is against the line under it (between this sample and the next one along the road)
    const ahead = (car.x - here.x) * here.tx + (car.z - here.z) * here.tz;
    const next = ahead >= 0 ? (trackIndex + 1) % n : (trackIndex - 1 + n) % n;
    const u = Math.min(1, Math.abs(ahead) / spacing);
    const hereOff = this.pathOffset(trackIndex);
    const lat = side - (hereOff + (this.pathOffset(next) - hereOff) * u); // + = left of the line
    const grip = at(env.lat, car.speed) || 1;
    const L = car.p.a + car.p.b;
    // how much of that the hands answer to: about what the tyres can (RETURN_GRIP). What is over is carried along: the
    // car aims beside the line by it, less and less as it comes nearer. (Off the road all of it: it has to come back)
    const vs = Math.max(car.speed, 5);
    /** acceleration across the road asked per metre off the line: the pursuit's, and the cross-track term's (1/s²) */
    const perMetre = vs * vs * (2 / (look * spacing) ** 2 + CROSS_GAIN / ((vs + 2) * L));
    const most = offRoad > 0 ? Infinity : ((this.beside ? BESIDE_GRIP : RETURN_GRIP) * grip) / perMetre;
    const answered = Math.max(-most, Math.min(most, lat));
    const off = this.pathOffset(ti) + lat - answered;
    const dx = tgt.x + tgt.nx * off - car.x, dz = tgt.z + tgt.nz * off - car.z;
    // angle of the target from where the car is going (positive = left): from its nose, plus
    // the angle it travels at across its own axis. Cornering, the car points inside its path
    // (by the slip of the rear tyres, less what the wheelbase turns): aiming with the nose
    // alone turns too little and runs wide. The angle the bend should give, not the one the
    // car has: a car that is sliding aims with its nose, which is the counter-steer
    const fwd = Math.sin(car.heading) * dx + Math.cos(car.heading) * dz;
    const left = Math.cos(car.heading) * dx - Math.sin(car.heading) * dz;
    const C = car.p.tyreC;
    /** slip angle, as a share of the one of peak grip, at which a tyre gives a share of its grip */
    const slipFor = (use: number) => Math.tan(Math.asin(Math.min(0.97, use)) / C) / Math.tan(Math.PI / (2 * C));
    const kHere = this.line.k[trackIndex];
    const drift = car.p.b * kHere - (Math.sign(kHere) * slipFor((car.speed * car.speed * Math.abs(kHere)) / grip) * car.alphaPeak) / car.p.rearStiffness;
    const alpha = Math.atan2(left, fwd) - drift;
    const ld = Math.hypot(dx, dz);
    // pure pursuit is kinematic (ignores tyre slip angles): add a Stanley-style
    // cross-track term so the car is pulled back when it drifts off the line
    // yaw damping: the arc to the target asks for a yaw rate; a driver counters
    // any extra rotation at once (kills the slow weave under braking at speed)
    const yawWanted = (car.speed * 2 * Math.sin(alpha)) / Math.max(ld, 1);
    const damp = (YAW_DAMP * (car.yawRate - yawWanted) * L) / Math.max(car.speed, 5);
    // off the road: just point at the target (the cross-track term alone would hold
    // full lock and circle; pure pursuit steers too little when the road is far away)
    // the front tyres need more slip than the rear ones for the same share of their grip
    // (the rear ones are stiffer): that much more lock, growing steeply near the limit
    const bend = (2 * Math.sin(alpha)) / Math.max(ld, 1);
    const understeer = Math.sign(bend) * slipFor((car.speed * car.speed * Math.abs(bend)) / grip) * car.alphaPeak * (1 - 1 / car.p.rearStiffness);
    const delta = offRoad > 0
      ? alpha
      : Math.atan(L * bend) + understeer - Math.atan2(CROSS_GAIN * answered, car.speed + 2) - damp;
    const steer = Math.max(-1, Math.min(1, delta / car.p.maxSteer));

    // the speed to be at, a moment ahead (the pedals take that long): the lap's own on the
    // line; off it (beside another car, wide of a bend) the one of the tightest way through
    const v = Math.max(0, car.vx);
    const pi = (trackIndex + Math.round((v * PEDAL_LEAD) / spacing)) % n, pj = (pi + 1) % n;
    // wide of where it meant to be: the tightest way through, all of it within ASTRAY_OVER
    const astray = Math.max(0, Math.min(1, (Math.abs(lat) - ASTRAY_FROM) / ASTRAY_OVER));
    // beside the line on purpose (another car there): the same line a few metres over. On the
    // inside of it the bend is tighter by that much, and the speed lower with its square root;
    // the tightest of what comes in the next SHIFT_AHEAD seconds, so that it is braked for in time.
    // Two more things take from the grip a bend was planned with, in the same look ahead:
    //  - being wide of where it meant to be: the way back is cornering too, on top of the bend's own;
    //  - another car's wake, which costs the downforce, not the suction of fans (what is felt now, in the bend that comes)
    const wake = (DIRTY_AIR * car.draft * (at(env.down, v) - env.suction)) / (G + at(env.down, v));
    const wide = Math.abs(lat) - WIDE_FROM;
    let tighter = 0, short = 0;
    if (this.offset !== 0 || wake > 0 || wide > 0) {
      const reach = Math.round((v * SHIFT_AHEAD) / spacing);
      for (let j = 0; j <= reach; j += 2) {
        const q = (pi + j) % n, k = this.line.k[q];
        tighter = Math.max(tighter, k * this.offset);
        const use = Math.min(1, (this.vLine![q] ** 2 * Math.abs(k)) / grip);
        const time = BACK_IN + (j * spacing) / Math.max(v, 5);
        short = Math.max(short, use * ((wide > 0 && k * lat < 0 ? (2 * wide) / (time * time * grip) : 0) + wake));
      }
    }
    const shifted = Math.sqrt(Math.max(0.5, 1 - SHIFT_MARGIN * tighter) * Math.max(0.4, 1 - short));
    const vLine = this.vLine!, vEdge = this.vEdge!;
    const vHere = (vLine[pi] + (vEdge[pi] - vLine[pi]) * astray) * shifted;
    const vNext = (vLine[pj] + (vEdge[pj] - vLine[pj]) * astray) * shifted;
    const vTarget = Math.min(vHere, this.speedCap);
    // the acceleration the lap has there, plus what closes the gap to its speed
    const planned = vHere <= this.speedCap ? (vNext * vNext - vHere * vHere) / (2 * this.line.ds[pi] || 1) : 0;
    // (behind another car the speed to be at is the one it leaves us: held closely, or the gap goes)
    const asked = planned + (v > this.speedCap ? CAP_GAIN : SPEED_GAIN) * (vTarget - v);
    // what the car has to push or hold back with, drag and slope apart (m/s²)
    const need = asked + at(env.drag, v) + G * here.grade;
    // the tyres are shared with the bend: what cornering leaves for the pedals now
    const cornering = Math.abs(car.ay) / (at(env.lat, v) || 1);
    // (and front tyres at their peak slip have nothing left, whatever the lateral acceleration
    // says: in a hairpin a limited-slip differential under power pushes the nose wide, and a car
    // that brakes with its front wheels turned to the stop goes straight on)
    const pushing = Math.max(0, Math.min(1, (Math.abs(car.tel.alphaF) / car.alphaPeak - PUSH_FROM) / (0.9 - PUSH_FROM)));
    const inUse = Math.max(cornering, pushing);
    let throttle = 0, brake = 0;
    if (need > 0) {
      const engine = at(env.engine, v) || 1;
      const grip = this.aggression * driveAt(env, v, inUse) + at(env.drag, v);
      throttle = Math.min(1, need / engine, Math.max(MIN_THROTTLE, grip / engine));
    } else if (need < -COAST) {
      const brakes = car.p.brakeForce / car.p.mass;
      // too fast for what comes next: braking counts for more than holding the line with tyres
      // that are not holding it anyway (up to OVERSPEED_BRAKE of the pedal at 10% too fast; for the
      // bend itself: being wide of the line or in a wake is for the tyres that are left to sort out)
      const allowed = Math.min(vHere / shifted, this.speedCap);
      const tooFast = Math.max(0, Math.min(1, (v - allowed) / (0.1 * allowed + 1)));
      brake = Math.min(1, -need / brakes, Math.max(0.1 + (OVERSPEED_BRAKE - 0.1) * tooFast, trailAt(env, v, inUse) / brakes));
    }
    return { throttle, brake, steer, handbrake: 0 };
  }
}
