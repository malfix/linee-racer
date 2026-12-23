import type { Car, CarInput } from '../physics/car';
import type { Track } from '../track/track';

/**
 * Simple driver: pure-pursuit steering on the centerline + target speed from
 * the curvature ahead (v = sqrt(mu*g / k)). Used for `?demo` and as the seed
 * of future AI opponents. It drives the same physics as the player.
 */
const YAW_DAMP = 1.2;

/**
 * The AI decides every 16 physics steps (16 ms of simulated time) wherever it
 * drives: the race, the reference laps, the tests. Never once per rendered frame.
 */
export const AI_TICK_STEPS = 16;
/** cosine between the car and the road below which the car is the wrong way round (100°) */
const WRONG_WAY = -0.17;

export class Autopilot {
  /** fraction of the theoretical grip used (lower = safer) */
  aggression = 0.68;
  /** deceleration the AI plans with (g) — lower = brakes earlier, on the straight */
  brakingG = 0.4;
  /** deceleration planned when the road up to the corner is straight (g) */
  straightBrakingG = 0.85;
  /** lateral offset of the followed line from the centerline (m, + = left) */
  offset = 0;
  /** speed cap (m/s), e.g. stuck behind a slower car; Infinity = none */
  speedCap = Infinity;

  /** current (smoothed) controls — humans can't move pedals/wheel instantly */
  private out: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

  /** |curvature| averaged over ±16 m: tells real bends from small wiggles of the data */
  private kSmooth: number[];
  /** curvature used for corner speed: wide average on straights, local (±4 m) in real corners */
  private kCorner: number[];

  constructor(private track: Track) {
    const S = track.samples, n = S.length;
    const avg = (W: number) => S.map((_, i) => {
      let sum = 0;
      for (let j = -W; j <= W; j++) sum += S[(i + j + n) % n].k;
      return Math.abs(sum / (2 * W + 1));
    });
    this.kSmooth = avg(8);
    const local = avg(2);
    this.kCorner = this.kSmooth.map((ks, i) => (ks < 1 / 150 ? ks : Math.max(ks, local[i])));
  }

  drive(car: Car, trackIndex: number, dt: number): CarInput {
    const want = this.target(car, trackIndex);
    const approach = (cur: number, tgt: number, rate: number) =>
      cur + Math.max(-rate * dt, Math.min(rate * dt, tgt - cur));
    // oversteer: the rear slides more than the front → ease off the pedals
    // and let the hands catch it quicker (counter-steer), like a driver would
    const over = Math.abs(car.tel.alphaR) - Math.abs(car.tel.alphaF);
    const slide = Math.max(0, Math.min(1, (over - car.alphaPeak * 0.3) / car.alphaPeak));
    if (slide > 0) {
      want.brake *= 1 - slide;
      want.throttle *= 1 - 0.7 * slide;
    }
    this.out.throttle = approach(this.out.throttle, want.throttle, 3);
    this.out.brake = approach(this.out.brake, want.brake, 6 + 20 * slide);
    this.out.steer = approach(this.out.steer, want.steer, 2.5 + 5 * slide);
    // a driver stops winding on lock at the front tyres' peak slip, like the player's steering assist
    return { ...this.out, steer: car.assistSteer(this.out.steer) };
  }

  /**
   * Deceleration this driver plans with on a straight at the car's current
   * speed (m/s²): compound, wet track, brakes and downforce, as in `target`.
   */
  plannedBraking(car: Car): number {
    const gripScale = (car.p.mu * car.weatherGrip) / 1.2;
    const dk = Math.max(0, car.p.downforce) / car.p.mass;
    const aeroNow = 1 + (0.6 * dk * car.speed * car.speed) / 9.81;
    return this.straightBrakingG * gripScale * aeroNow * car.p.brakeGrip * 9.81;
  }

