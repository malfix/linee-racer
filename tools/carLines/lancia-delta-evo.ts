import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const shut = (p: P2[]): P2[] => [...p, p[0]];
const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
/** the edge of a wheel arch, from the front to the back: centre, radius, and the angles (degrees from straight ahead) where it ends */
const arch = (z: number, y: number, r: number, from: number, to: number): P2[] =>
  Array.from({ length: 13 }, (_, i) => { const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180; return [z + r * Math.cos(a), y + r * Math.sin(a)]; });

/** the two round lamps of each side: distance from the middle; height, radius */
const LAMPS = [0.478, 0.62], LAMP_Y = 0.674, LAMP_R = 0.062;
/** the outline of a tail lamp */
const TAIL: P2[] = [[0.638, 0.868], [0.7, 0.868], [0.727, 0.868], [0.752, 0.868], [0.768, 0.692], [0.768, 0.602], [0.75, 0.602], [0.725, 0.602], [0.67, 0.602], [0.6, 0.602], [0.6, 0.69]];
/** the spoiler of the tailgate: hinge (height, distance along the car), and how far it is let down from the model's upright position */
const HINGE = [1.31, -1.17], DOWN = (15 * Math.PI) / 180;

/**
 * Lancia Delta HF Integrale Evoluzione, from the model by TARANTULA, which is
 * dressed for a rally: the road car is what is left without the lamps on the
 * nose and the mud flaps. The exhaust and the fuel cap are on one side only,
 * and a drawing is the same left and right: they are left out.
 */
