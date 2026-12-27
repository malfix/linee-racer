import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const ring = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

const FOOT = 0.338;
/** a wheel arch: fuller than a half circle */
const arch = (z: number, top: number): P2[] => Array.from({ length: 25 }, (_, i) => {
  const a = (i / 24) * Math.PI, c = Math.cos(a);
  return [z + 0.392 * Math.sign(c) * Math.abs(c) ** 0.85, FOOT + (top - FOOT) * Math.sin(a) ** 0.8];
});
/** the arches of the model, polygons as low as the real tyre, and the ones they become: middle, edge as it is, edge as it should be */
const ARCHES: { z: number; was: P2[]; is: P2[] }[] = [
  { z: 1.46, is: arch(1.46, 0.708), was: [[1.858, 0.342], [1.842, 0.5], [1.794, 0.572], [1.702, 0.634], [1.578, 0.671], [1.46, 0.681], [1.342, 0.673], [1.218, 0.638], [1.126, 0.572], [1.078, 0.5], [1.064, 0.342]] },
  { z: -1.47, is: arch(-1.47, 0.7), was: [[-1.082, 0.342], [-1.097, 0.5], [-1.148, 0.572], [-1.23, 0.623], [-1.323, 0.65], [-1.467, 0.656], [-1.6, 0.65], [-1.704, 0.623], [-1.786, 0.572], [-1.848, 0.5], [-1.862, 0.342]] },
];
/** how far from the middle an edge is, in the direction `a` */
const reach = (edge: P2[], z: number, a: number): number => {
  const p = edge.map(([h, y]): P2 => [Math.atan2(y - FOOT, h - z), Math.hypot(h - z, y - FOOT)]);
  const i = p.findIndex((q) => q[0] >= a);
  if (i < 0) return p[p.length - 1][1];
  if (!i) return p[0][1];
  const [a0, r0] = p[i - 1], [a1, r1] = p[i];
  return r0 + ((r1 - r0) * (a - a0)) / (a1 - a0);
};
/** the arches made round, the panel round them moved less and less up to 25 cm away */
const rounded = ([x, y, z]: V3): V3 => {
  if (Math.abs(x) < 0.7 || y < FOOT) return [x, y, z];
  for (const { z: c, was, is } of ARCHES) {
    const r = Math.hypot(z - c, y - FOOT), a = Math.atan2(y - FOOT, z - c), from = reach(was, c, a);
    if (r < 0.2 || r > from + 0.25) continue;
    const by = (reach(is, c, a) - from) * Math.min(1, 1 - (r - from) / 0.25);
    return [x, y + by * Math.sin(a), z + by * Math.cos(a)];
  }
  return [x, y, z];
};

/** what was laid along an arch put back on its curve: raised off the edge of the well, the line went up and down by 2 cm */
const onArch = ([x, y, z]: V3): V3 => {
  if (Math.abs(x) < 0.7 || y < FOOT) return [x, y, z];
  for (const { z: c, is } of ARCHES) {
    const a = Math.atan2(y - FOOT, z - c), r = reach(is, c, a);
    if (Math.abs(Math.hypot(z - c, y - FOOT) - r) < 0.03) return [x, FOOT + r * Math.sin(a), c + r * Math.cos(a)];
  }
  return [x, y, z];
};

/** the two headlamps of each side, one above the other: distance from the middle, height */
const HEAD: P2[] = [[0.716, 0.796], [0.714, 0.614]];

/**
 * Pontiac GTO of 1965, the hardtop, from the model by Andrew Remeniski. The
 * model is a tenth too short for its height and width: fitted to the published
 * size its proportions are those of the photographs, but for the wheel arches,
 * which are made round. The door mirror, which the
 * car has on the driver's side alone, is left out.
 */
