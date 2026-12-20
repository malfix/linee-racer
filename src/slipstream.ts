import type { Car } from './physics/car';

/**
 * Slipstream: a car running in the wake of another meets slower air, so its
 * aero drag drops; the same turbulent air also costs downforce ("dirty air").
 *
 * The wake is a cone behind the leader: it widens with distance and its
 * strength fades exponentially. Numbers in the range measured for racing
 * cars: about a third less drag one car length behind, ~10% at 30 m.
 */
/** drag reduction right behind the leader (share of the drag) */
export const DRAFT_MAX = 0.38;
/** m: distance over which the wake's strength falls to 1/e */
export const DRAFT_DECAY = 18;
/** m: the wake is felt up to this far behind */
export const DRAFT_RANGE = 45;
/** share of the draft that is lost as downforce */
export const DIRTY_AIR = 0.4;

/** 0..1 drag reduction for a car `d` m behind a leader, `lat` m off its line */
export function wakeStrength(d: number, lat: number): number {
  if (d < 2.5 || d > DRAFT_RANGE) return 0;
  const half = 1.0 + 0.04 * d; // half-width of the wake
  if (Math.abs(lat) >= half) return 0;
  return DRAFT_MAX * Math.exp(-d / DRAFT_DECAY) * (1 - (lat / half) ** 2);
}

/** set `car.draft` on every car from the cars ahead of it */
export function applySlipstream(cars: Car[]): void {
  for (const c of cars) {
    let best = 0;
    for (const lead of cars) {
      if (lead === c || lead.vx < 12) continue; // no real wake at low speed
      // the follower, seen from the leader: behind it (negative along) and how far off its line
      const sx = Math.sin(lead.heading), sz = Math.cos(lead.heading);
      const dx = c.x - lead.x, dz = c.z - lead.z;
      const along = dx * sx + dz * sz;
      const lat = dx * sz - dz * sx;
      if (along >= 0) continue;
      // both pointing roughly the same way
      if (Math.cos(c.heading - lead.heading) < 0.85) continue;
      best = Math.max(best, wakeStrength(-along, lat));
    }
    c.draft = best;
  }
}
