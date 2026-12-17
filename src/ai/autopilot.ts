import type { Car, CarInput } from '../physics/car';
import type { Track } from '../track/track';

/**
 * Simple driver: pure-pursuit steering on the centerline + target speed from
 * the curvature ahead (v = sqrt(mu*g / k)). Used for `?demo` and as the seed
 * of future AI opponents. It drives the same physics as the player.
 */
export class Autopilot {
  /** fraction of the theoretical grip used (lower = safer) */
  aggression = 0.75;
  /** deceleration the AI plans with (g) — lower = brakes earlier, on the straight */
  brakingG = 0.4;

  /** current (smoothed) controls — humans can't move pedals/wheel instantly */
  private out: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

  constructor(private track: Track) {}

  drive(car: Car, trackIndex: number, dt: number): CarInput {
    const want = this.target(car, trackIndex);
    const approach = (cur: number, tgt: number, rate: number) =>
      cur + Math.max(-rate * dt, Math.min(rate * dt, tgt - cur));
    this.out.throttle = approach(this.out.throttle, want.throttle, 3);
    this.out.brake = approach(this.out.brake, want.brake, 6);
    this.out.steer = approach(this.out.steer, want.steer, 2.5);
    return { ...this.out };
  }

  private target(car: Car, trackIndex: number): CarInput {
    const S = this.track.samples;
    const n = S.length;
    const spacing = this.track.length / n;

    // pure pursuit: look ahead proportional to speed
    const look = Math.round((8 + car.speed * 0.6) / spacing);
    const tgt = S[(trackIndex + look) % n];
    const dx = tgt.x - car.x, dz = tgt.z - car.z;
    // angle of target in car frame (positive = left)
    const fwd = Math.sin(car.heading) * dx + Math.cos(car.heading) * dz;
    const left = Math.cos(car.heading) * dx - Math.sin(car.heading) * dz;
    const alpha = Math.atan2(left, fwd);
    const ld = Math.hypot(dx, dz);
    const L = car.p.a + car.p.b;
    const delta = Math.atan2(2 * L * Math.sin(alpha), ld);
    const steer = Math.max(-1, Math.min(1, delta / car.p.maxSteer));

    // target speed: the slowest corner within braking reach
    const reach = Math.round((30 + car.speed * car.speed / 12) / spacing);
    let vTarget = 90;
    for (let i = 0; i < reach; i++) {
      const smp = S[(trackIndex + i) % n];
      const k = Math.abs(smp.k);
      if (k < 1e-4) continue;
      const vCorner = Math.sqrt((this.aggression * car.p.mu * 9.81) / k);
      // allowed speed now so we can brake down to vCorner over distance d
      const d = i * spacing;
      const vAllowed = Math.sqrt(vCorner * vCorner + 2 * this.brakingG * 9.81 * d);
      vTarget = Math.min(vTarget, vAllowed);
    }

    // small dead band between throttle and brake avoids bang-bang mid-corner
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
