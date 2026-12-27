import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const ring = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

const FOOT = 0.33, AXLE = 1.4225;
/** a wheel arch: fuller than a half circle */
const arch = (z: number, top: number): P2[] => Array.from({ length: 25 }, (_, i) => {
  const a = (i / 24) * Math.PI, c = Math.cos(a);
  return [z + 0.395 * Math.sign(c) * Math.abs(c) ** 0.85, FOOT + (top - FOOT) * Math.sin(a) ** 0.8];
});
const FRONT = arch(AXLE, 0.73), REAR = arch(-AXLE, 0.71);
/** the arches of the model, polygons as low as the real tyre, and the ones they become: middle, edge as it is, edge as it should be */
const ARCHES: { z: number; was: P2[]; is: P2[] }[] = [
  { z: AXLE, is: FRONT, was: [[1.806, 0.33], [1.794, 0.39], [1.744, 0.5], [1.694, 0.566], [1.604, 0.616], [1.434, 0.643], [1.234, 0.626], [1.15, 0.574], [1.084, 0.43], [1.03, 0.33]] },
  { z: -AXLE, is: REAR, was: [[-1.03, 0.33], [-1.03, 0.45], [-1.012, 0.586], [-1.042, 0.64], [-1.136, 0.668], [-1.396, 0.67], [-1.576, 0.656], [-1.662, 0.626], [-1.726, 0.586], [-1.762, 0.54], [-1.826, 0.386], [-1.85, 0.33]] },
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

/** the bonnet along the car beside the tall scoop of the model: position, height */
const BONNET: P2[] = [[0.72, 0.938], [1.0, 0.935], [1.2, 0.923], [1.5, 0.905], [1.7, 0.887], [1.9, 0.859], [2.02, 0.843]];
/** the scoop open to the windscreen, a later part, taken down to the low bonnet of 1968 */
const lowBonnet = ([x, y, z]: V3): V3 => {
  const i = BONNET.findIndex((q) => q[0] >= z);
  if (Math.abs(x) > 0.42 || i < 1 || y < 0.8) return [x, y, z];
  const [[z0, y0], [z1, y1]] = [BONNET[i - 1], BONNET[i]];
  return [x, Math.min(y, y0 + ((y1 - y0) * (z - z0)) / (z1 - z0) + 0.016 * (1 - (x / 0.42) ** 4)), z];
};

/** the bright lip of the arches, a ledge of 2 cm on the model, flush with the panel round it (a little wider downwards, or its edge shows as an outline); the width stays the published one */
const flush = ([x, y, z]: V3): V3 => [Math.sign(x) * Math.min(Math.abs(x), (z > 0 ? 0.942 : 0.951) + Math.max(0, 0.76 - y) * 0.02) * 1.007, y, z];

/** the roof a little more domed: nearly flat, its far edge came and went */
const domed = ([x, y, z]: V3): V3 => [x, y > 1.27 && Math.abs(x) < 0.6 ? y + 0.027 * (1 - (x / 0.6) ** 2) : y, z];

/** what was laid along an arch put back on its curve */
const onArch = ([x, y, z]: V3): V3 => {
  if (Math.abs(x) < 0.7 || y < FOOT) return [x, y, z];
  for (const { z: c, is } of ARCHES) {
    const a = Math.atan2(y - FOOT, z - c), r = reach(is, c, a);
    if (Math.abs(Math.hypot(z - c, y - FOOT) - r) < 0.03) return [x, FOOT + r * Math.sin(a), c + r * Math.cos(a)];
  }
  return [x, y, z];
};

/** the two headlamps of each side: distance from the middle, height */
const HEAD: P2[] = [[0.77, 0.596], [0.566, 0.596]];

/**
 * Chevrolet Chevelle SS 396 of 1968, the hardtop, from the model by Libau
 * Media, made from a scan: its proportions are the published ones within 4%.
 * Its bonnet has the tall scoop of later cars: taken down, and drawn with the
 * two low bulges of 1968 (photographs), like the higher and rounder arches.
 */
export const CHEVELLE_SS: Recipe = {
  id: 'chevrolet-chevelle-ss',
  credit: {
    title: '1968 Chevrolet Chevelle SS', author: 'Libau Media',
    source: 'https://sketchfab.com/3d-models/1968-chevrolet-chevelle-ss-7558ed69102a4d59be0ab1db25fc5dd3',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // the roof rounder by 3 cm: its outline broke into dashes
  shape: crowned({ from: 1.27, side: 0.66, at: -0.48, half: 0.74 }, { up: 0.03 }, (p) => domed(flush(lowBonnet(rounded(p))))),
  after: onArch,
  // the mirror, which the car has on the driver's side alone, and the handles
  split: [
    { of: /chrome|plastoc|PAINT/, lo: [0.83, 0.92, 0.36], hi: [1.2, 1.06, 0.48], as: 'gone' },
    { of: /chrome|plastoc/, lo: [0.9, 0.78, -0.56], hi: [1.2, 0.87, -0.24], as: 'gone' },
  ],
  discard: /^(Cylinder|Text|gone)|\/(plate|Material)/,
  widthOf: /PAINT/,
  tyres: /tyre_texture/,
  shells: [],
  bodyTriangles: 330,
  tidy: 0.003,
  over: 0.01,
  fill: { side: 0.05, front: 0.12, rear: 0.1, top: 0.05 },
  // the four lamps on one flat face, flush with their frames
  patch: [{ as: 'lid', corners: [[0.45, 0.7, 2.328], [0.865, 0.7, 2.306], [0.865, 0.51, 2.29], [0.45, 0.51, 2.312]] }],
  // the hollow of the rear plate, whose edge is a line
  plugs: [{ view: 'rear', lo: [0, 0.42], hi: [0.2, 0.635], width: 0.42 }],
  wheel: { rim: 0.62, spokes: 5, grooves: 0, blades: true },
  lines: [
    // the side of the roof, from the windscreen to the end of the sail; the side windows
    { kind: 'laid', view: 'side', through: [[0.17, 1.262], [0.1, 1.288], [-0.5, 1.294], [-0.95, 1.272], [-1.14, 1.238], [-1.32, 1.175], [-1.666, 1.052]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.424, 0.954], [0.13, 1.228], [0.06, 1.242], [-0.536, 1.238], [-0.8, 1.21], [-0.976, 1.174], [-1.034, 1.14], [-1.03, 1.118], [-0.676, 0.96], [-0.496, 0.936], [0, 0.934], [0.424, 0.954]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.51, 1.238], [-0.49, 0.936]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.098, 1.234], [0.138, 0.94]], rank: 3, tone: 'glass' },
    // windscreen, rear window
    { kind: 'laid', view: 'top', through: [[0, 0.775], [0.354, 0.752], [0.694, 0.61], [0.78, 0.54], [0.63, 0.19], [0.55, 0.25], [0.424, 0.3], [0, 0.332]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.268], [0.506, 1.264], [0.626, 1.2], [0.676, 1.09], [0.646, 1.062], [0.3, 1.058], [0, 1.056]], rank: 1, tone: 'glass' },
    // arches; the bright strip along the bottom of the side, which goes up to the lamps at the front
    { kind: 'trace', view: 'side', through: FRONT, rank: 1, rim: true, snap: 0.002, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', through: REAR, rank: 1, rim: true, snap: 0.002, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[1.02, 0.43], [0, 0.436], [-1.01, 0.444]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-1.82, 0.39], [-2.4, 0.46]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[1.8, 0.385], [2.02, 0.405], [2.13, 0.54], [2.24, 0.65]], rank: 1, tone: 'chrome' },
    // shoulder: front wing, door, hip; the soft crease under it
    { kind: 'laid', view: 'top', through: [[0.8, 2.3], [0.822, 2.12], [0.82, 1.5], [0.815, 0.6]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.812, -0.72], [0.822, -1.0], [0.822, -1.3], [0.81, -1.7], [0.806, -2.0], [0.806, -2.46], [0.812, -2.58]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[2.2, 0.672], [1.6, 0.746], [1.0, 0.776], [0.48, 0.786], [-0.5, 0.782], [-1.076, 0.82], [-1.666, 0.9], [-2.426, 0.83]], rank: 3 },
    { kind: 'laid', view: 'side', through: [[1.0, 0.285], [0, 0.29], [-1.0, 0.325]], rank: 1 },
    // door
    { kind: 'laid', view: 'side', through: [[0.634, 0.92], [0.714, 0.85], [0.744, 0.77], [0.75, 0.49], [0.75, 0.33]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.5, 0.926], [-0.53, 0.8], [-0.556, 0.6], [-0.56, 0.34]], rank: 2 },
    // bonnet: its edge, the two bulges with the false intakes at their end
    { kind: 'laid', view: 'top', through: [[0, 2.24], [0.5, 2.16], [0.66, 2.09], [0.7, 1.97], [0.71, 0.66]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.14, 2.0], [0.12, 0.84], [0.4, 0.84], [0.36, 1.97]], rank: 2 },
    // nose: its edge, the band of lamps and grille
    { kind: 'laid', view: 'front', through: [[0, 0.79], [0.5, 0.8], [0.83, 0.812]], rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.694], [0.465, 0.697], [0.86, 0.7], [0.88, 0.66], [0.87, 0.53], [0.84, 0.51], [0.465, 0.51], [0, 0.505]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.465, 0.69], [0.465, 0.514]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.668, 0.69], [0.668, 0.514]], rank: 2, tone: 'chrome', filled: true },
    ...[0.65, 0.6, 0.55].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.45, y]], rank: 3, tone: 'trim', filled: true })),
    // front bumper
    { kind: 'laid', view: 'front', through: [[0, 0.48], [0.6, 0.48], [0.8, 0.478]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.335], [0.78, 0.335]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'free', through: [[0.804, 0.478, 2.386], [0.85, 0.48, 2.32], [0.887, 0.47, 2.19], [0.846, 0.345, 2.17]], rank: 1, tone: 'chrome' },
    // boot lid
    { kind: 'laid', view: 'top', through: [[0.69, -1.74], [0.56, -2.53]], rank: 2, filled: true },
    // tail: its edge, the dark band with the lamps at its ends
    { kind: 'laid', view: 'rear', through: [[0, 0.8], [0.6, 0.796], [0.93, 0.79]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.772], [0.6, 0.772]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.68], [0.6, 0.68]], rank: 1, tone: 'chrome', filled: true },
    // rear bumper
    { kind: 'laid', view: 'rear', through: [[0, 0.63], [0.6, 0.638], [0.95, 0.64]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'free', through: [[0.915, 0.64, -2.585], [0.95, 0.645, -2.51], [0.945, 0.655, -2.42], [0.865, 0.465, -2.385], [0.835, 0.447, -2.47]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.44], [0.81, 0.44]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.62], [0.18, 0.62], [0.17, 0.476], [0, 0.476]], rank: 3, tone: 'chrome', filled: true },
  ],
  lamps: {
    head: HEAD.map(([x, y]) => ring(x, y, 0.068, 20)),
    tail: [[[0.63, 0.774], [0.8, 0.774], [0.934, 0.77], [0.938, 0.68], [0.8, 0.678], [0.63, 0.678]]],
    reverse: null,
  },
};
