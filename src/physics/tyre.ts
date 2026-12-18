/**
 * Tyre model — Pacejka "Magic Formula" shape with combined slip
 * (normalized-slip / friction-ellipse method, common in racing sims).
 *
 *   kappa: slip ratio  (wheel surface speed vs road speed; >0 spinning, <0 locking)
 *   alpha: slip angle  (rad; direction of travel vs wheel direction)
 *
 * Both slips are normalized by their peak values, combined into one slip
 * magnitude s, and the Magic Formula gives the force magnitude:
 *   s < 1  → grip building up
 *   s = 1  → peak grip
 *   s > 1  → sliding (force drops to ~80–85% of peak)
 * The force is shared between longitudinal and lateral in proportion to the
 * slips → braking/throttle in a corner steals lateral grip automatically.
 */

export interface TyreForce {
  /** longitudinal force / (mu Fz), along the wheel, + = forward */
  fx: number;
  /** lateral force / (mu Fz), + = left */
  fy: number;
  /** combined normalized slip (1 = peak) */
  s: number;
  /** force magnitude / (mu Fz) */
  F: number;
  /** secant slope F/s (for the implicit wheel-spin integration) */
  secant: number;
}

/** Magic Formula with peak at s = 1. */
export function shape(s: number, C: number): number {
  const Bs = Math.tan(Math.PI / (2 * C));
  return Math.sin(C * Math.atan(Bs * s));
}

/** slip angle at peak force for given B, C (rad) */
export function alphaPeakOf(B: number, C: number): number {
  return Math.tan(Math.PI / (2 * C)) / B;
}

/**
 * Grip multiplier vs tyre temperature: 1 inside the working window [lo, hi],
 * down to −12% when cold (40 °C below) and −15% when overheated (30 °C above).
 */
export function tyreTempFactor(t: number, lo: number, hi: number): number {
  if (t < lo) return 1 - 0.12 * Math.min(1, ((lo - t) / 40) ** 2);
  if (t > hi) return 1 - 0.15 * Math.min(1, ((t - hi) / 30) ** 2);
  return 1;
}

export function combinedSlip(kappa: number, alpha: number, kappaPeak: number, alphaPeak: number, C: number): TyreForce {
  const sx = kappa / kappaPeak;
  const sy = alpha / alphaPeak;
  const s = Math.hypot(sx, sy);
  if (s < 1e-9) {
    const slope = C * Math.tan(Math.PI / (2 * C));
    return { fx: 0, fy: 0, s: 0, F: 0, secant: slope };
  }
  const F = shape(s, C);
  return { fx: (F * sx) / s, fy: (-F * sy) / s, s, F, secant: F / s };
}
