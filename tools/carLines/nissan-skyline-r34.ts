import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** the round lamps of each side of the tail, the large one outside: distance from the middle, height, radius */
const LAMPS = [[0.462, 0.829, 0.08], [0.658, 0.848, 0.097]];
/** the two headlamps behind the glass of each side */
const HEAD = [[0.49, 0.63, 0.036], [0.625, 0.644, 0.046]];
/** the end plate of the wing (z, y), and how far out it is */
const PLATE: P2[] = [[-2.182, 1.168], [-2.156, 1.192], [-1.94, 1.164], [-1.908, 1.136], [-1.936, 1.1], [-2.14, 1.1]], TIP = 0.706;
/** the mirrors of the model stick out too far */
const MIRROR = (x: number): number => (x > 0.85 ? 0.85 + (x - 0.85) * 0.72 : x);

/** Nissan Skyline GT-R R34 (BNR34), from the model by Blue3D */
export const R34: Recipe = {
  id: 'nissan-skyline-r34',
  credit: {
    title: 'Nissan Skyline R34 GTR', author: 'Blue3D',
    source: 'https://sketchfab.com/3d-models/nissan-skyline-r34-gtr-6835b16977154068a5adb5445cd74ce6',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // interior, wheels, badges, plates, wipers, handles, exhaust and the mesh of the grille
  discard: /^(logos|base|wipers|license|door handles|exhaust|grill|Circle)/,
  widthOf: /^(body|rear bumper|front bumper)_?\d*\//,
  tyres: /\/tires$/,
  shape: ([x, y, z]) => (y > 0.9 && y < 1.06 && z > 0.3 && z < 0.7 ? [Math.sign(x) * MIRROR(Math.abs(x)), y, z] : [x, y, z]),
  shells: [{ of: /^wing/, tone: 'body', triangles: 36 }, { of: /^side mirrors/, tone: 'body', triangles: 24 }],
  bodyTriangles: 290,
  fill: { side: 0.05, front: 0.09, rear: 0.12, top: 0.06 },
  // the grille, the mouth and the ducts of the front bumper; the lamps and what is open under the rear one
  plugs: [
    { view: 'front', lo: [0, 0.1], hi: [0.78, 0.67], width: 0.26 },
    { view: 'side', lo: [1.7, 0.1], hi: [2.3, 0.4], width: 0.16 },
    { view: 'rear', lo: [0, 0.1], hi: [0.8, 0.96], width: 0.26 },
  ],
  wheel: { rim: 0.72, spokes: 6, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.82], [0.2, 0.806], [0.4, 0.77], [0.56, 0.715], [0.676, 0.674], [0.6, 0.46], [0.496, 0.156], [0.25, 0.206], [0, 0.224]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.498, 0.948], [-0.412, 1.286], [-0.136, 1.28], [-0.016, 1.266], [0.084, 1.228], [0.394, 1.062], [0.67, 0.946]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-1.012, 1.0], [-0.976, 0.976], [-0.58, 0.948], [-0.49, 1.29], [-0.626, 1.288], [-0.672, 1.276]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -0.944], [0.47, -0.944], [0.505, -0.97], [0.558, -1.076], [0.632, -1.316], [0.648, -1.436], [0.628, -1.506], [0.512, -1.616], [0.332, -1.666], [0, -1.684]], rank: 1, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.742, 0.24], [1.688, 0.432], [1.634, 0.542], [1.544, 0.636], [1.444, 0.684], [1.344, 0.7], [1.224, 0.686], [1.124, 0.628], [1.044, 0.532], [0.974, 0.372], [0.944, 0.18], [-0.966, 0.188], [-0.97, 0.312], [-1.0, 0.492], [-1.046, 0.572], [-1.136, 0.652], [-1.236, 0.688], [-1.332, 0.696], [-1.456, 0.672], [-1.556, 0.612], [-1.656, 0.512], [-1.696, 0.392], [-1.712, 0.216]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the haunch over the rear wheel, which starts at the door
    { kind: 'laid', view: 'side', through: [[-1.72, 0.806], [-1.5, 0.814], [-1.25, 0.808], [-1.0, 0.782], [-0.78, 0.742], [-0.61, 0.69]], rank: 2, filled: true },
    // door
    { kind: 'laid', view: 'side', through: [[0.67, 0.916], [0.72, 0.84], [0.75, 0.712], [0.75, 0.512], [0.724, 0.372], [0.644, 0.296], [0.504, 0.284], [-0.416, 0.296], [-0.506, 0.392], [-0.576, 0.532], [-0.612, 0.692], [-0.604, 0.832], [-0.58, 0.928]], rank: 2, filled: true },
    // bonnet: its edges and the two creases of the bulge
    { kind: 'laid', view: 'top', through: [[0, 2.19], [0.272, 2.184], [0.364, 2.156], [0.692, 1.934], [0.716, 1.7], [0.72, 1.12], [0.712, 0.744], [0.592, 0.844], [0.352, 0.914], [0, 0.944]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.36, 2.1], [0.47, 1.5], [0.61, 0.87]], rank: 2 },
    // nose: glass of the headlamps, grille, mouth, ducts, indicators, spoiler
    { kind: 'laid', view: 'front', through: shut<P2>([[0.384, 0.586], [0.39, 0.67], [0.502, 0.688], [0.7, 0.728], [0.756, 0.706], [0.782, 0.662], [0.776, 0.586]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.652], [0.326, 0.652], [0.33, 0.562], [0.32, 0.552], [0, 0.552]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.462], [0.318, 0.462], [0.328, 0.45], [0.328, 0.27], [0.318, 0.258], [0, 0.258]], rank: 1, filled: true },
    ...[0.325, 0.393].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.322, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: shut<P2>([[0.372, 0.28], [0.362, 0.31], [0.4, 0.366], [0.682, 0.374], [0.722, 0.292], [0.7, 0.276]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut<P2>([[0.572, 0.49], [0.684, 0.49], [0.684, 0.416], [0.572, 0.416]]), rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.226], [0.4, 0.226], [0.72, 0.226], [0.83, 0.226]], rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.126], [0.33, 0.126], [0.55, 0.126], [0.73, 0.126], [0.83, 0.126]], rank: 1, filled: true },
    // the spoiler goes back to the wheel
    { kind: 'laid', view: 'side', through: [[1.83, 0.126], [1.746, 0.128], [1.74, 0.24]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[2.18, 0.58], [1.9, 0.58], [1.61, 0.58]], rank: 2 },
    // tail: edge of the boot, lid, lamps, bumper, plate
    { kind: 'laid', view: 'rear', through: [[0, 0.994], [0.3, 0.994], [0.53, 0.99], [0.66, 0.98]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.53, 0.985], [0.378, 0.912], [0.358, 0.712]], rank: 2, filled: true },
    ...LAMPS.map(([x, y, r]): LineRule => ({ kind: 'laid', view: 'rear', through: shut(round(x, y, r, 14)), rank: 1, filled: true })),
    { kind: 'laid', view: 'rear', through: [[0, 0.706], [0.4, 0.706], [0.7, 0.706], [0.8, 0.706]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-2.18, 0.706], [-2.046, 0.706], [-2.044, 0.602], [-1.86, 0.57], [-1.66, 0.516]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.592], [0.35, 0.592], [0.356, 0.5], [0.2, 0.5], [0.196, 0.39]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.31], [0.4, 0.31], [0.62, 0.31], [0.7, 0.27], [0.8, 0.29]], rank: 1, filled: true },
    // the wing: end plates, the rear edge of the blade, struts
    { kind: 'free', through: shut(PLATE).map(([z, y]): V3 => [TIP, y, z]), rank: 1 },
    { kind: 'free', through: [[0, 1.14, -2.176], [TIP, 1.14, -2.176]], rank: 1 },
    { kind: 'free', through: [[0.475, 1.1, -2.1], [0.475, 1.01, -2.1], [0.475, 1.015, -1.905], [0.475, 1.1, -1.96]], rank: 1 },
    // the glass of the mirror
    { kind: 'free', through: shut<P2>([[0.8, 0.934], [1.0, 0.93], [1.012, 0.96], [1.004, 1.03], [0.86, 1.036], [0.82, 1.02]]).map(([x, y]): V3 => [MIRROR(x), y, 0.426 - (x - 0.8) * 0.25]), rank: 2 },
  ],
  lamps: { head: HEAD.map(([x, y, r]) => round(x, y, r, 8)), tail: LAMPS.map(([x, y, r]) => round(x, y, r * 0.55, 10)), reverse: null },
};
