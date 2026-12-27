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
 * Read from the attitude of the body and the height of the road under the
 * wheels alone, no history: the live car, a rival, a ghost and a replay (an
 * old one too: it holds both) are drawn by the same rule.
 *
 * The damper is left out. As a car lands it pushes before the wheel is down,
 * for some hundredths of a second (tools/wheelLift.gen.test.ts measures it).
 */

/** a wheel off the ground settles at the end of its travel as it rises, over about this much (m) */
const SETTLE = 0.05;

/** what a wheel carries at rest (N), as in the physics */
function restLoad(p: CarParams, front: boolean): number {
  return (p.mass * 9.81 * (front ? p.b : p.a)) / (2 * (p.a + p.b)) + (p.suction * (front ? p.suctionFront : 1 - p.suctionFront)) / 2;
}

/**
 * How far off the road each wheel is (m, 0 = it stands on it), into `out`.
 * `comp`: how much nearer the body than at rest the road is under each wheel
 * (m, as Wheel.comp), in the order of the physics: FL, FR, RL, RR.
 * `droop`: how far down the suspension lets a wheel go (m, CarSize.droop).
 */
export function wheelGaps(p: CarParams, droop: number, comp: ArrayLike<number>, out: number[]): number[] {
  for (let i = 0; i < 4; i++) {
    const front = i < 2;
    const k = front ? p.springFront : p.springRear, bar = front ? p.arbFront : p.arbRear;
    const rest = restLoad(p, front), c = comp[i];
    const push = rest + k * c + bar * (c - comp[i ^ 1]);
    if (!(push < 0)) { out[i] = 0; continue; }
    const gap = -push / (k + bar);
    // how far down it hangs there; both wheels of the axle in the air, the bar lets go and the springs or the end of the travel hold them
    const down = -c - gap, end = Math.min(droop, rest / k);
    out[i] = down > end ? -c - end - (down - end) * Math.exp(-gap / SETTLE) : gap;
  }
  return out;
}

/** `comp` of wheelGaps, for a body at height `y` with slopes `pitch` (nose up) and `roll` (left side up) over `ground` */
export function wheelComps(wheels: readonly { x: number; y: number }[], y: number, pitch: number, roll: number, ground: ArrayLike<number>, out: number[]): number[] {
  for (let i = 0; i < 4; i++) out[i] = ground[i] - (y + pitch * wheels[i].x + roll * wheels[i].y);
  return out;
}