export const PONTIAC_GTO: Recipe = {
  id: 'pontiac-gto',
  credit: {
    title: '1965 Pontiac GTO 6.5L Muscle Car', author: 'Andrew Remeniski',
    source: 'https://sketchfab.com/3d-models/1965-pontiac-gto-65l-muscle-car-b8e67c62115d44ea922a1a2c56cee2eb',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: -37.96,
  // the roof rounder by 3 cm: its outline broke into dashes
  shape: crowned({ from: 1.27, side: 0.64, at: -0.22, half: 0.76 }, { up: 0.03 }, rounded),
  after: onArch,
  // kept: body, bumpers, lamps, grilles, glass and its frames; the rest is wheels, wipers, badges, lettering, handles, mirror, aerial and exhausts
  discard: /^(?!lid$|Object_(4|7|16|19|25|31|37|40|43|52|70|73|79|88|91|115|136|139|142|145|148|151|157|160|163|166|169|172|175|178|184|259|262)\/)/,
  widthOf: /carpaint/,
  tyres: /tires/,
  shells: [],
  bodyTriangles: 372,
  tidy: 0.003,
  over: 0.01,
  fill: { side: 0.05, front: 0.12, rear: 0.1, top: 0.05 },
  // the mouths of the grille, shut flush with their frames
  patch: [{ as: 'lid', corners: [[0.03, 0.775, 2.46], [0.6, 0.775, 2.39], [0.6, 0.578, 2.39], [0.03, 0.578, 2.455]] }],
  wheel: { rim: 0.6, spokes: 5, grooves: 0, blades: true },
  lines: [
    // the side of the roof, from the foot of the windscreen to the boot; the side windows
    { kind: 'laid', view: 'side', through: [[0.745, 0.96], [0.488, 1.286], [0.35, 1.306], [0, 1.314], [-0.685, 1.31], [-0.89, 1.278], [-1.368, 0.945]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.648, 0.948], [0.422, 1.24], [0.37, 1.262], [0, 1.278], [-0.44, 1.28], [-0.679, 1.274], [-0.957, 0.948], [-0.52, 0.948], [0.14, 0.948], [0.648, 0.948]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.436, 1.278], [-0.436, 0.95]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.389, 1.25], [0.405, 0.95]], rank: 2, tone: 'glass' },
    // windscreen, rear window
    { kind: 'laid', view: 'top', through: [[0, 0.495], [0.3, 0.498], [0.6, 0.512], [0.685, 0.695], [0.35, 0.705], [0, 0.708]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.31], [0.3, 1.302], [0.574, 1.268], [0.644, 0.976], [0.3, 0.976], [0, 0.978]], rank: 1, tone: 'glass' },
    // arches, and the bright strip of the sill between them
    { kind: 'trace', view: 'side', through: arch(1.46, 0.708), rank: 1, rim: true, snap: 0.002, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', through: arch(-1.47, 0.7), rank: 1, rim: true, snap: 0.002, round: true, tol: 0.004 },
    { kind: 'free', through: [[0.872, 0.338, 1.07], [0.878, 0.338, 0], [0.872, 0.338, -1.08]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-1.866, 0.34], [-2.28, 0.34]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[1.862, 0.34], [2.18, 0.34]], rank: 2 },
    // the shoulder from lamp to lamp, and the crease that joins the arches
    { kind: 'laid', view: 'side', through: [[2.34, 0.872], [2.0, 0.892], [1.4, 0.902], [0.76, 0.902], [-0.52, 0.898], [-1.4, 0.902], [-2.0, 0.9], [-2.46, 0.872]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.05, 0.556], [0, 0.556], [-1.08, 0.556]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-1.89, 0.556], [-2.28, 0.562]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[1.89, 0.562], [2.22, 0.556]], rank: 2 },
    // door
    { kind: 'laid', view: 'side', through: [[0.763, 0.93], [0.767, 0.6], [0.767, 0.356]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.516, 0.9], [-0.516, 0.85], [-0.516, 0.8], [-0.516, 0.75], [-0.516, 0.6], [-0.516, 0.35]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.46, 0.855], [-0.257, 0.855]], rank: 3, tone: 'chrome' },
    // bonnet: edges, ridge, the scoop
    { kind: 'laid', view: 'top', through: [[0.601, 2.35], [0.601, 1.5], [0.601, 0.76], [0.3, 0.77], [0, 0.775]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 2.46], [0, 2.0], [0, 1.61]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 1.6], [0.12, 1.575], [0.2, 1.5], [0.185, 1.45], [0.11, 1.515], [0, 1.535]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.2, 1.48], [0.15, 0.8]], rank: 3 },
    // nose: lip of the bonnet, the two mouths, the lamps one above the other
    { kind: 'laid', view: 'front', through: [[0, 0.895], [0.3, 0.885], [0.59, 0.88]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.018, 0.66], [0.04, 0.782], [0.594, 0.782], [0.594, 0.572], [0.04, 0.572], [0.018, 0.66]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.11, 0.75], [0.572, 0.75], [0.572, 0.602], [0.11, 0.602], [0.11, 0.75]], rank: 1, tone: 'chrome', filled: true },
    ...[0.7, 0.651].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0.11, y], [0.572, y]], rank: 3, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: [[0.605, 0.55], [0.602, 0.86], [0.64, 0.885], [0.74, 0.888], [0.8, 0.86], [0.825, 0.75], [0.825, 0.58], [0.79, 0.54], [0.65, 0.535], [0.605, 0.55]], rank: 1, tone: 'chrome', filled: true },
    // front bumper: blade, the slot under it, the end round the corner
    { kind: 'laid', view: 'front', through: [[0, 0.522], [0.3, 0.524], [0.62, 0.53], [0.8, 0.532], [0.86, 0.528]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.402], [0.1, 0.402], [0.125, 0.43], [0.63, 0.43], [0.66, 0.36], [0.73, 0.305]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.315], [0.64, 0.315]], rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'side', through: [[2.44, 0.53], [2.3, 0.532], [2.236, 0.524], [2.205, 0.46], [2.182, 0.335], [2.32, 0.298]], rank: 1, tone: 'chrome' },
    // boot lid
    { kind: 'laid', view: 'top', through: [[0.595, -2.36], [0.595, -1.8], [0.595, -1.41]], rank: 2, filled: true },
    // tail: its edge, the band of ribs from side to side with the lamps behind its ends, that go round the corner
    { kind: 'laid', view: 'rear', through: [[0, 0.93], [0.4, 0.918], [0.75, 0.9], [0.8, 0.896], [0.825, 0.874]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.73], [0.6, 0.728], [0.78, 0.728], [0.85, 0.728]], rank: 1, tone: 'chrome', filled: true },
    ...[0.692, 0.652, 0.612].map((y): LineRule => ({ kind: 'laid', view: 'rear', through: [[0, y], [0.52, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'free', through: [[0.858, 0.732, -2.545], [0.884, 0.728, -2.43], [0.924, 0.59, -2.43], [0.898, 0.59, -2.568], [0.858, 0.732, -2.545]], rank: 1, tone: 'chrome' },
    // rear bumper: its edge in one line round the corner, and the hollow of the plate
    { kind: 'free', through: [[0, 0.545, -2.712], [0.6, 0.545, -2.634], [0.8, 0.545, -2.656], [0.87, 0.545, -2.626], [0.922, 0.545, -2.58], [0.945, 0.545, -2.5], [0.946, 0.545, -2.29]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.33], [0.5, 0.33], [0.8, 0.33]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: [[0.19, 0.335], [0.19, 0.46], [0, 0.46]], rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'side', through: [[-2.29, 0.545], [-2.29, 0.325], [-2.5, 0.325], [-2.56, 0.335]], rank: 1, tone: 'chrome' },
  ],
  lamps: {
    head: HEAD.map(([x, y]) => ring(x, y, 0.076)),
    tail: [[[0.53, 0.708], [0.78, 0.706], [0.838, 0.706], [0.85, 0.602], [0.82, 0.602], [0.78, 0.602], [0.53, 0.594]]],
    reverse: [ring(0.684, 0.438, 0.034, 8)],
  },
};
