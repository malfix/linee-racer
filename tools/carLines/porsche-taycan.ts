import type { HandMade } from './build';
import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];
/** an arch from front to rear, as many corners as make it round: the ones of the model are polygons of nine */
const arch = (z: number, r: number, from: number, to: number, n = 20): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [z + r * Math.cos(a), 0.352 + r * Math.sin(a)]; });

/** the four lights of each headlamp, as seen from the front: the sign of the car by day and by night */
const FOUR: P2[][] = [
  [[0.655, 0.726], [0.7, 0.738], [0.7, 0.716], [0.655, 0.704]],
  [[0.775, 0.744], [0.83, 0.74], [0.83, 0.718], [0.775, 0.722]],
  [[0.64, 0.675], [0.69, 0.677], [0.69, 0.657], [0.64, 0.655]],
  [[0.77, 0.68], [0.825, 0.682], [0.82, 0.66], [0.77, 0.658]],
];
/** the light bar of the tail: a thin line from side to side, that opens out at the ends */
const BAR_X = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.64, 0.68, 0.72, 0.82];
const BAR: P2[] = [
  ...BAR_X.map((x, i): P2 => [x, [0.849, 0.849, 0.849, 0.848, 0.847, 0.847, 0.847, 0.849, 0.851, 0.853, 0.856][i]]),
  ...BAR_X.map((x, i): P2 => [x, [0.841, 0.841, 0.841, 0.84, 0.838, 0.836, 0.833, 0.83, 0.827, 0.824, 0.822][i]]).reverse(),
];

/** a door mirror, which the model has not: its front face, its glass, and the arm to the door (published width with the mirrors 2144 mm) */
const FACE: V3[] = [[0.9, 0.985, 0.6], [1.02, 0.995, 0.565], [1.045, 1.045, 0.56], [1.0, 1.085, 0.565], [0.9, 1.075, 0.595]];
const GLASS: V3[] = [[0.875, 0.965, 0.5], [1.045, 0.985, 0.46], [1.07, 1.045, 0.455], [1.03, 1.1, 0.46], [0.88, 1.095, 0.495]];
function mirrors(c: HandMade): void {
  const n = FACE.length, side = FACE.flatMap((_, i): V3[] => [[i, (i + 1) % n, i + n], [(i + 1) % n, ((i + 1) % n) + n, i + n]]);
  c.shell({ v: [...FACE, ...GLASS], t: [...side, [0, 2, 1], [0, 3, 2], [0, 4, 3], [n, n + 1, n + 2], [n, n + 2, n + 3], [n, n + 3, n + 4]] }, 'body');
  c.line([...GLASS, GLASS[0]], 1);
  c.line([GLASS[1], ...FACE.slice(1), FACE[0], FACE[1]], 2);
  c.line([FACE[3], GLASS[3]], 2);
  c.line([[0.9, 0.97, 0.53], [0.835, 0.945, 0.56]], 2, 'trim');
}

/**
 * Porsche Taycan Turbo S (2019), from the model by Legendeniuss: a saloon of
 * the first series. The mirrors, the mouth of the Turbo S and what is in the
 * headlamps are drawn after photographs: the model has not got them.
 */
