import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

/** the wheel arches: axle, height of its centre, radius (the tyre and a gap); the model's have six corners, the real ones are round */
const FRONT = [1.35, 0.33, 0.362] as const, REAR = [-1.35, 0.355, 0.386] as const;
/** an arch in the side view, from its front foot to its back one, down to the sill */
const arch = ([z, y, r]: typeof FRONT | typeof REAR, n = 10): P2[] => [[z + r, 0.18],
  ...Array.from({ length: n + 1 }, (_, i): P2 => [z + r * Math.cos((i / n) * Math.PI), y + r * Math.sin((i / n) * Math.PI)]), [z - r, 0.18]];

/** the Y of a headlamp, from the front */
const HEAD_Y: P2[] = [[0.59, 0.606], [0.598, 0.586], [0.68, 0.524], [0.698, 0.5], [0.73, 0.502], [0.735, 0.524], [0.778, 0.55], [0.778, 0.572], [0.738, 0.547], [0.69, 0.551], [0.618, 0.604]];
/** the first of the three Y of a tail lamp, lying on its side, from behind; the others are as far out as TAIL_AT */
const TAIL_Y: P2[] = [[0.452, 0.772], [0.452, 0.758], [0.522, 0.75], [0.556, 0.712], [0.58, 0.714], [0.548, 0.759], [0.578, 0.802], [0.556, 0.803], [0.524, 0.768]];
const TAIL_AT = [0, 0.113, 0.226];

/** one of the two pipes, a hexagon */
const PIPE = [0.272, 0.612, 0.076] as const;
const hexagon = (r: number): P2[] => Array.from({ length: 7 }, (_, i) => [PIPE[0] + r * Math.cos((i / 6) * 2 * Math.PI), PIPE[1] + r * 0.9 * Math.sin((i / 6) * 2 * Math.PI)]);

/** the rear wing, drawn anew from photographs: the blade (front and rear edge: middle, bend, tip), the end plate, the arm from it to the leg */
const BLADE = { front: [[0, 1.03, -2.04], [0.45, 1.014, -2.03], [0.88, 1.012, -1.87]] as V3[], rear: [[0, 1.105, -2.285], [0.45, 1.098, -2.24], [0.88, 1.066, -2.07]] as V3[] };
const PLATE: V3[] = [[0.88, 0.94, -1.8], [0.88, 1.03, -1.8], [0.88, 1.1, -2.1], [0.88, 0.93, -2.03]];
const ARM: V3[] = [[0.88, 0.94, -1.82], [0.88, 0.93, -2.02], [0.55, 0.945, -2.05], [0.55, 0.955, -1.9]];
const LEG: V3[] = [[0.55, 0.955, -1.9], [0.55, 0.945, -2.05], [0.53, 0.84, -2.08], [0.53, 0.86, -1.88]];
const PYLON: V3[] = [[0.03, 0.94, -1.9], [0.03, 1.04, -2.06], [0.03, 1.085, -2.2], [0.03, 0.88, -2.12]];

