/**
 * Side profile of the car body (u = forward, v = up, metres), shared by the
 * 3D model and the menu drawings so they always match.
 */
export const CAR_PROFILE: [number, number][] = [
  [-2.1, 0.28], [2.05, 0.28], [2.15, 0.5], [1.15, 0.72], [0.35, 1.18],
  [-0.85, 1.18], [-1.75, 0.86], [-2.15, 0.82],
];

/** body width (m) */
export const CAR_BODY_WIDTH = 1.65;

/** rear wing: centre z, height, chord */
export const CAR_WING = { z: -1.95, y: 1.05, chord: 0.35, width: 1.7 };
