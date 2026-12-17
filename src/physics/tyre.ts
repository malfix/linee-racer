/**
 * Pacejka "Magic Formula" (simplified) — normalized lateral force.
 *
 * Returns a value in [-1, 1] that multiplies (mu * Fz).
 *   alpha: slip angle in radians
 *   B: stiffness factor   (how steep the curve rises)
 *   C: shape factor       (how much grip remains after the peak)
 *   E: curvature factor   (shape near the peak)
 *
 * With B=12, C=1.45, E=0 the peak is at ~9° and grip at full slide is ~76%
 * of the peak, which is typical of a road tyre.
 */
export function magicFormula(alpha: number, B: number, C: number, E: number): number {
  const x = B * alpha;
  return Math.sin(C * Math.atan(x - E * (x - Math.atan(x))));
}

export interface AxleForces {
  fx: number;
  fy: number;
  /** used grip / available grip (0..1) */
  usage: number;
  /** wheel is sliding (locked or spinning) */
  sliding: boolean;
}

/**
 * Combines longitudinal demand and pure lateral force on a friction circle.
 *
 * - If the brake demand exceeds the available grip, the wheel locks: the
 *   force opposes the contact-patch sliding velocity (vl, vt).
 * - Otherwise the combined demand vector is scaled back onto the circle,
 *   so asking for more longitudinal force steals lateral grip and vice versa.
 */
export function combineAxle(
  fxDemand: number,
  fyPure: number,
  max: number,
  brakeDemand: number,
  vl: number,
  vt: number,
): AxleForces {
  if (max <= 0) return { fx: 0, fy: 0, usage: 0, sliding: true };

  if (brakeDemand > max) {
    // Locked wheel: kinetic friction opposite to sliding velocity.
    const v = Math.hypot(vl, vt);
    const k = max / Math.max(v, 0.3);
    return { fx: -vl * k, fy: -vt * k, usage: 1, sliding: v > 0.3 };
  }

  const total = Math.hypot(fxDemand, fyPure);
  if (total > max) {
    const s = max / total;
    return { fx: fxDemand * s, fy: fyPure * s, usage: 1, sliding: Math.abs(fxDemand) > max * 0.95 };
  }
  return { fx: fxDemand, fy: fyPure, usage: total / max, sliding: false };
}
