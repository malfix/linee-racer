import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const oval = (x: number, y: number, a: number, b = a, n = 12): P2[] =>
  Array.from({ length: n }, (_, i) => [x + a * Math.cos((i / n) * 2 * Math.PI), y + b * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the round covers of the fog lamps: distance from the middle, height, radius */
const FOG = [0.492, 0.388, 0.1] as const;
/** the clear headlamp, and where the indicator beside it begins */
const HEADLAMP: P2[] = [[0.345, 0.592], [0.42, 0.7], [0.6, 0.708], [0.745, 0.69], [0.758, 0.64], [0.745, 0.592]];
/** the tail lamp from behind; seen from the side it goes on where this ends, at the corner */
const TAIL: P2[] = [[0.358, 0.682], [0.372, 0.832], [0.5, 0.85], [0.6, 0.848]];

/** a bar between two cross-sections of four corners, listed anticlockwise as seen from +x: its sides, and its ends if asked */
const bar = (inner: V3[], outer: V3[], ends = false): { as: string; corners: V3[] }[] => [
  ...inner.map((a, i) => [a, inner[(i + 1) % 4], outer[(i + 1) % 4], outer[i]]),
  ...(ends ? [[...inner].reverse(), [...outer]] : []),
].map((corners) => ({ as: 'wing', corners }));
/** the rear wing: the outside of its end plate (rear top, front top, front foot, rear foot), the plane between the plates, its foot on the lid */
const PLATE: V3[] = [[0.555, 1.276, -2.09], [0.555, 1.272, -1.91], [0.615, 1.012, -1.65], [0.612, 1.03, -1.96]];
const at = (x: number, p: P2[]): V3[] => p.map(([y, z]) => [x, y, z]);
const PLANE: P2[] = [[1.252, -2.075], [1.222, -1.86], [1.204, -1.86], [1.236, -2.075]], FOOT: P2[] = [[1.03, -1.955], [1.012, -1.67], [0.98, -1.67], [0.985, -1.955]];
const WING = [...bar(PLATE.map(([x, y, z]): V3 => [x - 0.036, y, z]), PLATE, true), ...bar(at(0, PLANE), at(0.53, PLANE)), ...bar(at(0, FOOT), at(0.585, FOOT))];
/** the scoop, narrow at the back and open in front: its roof from the middle outwards, its sides, its mouth */
const SCOOP: V3[][] = [
  [[0, 0.88, 1.245], [0, 0.94, 1.37], [0.27, 0.93, 1.37], [0.265, 0.87, 1.245]], [[0, 0.94, 1.37], [0, 0.93, 1.465], [0.265, 0.92, 1.465], [0.27, 0.93, 1.37]],
  [[0.265, 0.87, 1.245], [0.27, 0.93, 1.37], [0.318, 0.84, 1.37]], [[0.27, 0.93, 1.37], [0.265, 0.92, 1.465], [0.312, 0.82, 1.51], [0.318, 0.84, 1.37]],
  [[0, 0.93, 1.465], [0, 0.83, 1.505], [0.265, 0.825, 1.505], [0.265, 0.92, 1.465]], [[0.265, 0.92, 1.465], [0.265, 0.825, 1.505], [0.312, 0.82, 1.51]],
];

/** 1 beside an axle and over the wheel, 0 where the blistered wing ends */
const near = (z: number, y: number, axle: number): number => {
  const d = Math.hypot(z - axle, (y - 0.42) * 1.15) / 0.62;
  return d >= 1 ? 0 : (1 - d * d) ** 2;
};

/**
 * Subaru Impreza 22B STi, from the model by Lukas Scheermann. Against
 * photographs its wings are too narrow for the tyres of the real car, the
 * openings of the bumper sit too close together and the fog lamp covers are
 * three-cornered: the wings are widened by `shape`, the bumper is closed and
 * its openings are drawn where the photographs have them. Left out: the single
 * exhaust, on the left of the tail (a drawing is the same on both sides).
 */
export const IMPREZA_22B: Recipe = {
  id: 'subaru-impreza-22b',
  credit: {
    title: 'Subaru Impreza 22B_v2', author: 'Lukas Scheermann',
    source: 'https://sketchfab.com/3d-models/subaru-impreza-22b-v2-dbd871a37f80439f982ca523c1de4eef',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: 64.157, // it stands at an angle in its scene
  // kept: body, glass, lamps, mirrors (Plane.001); the rest is wheels, wing and scoop (remade with a few flat faces), wipers, badges, plate, exhaust and fog lamp covers
  discard: /^(?!(Body|Headlights\.001|Backlights|Plane\.001|Front_Lower_Grill|Lower_Grill_2|Connect_1_2)\/|(wing|scoop)$)/,
  widthOf: /^Body\//,
  widthBelow: 0.6,
  tyres: /^Tire_/,
  // the wings come out over the wheels, the sills stay a little inside them
  shape: ([x, y, z]) => {
    const a = Math.abs(x), sill = a > 0.8 && y < 0.3 && Math.abs(z) < 0.95 ? -0.012 : 0;
    const out = a > 0.55 && y < 1 ? 0.044 * near(z, y, 1.26) + 0.026 * near(z, y, -1.26) : 0;
    return [x + Math.sign(x) * (out * Math.min(1, (a - 0.55) / 0.2) + sill), y, z];
  },
  patch: [...WING, ...SCOOP.map((corners) => ({ as: 'scoop', corners }))],
  shells: [{ of: /^Plane\.001\//, tone: 'body', triangles: 30 }, { of: /^(wing|scoop)$/, tone: 'body', triangles: 80 }],
  bodyTriangles: 275,
  plugs: [{ view: 'front', lo: [0, 0.2], hi: [0.82, 0.55], width: 0.24 }, { view: 'front', lo: [0, 0.53], hi: [0.4, 0.72], width: 0.16 },
    { view: 'side', lo: [1.8, 0.25], hi: [2.2, 0.72], width: 0.14 }, { view: 'rear', lo: [0, 0.2], hi: [0.34, 0.56], width: 0.62 }],
  fill: { side: 0.05, front: 0.05, rear: 0.05, top: 0.05 },
  wheel: { rim: 0.72, spokes: 10, grooves: 0, twin: true },
  lines: [
    // glass: windscreen, side windows either side of the dark pillar, rear window
    { kind: 'laid', view: 'top', through: [[0, 0.998], [0.22, 0.982], [0.42, 0.935], [0.6, 0.87], [0.645, 0.78], [0.575, 0.48], [0.51, 0.24], [0.46, 0.205], [0.3, 0.225], [0, 0.24]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.678, 0.904], [0.384, 1.092], [0.124, 1.232], [-0.016, 1.272], [-0.2, 1.3], [-0.43, 1.314], [-0.616, 1.312], [-0.776, 1.286], [-0.916, 1.222], [-1.036, 1.092], [-1.146, 0.965], [-1.115, 0.942], [-0.496, 0.93], [0.1, 0.918], [0.678, 0.904]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.44, 1.31], [-0.45, 0.93]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.482, 1.31], [-0.5, 0.932]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.08], [0.25, -1.055], [0.446, -1.01], [0.49, -1.2], [0.536, -1.39], [0.366, -1.506], [0.2, -1.545], [0, -1.56]], rank: 1, tone: 'glass' },
    // arches, each with its bumper, and the foot of the sill
    { kind: 'trace', view: 'side', snap: 0.012, through: [[2.1, 0.19], [1.85, 0.18], [1.654, 0.192], [1.624, 0.342], [1.574, 0.482], [1.484, 0.602], [1.364, 0.67], [1.244, 0.682], [1.144, 0.666], [1.044, 0.602], [0.964, 0.482], [0.918, 0.342], [0.914, 0.2]], rank: 1, rim: true, round: true, tol: 0.008 },
    { kind: 'trace', view: 'side', snap: 0.012, through: [[-0.89, 0.2], [-0.906, 0.382], [-0.936, 0.502], [-1.016, 0.622], [-1.116, 0.682], [-1.256, 0.706], [-1.396, 0.682], [-1.506, 0.622], [-1.576, 0.522], [-1.616, 0.362], [-1.636, 0.232], [-1.976, 0.242], [-2.08, 0.292]], rank: 1, rim: true, round: true, tol: 0.008 },
    { kind: 'free', through: [[0.885, 0.2, 0.912], [0.884, 0.18, 0.89], [0.862, 0.178, 0.4], [0.857, 0.178, 0], [0.85, 0.174, -0.6], [0.848, 0.18, -0.86], [0.852, 0.2, -0.89]], rank: 1 },
    // the blisters: where the swollen wings leave the doors and the bumpers
    { kind: 'laid', view: 'side', through: [[1.8, 0.62], [1.66, 0.71], [1.46, 0.768], [1.24, 0.78], [1.04, 0.75], [0.88, 0.67], [0.8, 0.55], [0.775, 0.4], [0.79, 0.28]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.72, 0.72], [-1.5, 0.79], [-1.26, 0.808], [-1.02, 0.785], [-0.84, 0.71], [-0.73, 0.6], [-0.68, 0.48], [-0.665, 0.36], [-0.68, 0.275]], rank: 1 },
    // door, sill, the strip along the side, handle, side indicator
    { kind: 'laid', view: 'side', through: [[0.76, 0.9], [0.814, 0.8], [0.81, 0.62]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.466, 0.915], [-0.526, 0.822], [-0.536, 0.62], [-0.506, 0.42], [-0.466, 0.28]], rank: 2 },
    { kind: 'free', through: [[0.857, 0.277, 0.86], [0.855, 0.275, 0.4], [0.845, 0.283, 0], [0.845, 0.283, -0.4], [0.848, 0.278, -0.7], [0.84, 0.264, -0.88]], rank: 2 },
    { kind: 'free', through: [[0.857, 0.565, 0.78], [0.855, 0.573, 0.3], [0.851, 0.581, -0.2], [0.852, 0.587, -0.69]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut(oval(-0.316, 0.772, 0.09, 0.034, 8)), rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: shut(oval(0.92, 0.748, 0.062, 0.028, 8)), rank: 2, filled: true },
    // bonnet: its sides, the scoop with its mouth, the vents beside it
    { kind: 'laid', view: 'top', through: [[0.59, 2.0], [0.615, 1.41], [0.616, 1.09], [0.6, 0.88]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 1.235], [0.262, 1.235], [0.305, 1.29], [0.325, 1.37], [0.32, 1.515]], rank: 1 },
    { kind: 'free', through: [[0, 0.924, 1.473], [0.225, 0.916, 1.473], [0.257, 0.9, 1.48], [0.257, 0.87, 1.492], [0.235, 0.858, 1.498], [0, 0.862, 1.498]], rank: 1 },
    { kind: 'laid', view: 'top', through: shut([[0.385, 1.66], [0.53, 1.635], [0.575, 1.57], [0.55, 1.535], [0.43, 1.555], [0.39, 1.6]]), rank: 1 },
    // nose: edge of the bonnet, lamps, grille
    { kind: 'laid', view: 'front', through: [[0, 0.695], [0.2, 0.696], [0.36, 0.69]], rank: 1 },
    { kind: 'laid', view: 'front', through: shut(HEADLAMP), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.625, 0.706], [0.6, 0.592]], rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'side', through: [[2.05, 0.71], [1.93, 0.716], [1.84, 0.69], [1.82, 0.64], [1.85, 0.59], [2.04, 0.585]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.668], [0.2, 0.67], [0.335, 0.664], [0.31, 0.606], [0.25, 0.566], [0.1, 0.556], [0, 0.556]], rank: 1, filled: true },
    ...[0.63, 0.594].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [y === 0.63 ? 0.32 : 0.29, y]], rank: 2, tone: 'trim', filled: true })),
    // bumper: where it meets the wing, the wide mouth, the big round lamp covers, indicators and ducts outside them, the lip
    { kind: 'laid', view: 'side', through: [[2.12, 0.556], [1.95, 0.56], [1.8, 0.562], [1.59, 0.562]], rank: 2 },
    { kind: 'laid', view: 'front', through: [[0, 0.552], [0.4, 0.55], [0.68, 0.552]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.492], [0.2, 0.492], [0.38, 0.49], [0.35, 0.3], [0.2, 0.286], [0, 0.284]], rank: 1, filled: true },
    ...[0.44, 0.388, 0.336].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.18, y], [0.352, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: shut(oval(...FOG, FOG[2], 16)), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.59, 0.492], [0.67, 0.494], [0.76, 0.488], [0.758, 0.432], [0.67, 0.428], [0.6, 0.43]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.602, 0.41], [0.67, 0.408], [0.752, 0.41], [0.735, 0.35], [0.68, 0.315], [0.59, 0.31]], rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.242], [0.3, 0.244], [0.55, 0.246], [0.7, 0.25]], rank: 2, filled: true },
    // wing: end plate, edges of the plane
    { kind: 'free', through: [...PLATE, PLATE[0]].map(([x, y, z]): V3 => [x + 0.004, y, z]), rank: 1 },
    { kind: 'free', through: [[0, 1.254, -2.079], [0.53, 1.254, -2.079]], rank: 1 },
    { kind: 'free', through: [[0, 1.224, -1.857], [0.53, 1.224, -1.857]], rank: 1 },
    // tail: lid, lamps, bumper, plate
    { kind: 'laid', view: 'top', through: [[0.56, -1.5], [0.55, -1.7], [0.47, -1.95], [0.4, -2.06], [0.374, -2.096]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.838], [0.2, 0.838], [0.372, 0.832]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.682], [0.2, 0.682], [0.358, 0.682], [0.55, 0.682], [0.6, 0.682]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: TAIL, rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-2.036, 0.846], [-1.856, 0.802], [-1.77, 0.76], [-1.746, 0.725], [-1.786, 0.682], [-1.9, 0.68], [-2.052, 0.682]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.365, 0.752], [0.5, 0.752], [0.64, 0.75], [0.74, 0.745]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.615], [0.3, 0.615], [0.6, 0.618]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-2.078, 0.618], [-1.9, 0.62], [-1.56, 0.625]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.52], [0.26, 0.518], [0.29, 0.49], [0.275, 0.372], [0, 0.372]], rank: 2, filled: true },
  ],
  lamps: {
    head: [[[0.375, 0.605], [0.435, 0.688], [0.6, 0.694], [0.582, 0.605]]],
    tail: [[[0.38, 0.765], [0.385, 0.822], [0.44, 0.83], [0.5, 0.835], [0.57, 0.83], [0.63, 0.82], [0.67, 0.79], [0.69, 0.765], [0.62, 0.765], [0.54, 0.765], [0.46, 0.765]]],
    reverse: [[[0.375, 0.7], [0.38, 0.738], [0.5, 0.738], [0.5, 0.7]]],
  },
};