export const DELTA: Recipe = {
  id: 'lancia-delta-evo',
  credit: {
    title: 'FREE Lancia Delta HF Integrale evo 2', author: 'TARANTULA',
    source: 'https://sketchfab.com/3d-models/free-lancia-delta-hf-integrale-evo-2-85614131e0dc4613a948472aaa935fc7',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // what the road car has not: the rally lamps with their cover, the mud flaps; and the aerial
  strip: [{ of: /./, lo: [0, 0.57, 1.885], hi: [0.36, 0.81, 2.1] },
    { of: /^Detail\//, lo: [0, 1.325, -0.7], hi: [0.05, 1.8, -0.4] },
    { of: /^Detail\//, lo: [0.59, 0.05, -1.6], hi: [0.9, 0.58, -1.44] },
    { of: /^Detail\//, lo: [0.59, 0.05, 0.86], hi: [0.9, 0.5, 0.94] },
    // wipers, and the lining under the floor
    { of: /^Detail\//, lo: [0, 0.96, -1.75], hi: [0.3, 1.06, -1.625] },
    { of: /^Detail\//, lo: [0, 0.895, 0.8], hi: [0.6, 0.97, 0.95] },
    { of: /^Black\//, lo: [0, 0, -2], hi: [0.9, 0.24, 2] },
    // the lining of the wheel wells, which is lower than the real tyres: a wall further in takes its place (`patch`)
    ...[1.24, -1.24].map((z) => ({ of: /^Black\//, lo: [0.5, 0, z - 0.42] as V3, hi: [0.9, 0.72, z + 0.42] as V3 }))],
  split: [{ of: /^(Body|Detail)\//, lo: [0.7, 0.85, 0.58], hi: [0.9, 1.0, 0.8], as: 'mirrors' },
    { of: /^Body\//, lo: [0, 1.3, -1.36], hi: [0.62, 1.5, -1.15], as: 'spoiler' }],
  patch: [...[1.24, -1.24].map((z) => ({ as: 'well', corners: [[0.58, 0.22, z - 0.38], [0.58, 0.72, z - 0.38], [0.58, 0.72, z + 0.38], [0.58, 0.22, z + 0.38]] as V3[] })),
    // a flat floor between the axles, level with the foot of the sills
    ...[0.87, -0.89].map((z) => ({ as: 'floor', corners: [[0, 0.2, z], [0.79, 0.2, z], [0.79, 0.3, z], [0, 0.3, z]] as V3[] }))],
  // the real spoiler has several positions: the model has the highest (1.44 m from the ground), the drawing one lower
  shape: ([x, y, z]) => {
    if (x > 0.62 || x < -0.62 || y < 1.3 || z > -1.15) return [x, y, z];
    const dy = y - HINGE[0], dz = z - HINGE[1];
    return [x, HINGE[0] + dy * Math.cos(DOWN) + dz * Math.sin(DOWN), HINGE[1] + dz * Math.cos(DOWN) - dy * Math.sin(DOWN)];
  },
  discard: /^(rim|Tire_|Shield|Cube|Exhaust|Heating|Number|Plane)/,
  widthOf: /^Body\//,
  widthBelow: 0.6,
  heightOf: /^Detail\//,
  tyres: /^Tire_/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 22 }, { of: /^spoiler$/, tone: 'body', triangles: 24 }],
  bodyTriangles: 245,
  // brings the grille and the lamps level with the edge of the bonnet: in the model they are deep in the space behind the rally lamps
  plugs: [{ view: 'front', lo: [0, 0.575], hi: [0.72, 0.785], width: 0.26 }],
  fill: { side: 0.05, front: 0.06, rear: 0.06, top: 0.05 },
  // 15 inch rims, the ones of 1992
  wheel: { rim: 0.66, spokes: 15, grooves: 0 },
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^Glass\//, rank: 1, tone: 'glass', tol: 0.012 },
    { kind: 'outline', view: 'side', of: /^Glass\//, rank: 1, tone: 'glass', parts: 3, tol: 0.012 },
    { kind: 'outline', view: 'rear', of: /^Glass\//, rank: 1, tone: 'glass', tol: 0.012 },
    // the black slats of the last pillar
    { kind: 'laid', view: 'side', through: [[-0.93, 1.3], [-1.342, 0.9]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-0.96, 1.3], [-1.29, 0.915]], rank: 2, tone: 'trim' },
    // roof: its edges over the glass, the gutters
    { kind: 'laid', view: 'side', through: [[0.32, 1.33], [-0.1, 1.348], [-0.6, 1.346], [-1.1, 1.33]], rank: 1 },
    // the spoiler: its free edge and its ends, just clear of the surface
    { kind: 'free', through: [[0, 1.404, -1.348], [0.3, 1.402, -1.348], [0.56, 1.389, -1.348], [0.582, 1.302, -1.27], [0.582, 1.33, -1.152], [0.3, 1.336, -1.146], [0, 1.34, -1.146]], rank: 1 },
    // arches, and the foot of the sill between them
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.592, 0.236], ...arch(1.241, 0.345, 0.352, -10, 190), [0.882, 0.204]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.006, through: [[-0.902, 0.204], ...arch(-1.241, 0.327, 0.339, -5, 190), [-1.576, 0.264]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'free', through: [[0.8, 0.2, 0.88], [0.8, 0.2, -0.9]], rank: 1 },
    // the swollen wings: the upper edge of each blister, and the one of the front runs into the bonnet's corner
    { kind: 'laid', view: 'side', through: [[1.88, 0.684], [1.7, 0.716], [1.48, 0.742], [1.2, 0.768], [0.96, 0.738], [0.81, 0.688]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.75, 0.712], [-1.52, 0.762], [-1.24, 0.78], [-1, 0.774], [-0.68, 0.742], [-0.31, 0.708]], rank: 1 },
    // the mirror, as large as its housing at the back
    { kind: 'free', through: [[0.726, 1, 0.6], [0.815, 1, 0.6], [0.846, 0.896, 0.6], [0.806, 0.874, 0.6], [0.735, 0.876, 0.6], [0.726, 1, 0.6]], rank: 1 },
    // the waist, doors, sill
    { kind: 'laid', view: 'side', through: [[-1.36, 0.9], [-1.6, 0.893], [-1.72, 0.884], [-1.78, 0.878], [-1.815, 0.876]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.72, 0.862], [0.78, 0.842], [0.8, 0.562], [0.77, 0.296], [-0.89, 0.296]], rank: 2 },
    { kind: 'trace', view: 'side', through: [[-0.264, 0.898], [-0.248, 0.598], [-0.256, 0.3]], rank: 1 },
    { kind: 'trace', view: 'side', through: [[-1.234, 0.894], [-1.204, 0.668]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.79, 0.56], [-0.24, 0.56], [-0.92, 0.565]], rank: 2 },
    ...[[-0.21, 0.815], [-1.145, 0.84]].map(([z, y]): LineRule => ({ kind: 'laid', view: 'side', through: [[z, y], [z + 0.168, y]], rank: 3, tone: 'trim' })),
    // bonnet: edges, the bulge, the four grilles
    { kind: 'trace', view: 'top', through: [[0.666, 1.88], [0.702, 1.28], [0.702, 0.908], [0.4, 0.94], [0, 0.954]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.39, 1.87], [0.48, 1.68], [0.566, 1.46], [0.626, 1.2], [0.656, 0.97]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.718], [0.392, 1.712], [0.392, 1.598], [0, 1.602]], rank: 1, tone: 'trim' },
    ...[1.659].map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [0.392, z - 0.005]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'top', through: shut([[0.532, 1.704], [0.644, 1.698], [0.644, 1.586], [0.566, 1.586]]), rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0, 1.19], [0.25, 1.184], [0.444, 1.17], [0.444, 1.046], [0.25, 1.06], [0, 1.066]], rank: 1, tone: 'trim' },
    ...[1.127].map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [0.25, z - 0.006], [0.444, z - 0.02]], rank: 2, tone: 'trim' })),
    // nose: the edge of the bonnet, the grille between the lamps, bumper
    { kind: 'laid', view: 'front', through: [[0, 0.785], [0.37, 0.78], [0.69, 0.764]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.748], [0.362, 0.746], [0.362, 0.59], [0, 0.59]], rank: 1, tone: 'chrome', filled: true },
    // the shield in the middle of it, without its badge, and the bar under it
    { kind: 'laid', view: 'front', through: [[0.056, 0.746], [0.046, 0.7], [0, 0.655]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.655], [0, 0.592]], rank: 2, tone: 'chrome', mirror: false, filled: true },
    ...[0.695, 0.643].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[y > 0.66 ? 0.046 : 0, y], [0.362, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: [[0.702, 0.756], [0.71, 0.584]], rank: 1 },
    // the upper edge of the bumper, round the corner as far as the wheel
    { kind: 'free', through: [[0, 0.572, 2.012], [0.386, 0.572, 2], [0.61, 0.572, 1.966], [0.72, 0.573, 1.932], [0.774, 0.574, 1.848], [0.832, 0.577, 1.64], [0.862, 0.579, 1.5]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.526], [0.35, 0.526], [0.335, 0.4], [0, 0.4]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.382, 0.526], [0.7, 0.526], [0.7, 0.45], [0.392, 0.45]]), rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.622, 0.526], [0.622, 0.45]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.475, 0.376], [0.585, 0.376], [0.585, 0.302], [0.475, 0.302]]), rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.385], [0.452, 0.385], [0.452, 0.28], [0, 0.28]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.332], [0.452, 0.332]], rank: 2, tone: 'trim', filled: true },
    // tail: lid, recess of the plate, lamps, bumper
    { kind: 'laid', view: 'rear', through: [[0, 0.88], [0.4, 0.88], [0.69, 0.878], [0.625, 1.08], [0.58, 1.27]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.866], [0.344, 0.866], [0.344, 0.692], [0, 0.692]], rank: 2, tone: 'trim', filled: true },
    ...[[0.792, 0.758], [0.691, 0.767]].map(([y, x]): LineRule => ({ kind: 'laid', view: 'rear', through: [[0.617, y], [x, y]], rank: 3, tone: 'trim' })),
    { kind: 'free', through: [[0, 0.582, -1.892], [0.486, 0.582, -1.88], [0.716, 0.583, -1.864], [0.774, 0.584, -1.82], [0.814, 0.585, -1.68], [0.848, 0.586, -1.56], [0.868, 0.586, -1.46]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.422], [0.4, 0.422], [0.7, 0.424], [0.74, 0.424], [0.77, 0.424]], rank: 2 },
  ],
  lamps: { head: LAMPS.map((x) => round(x, LAMP_Y, LAMP_R)), tail: [TAIL], reverse: null },
};
