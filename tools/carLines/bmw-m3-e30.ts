import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the two round headlamps of each side, all four alike: distance from the middle; height, radius */
const HEAD = [0.41, 0.585], HEAD_Y = 0.612, HEAD_R = 0.077;

/**
 * The rear wing: a flat blade that runs down at each end into a foot, wide open underneath. Made of
 * flat pieces in the place of the model's: melted into few triangles it loses its edges, which are what is seen.
 * Corners of the blade, middle and end (front, back, the back underneath), then of the foot on the boot.
 */
const FRONT: V3[] = [[0, 1.026, -2.045], [0.585, 1.02, -2.03]], BACK: V3[] = [[0, 1.026, -2.2], [0.592, 1.02, -2.192]];
const UNDER: V3[] = [[0, 0.982, -2.192], [0.56, 0.98, -2.184]], UNDER_FRONT: V3[] = [[0, 0.995, -2.05], [0.565, 0.99, -2.04]];
const TOE: V3 = [0.668, 0.904, -1.83], HEEL: V3 = [0.672, 0.898, -2.148], INNER: V3 = [0.625, 0.9, -2.148];
const WING: V3[][] = [
  [FRONT[0], FRONT[1], BACK[1], BACK[0]], [BACK[0], BACK[1], UNDER[1], UNDER[0]], [UNDER[0], UNDER[1], UNDER_FRONT[1], UNDER_FRONT[0]],
  [UNDER_FRONT[0], UNDER_FRONT[1], FRONT[1], FRONT[0]], [FRONT[1], TOE, HEEL, BACK[1]], [BACK[1], HEEL, INNER, UNDER[1]], [UNDER[1], INNER, TOE, UNDER_FRONT[1]],
];
/** a door mirror, as few flat pieces: a block (its front face, then its glass) on a flat arm */
const FACE: V3[] = [[0.72, 1.012, 0.44], [0.86, 1.008, 0.405], [0.854, 0.912, 0.405], [0.72, 0.902, 0.44]];
const GLASS: V3[] = FACE.map(([x, y, z]) => [x, y, z - 0.06]);
const MIRROR: V3[][] = [[...FACE].reverse(), GLASS, ...[0, 1, 2, 3].map((i) => [FACE[i], FACE[(i + 1) % 4], GLASS[(i + 1) % 4], GLASS[i]]),
  [[0.72, 0.965, 0.43], FACE[3], [0.65, 0.86, 0.55], [0.65, 0.93, 0.5]]];
/** a line of the wing, just clear of it */
const clear = (...p: V3[]): V3[] => p.map(([x, y, z]) => [x === 0 ? 0 : x + 0.003, y + 0.003, z - 0.003]);

/**
 * BMW M3 E30, from the model by Martin Trafas. The model wears the second lip
 * of the later Evolution cars on its rear wing: the car of 1986 has none, so it is
 * left out. Its twin exhaust, on the left only, is not drawn: a line model is
 * the same left and right.
 */