  private target(car: Car, trackIndex: number): CarInput {
    const S = this.track.samples;
    const n = S.length;
    const spacing = this.track.length / n;

    const here = S[trackIndex];
    // facing the wrong way (after a spin, or backed away from a wall): pure pursuit
    // of a point behind the car steers straight on and drives the lap backwards.
    // Stop, then turn round on full lock, towards the middle of the road when the
    // car points straight back; against a wall the Sim's own reversing finishes
    // the three-point turn. Past the right angle the pursuit takes over again.
    const along = Math.sin(car.heading) * here.tx + Math.cos(car.heading) * here.tz;
    if (along < WRONG_WAY) {
      if (car.vx > 8) return { throttle: 0, brake: 1, steer: 0, handbrake: 0 };
      // + = the nose has to swing left to face down the road again
      const swing = Math.cos(car.heading) * here.tx - Math.sin(car.heading) * here.tz;
      const side = (car.x - here.x) * here.nx + (car.z - here.z) * here.nz; // + = left of the centreline
      const turn = along < -0.94 ? (side > 0 ? 1 : -1) : swing > 0 ? 1 : -1;
      return { throttle: car.vx > 6 ? 0 : 0.5, brake: 0, steer: turn, handbrake: 0 };
    }
    // off the road (spin, contact): aim a bit further ahead, so the target is
    // never inside the turning circle — otherwise the car circles on the grass
    const offRoad = Math.max(0, Math.abs((car.x - here.x) * here.nx + (car.z - here.z) * here.nz) - here.hw);
    // pure pursuit: look ahead proportional to speed
    const look = Math.round((8 + car.speed * 0.6 + Math.min(25, 3 * offRoad)) / spacing);
    const tgt = S[(trackIndex + look) % n];
    // the line followed can be shifted sideways (racing variety, overtaking)
    const off = Math.max(-tgt.hw + 1.4, Math.min(tgt.hw - 1.4, this.offset));
    const dx = tgt.x + tgt.nx * off - car.x, dz = tgt.z + tgt.nz * off - car.z;
    // angle of target in car frame (positive = left)
    const fwd = Math.sin(car.heading) * dx + Math.cos(car.heading) * dz;
    const left = Math.cos(car.heading) * dx - Math.sin(car.heading) * dz;
    const alpha = Math.atan2(left, fwd);
    const ld = Math.hypot(dx, dz);
    const L = car.p.a + car.p.b;
    // pure pursuit is kinematic (ignores tyre slip angles): add a Stanley-style
    // cross-track term so the car is pulled back when it drifts off the line
    const hereOff = Math.max(-here.hw + 1.4, Math.min(here.hw - 1.4, this.offset));
    const lat = (car.x - here.x) * here.nx + (car.z - here.z) * here.nz - hereOff; // + = left of the line
    // yaw damping: the arc to the target asks for a yaw rate; a driver counters
    // any extra rotation at once (kills the slow weave under braking at speed)
    const yawWanted = (car.speed * 2 * Math.sin(alpha)) / Math.max(ld, 1);
    const damp = (YAW_DAMP * (car.yawRate - yawWanted) * L) / Math.max(car.speed, 5);
    // off the road: just point at the target (the cross-track term alone would hold
    // full lock and circle; pure pursuit steers too little when the road is far away)
    const delta = offRoad > 0
      ? alpha
      : Math.atan2(2 * L * Math.sin(alpha), ld) - Math.atan2(0.8 * lat, car.speed + 2) - damp;
    const steer = Math.max(-1, Math.min(1, delta / car.p.maxSteer));

    // target speed: the slowest corner within braking reach
    // Brake hard in a straight line, gently if the road to the corner already bends
    // (braking while cornering steals grip from the tyres → spins).
    // the car's own grip: tyre compound (relative to the sporty 1.2 the AI was tuned on)
    // and downforce, which grows with speed² (a = mu·(g + dk·v²)); braking is planned
    // at the same fraction of the car's limit: more braking grip (driver) → brakes later
    const gripScale = (car.p.mu * car.weatherGrip) / 1.2; // weatherGrip: wet track
    const dk = Math.max(0, car.p.downforce) / car.p.mass;
    const aeroNow = 1 + (0.6 * dk * car.speed * car.speed) / 9.81;
    const bG = car.p.brakeGrip;
    const straightG = this.straightBrakingG * gripScale * aeroNow * bG;
    const bendG = this.brakingG * gripScale * aeroNow * bG;
    const reach = Math.round((40 + (car.speed * car.speed) / (2 * straightG * 9.81) * 1.3) / spacing);
    let vTarget = 200;
    let bendSoFar = 0;
    const am = this.aggression * car.p.mu * car.weatherGrip;
    for (let i = 0; i < reach; i++) {
      const k = this.kCorner[(trackIndex + i) % n];
      if (k > 1e-4) {
        // downforce adds grip ∝ v²: v² = a·mu·g / (k − a·mu·D/m), unlimited where aero alone holds the car
        const den = k - am * dk;
        const vCorner = den > 0 ? Math.sqrt((am * 9.81) / den) : 200;
        // allowed speed now so we can brake down to vCorner over distance d
        const d = i * spacing;
        const decel = bendSoFar < 1 / 150 ? straightG : bendG;
        const vAllowed = Math.sqrt(vCorner * vCorner + 2 * decel * 9.81 * d);
        vTarget = Math.min(vTarget, vAllowed);
      }
      bendSoFar = Math.max(bendSoFar, this.kSmooth[(trackIndex + i) % n]);
    }

    // small dead band between throttle and brake avoids bang-bang mid-corner
    vTarget = Math.min(vTarget, this.speedCap);
    const err = vTarget - car.vx;
    // feather the throttle when the rear is near the limit (like a real driver)
    const feather = 1 - Math.max(0, Math.min(1, (car.tel.gripR - 0.8) * 5));
    return {
      throttle: Math.max(0, Math.min(1, err * 0.25)) * feather,
      brake: Math.max(0, Math.min(1, (-err - 0.5) * 0.5)),
      steer,
      handbrake: 0,
    };
  }
}
