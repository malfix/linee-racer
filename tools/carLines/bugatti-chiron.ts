import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const shut = (p: P2[]): P2[] => [...p, p[0]];

const AXLE = 1.3555;
/** the front arches are cut for bigger tyres than the real ones: their edge comes in by 25 mm, and what is round it less and less */
const PULL = 0.025, EDGE = 0.42, FAR = 0.62, HUB = 0.34;
const settled = ([x, y, z]: V3): V3 => {
  const dz = z - AXLE, dy = y - HUB, r = Math.hypot(dz, dy);
  if (Math.abs(x) < 0.55 || r >= FAR || r < 0.3 || dy < -0.2) return [x, y, z];
  const k = 1 - (PULL * Math.min(1, (FAR - r) / (FAR - EDGE)) * Math.min(1, (dy + 0.2) / 0.3)) / r;
  return [x, dy > 0 ? HUB + dy * k : y, AXLE + dz * k];
};
/** the heights below were read with the roof at 1.282 m: at the published height of the car they are this much lower */
const FIT = 1.212 / 1.282;
const at = (p: P2[]): P2[] => p.map(([h, y]) => [h, y * FIT]);
/** the same on the side, near an arch */
const arch = (p: P2[]): P2[] => p.map(([z, y]) => { const q = settled([1, y * FIT, z]); return [q[2], q[1]]; });

/** the mirror, a few flat pieces (the model's is too finely made to reduce well): its glass, seen from behind, from the inner lower corner round; the front end is smaller and further in */
const GLASS: V3[] = [[0.955, 0.865, 0.69], [1.06, 0.856, 0.645], [1.115, 0.884, 0.62], [1.118, 0.917, 0.62], [1.07, 0.950, 0.64], [0.97, 0.961, 0.685]];
const NOSE: V3[] = [[0.955, 0.881, 0.78], [1.02, 0.876, 0.765], [1.05, 0.893, 0.75], [1.05, 0.912, 0.75], [1.02, 0.931, 0.765], [0.96, 0.936, 0.78]];
const MIRROR = [
  ...GLASS.map((g, i) => { const j = (i + 1) % GLASS.length; return { as: 'mirror', corners: [GLASS[j], NOSE[j], NOSE[i], g] }; }),
  { as: 'mirror', corners: [...GLASS].reverse() }, { as: 'mirror', corners: NOSE },
];

/** the tail is a deep recess with the lamp hanging in it: a lid from its upper rim to its lower one, from the middle outwards, or the surface has a step there */
const RIM: V3[] = [[0, 0.828, -2.2], [0.254, 0.836, -2.168], [0.454, 0.848, -2.13], [0.634, 0.86, -2.062], [0.75, 0.866, -2.02], [0.824, 0.838, -1.998], [0.884, 0.772, -1.968], [0.935, 0.62, -1.937]];
const FOOT: V3[] = [[0, 0.428, -2.185], [0.254, 0.426, -2.18], [0.454, 0.412, -2.148], [0.634, 0.387, -2.085], [0.75, 0.364, -2.045], [0.824, 0.366, -2.01], [0.884, 0.372, -1.985], [0.938, 0.42, -1.945]];
const LID = RIM.slice(1).map((p, i) => ({ as: 'tail lid', corners: [RIM[i], p, FOOT[i + 1], FOOT[i]] }));

/** half an opening of the wheels, from its front foot over the top to the rear one */
const ring = (z: number): P2[] => Array.from({ length: 11 }, (_, i): P2 => [z + 0.391 * Math.cos((i / 10) * Math.PI), 0.416 + 0.366 * Math.sin((i / 10) * Math.PI)]);

/** the grille on the nose, right half, from the front */
const HORSESHOE = at([[0, 0.68], [0.05, 0.677], [0.094, 0.666], [0.135, 0.645], [0.164, 0.61], [0.186, 0.555], [0.196, 0.48], [0.196, 0.41], [0.184, 0.336], [0.158, 0.262], [0.128, 0.228], [0.09, 0.216], [0, 0.214]]);
/** the four square lenses of each headlamp */
const EYES = [0.555, 0.65, 0.745, 0.84].map((x): P2[] => at([[x, 0.634], [x + 0.075, 0.637], [x + 0.075, 0.69], [x, 0.684]]));

/**
 * Bugatti Chiron of 2016, from the model by ALIEEEN: the first version, with the wide flat exhaust in the middle (the Sport
 * has four round pipes, the Pur Sport a fixed wing, the Super Sport a longer tail). The wing is down, flush with the tail.
 */
