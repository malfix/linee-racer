import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/**
 * The body in the data of the game (1.986 m; the maker says 2.052) is narrower than the tyres on the track of the car:
 * over the wheels the arches are drawn out as far as the tyres. The dark panels of the flank, which stand 20 mm proud in the model, lie flush.
 */
const shape = ([x, y, z]: V3): V3 => {
  const a = Math.abs(x);
  const bump = (at: number, by: number): number => by * Math.max(0, 1 - ((z - at) / 0.42) ** 2);
  const flush = a > 0.99 ? 0.99 + (a - 0.99) * 0.3 : a;
  const out = flush + Math.min(1, Math.max(0, (a - 0.7) / 0.2)) * Math.max(bump(-1.3725, 0.03), bump(1.3725, 0.01));
  return [Math.sign(x) * out, y, z];
};

/** the lamp of each side of the tail, an L lying on its back: outer edge, then inner */
const LAMP: P2[] = [[0.365, 0.7], [0.43, 0.664], [0.5, 0.647], [0.62, 0.644], [0.755, 0.65], [0.788, 0.668], [0.812, 0.8], [0.768, 0.8], [0.742, 0.71], [0.72, 0.685], [0.62, 0.672], [0.5, 0.672]];
/** the wing, raised: leading and trailing edge from the middle to the tip */
const LEAD: V3[] = [[0, 0.982, -1.895], [0.35, 0.976, -1.875], [0.56, 0.966, -1.815], [0.862, 0.95, -1.682]];
const TRAIL: V3[] = [[0, 1.062, -2.222], [0.35, 1.052, -2.194], [0.57, 1.028, -2.115], [0.84, 0.982, -2.0]];
/** flat pieces on its places and struts: the model's halves have walls where they meet, which show as a line down the middle */
const low = ([x, y, z]: V3): V3 => [x, y - 0.022, z];
const WING = [
  ...[1, 2, 3].flatMap((i) => [[LEAD[i - 1], TRAIL[i - 1], TRAIL[i], LEAD[i]], [LEAD[i], TRAIL[i], TRAIL[i - 1], LEAD[i - 1]].map(low),
    [LEAD[i - 1], LEAD[i], low(LEAD[i]), low(LEAD[i - 1])], [TRAIL[i], TRAIL[i - 1], low(TRAIL[i - 1]), low(TRAIL[i])]]),
  [LEAD[3], TRAIL[3], low(TRAIL[3]), low(LEAD[3])],
  [[0.33, 0.985, -1.9], [0.33, 0.995, -1.965], [0.35, 0.845, -1.94], [0.35, 0.845, -1.905]] as V3[],
].map((corners) => ({ as: 'wing', corners }));

/**
 * The mirror, a few flat pieces: the model's own has thin layers that do not reduce. Its glass (the edge at the back)
 * from below, inner side first, then round; the front end is smaller. It stands further out than in the model, as in photographs.
 */
const GLASS: V3[] = [[0.855, 0.872, 0.61], [0.985, 0.876, 0.565], [1.045, 0.9, 0.545], [1.05, 0.95, 0.545], [1.03, 0.974, 0.552], [0.87, 0.968, 0.605]];
const NOSE: V3[] = [[0.87, 0.888, 0.735], [0.96, 0.89, 0.725], [1.0, 0.905, 0.705], [1.0, 0.94, 0.705], [0.98, 0.952, 0.71], [0.875, 0.95, 0.735]];
const MIRROR = [
  ...GLASS.map((g, i) => { const j = (i + 1) % GLASS.length; return { as: 'mirror', corners: [GLASS[j], NOSE[j], NOSE[i], g] }; }),
  { as: 'mirror', corners: [...GLASS].reverse() }, { as: 'mirror', corners: NOSE },
];
/** the diffuser goes on down to here under the bumper, where the model has only the thin floor */
const DIFFUSER = [{ as: 'diffuser', corners: [[0, 0.36, -2.2], [0, 0.165, -2.1], [0.4, 0.165, -2.09], [0.42, 0.36, -2.18]] as V3[] },
  { as: 'diffuser', corners: [[0.42, 0.36, -2.18], [0.4, 0.165, -2.09], [0.78, 0.165, -1.99], [0.78, 0.36, -2.08]] as V3[] }];