export const M3_E30: Recipe = {
  id: 'bmw-m3-e30',
  credit: {
    title: '[FREE] BMW M3 E30', author: 'Martin Trafas',
    source: 'https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  fromRight: true, // the bumper has the cut for the exhaust on the left
  split: [
    { of: /_PLASTIC$/, lo: [0, 0.94, -2.4], hi: [0.8, 1.2, -1.95], as: 'lip' },
    { of: /_PLASTIC$/, lo: [0, 0.85, 0.74], hi: [0.6, 1.05, 1.1], as: 'wipers' },
    { of: /_PAINT$/, lo: [0, 0.915, -2.25], hi: [0.72, 1.04, -1.8], as: 'old_wing' },
    { of: /_CHROME$/, lo: [0, 0, -2.4], hi: [0.8, 0.4, -1.8], as: 'exhausts' },
    { of: /_BLACKOUT$/, lo: [0, 0, -2.4], hi: [0.9, 0.3, -1.63], as: 'floor' },
    { of: /_BLACKOUT$/, lo: [0, 0, -1.63], hi: [0.9, 0.3, 0], as: 'floor' },
    { of: /_(PAINT|PLASTIC|SIDE_MIRROR)$/, lo: [0.68, 0.87, 0.3], hi: [0.95, 1.05, 0.62], as: 'old_mirrors' },
    { of: /_WINDOWS$/, lo: [0, 0.8, -1.9], hi: [0.68, 1.4, -1.1], as: 'rear_window' },
  ],
  discard: /_(RIM|TIRE|EMBLEMS)$|^Brake_Disc$|^Brembo|^Logo|^(lip|wipers|old_wing|old_mirrors|exhausts|floor)$/,
  // the wing, the mirrors, and the boot under the wing, which goes away with the model's
  patch: [...WING.map((corners) => ({ as: 'wing', corners })), ...MIRROR.map((corners) => ({ as: 'mirrors', corners })), { as: 'boot', corners: [[0, 0.916, -1.76], [0.66, 0.902, -1.7], [0.668, 0.892, -2.13], [0, 0.912, -2.16]] }],
  // the skirt of the sill straight and upright from arch to arch: the model's is bowed and rounds inwards, and its edge came and went beside the line
  // the roof rounder by 2 cm: its outline broke into dashes
  shape: crowned({ from: 1.27, side: 0.54, at: -0.45, half: 0.78 }, { down: 0.02 }, ([x, y, z]) => (Math.abs(z) < 0.98 && y < 0.26 ? [Math.abs(x) > 0.6 ? Math.sign(x) * (0.795 - 0.0145 * z) : x, y < 0.24 ? 0.176 : y, z] : [x, y, z])),
  widthOf: /_PAINT$/,
  widthBelow: 0.6,
  tyres: /_TIRE$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 28, weld: 0.001 }, { of: /^wing$/, tone: 'body', triangles: 60, weld: 0.001 }],
  bodyTriangles: 325,
  // wide enough to close the intakes of the bumper and the recesses of lamps and handles: their edges are lines
  fill: { side: 0.05, front: 0.1, rear: 0.05, top: 0.04 },
  // the cross-spoke wheel, with fewer spokes than the real one
  wheel: { rim: 0.63, spokes: 10, grooves: 0 },
  lines: [
    // glass, and the black frame of the side windows with the kink at the foot of the wide rear pillar
    { kind: 'outline', view: 'front', of: /_WINDOWS$/, rank: 1, tone: 'glass', tol: 0.008 },
    { kind: 'outline', view: 'rear', of: /^rear_window$/, rank: 1, tone: 'glass', alone: true, tol: 0.008 },
    { kind: 'laid', view: 'side', through: [[-1.349, 0.861], [-1.357, 0.913], [-1.323, 0.985], [-1.186, 1.1185], [-0.981, 1.298], [-0.91, 1.322], [-0.81, 1.327], [-0.502, 1.327], [-0.005, 1.303], [0.166, 1.285], [0.25, 1.247], [0.42, 1.093], [0.645, 0.846], [-0.35, 0.86], [-1.349, 0.861]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.593, 1.305], [-0.565, 0.865]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.49, 1.305], [-0.38, 0.865]], rank: 2, tone: 'glass' },
    // arches and sill
    { kind: 'trace', view: 'side', through: [[1.617, 0.146], [1.605, 0.366], [1.5675, 0.483], [1.5, 0.568], [1.4025, 0.636], [1.2675, 0.658], [1.1925, 0.648], [1.1, 0.61], [1, 0.501], [0.967, 0.426], [0.948, 0.18]], rank: 1, rim: true, clear: 0.03, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', through: [[-0.935, 0.18], [-0.947, 0.341], [-0.998, 0.469], [-1.109, 0.577], [-1.28, 0.625], [-1.4985, 0.546], [-1.581, 0.441], [-1.611, 0.351], [-1.618, 0.172]], rank: 1, rim: true, clear: 0.03, round: true, tol: 0.004 },
    // the crease from lamp to lamp, the top of the flares; shoulder of the tail; sill
    { kind: 'laid', view: 'side', through: [[1.79, 0.666], [1.7, 0.6735], [1.1, 0.711], [0.703, 0.713], [-0.966, 0.735], [-2.1, 0.738]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.36, 0.861], [-1.8, 0.86], [-2.11, 0.855]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.945, 0.18], [-0.93, 0.18]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.92, 0.272], [0, 0.272], [-0.925, 0.272]], rank: 2 },
    // door
    { kind: 'trace', view: 'side', through: [[0.665, 0.84], [0.7, 0.725], [0.7, 0.546], [0.68, 0.272]], rank: 2 },
    { kind: 'trace', view: 'side', through: [[-0.51, 0.855], [-0.51, 0.683], [-0.485, 0.469], [-0.445, 0.272]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.447, 0.735], [-0.435, 0.773], [-0.3, 0.773], [-0.291, 0.735]]), rank: 3, tone: 'trim' },
    // bumpers: top edge and black strip all round; the foot of the rear one is the edge of the surface
    { kind: 'laid', view: 'side', through: [[1.575, 0.474], [1.75, 0.474], [1.93, 0.474]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.62, 0.441], [1.8, 0.441], [1.93, 0.441]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-1.6, 0.497], [-1.8, 0.497], [-2.1, 0.497]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.625, 0.444], [-1.9, 0.444], [-2.2, 0.444]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.474], [0.4, 0.474], [0.72, 0.474]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.441], [0.45, 0.441]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.366], [0.4, 0.366], [0.72, 0.366]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.146], [0.4, 0.146], [0.72, 0.146]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.62, 0.146], [1.8, 0.146], [1.93, 0.146]], rank: 1 },
    { kind: 'laid', view: 'front', through: shut([[0.498, 0.375], [0.498, 0.447], [0.641, 0.447], [0.641, 0.375]]), rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: shut([[0.503, 0.25], [0.503, 0.333], [0.674, 0.333], [0.674, 0.25]]), rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.34], [0.225, 0.34], [0.225, 0.29], [0, 0.29]], rank: 2, tone: 'trim', filled: true },
    // nose: the black band of the lamps, the two kidneys, a few bars
    { kind: 'laid', view: 'front', through: [[0.158, 0.69], [0.4, 0.69], [0.64, 0.687], [0.68, 0.665], [0.698, 0.6], [0.695, 0.545], [0.66, 0.518], [0.4, 0.516], [0.158, 0.516]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.006, 0.525], [0.006, 0.69], [0.02, 0.7], [0.14, 0.7], [0.155, 0.685], [0.145, 0.54], [0.125, 0.516], [0.02, 0.516]]), rank: 1, tone: 'chrome', filled: true },
    ...[0.055, 0.105].map((x): LineRule => ({ kind: 'laid', view: 'front', through: [[x, 0.53], [x, 0.688]], rank: 3, tone: 'trim', filled: true })),
    ...[0.645, 0.603, 0.561].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0.165, y], [0.325, y]], rank: 2, tone: 'trim', filled: true })),
    // bonnet: the raised middle and the shut line
    { kind: 'laid', view: 'top', through: [[0.158, 1.94], [0.215, 1.4], [0.277, 0.92]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.665, 1.8], [0.7, 1.5], [0.71, 1.1], [0.69, 0.74]], rank: 2 },
    // tail: lid, lamps, the recess of the plate
    { kind: 'laid', view: 'rear', through: [[0, 0.905], [0.4, 0.9], [0.665, 0.885], [0.7, 0.745]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.7425], [0.287, 0.7425], [0.7, 0.7425]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.287, 0.7425], [0.287, 0.58], [0.26, 0.535], [0, 0.535]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.497], [0.4, 0.497], [0.72, 0.497]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.444], [0.4, 0.444], [0.74, 0.444]], rank: 1, tone: 'trim' },
    { kind: 'free', through: clear(...BACK, HEEL), rank: 1 },
    { kind: 'free', through: clear(...UNDER, INNER), rank: 1 },
    { kind: 'free', through: clear(...FRONT, TOE), rank: 1 },
  ],
  lamps: {
    head: HEAD.map((x) => round(x, HEAD_Y, HEAD_R, 12)),
    tail: [[[0.3, 0.592], [0.5, 0.592], [0.7, 0.592], [0.745, 0.6], [0.745, 0.725], [0.7, 0.735], [0.5, 0.735], [0.3, 0.735]]],
    reverse: null,
  },
};
