import { axleSprings, type CarParams } from '../physics/car';

/**
 * Where a wheel hangs when the road does not hold it up, for a car known only
 * by its attitude.
 *
 * The physics (src/physics/car.ts, suspension()) knows where each wheel is: the
 * live car, the opponents and the replays are drawn from its own figure
 * (Wheel.gap). A ghost records only its body, a replay of an older version its
 * body and the road, and the second rear axle of a 6x6 is in the drawing
 * alone: for those the same springs, bars, tyres and ends of travel are solved here at rest,
 * without the dampers, so a wheel comes down some hundredths of a second sooner.
 */

/**
 * How far off the road the two wheels of an axle are (m, 0 = it stands on it),
 * into `out` at `i` and `i + 1`. `comp`, at the same places: how much nearer
 * the body than at rest the road is under each (m), left first.
 */
export function axleGaps(p: CarParams, front: boolean, comp: ArrayLike<number>, out: number[], i = 0): void {
  const { rest, end, rubber, rubberRate, squeeze } = axleSprings(p, front);
  const k = front ? p.springFront : p.springRear, bar = front ? p.arbFront : p.arbRear, kt = front ? p.tyreRateFront : p.tyreRateRear;
  // the wheel under which the road is higher, and the other
  const hi = comp[i] >= comp[i + 1] ? i : i + 1, lo = hi === i ? i + 1 : i;
  // both hang: the bar has nothing to twist against
  if (comp[hi] + squeeze <= end) {
    out[hi] = end - comp[hi] - squeeze;
    out[lo] = end - comp[lo] - squeeze;
    return;
  }
  // where the spring's push, the bar's pull towards the other wheel (at `other`) and the tyre on a road at `c` are even (kt = 0: no road)
  const settle = (other: number, c: number, t: number): number => {
    const x = (bar * other + t * c - (t ? 0 : rest)) / (k + bar + t);
    return x >= rubber ? x : (bar * other + rubberRate * end + (t ? rest + t * c : 0)) / (rubberRate + bar + t);
  };
  let up = comp[hi] + squeeze, down = 0;
  for (let n = 0; n < 24; n++) {
    down = settle(up, 0, 0);
    up = settle(down, comp[hi], kt);
  }
  out[hi] = 0;
  out[lo] = Math.max(0, down - comp[lo] - squeeze);
}

/** axleGaps of the four wheels of a car, in the order of the physics: FL, FR, RL, RR */
export function wheelGaps(p: CarParams, comp: ArrayLike<number>, out: number[]): number[] {
  axleGaps(p, true, comp, out, 0);
  axleGaps(p, false, comp, out, 2);
  return out;
}

/** `comp` of wheelGaps, for a body at height `y` with slopes `pitch` (nose up) and `roll` (left side up) over `ground` */
export function wheelComps(wheels: readonly { x: number; y: number }[], y: number, pitch: number, roll: number, ground: ArrayLike<number>, out: number[]): number[] {
  for (let i = 0; i < 4; i++) out[i] = ground[i] - (y + pitch * wheels[i].x + roll * wheels[i].y);
  return out;
}
