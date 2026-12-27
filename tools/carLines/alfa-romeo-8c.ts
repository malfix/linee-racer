import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 12, ry = r): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];
/** from 0 to 1 between a and b, without corners */
const ease = (v: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** height of the axles */
const AXLE = 0.34;
/** the wheel arches: position, radius from photographs of the side, and the edge the model has: angle from straight ahead (degrees), distance */
const ARCHES: { z: number; r: number; edge: P2[] }[] = [
  { z: 1.323, r: 0.394, edge: [[0, 0.416], [13, 0.41], [36, 0.42], [65, 0.439], [90, 0.446], [102, 0.441], [125, 0.429], [149, 0.407], [180, 0.4]] },
  { z: -1.323, r: 0.392, edge: [[0, 0.392], [16, 0.392], [35, 0.4], [53, 0.377], [68, 0.368], [90, 0.376], [109, 0.403], [124, 0.4], [141, 0.434], [161, 0.4155], [180, 0.42]] },
];

/**
 * Where the model is not like the car, from photographs:
 * - its arches are polygons, too high in front: brought to a circle, less and less up to 25 cm away from the edge;
 * - the rear wings are 6 cm a side too narrow: the tyres stood out of them;
 * - the boot lid ends further back, almost over the bumper;
 * - the shield is the front of a box: its corners and its foot go back a little;
 * - the roof falls too soon before the windscreen: 1.4 cm higher there. From behind it ran along the line of sight, and its outline was dashed;
 * - the roof is almost flat, and seen from the side its outline broke: domed by 1.2 cm in the middle;
 * - behind the rear wheels the liners hang under the bumper.
 */
function shape(p: V3): V3 {
  const [x, y, z] = arches(p), side = Math.abs(x);
  const haunch = 0.066 * ease(side, 0.5, 0.86) * (z > -1.35 ? ease(-z, 0.35, 1.2) : 1 - 0.75 * ease(-z, 1.5, 2.1)) * (1 - ease(y, 0.8, 1.05));
  const prow = z > 2 ? 0.05 * Math.min(1, side / 0.15) ** 2 * ease(z, 2.12, 2.2) + 0.05 * (1 - ease(y, 0.2, 0.5)) * ease(z, 2.1, 2.2) : 0;
  const brow = 0.014 * ease(y, 1, 1.2) * ease(z, -0.42, -0.03) * (1 - ease(z, -0.03, 0.4));
  const dome = 0.012 * ease(y, 1.24, 1.29) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - ((z + 0.35) / 0.7) ** 4);
  return [x + Math.sign(x) * haunch, z < -1.62 ? Math.max(y, 0.3) : y + brow + dome, z - prow - 0.075 * ease(-z, 1.6, 2) * ease(y, 0.655, 0.69)];
}

function arches([x, y, z]: V3): V3 {
  if (Math.abs(x) > 0.5) for (const a of ARCHES) {
    const dz = z - a.z, dy = y - AXLE, up = Math.max(0, dy), d = Math.hypot(dz, up);
    if (d < 0.2 || d > 0.7) continue;
    const at = (Math.atan2(up, dz) * 180) / Math.PI, i = Math.max(1, a.edge.findIndex((e) => e[0] >= at));
    const [p, q] = [a.edge[i - 1], a.edge[i]], edge = p[1] + ((q[1] - p[1]) * (at - p[0])) / (q[0] - p[0])
      // behind the rear wheel the edge leans back towards its foot
      + (a.z < 0 && dz < 0 ? 0.35 * Math.max(0, -dy) : 0);
    const by = ((a.r - edge) * (1 - ease(d, edge, edge + 0.25))) / d;
    return [x, y + up * by, z + dz * by];
  }
  return [x, y, z];
}