/** a lid over the hollow of the tail lamps, for the lamps to lie on */
const LID = [[0.34, 0.58, 0], [0.58, 0.835, 1]].map(([x0, x1, i]) => ({
  as: 'lid', corners: [[x0, 0.64, [-2.165, -2.15][i]], [x0, 0.805, [-2.12, -2.085][i]], [x1, 0.805, [-2.085, -2][i]], [x1, 0.64, [-2.15, -2.06][i]]] as V3[],
}));

/** the foot of the sill, uneven in the model: one straight piece from wheel to wheel, and the floor behind it */
const SILL = [
  { as: 'sill', corners: [[0.955, 0.25, 0.99], [0.945, 0.12, 0.99], [0.945, 0.12, -1.0], [0.955, 0.25, -0.98]] as V3[] },
  { as: 'sill', corners: [[0, 0.12, 0.99], [0, 0.12, -1.0], [0.945, 0.12, -1.0], [0.945, 0.12, 0.99]] as V3[] },
];

/** Rimac Nevera, from the model by 3dblender_1 */
export const NEVERA: Recipe = {
  id: 'rimac-nevera',
  credit: {
    title: 'Rimac Nevera', author: '3dblender_1',
    source: 'https://sketchfab.com/3d-models/rimac-nevera-a56cbbb94174426c8011031ca6ca24ac',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  shape,
  patch: [...MIRROR, ...DIFFUSER, ...WING, ...LID, ...SILL],
  // wheels, and the brakes, which are by someone else; the mirrors and the wing, made of flat pieces; the name on the flank and the badge
  discard: /^Wheel|^Circle|^Cube\.008|\/(nevera|image_5)$/,
  widthOf: /^nevera_body.*\/Material\.003$/,
  widthBelow: 0.6,
  heightOf: /^Cube\.001_11\/Material\.003$/,
  tyres: /\/tyre$/,
  shells: [{ of: /^mirror$/, tone: 'body', triangles: 40 }, { of: /^wing$/, tone: 'body', triangles: 40 }],
  bodyTriangles: 250,
  // the ducts of the bonnet, the bumper intakes and the diffuser are closed: their edges are lines
  fill: { side: 0.06, front: 0.12, rear: 0.24, top: 0.08 },
  wheel: { rim: 0.72, spokes: 10, twin: true, grooves: 0 },
  lines: [
    // glass: windscreen, side window, the long window over the back
    { kind: 'laid', view: 'top', through: [[0, 1.205], [0.2, 1.192], [0.4, 1.138], [0.55, 1.035], [0.655, 0.9], [0.695, 0.79], [0.66, 0.6], [0.585, 0.325], [0.3, 0.352], [0, 0.358]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[0.67, 0.788], [0.3, 0.814], [0, 0.852], [-0.15, 0.872], [-0.25, 0.895], [-0.388, 1.05], [-0.28, 1.07], [-0.1, 1.08], [0.05, 1.07], [0.2, 1.038], [0.35, 0.982], [0.47, 0.922], [0.57, 0.86]]), rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'top', through: [[0, -0.8], [0.4, -0.8], [0.385, -1.1], [0.325, -1.5], [0.235, -1.84], [0, -1.845]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'top', through: [[0, -1.4], [0.34, -1.4]], rank: 2, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: shut([[-0.555, 1.02], [-0.6, 1.035], [-0.56, 0.945], [-0.53, 0.935]]), rank: 2, tone: 'trim', filled: true },
    // arches, and the foot of the sill straight between them
    { kind: 'free', through: [[0.952, 0.122, 1.002], [0.952, 0.122, -1.016]], rank: 1 },
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.752, 0.14], [1.755, 0.24], [1.765, 0.37], [1.752, 0.5], [1.72, 0.598], [1.66, 0.648], [1.6, 0.685], [1.5, 0.722], [1.4, 0.737], [1.35, 0.737], [1.28, 0.727], [1.2, 0.702], [1.15, 0.672], [1.11, 0.634], [1.05, 0.55], [1.015, 0.47], [1, 0.4], [1.003, 0.3], [1.008, 0.122]], rank: 1, rim: true, clear: 0.025, round: true, tol: 0.006 },
    { kind: 'trace', view: 'side', snap: 0.008, through: [[-1.018, 0.122], [-1, 0.2], [-0.985, 0.3], [-0.99, 0.4], [-1.01, 0.51], [-1.035, 0.58], [-1.08, 0.635], [-1.15, 0.69], [-1.28, 0.735], [-1.37, 0.746], [-1.46, 0.74], [-1.54, 0.72], [-1.6, 0.695], [-1.68, 0.65], [-1.735, 0.595], [-1.78, 0.52], [-1.8, 0.45], [-1.815, 0.37], [-1.815, 0.27], [-1.8, 0.158]], rank: 1, rim: true, clear: 0.025, round: true, tol: 0.006 },
    // the tie: a dark panel behind the front wheel, two lines that draw together over the door, the blade of the intake
    { kind: 'laid', view: 'side', through: shut([[1.13, 0.638], [0.76, 0.662], [0.815, 0.56], [0.72, 0.266], [1.004, 0.244], [1.004, 0.4], [1.04, 0.53]]), rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[0.76, 0.662], [0.5, 0.7], [0.2, 0.72], [0, 0.712], [-0.2, 0.69], [-0.4, 0.655], [-0.55, 0.628], [-0.65, 0.608]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.64, 0.497], [-0.5, 0.455], [-0.35, 0.402], [0, 0.336], [0.4, 0.288], [0.72, 0.266]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: shut([[-0.55, 0.545], [-0.65, 0.608], [-0.76, 0.622], [-0.88, 0.62], [-1.025, 0.58], [-1.008, 0.511], [-0.9, 0.506], [-0.64, 0.497]]), rank: 1, filled: true },
    // door
    { kind: 'laid', view: 'side', through: [[0.79, 0.775], [0.86, 0.73], [0.965, 0.652]], rank: 2, filled: true },
    { kind: 'free', through: [[0.795, 0.885, -0.498], [0.9, 0.808, -0.478], [0.962, 0.728, -0.46], [0.982, 0.68, -0.446], [0.956, 0.64, -0.434], [0.958, 0.56, -0.408], [0.99, 0.4, -0.364], [0.962, 0.13, -0.284]], rank: 2 },
    // behind the rear wheel: the side marker, and the edge of the dark bumper
    { kind: 'laid', view: 'side', through: shut([[-1.78, 0.655], [-2, 0.662], [-2.02, 0.585], [-1.8, 0.566]]), rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'side', through: [[-2.035, 0.75], [-2.06, 0.64], [-2.066, 0.46], [-2.03, 0.36], [-1.93, 0.17]], rank: 1, filled: true },
    // bonnet: foot of the windscreen, the two ridges, the mouth of the duct
    { kind: 'laid', view: 'top', through: [[0, 1.42], [0.2, 1.404], [0.36, 1.35], [0.47, 1.26], [0.6, 1.04], [0.7, 0.8]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.42, 1.31], [0.4, 1.5], [0.37, 1.74], [0.32, 2], [0.26, 2.24]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0, 1.71], [0.345, 1.71], [0.35, 1.74], [0.27, 1.99], [0.23, 2.015], [0, 2.02]], rank: 1, filled: true },
    // nose: mouth, lamps, the dark corners with their intake, the splitter
    { kind: 'laid', view: 'front', through: [[0, 0.446], [0.36, 0.446], [0.42, 0.44], [0.443, 0.41], [0.443, 0.375], [0.385, 0.25], [0.35, 0.237], [0, 0.235]], rank: 1, tone: 'chrome', filled: true },
    ...[0.385, 0.31].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [y === 0.31 ? 0.41 : 0.44, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: shut([[0.55, 0.488], [0.575, 0.545], [0.63, 0.6], [0.7, 0.656], [0.76, 0.7], [0.82, 0.724], [0.86, 0.72], [0.882, 0.68], [0.872, 0.63], [0.84, 0.585], [0.8, 0.562], [0.7, 0.53], [0.6, 0.502]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.385, 0.15], [0.44, 0.265], [0.49, 0.375], [0.56, 0.435], [0.7, 0.475], [0.85, 0.522], [0.9, 0.535]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[2.09, 0.535], [1.95, 0.545], [1.84, 0.553], [1.72, 0.598]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.52, 0.365], [0.74, 0.395], [0.77, 0.2], [0.59, 0.175]]), rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.2], [0.2, 0.2], [0.405, 0.2]], rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.142], [0.38, 0.142], [0.6, 0.142], [0.78, 0.142]], rank: 1, filled: true },
    // the blade of the splitter, on to the arch: its upper edge and its foot
    { kind: 'free', through: [[0.78, 0.146, 2.264], [0.882, 0.172, 2.212], [0.935, 0.208, 2.1], [0.95, 0.234, 1.98], [0.968, 0.238, 1.86], [0.978, 0.234, 1.76]], rank: 1 },
    { kind: 'free', through: [[0.78, 0.142, 2.264], [0.88, 0.138, 2.208], [0.94, 0.136, 2.05], [0.966, 0.138, 1.752]], rank: 1 },
    // tail: the crest of the deck with its hollow sides, the body-coloured lip between the lamps
    { kind: 'laid', view: 'rear', through: [[0.84, 0.852], [0.65, 0.852], [0.452, 0.846], [0.395, 0.778], [0.2, 0.766], [0, 0.758]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.765, 0.79], [0.55, 0.748], [0.4, 0.716], [0.25, 0.69], [0, 0.677]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.84, 0.63], [0.7, 0.608], [0.55, 0.594], [0.3, 0.576], [0, 0.566]], rank: 1, filled: true },
    // bumper, plate, and the diffuser from side to side with its fins
    { kind: 'laid', view: 'rear', through: [[0.85, 0.39], [0.8, 0.46], [0.74, 0.51], [0.66, 0.522], [0.45, 0.5], [0.39, 0.47], [0.33, 0.39], [0.2, 0.38], [0, 0.38]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.52], [0.26, 0.52], [0.26, 0.41], [0, 0.41]], rank: 3, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.33], [0.3, 0.33], [0.36, 0.38], [0.5, 0.385], [0.7, 0.37], [0.735, 0.3], [0.765, 0.212]], rank: 1, filled: true },
    ...[0.33, 0.55].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, x === 0.55 ? 0.38 : 0.35], [x, 0.225]], rank: 2, filled: true })),
    // the mirror: its glass and its arm
    { kind: 'free', through: [...GLASS, GLASS[0]].map(([x, y, z]): V3 => [x, y, z - 0.004]), rank: 2, tone: 'chrome' },
    { kind: 'free', through: [[0.9, 0.876, 0.66], [0.8, 0.8, 0.74]], rank: 2 },
    // the wing on its two struts
    { kind: 'free', through: [...LEAD, ...[...TRAIL].reverse()].map(([x, y, z]): V3 => [x, y + 0.004, z]), rank: 1 },
    { kind: 'free', through: [[0.35, 0.85, -1.945], [0.33, 0.985, -1.97]], rank: 1 },
    { kind: 'free', through: [[0.35, 0.85, -1.9], [0.33, 0.965, -1.895]], rank: 2 },
  ],
  lamps: { head: [[[0.62, 0.53], [0.8, 0.585], [0.845, 0.64], [0.84, 0.69], [0.8, 0.69], [0.7, 0.605]]], tail: [LAMP], reverse: null },
};