const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** Lamborghini Aventador SVJ, from the model by angeeell301 */
export const SVJ: Recipe = {
  id: 'lamborghini-aventador-svj',
  credit: {
    title: 'Lamborghini Aventador SVJ | Low Poly | DOWNLOAD', author: 'angeeell301',
    source: 'https://sketchfab.com/3d-models/lamborghini-aventador-svj-low-poly-download-19fc0b74e840465790acd3e9327fc7e6',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  split: [
    // the wing of the model, replaced by the one above
    { of: /^(Carbono|Principal)$/, lo: [0, 1, -2.35], hi: [0.9, 1.12, -1.9], as: 'old_wing' },
    { of: /^Carbono$/, lo: [0, 0.98, -2.2], hi: [0.05, 1.12, -1.9], as: 'old_wing' },
    { of: /^Carbono$/, lo: [0.5, 0.85, -2.1], hi: [0.9, 1.07, -1.905], as: 'old_wing' },
    { of: /^Carbono$/, lo: [0.5, 0.935, -2.1], hi: [0.9, 1.07, -1.79], as: 'old_wing' },
    { of: /^(Principal|Cristal_Refl)$/, lo: [0.91, 0.785, 0.68], hi: [1.2, 0.92, 0.92], as: 'mirrors' },
    { of: /^Carbono$/, lo: [0.88, 0.66, 0.7], hi: [1.2, 0.82, 0.87], as: 'mirrors' },
  ],
  patch: [
    { as: 'wing', corners: [BLADE.front[0], BLADE.front[1], BLADE.rear[1], BLADE.rear[0]] },
    { as: 'wing', corners: [BLADE.front[1], BLADE.front[2], BLADE.rear[2], BLADE.rear[1]] },
    ...[PLATE, ARM, LEG, PYLON].map((corners) => ({ as: 'wing', corners })),
  ],
  // the mirrors of the model stand 3 cm too far out; the thin lip of the splitter is drawn out by what rounding the surface takes from it
  shape: ([x, y, z]) => (z > 1.9 && y < 0.21 ? [x, y, z + (z - 1.9) * 0.065] : Math.abs(x) > 1.05 && y > 0.7 && z > 0.6 && z < 1 ? [Math.sign(x) * (1.05 + (Math.abs(x) - 1.05) * 0.76), y, z] : [x, y, z]),
  discard: /^(Llanta|material_9|Frenos|Frenos_II|material|Luz_ROJA|Escape|old_wing)$/,
  widthOf: /^Principal$/,
  widthBelow: 0.6,
  tyres: /^(Llanta|material_9)$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 22 }, { of: /^wing$/, tone: 'body', triangles: 20 }],
  bodyTriangles: 265,
  tidy: 0.004,
  // wide enough to close the side intakes, the slats of the engine cover and the recess of the tail: their edges are lines
  fill: { side: 0.08, front: 0.07, rear: 0.1, top: 0.06 },
  wheel: { rim: 0.75, spokes: 10, grooves: 0, twin: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 1.6], [0.291, 1.585], [0.535, 1.485], [0.827, 1.305], [0.72, 0.94], [0.585, 0.505], [0.3, 0.54], [0, 0.549]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: shut<P2>([[1.17, 0.768], [0.961, 0.868], [0.497, 1.02], [0.291, 1.06], [0.091, 1.078], [-0.209, 1.078], [-0.369, 1.062], [-0.49, 0.89], [-0.249, 0.862], [0.3, 0.79], [0.741, 0.73]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.13, 1.076], [-0.2, 0.86]], rank: 2, tone: 'glass' },
    // arches and sill
    ...[FRONT, REAR].map((a): LineRule => ({ kind: 'trace', view: 'side', snap: 0, through: arch(a), rank: 1, rim: true, round: true, tol: 0.006 })),
    { kind: 'laid', view: 'side', through: [[0.96, 0.17], [0, 0.17], [-0.93, 0.17]], rank: 1, filled: true },
    // the shoulder, from the lamp over the rear wheel to the foot of the windscreen
    { kind: 'laid', view: 'side', through: [[-1.985, 0.802], [-1.843, 0.884], [-1.585, 0.904], [-1.243, 0.908], [-0.889, 0.892], [-0.5, 0.878]], rank: 1, filled: true },
    // the door: the crease that runs from the intake to the front wheel, and the one low down
    { kind: 'laid', view: 'side', through: [[-0.565, 0.756], [-0.323, 0.788], [0.3, 0.705], [0.961, 0.616]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.379, 0.354], [-0.147, 0.342], [0.4, 0.297], [0.95, 0.252]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.78, 0.71], [0.86, 0.61], [0.87, 0.26]], rank: 2 },
    // the side intake: the end of the door, the fender behind it, the black blade under it
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.565, 0.756], [-0.635, 0.61], [-0.503, 0.472], [-0.379, 0.354], [-0.609, 0.284], [-0.67, 0.41], [-0.76, 0.612]]), rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.76, 0.612], [-0.99, 0.6]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.609, 0.284], [-0.78, 0.34], [-0.95, 0.5]], rank: 2, tone: 'trim', filled: true },
    // nose: end of the bonnet, its creases, the two slots, the crest between them
    { kind: 'laid', view: 'top', through: [[0, 2.33], [0.1, 2.325], [0.42, 2.24], [0.55, 2.12]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.55, 2.12], [0.7, 1.85], [0.8, 1.5]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.401, 2.233], [0.285, 1.585]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.091, 2.325], [0.117, 2.54]], rank: 2 },
    { kind: 'laid', view: 'top', through: shut<P2>([[0.161, 2.45], [0.37, 2.365], [0.451, 2.325], [0.411, 2.301], [0.165, 2.395]]), rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: shut<P2>([[0.547, 0.575], [0.647, 0.62], [0.838, 0.665], [0.755, 0.503], [0.665, 0.49]]), rank: 1, tone: 'chrome', filled: true },
    // the mouth: two dark halves that end in a point at the corners, the vane across them, the painted fangs, the splitter
    { kind: 'laid', view: 'front', through: [[0, 0.318], [0.292, 0.34], [0.502, 0.36], [0.772, 0.386], [0.868, 0.256], [0.782, 0.232], [0.352, 0.228], [0.45, 0.158]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.278], [0.4, 0.27], [0.852, 0.262]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.158], [0.45, 0.158], [0.7, 0.158], [0.9, 0.158]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[1.73, 0.522], [2.1, 0.4]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[1.75, 0.16], [2.0, 0.158], [2.2, 0.158]], rank: 1, filled: true },
    // engine cover: the two spines that open towards the tail, the glass between them, three slats a side
    { kind: 'laid', view: 'top', through: [[0.01, -0.76], [0.069, -0.809], [0.177, -1.3], [0.177, -1.62]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0, -0.9], [0.083, -1.495], [0, -1.555]], rank: 1, tone: 'glass', filled: true },
    ...([[0.09, -0.809, 0.535, -1.015], [0.14, -1.071, 0.565, -1.251], [0.177, -1.325, 0.575, -1.52]] as const).flatMap(([x, z, x1, z1]): LineRule[] => [
      { kind: 'laid', view: 'top', through: [[x, z], [0.291, z - 0.005], [x1, z1]], rank: 1, filled: true },
      { kind: 'laid', view: 'top', through: [[x1, z1], [x1, z1 - 0.06], [0.3, z - 0.075], [x + 0.03, z - 0.07]], rank: 2, tone: 'trim', filled: true },
    ]),
    { kind: 'laid', view: 'top', through: [[0.177, -1.56], [0.511, -1.771]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0.525, -0.6], [0.545, -1.0], [0.6, -1.4], [0.625, -1.86]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: shut<P2>([[0.72, -0.62], [0.841, -1.085], [0.787, -1.195], [0.64, -1.0]]), rank: 2, filled: true },
    // tail: the lip, the black panel with its raised middle, the shelf under the exhausts, the diffuser
    { kind: 'laid', view: 'rear', through: [[0, 0.862], [0.272, 0.854], [0.362, 0.842], [0.856, 0.804]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.33, 0.842], [0.385, 0.795], [0.586, 0.698], [0.872, 0.7]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.75], [0.322, 0.736], [0.582, 0.536], [0.902, 0.532], [0.872, 0.7], [0.856, 0.804]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.518], [0.5, 0.508], [0.902, 0.5], [0.94, 0.33], [0.925, 0.19]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.19], [0.54, 0.19], [0.925, 0.19]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.9, 0.318], [0.712, 0.318], [0.622, 0.424]], rank: 2, tone: 'trim', filled: true },
    ...[0.25, 0.54].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, 0.41], [x, 0.19]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'rear', through: hexagon(PIPE[2]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: hexagon(PIPE[2] * 0.7), rank: 2, tone: 'chrome', filled: true },
    // wing
    { kind: 'free', through: BLADE.rear, rank: 1 },
    { kind: 'free', through: BLADE.front, rank: 1 },
    { kind: 'free', through: shut(PLATE), rank: 1 },
    { kind: 'free', through: [ARM[1], ARM[2], LEG[2]], rank: 1 },
    { kind: 'free', through: [LEG[3], ARM[3], ARM[0]], rank: 2 },
    { kind: 'free', through: [PYLON[0], PYLON[1]], rank: 1 },
    { kind: 'free', through: [PYLON[2], PYLON[3]], rank: 1 },
    // the glass of the mirror
    { kind: 'free', through: shut<V3>([[0.95, 0.81, 0.735], [0.94, 0.885, 0.745], [1.115, 0.885, 0.715], [1.105, 0.835, 0.715]]), rank: 2 },
  ],
  lamps: { head: [HEAD_Y], tail: TAIL_AT.map((d) => TAIL_Y.map(([x, y]): P2 => [x + d, y])), reverse: null },
};
