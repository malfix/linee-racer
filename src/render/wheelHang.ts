import type { CarParams } from '../physics/car';

/**
 * Where a wheel hangs when the road does not hold it up.
 *
 * The physics (src/physics/car.ts, suspension()) loads a wheel with what it
 * carries at rest plus the push of its spring and of the anti-roll bar: when
 * the two pull more than the wheel carries the load is zero and the wheel is
 * off the ground. The same sum gives how far off it is: the wheel stops where
 * the pull is even, and the road is that much lower. So a wheel is drawn
 * lifted when, and only when, its springs carry nothing: the inner one of an
 * axle in a bend, a light axle, all four over a crest.
 *
 * It never hangs lower than its travel. There the drawing knows better than
 * the physics, which has no end of travel: a wheel too far down to reach the
 * road is in the air, even while the physics still lets it push. Nor does the
 * anti-roll bar hold a wheel down by a road that the other end of it does not
 * touch: it ties the two wheels, not the road under them.
 *
 * Read from the attitude of the body and the height of the road under the
 * wheels alone, no history: the live car, a rival, a ghost and a replay (an
 * old one too: it holds both) are drawn by the same rule.
 *
 * The damper is left out. As a car lands it pushes before the wheel is down,
 * for some hundredths of a second (tools/wheelLift.gen.test.ts measures it).
 */

/** what a wheel carries at rest (N), as in the physics */
function restLoad(p: CarParams, front: boolean): number {
  return (p.mass * 9.81 * (front ? p.b : p.a)) / (2 * (p.a + p.b)) + (p.suction * (front ? p.suctionFront : 1 - p.suctionFront)) / 2;
}

/**
 * How far off the road the two wheels of an axle are (m, 0 = it stands on it),
 * into `out` at `i` and `i + 1`. `comp`, at the same places: how much nearer
 * the body than at rest the road is under each (m, as Wheel.comp), left first.
 * `droop`: how far down the suspension lets a wheel go (m, CarSize.droop).
 */
export function axleGaps(p: CarParams, front: boolean, droop: number, comp: ArrayLike<number>, out: number[], i = 0): void {
  const k = front ? p.springFront : p.springRear, bar = front ? p.arbFront : p.arbRear, rest = restLoad(p, front);
  // as low as a wheel goes: the end of its travel, or where its spring has nothing left to push with
  const end = -Math.min(droop, rest / k);
  const hi = comp[i] >= comp[i + 1] ? i : i + 1, lo = hi === i ? i + 1 : i;
  // the wheel under which the road is higher has only that end; the other is also pulled up after it by the bar
  const up = Math.max(comp[hi], end);
  out[hi] = up - comp[hi];
  out[lo] = Math.max(comp[lo], end, (bar * up - rest) / (k + bar)) - comp[lo];
}

/** axleGaps of the four wheels of a car, in the order of the physics: FL, FR, RL, RR */
export function wheelGaps(p: CarParams, droop: number, comp: ArrayLike<number>, out: number[]): number[] {
  axleGaps(p, true, droop, comp, out, 0);
  axleGaps(p, false, droop, comp, out, 2);
  return out;
}

/** `comp` of wheelGaps, for a body at height `y` with slopes `pitch` (nose up) and `roll` (left side up) over `ground` */
export function wheelComps(wheels: readonly { x: number; y: number }[], y: number, pitch: number, roll: number, ground: ArrayLike<number>, out: number[]): number[] {
  for (let i = 0; i < 4; i++) out[i] = ground[i] - (y + pitch * wheels[i].x + roll * wheels[i].y);
  return out;
}
