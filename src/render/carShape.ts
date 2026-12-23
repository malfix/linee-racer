/**
 * Body shapes, shared by the 3D model and the menu drawings so they always match.
 * profile: side outline (u = forward, v = up, metres); wing: rear wing or null.
 */
export interface Wing { z: number; y: number; chord: number; width: number }

/** an extra symmetric extrusion: cabin, sidepods, scoops, roll hoop */
export interface ShapePart { profile: [number, number][]; width: number }

export interface CarShape {
  profile: [number, number][];
  width: number;
  wing: Wing | null;
  /** more wings (front wing, double rear wing, roof spoiler) */
  wings?: Wing[];
  /** extra extrusions drawn on top of the body */
  parts?: ShapePart[];
  /** the greenhouse / cockpit alone (also among `parts`), for the lofted model */
  cabin?: ShapePart;
  /** category of the car, for the lofted model's plan shape */
  style?: 'formula' | 'hyper' | 'sport' | 'muscle' | 'rally' | 'classic';
  /** open-wheel car (formula): no fenders over the wheels */
  openWheel?: boolean;
  /** real tyre sizes (m): radius and width front/rear. Default: the physics radius */
  wheels?: { rF: number; rR: number; wF: number; wR: number };
  /** visual-only axles (u in body coordinates), spinning with the rear wheels: 6x6 */
  extraAxles?: number[];
  /** the physics rear axle is virtual (6x6): don't draw it */
  hideRearAxle?: boolean;
  /** real length / height (m), for the menu drawing scale */
  length?: number;
  height?: number;
}

/** every wing of a shape */
export function allWings(s: CarShape): Wing[] {
  return [...(s.wing ? [s.wing] : []), ...(s.wings ?? [])];
}

/** Linea GT: low coupé with a small rear wing */
export const SHAPE_GT: CarShape = {
  profile: [
    [-2.1, 0.28], [2.05, 0.28], [2.15, 0.5], [1.15, 0.72], [0.35, 1.18],
    [-0.85, 1.18], [-1.75, 0.86], [-2.15, 0.82],
  ],
  width: 1.65,
  wing: { z: -1.95, y: 1.05, chord: 0.35, width: 1.7 },
};

/**
 * The body is drawn around its own centre, the wheels around the centre of
 * mass: shift the body so the wheelbase sits centred in it (front-heavy cars
 * have their CoG ahead of the wheelbase midpoint).
 */
export function bodyOffset(a: number, b: number): number {
  return (a - b) / 2;
}