const arch = (i: number): P2[] => {
  const { z, r } = ARCHES[i];
  return [[z + r - 0.004, 0.2], ...Array.from({ length: 17 }, (_, k): P2 => [z + r * Math.cos((k / 16) * Math.PI), AXLE + r * Math.sin((k / 16) * Math.PI)]), [z - r + 0.004, i ? 0.31 : 0.2]];
};

/** the round tail lamp: distance from the middle, height, radius. From photographs: in the model they are smaller and closer together */
const TAIL = [0.635, 0.85, 0.108] as const;
/** the round lamps under the glass of each headlamp */
const HEAD = [[0.672, 0.64, 0.044], [0.612, 0.728, 0.032], [0.705, 0.735, 0.032]];
/** the glass of the headlamp, from above */
const GLASS: P2[] = [[0.56, 1.893], [0.572, 1.973], [0.598, 2.007], [0.652, 2.004], [0.722, 1.943], [0.792, 1.843], [0.808, 1.758], [0.784, 1.708], [0.742, 1.693], [0.622, 1.723], [0.568, 1.769], [0.552, 1.82]];

/** Alfa Romeo 8C Competizione (2007), from the model by lazercar */
export const ALFA_8C: Recipe = {
  id: 'alfa-romeo-8c',
  credit: {
    title: 'Alfa Romeo Competizione 8c', author: 'lazercar',
    source: 'https://sketchfab.com/3d-models/alfa-romeo-competizione-8c-f866f83f56c94bb282481053420ee6d4',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  split: [{ of: /^(Car_Paint|black|black_Plastic|mirror|chrome|Glass)$/, lo: [0.795, 0.86, 0.34], hi: [1.1, 1.04, 0.5], as: 'mirrors' }],
  // the dark panel with the exhausts, which in the model is far under the bumper: brought back flush with it
  patch: [
    { as: 'black', corners: [[0, 0.46, -2.1], [0.45, 0.46, -2.09], [0.45, 0.3, -2.05], [0, 0.3, -2.065]] },
    { as: 'black', corners: [[0.45, 0.46, -2.09], [0.78, 0.46, -2.04], [0.78, 0.3, -1.99], [0.45, 0.3, -2.05]] },
  ],
  discard: /^(tire|rims|Logo|license_plate)$/,
  widthOf: /^Car_Paint$/,
  widthBelow: 0.6,
  tyres: /^tire$/,
  shape,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 44 }],
  bodyTriangles: 350,
  tidy: 0.004,
  // wide enough to close the shield, the intakes, the lamp recesses and the panel gaps: their edges are lines
  fill: { side: 0.05, front: 0.16, rear: 0.2, top: 0.06 },
  wheel: { rim: 0.74, spokes: 10, grooves: 0, twin: true },
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.789], [0.222, 0.745], [0.422, 0.673], [0.582, 0.569], [0.688, 0.483], [0.622, 0.273], [0.562, 0.113], [0.512, 0.013], [0.452, -0.023], [0, -0.031]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.313, 0.916], [0.233, 0.982], [0.113, 1.082], [-0.027, 1.172], [-0.187, 1.228], [-0.347, 1.248], [-0.547, 1.238], [-0.747, 1.202], [-0.847, 1.172], [-0.883, 1.132], [-0.893, 1.072], [-0.847, 1.022], [-0.717, 0.952], [-0.547, 0.922], [-0.347, 0.908], [0.313, 0.908], [0.313, 0.916]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.105], [0.3, -1.11], [0.46, -1.145], [0.57, -1.24], [0.63, -1.38], [0.64, -1.5], [0.612, -1.67], [0.53, -1.81], [0.4, -1.905], [0.2, -1.95], [0, -1.96]], rank: 1, tone: 'glass' },
    // arches
    ...[0, 1].map((i): LineRule => ({ kind: 'trace', view: 'side', snap: 0.004, through: arch(i), rank: 1, rim: true, round: true, tol: 0.004 })),
    // the three-cornered vent in the wing
    { kind: 'laid', view: 'side', through: [[0.643, 0.716], [0.93, 0.732], [0.952, 0.716], [0.872, 0.628], [0.838, 0.626], [0.643, 0.716]], rank: 1, tone: 'chrome', filled: true },
    // door
    { kind: 'laid', view: 'side', through: [[0.533, 0.898], [0.585, 0.8], [0.593, 0.6], [0.593, 0.39], [0.565, 0.33], [0.49, 0.308], [0, 0.31], [-0.537, 0.312], [-0.687, 0.422], [-0.795, 0.572], [-0.925, 0.882], [-0.951, 1.07]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.68, 0.83], [-0.51, 0.83], [-0.515, 0.795], [-0.6, 0.785], [-0.68, 0.83]], rank: 3, filled: true },
    // bonnet: the V that opens from the shield to the pillars
    { kind: 'laid', view: 'top', through: [[0.212, 2.1], [0.402, 1.593], [0.572, 0.913], [0.686, 0.5]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0, 2.133], [0.2, 2.108], [0.4, 2.06], [0.59, 2.012]], rank: 2, filled: true },
    // nose: the shield, the two intakes that spread from it like a moustache, the slot under them
    { kind: 'laid', view: 'front', through: [[0, 0.606], [0.12, 0.602], [0.142, 0.588], [0.138, 0.56], [0.1, 0.42], [0.05, 0.295], [0.02, 0.24], [0, 0.232]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.65], [0.1, 0.645], [0.185, 0.622], [0.204, 0.6], [0.198, 0.5], [0.145, 0.385], [0.085, 0.29], [0.03, 0.218], [0, 0.208]], rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0.204, 0.548], [0.422, 0.522], [0.592, 0.48], [0.655, 0.445], [0.672, 0.4], [0.65, 0.355], [0.59, 0.336], [0.4, 0.32], [0.115, 0.3]], rank: 1, tone: 'chrome', filled: true },
    ...[0.475, 0.425, 0.375].map((y, i): LineRule => ({ kind: 'laid', view: 'front', through: [[[0.19, 0.17, 0.148][i], y], [0.5, y - 0.01]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: shut(round(0.602, 0.4, 0.038, 10)), rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.06, 0.226], [0.3, 0.24], [0.52, 0.238], [0.62, 0.218]], rank: 1, tone: 'trim', filled: true },
    // headlamps
    { kind: 'laid', view: 'top', through: shut(GLASS), rank: 1, tone: 'chrome', filled: true },
    // tail: the lip of the lid, that comes down round the lamps to the bumper; bumper, plate, dark panel, exhausts
    { kind: 'laid', view: 'rear', through: [[0, 1.012], [0.35, 1.005], [0.56, 0.985], [0.7, 0.945], [0.78, 0.88], [0.805, 0.78], [0.8, 0.668]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.666], [0.4, 0.666], [0.7, 0.666], [0.8, 0.666], [0.85, 0.664]], rank: 1, filled: true },
    { kind: 'free', through: [[0.85, 0.664, -2.054], [0.866, 0.66, -1.994], [0.88, 0.66, -1.948], [0.902, 0.654, -1.85], [0.926, 0.628, -1.67]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.815], [0.2, 0.808], [0.28, 0.775], [0.34, 0.668]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: shut(round(TAIL[0], TAIL[1], TAIL[2], 16)), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.458], [0.5, 0.458], [0.72, 0.456], [0.79, 0.44], [0.82, 0.39], [0.81, 0.33]], rank: 1, filled: true },
    ...[0.555, 0.672].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: shut(round(x, 0.385, 0.05, 10, 0.036)), rank: 1, tone: 'chrome', filled: true })),
  ],
  lamps: {
    head: HEAD.map(([x, y, r]) => round(x, y, r, 10)),
    tail: [round(TAIL[0], TAIL[1], 0.085, 14)],
    reverse: null,
  },
};