export const CHIRON: Recipe = {
  id: 'bugatti-chiron',
  credit: {
    title: 'Free Bugatti Chiron', author: 'ALIEEEN',
    source: 'https://sketchfab.com/3d-models/free-bugatti-chiron-374890e62c5a44e9a739ca638b6e0a18',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: 90,
  split: [{ of: /^Door-/, lo: [0.94, 0.8, 0.5], hi: [1.2, 1, 0.85], as: 'mirrors' }],
  patch: [...MIRROR, ...LID],
  // the roof rounder by 2 cm: its outline broke into dashes
  shape: crowned({ from: 1.11, side: 0.68, at: -0.18, half: 0.7 }, { up: 0.02 }, settled),
  discard: /^(Interior|Wheel|Brake|Steering|Engine|Tail-light)|^mirrors$/,
  widthOf: /^Body\/Body$/,
  heightOf: /^(Body|Windshields)\//,
  tyres: /\/Tire$/,
  shells: [{ of: /^mirror$/, tone: 'body', triangles: 44 }],
  bodyTriangles: 350,
  plugs: [{ view: 'top', lo: [0, -1.4], hi: [0.45, -0.9], width: 0.9 },
    { view: 'rear', lo: [0, 0.1], hi: [0.52, 0.85], width: 0.3 }],
  fill: { side: 0.05, front: 0.1, rear: 0.1, top: 0.1 },
  wheel: { rim: 0.76, spokes: 10, twin: true, grooves: 0 },
  tidy: 0.004,
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // the bright strip that gives the car its side: over the door, round behind it and forward along the sill
    { kind: 'laid', view: 'side', through: at([[0.866, 0.926], [0.626, 1.026], [0.446, 1.1], [0.246, 1.152], [0.046, 1.176], [-0.154, 1.18], [-0.354, 1.164], [-0.554, 1.122], [-0.694, 1.06], [-0.766, 0.996], [-0.788, 0.946], [-0.79, 0.886], [-0.778, 0.816], [-0.75, 0.736], [-0.694, 0.656], [-0.594, 0.566], [-0.474, 0.5], [-0.274, 0.426], [-0.094, 0.376], [0.106, 0.342], [0.346, 0.326], [0.626, 0.318], [0.856, 0.316]]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: at([[-0.752, 0.905], [-0.75, 0.84], [-0.73, 0.76], [-0.65, 0.645], [-0.52, 0.55], [-0.4, 0.49]]), rank: 2, tone: 'chrome', filled: true },
    // glass
    { kind: 'laid', view: 'side', through: at([[0.82, 0.922], [0.5, 0.918], [0, 0.906], [-0.394, 0.9], [-0.752, 0.905]]), rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: at([[0.8, 0.925], [0.6, 1.008], [0.45, 1.07], [0.246, 1.12], [0.046, 1.142], [-0.154, 1.145], [-0.33, 1.13], [-0.5, 1.096], [-0.64, 1.04], [-0.72, 0.98], [-0.752, 0.93]]), rank: 3, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: at([[-0.322, 1.13], [-0.358, 0.902]]), rank: 2, tone: 'glass', filled: true },
    { kind: 'laid', view: 'top', through: [[0, 1.512], [0.184, 1.505], [0.354, 1.455], [0.554, 1.35], [0.69, 1.17], [0.75, 1.0], [0.78, 0.89]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.78, 0.89], [0.674, 0.52], [0.634, 0.47], [0.588, 0.456], [0.3, 0.459], [0, 0.46]], rank: 1, tone: 'glass' },
    // arches and sill
    { kind: 'trace', view: 'side', snap: 0.01, through: arch([[1.728, 0.176], [1.746, 0.316], ...ring(AXLE + 0.0055), [0.968, 0.165]]), rank: 1, rim: true, clear: 0.038, round: true, tol: 0.003 },
    { kind: 'trace', view: 'side', snap: 0.01, through: at([[-0.955, 0.164], [-0.988, 0.165], [-0.964, 0.316], ...ring(-1.35), [-1.74, 0.316], [-1.742, 0.19]]), rank: 1, rim: true, clear: 0.038, round: true, tol: 0.003 },
    { kind: 'laid', view: 'side', through: at([[0.966, 0.164], [0, 0.164], [-0.986, 0.164]]), rank: 1 },
    { kind: 'laid', view: 'side', through: at([[-1.73, 0.186], [-1.8, 0.2], [-2.01, 0.309]]), rank: 1 },
    { kind: 'laid', view: 'side', through: at([[1.728, 0.178], [1.85, 0.178], [2.0, 0.178]]), rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: at([[-0.87, 0.296], [-0.1, 0.29], [0.22, 0.226], [0.7, 0.216], [0.8, 0.31]]), rank: 2, tone: 'trim', filled: true },
    // door
    { kind: 'laid', view: 'side', through: at([[0.858, 0.92], [0.886, 0.82], [0.888, 0.6], [0.876, 0.42], [0.856, 0.32]]), rank: 2 },
    { kind: 'laid', view: 'side', through: at([[-0.394, 0.9], [-0.24, 0.6], [-0.08, 0.3]]), rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: at(shut([[-0.27, 0.74], [-0.17, 0.768], [-0.08, 0.742], [-0.17, 0.712]])), rank: 3, tone: 'chrome' },
    // the shoulders over the wheels
    { kind: 'laid', view: 'top', through: [[0.84, -0.86], [0.872, -1.0], [0.88, -1.2], [0.875, -1.42], [0.85, -1.66], [0.8, -1.92]], rank: 1, filled: true },
    // bonnet: a crease down the middle, and one on each side from the windscreen to the grille
    { kind: 'laid', view: 'top', through: [[0, 1.512], [0, 1.8], [0, 2.17]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.754, 1.12], [0.714, 1.35], [0.574, 1.69], [0.334, 2.03], [0.21, 2.16]], rank: 1 },
    // roof and engine cover: the fin down the middle and the two edges beside it
    { kind: 'laid', view: 'top', through: [[0, 0.42], [0, 0], [0, -0.6], [0, -1.2], [0, -1.7], [0, -2.19]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.588, 0.456], [0.554, -0.25], [0.5, -0.8], [0.485, -1.05], [0.45, -1.7], [0.426, -2.1]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0.02, -0.982], [0.3, -0.988], [0.39, -1.01], [0.396, -1.19], [0.314, -1.274], [0.02, -1.274]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0, -1.818], [0.674, -1.826], [0.734, -1.87], [0.748, -2.0]], rank: 2 },
    // nose: horseshoe, lamps, the wide lower intakes over a bright strip, the lip
    { kind: 'laid', view: 'front', through: HORSESHOE, rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: HORSESHOE.map(([x, y]): P2 => [x * 0.86, 0.42 + (y - 0.42) * 0.9]), rank: 3, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: at(shut([[0.3, 0.672], [0.544, 0.68], [0.654, 0.692], [0.914, 0.714], [0.936, 0.688], [0.932, 0.646], [0.894, 0.622], [0.6, 0.618], [0.42, 0.622]])), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: at([[0.2, 0.436], [0.5, 0.466], [0.924, 0.496]]), rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: at(shut([[0.34, 0.434], [0.684, 0.45], [0.884, 0.45], [0.916, 0.43], [0.91, 0.33], [0.6, 0.325], [0.37, 0.32], [0.33, 0.345]])), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: at([[0.2, 0.276], [0.4, 0.294], [0.7, 0.304], [0.98, 0.318]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: at([[0, 0.178], [0.55, 0.178], [0.8, 0.178], [1.0, 0.178]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: at([[0.128, 0.228], [0.28, 0.236], [0.6, 0.214], [0.9, 0.204]]), rank: 2, tone: 'trim', filled: true },
    { kind: 'free', through: [...GLASS, GLASS[0]].map(([x, y, z]): V3 => [x, y, z - 0.004]), rank: 2 },
    // tail: the frame round the dark recess, the thin lamp from side to side, plate, exhaust, diffuser
    { kind: 'laid', view: 'rear', through: at([[0, 0.872], [0.254, 0.884], [0.454, 0.896], [0.634, 0.91], [0.75, 0.916], [0.824, 0.886], [0.884, 0.816], [0.93, 0.676], [0.948, 0.536], [0.938, 0.436], [0.894, 0.396], [0.794, 0.384], [0.654, 0.406], [0.454, 0.436], [0.254, 0.45], [0, 0.452]]), rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: at([[0, 0.68], [0.214, 0.68], [0.274, 0.646], [0.344, 0.532], [0, 0.532]]), rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: at(shut([[0.012, 0.412], [0.2, 0.412], [0.23, 0.39], [0.15, 0.306], [0.045, 0.306], [0.012, 0.39]])), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: at([[0.27, 0.416], [0.454, 0.41], [0.674, 0.384], [0.774, 0.33], [0.824, 0.216]]), rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: at([[0.294, 0.386], [0.174, 0.266], [0, 0.266]]), rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: at([[0, 0.178], [0.5, 0.178], [0.83, 0.2]]), rank: 1, filled: true },
    ...[0.5, 0.64].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: at([[x, 0.38], [x, 0.2]]), rank: 3, tone: 'trim', filled: true })),
  ],
  lamps: { head: EYES, tail: [at([...[0, 0.15, 0.27, 0.36, 0.45, 0.6, 0.8].map((x): P2 => [x, 0.708]), [0.832, 0.724], ...[0.8, 0.6, 0.45, 0.36, 0.27, 0.15, 0].map((x): P2 => [x, 0.74])])], reverse: null },
};