export const TAYCAN: Recipe = {
  id: 'porsche-taycan',
  credit: {
    title: 'Porsche Taycan (Low Poly)', author: 'Legendeniuss',
    source: 'https://sketchfab.com/3d-models/porsche-taycan-low-poly-ed49f9c9d9114debb30c302161c85dd2',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: true,
  discard: /^Circle/,
  widthOf: /^Plane\.005/,
  widthBelow: 0.55,
  tyres: /Material\.006$/,
  shells: [],
  bodyTriangles: 305,
  // the roof is almost flat, and seen from behind its outline broke: domed by 3 cm in the middle
  // the underside steps up by 3.4 cm from half way along the rear door: level, or the sill was drawn twice there
  // the roof rounder by 1 cm: its outline broke into dashes
  shape: crowned({ from: 1.31, side: 0.6, at: -0.45, half: 0.52 }, { down: 0.01 }, ([x, y, z]) => [x, y - (y < 0.215 && z < -0.47 && z > -1.05 ? 0.034 : 0) + 0.03 * Math.max(0, Math.min(1, (y - 1.3) / 0.05)) * Math.max(0, 1 - (x / 0.62) ** 2) * Math.max(0, 1 - ((z + 0.4) / 0.8) ** 4), z]),
  fill: { side: 0.06, front: 0.09, rear: 0.09, top: 0.05 },
  over: 0.01,
  tidy: 0.003,
  wheel: { rim: 0.76, spokes: 5, grooves: 0, star: true, blades: true },
  lines: [
    // glass: windscreen, all the side windows in one frame, rear window; the glass of the roof between them
    { kind: 'laid', view: 'top', through: [[0, 1.14], [0.236, 1.12], [0.48, 1.054], [0.64, 0.97], [0.735, 0.88], [0.762, 0.82], [0.7, 0.58], [0.616, 0.29], [0.45, 0.32], [0.276, 0.346], [0, 0.368]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: shut([[0.67, 0.935], [0.45, 1.04], [0.23, 1.15], [0.1, 1.205], [-0.02, 1.24], [-0.17, 1.257], [-0.34, 1.264], [-0.5, 1.26], [-0.64, 1.246], [-0.79, 1.217], [-0.94, 1.178], [-1.1, 1.128], [-1.23, 1.08], [-1.31, 1.045], [-1.24, 1.03], [-1.05, 1.01], [-0.7, 0.992], [-0.38, 0.98], [0, 0.965], [0.3, 0.953]]), rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[-0.34, 1.264], [-0.225, 0.974]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[-0.43, 1.262], [-0.37, 0.98]], rank: 2, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[-1.02, 1.153], [-1.06, 1.01]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'top', through: [[0, -1.278], [0.246, -1.274], [0.5, -1.262], [0.52, -1.29], [0.5, -1.55], [0.482, -1.77], [0.356, -1.832], [0.196, -1.872], [0, -1.885]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'top', through: [[0.616, 0.29], [0.59, 0], [0.582, -0.35], [0.572, -0.75], [0.55, -1.1], [0.52, -1.29]], rank: 1, filled: true },
    // arches, and the sill between them
    { kind: 'trace', view: 'side', snap: 0, through: [[1.86, 0.2], ...arch(1.45, 0.402, 0, 180), [1.046, 0.17]], rank: 1, rim: true, round: true, tol: 0.003 },
    { kind: 'trace', view: 'side', snap: 0, through: [[-1.036, 0.182], ...arch(-1.45, 0.414, 0, 180), [-1.87, 0.295]], rank: 1, rim: true, round: true, tol: 0.003 },
    { kind: 'free', through: [[0.962, 0.182, 1.046], [0.955, 0.178, 0.8], [0.952, 0.182, 0], [0.955, 0.176, -0.8], [0.962, 0.182, -1.036]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.03, 0.27], [0, 0.275], [-1.02, 0.285]], rank: 2, tone: 'trim' },
    // doors, flush handles, the blade behind the front wheel
    { kind: 'laid', view: 'side', through: [[0.83, 0.92], [0.9, 0.7], [0.91, 0.5], [0.87, 0.28]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.225, 0.965], [-0.25, 0.6], [-0.22, 0.28]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-1.13, 0.985], [-1.14, 0.88], [-1.09, 0.72], [-1.035, 0.6]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[0.02, 0.872], [-0.17, 0.878], [-0.17, 0.85], [0.02, 0.844]]), rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.83, 0.89], [-1.01, 0.896], [-1.01, 0.868], [-0.83, 0.862]]), rank: 2 },
    { kind: 'laid', view: 'side', through: [[1.12, 0.84], [1.0, 0.838], [0.86, 0.818]], rank: 1, tone: 'trim' },
    // the haunch, from the shut of the rear door to the lamp
    { kind: 'laid', view: 'side', through: [[-1.133, 0.924], [-1.35, 0.92], [-1.55, 0.905], [-1.75, 0.89], [-1.92, 0.885]], rank: 2 },
    // bonnet: the two creases inside the high wings, its front edge
    { kind: 'laid', view: 'top', through: [[0.72, 1.15], [0.685, 1.35], [0.646, 1.57], [0.58, 1.84], [0.51, 2.12], [0.47, 2.24]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0.506, 2.21], [0.4, 2.29], [0.25, 2.33], [0, 2.35]], rank: 1, filled: true },
    // headlamp with its four lights, and the black slot that runs down from it
    { kind: 'laid', view: 'front', through: shut([[0.506, 0.64], [0.59, 0.7], [0.665, 0.755], [0.74, 0.772], [0.81, 0.773], [0.86, 0.75], [0.872, 0.71], [0.85, 0.655], [0.8, 0.64], [0.65, 0.638]]), rank: 1, tone: 'glass', filled: true },
    ...FOUR.map((q): LineRule => ({ kind: 'laid', view: 'front', through: shut(q), rank: 3, tone: 'chrome', filled: true })),
    { kind: 'laid', view: 'front', through: [[0.872, 0.71], [0.876, 0.62], [0.87, 0.52], [0.84, 0.38], [0.805, 0.4], [0.818, 0.5], [0.818, 0.6], [0.79, 0.64]], rank: 1, filled: true },
    // mouth of the Turbo S: wide and low, a blade each side between the middle and the outer intakes; the lip under it
    { kind: 'laid', view: 'front', through: [[0, 0.41], [0.3, 0.408], [0.5, 0.398], [0.62, 0.38], [0.69, 0.33], [0.735, 0.245]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.735, 0.245], [0.5, 0.235], [0, 0.235]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.38, 0.404], [0.31, 0.33], [0.24, 0.235]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.32, 0.34], [0.5, 0.335], [0.68, 0.335]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.2], [0.35, 0.2], [0.6, 0.2], [0.78, 0.2], [0.9, 0.2]], rank: 1, filled: true },
    // tail: lip of the lid, the light bar, the lid, the black lower part with its grille
    { kind: 'laid', view: 'rear', through: [[0, 0.944], [0.3, 0.94], [0.5, 0.932], [0.62, 0.92]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.886], [0.3, 0.885], [0.6, 0.878], [0.81, 0.868], [0.86, 0.85], [0.81, 0.808], [0.6, 0.79], [0.3, 0.796], [0, 0.798]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'rear', through: [[0.61, 0.79], [0.595, 0.7], [0.5, 0.635], [0.37, 0.618], [0, 0.618]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.56], [0.3, 0.558], [0.5, 0.55], [0.6, 0.52], [0.7, 0.4], [0.78, 0.36], [0.92, 0.35]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.52], [0.46, 0.515], [0.56, 0.49], [0.665, 0.37], [0.4, 0.365], [0, 0.365]], rank: 1, tone: 'trim', filled: true },
    ...[0.47, 0.42].map((y): LineRule => ({ kind: 'laid', view: 'rear', through: [[0, y], [0.3, y], [0.575 + (0.47 - y), y]], rank: 3, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'rear', through: [[0, 0.316], [0.4, 0.316], [0.66, 0.316], [0.86, 0.306]], rank: 1, filled: true },
  ],
  extra: mirrors,
  lamps: { head: FOUR, tail: [BAR], reverse: null },
};
