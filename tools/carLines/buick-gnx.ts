import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** a flat lens, with a point halfway along the long sides to keep it on the surface */
const lens = (x0: number, x1: number, y0: number, y1: number): P2[] => {
  const x = (x0 + x1) / 2;
  return [[x0, y0], [x, y0], [x1, y0], [x1, y1], [x, y1], [x0, y1]];
};

/** the spoiler on the edge of the boot lid, which the model has not: section (distance forward, height), judged on photographs */
const TOE: P2 = [-2.23, 0.968], TOP: P2 = [-2.462, 1.012], HEEL: P2 = [-2.45, 0.945];
const END = 0.79;
const at = (x: number, [z, y]: P2): V3 => [x, y, z];
const SPOILER: V3[][] = [
  [at(0, TOE), at(END, TOE), at(END, TOP), at(0, TOP)],
  [at(0, TOP), at(END, TOP), at(END, HEEL), at(0, HEEL)],
  [at(END, TOE), at(END, HEEL), at(END, TOP)],
];

/** the front bumper: a bar with an upright face, seen on photographs; in the model it is a blade that makes a beak from the side */
const BAR: [number, number][] = [[0, 2.503], [0.79, 2.413], [0.815, 2.3]];
const [LOW, HIGH] = [0.478, 0.576];
const along = (y: number, back = 0): V3[] => BAR.map(([x, z]) => [x, y, z - back]);
const strip = (a: V3[], b: V3[]): V3[][] => a.slice(1).map((p, i) => [a[i], p, b[i + 1], b[i]]);
const BUMPER: V3[][] = [...strip(along(LOW), along(HIGH)), ...[LOW, HIGH].map((y): V3[] => [...along(y), [0, y, 2.3]])];

/** walls behind the wheels: the arches are longer than the tool closes by itself, and the car would be seen through */
const WALLS: V3[][] = [[0.8, 1.86], [-1.82, -0.86]].map(([a, b]): V3[] => [[0.56, 0.29, a], [0.56, 0.29, b], [0.56, 0.8, b], [0.56, 0.8, a]]);

/** the vents behind the front wheel: corners, and the slats between the two long sides */
const VENT: P2[] = [[0.724, 0.902], [1.074, 0.896], [1.108, 0.826], [0.762, 0.826]];
const between = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * Buick GNX, 1987, from the model by snafuj: the vents in the front wings and
 * the flared arches say it is the GNX and not the plain Grand National. The
 * model has the arches 3 cm out of the doors on each side; the doors are as
 * wide as the published width of the Regal.
 */
export const GNX: Recipe = {
  id: 'buick-gnx',
  credit: {
    title: '1987 Buick Grand National Regal GNX', author: 'snafuj',
    source: 'https://sketchfab.com/3d-models/1987-buick-grand-national-regal-gnx-4572494cd9cd432e8da50efb5c7a47c9',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  size: { width: 1.862 },
  split: [{ of: /^Body$/, lo: [0.82, 0.962, 0.28], hi: [1.1, 1.12, 0.47], as: 'mirrors' },
    // the two uprights on the rear bumper, which leave a ragged surface
    { of: /^Body$/, lo: [0.375, 0.3, -2.7], hi: [0.442, 0.64, -2.49], as: 'gone' }],
  patch: [...SPOILER.map((corners) => ({ as: 'spoiler', corners })), ...BUMPER.map((corners) => ({ as: 'bumper', corners })), ...WALLS.map((corners) => ({ as: 'walls', corners }))],
  discard: /^(Wheel|Undercarriage|Fake_inside|gone)$/,
  widthOf: /^Body$/,
  widthBelow: 0.6,
  tyres: /^Wheel$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 30, weld: 0.001 }, { of: /^spoiler$/, tone: 'body', triangles: 20 }, { of: /^bumper$/, tone: 'body', triangles: 20 }],
  // the roof rounder by 3 cm: its outline broke into dashes
  shape: crowned({ from: 1.29, side: 0.71, at: -0.47, half: 0.73 }, { up: 0.03 }),
  bodyTriangles: 380,
  fill: { side: 0.05, front: 0.06, rear: 0.07, top: 0.04 },
  // the lamps are sunk between the grille and the wings: closed flush, and drawn on the lid
  plugs: [{ view: 'front', lo: [0.39, 0.645], hi: [0.82, 0.815], width: 0.22 }],
  tidy: 0.002,
  over: 0.008,
  // the 16 in mesh wheels with a bright rim
  wheel: { rim: 0.64, spokes: 10, grooves: 0, twin: true },
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^Windows$/, rank: 1, tone: 'glass', tol: 0.012 },
    { kind: 'outline', view: 'rear', of: /^Windows$/, rank: 1, tone: 'glass', tol: 0.006 },
    { kind: 'laid', view: 'side', through: shut([[-0.594, 0.964], [-0.594, 1.312], [0.086, 1.3], [0.156, 1.272], [0.626, 0.984]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.9, 0.96], [-0.862, 1.33], [-0.692, 1.334], [-0.692, 0.968]]), rank: 1, tone: 'glass' },
    // roof: its long edges, which run down to the boot
    { kind: 'laid', view: 'top', through: [[0.678, 0.14], [0.676, -0.6], [0.664, -1.15], [0.83, -1.375]], rank: 1 },
    // arches, sill
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.778, 0.322], [1.766, 0.458], [1.724, 0.558], [1.654, 0.648], [1.544, 0.714], [1.404, 0.738], [1.274, 0.724], [1.154, 0.668], [1.054, 0.578], [0.994, 0.488], [0.934, 0.348], [0.904, 0.302]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.008, through: [[-1.732, 0.408], [-1.72, 0.498], [-1.666, 0.608], [-1.566, 0.688], [-1.486, 0.722], [-1.366, 0.738], [-1.246, 0.728], [-1.136, 0.678], [-1.046, 0.608], [-0.982, 0.488], [-0.962, 0.308]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[0.904, 0.302], [0.7, 0.3], [0, 0.3], [-0.64, 0.3], [-0.962, 0.308]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.71, 0.368], [0, 0.37], [-0.64, 0.374]], rank: 2 },
    // the flares over the arches
    { kind: 'laid', view: 'side', through: [[1.844, 0.33], [1.814, 0.458], [1.764, 0.598], [1.674, 0.728], [1.574, 0.798], [1.414, 0.824], [1.254, 0.812], [1.094, 0.758], [0.994, 0.688], [0.914, 0.538], [0.84, 0.36]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-1.77, 0.408], [-1.746, 0.578], [-1.666, 0.698], [-1.486, 0.788], [-1.366, 0.804], [-1.206, 0.778], [-1.066, 0.708], [-0.976, 0.578], [-0.95, 0.408]], rank: 2 },
    // door, vents
    { kind: 'laid', view: 'side', through: [[0.7, 0.96], [0.724, 0.898], [0.764, 0.718], [0.762, 0.538], [0.738, 0.418], [0.708, 0.31]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.606, 0.962], [-0.648, 0.858], [-0.662, 0.718], [-0.654, 0.538], [-0.64, 0.31]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut(VENT), rank: 1 },
    ...[0.25, 0.5, 0.75].map((t): LineRule => ({ kind: 'laid', view: 'side', through: [between(VENT[0], VENT[1], t), between(VENT[3], VENT[2], t)], rank: 1 })),
    // the crease along the side, under the windows, to the corner of the boot
    { kind: 'laid', view: 'side', through: [[-0.606, 0.95], [-0.92, 0.94], [-1.36, 0.93], [-1.9, 0.92], [-2.35, 0.905]], rank: 1 },
    // bonnet: its edges, the two creases, the bulge with its slot
    { kind: 'laid', view: 'top', through: [[0.808, 0.7], [0.797, 1.144], [0.786, 1.644], [0.768, 2.044], [0.75, 2.17]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.62, 0.744], [0.41, 2.044], [0.384, 2.2]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.462], [0.233, 1.446], [0.267, 0.846], [0, 0.87]], rank: 1 },
    // boot lid
    { kind: 'laid', view: 'top', through: [[0.774, -1.4], [0.765, -1.9], [0.757, -2.22]], rank: 1 },
    { kind: 'free', through: [at(0, TOE), at(END, TOE)], rank: 2 },
    { kind: 'free', through: [at(0, TOP), at(END, TOP), at(END, TOE)], rank: 1 },
    { kind: 'free', through: [at(END, TOP), at(END, HEEL), at(0, HEEL)], rank: 1 },
    // nose: edge of the bonnet, grille, lamps, bumper, air dam
    { kind: 'laid', view: 'front', through: [[0, 0.866], [0.38, 0.862], [0.6, 0.85], [0.806, 0.838]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.812], [0.381, 0.81], [0.381, 0.608], [0, 0.608]], rank: 1 },
    ...[0.054, 0.108, 0.162, 0.216, 0.27, 0.324].map((x): LineRule => ({ kind: 'laid', view: 'front', filled: true, through: [[x, 0.806], [x, 0.614]], rank: 2, tone: 'trim' })),
    { kind: 'free', through: along(HIGH), rank: 1 },
    { kind: 'free', through: along(LOW), rank: 1 },
    { kind: 'laid', view: 'front', through: shut(lens(0.404, 0.75, 0.38, 0.45)), rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.292], [0.4, 0.31], [0.75, 0.35]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[2.052, 0.82], [2.086, 0.66], [2.088, 0.352]], rank: 2 },
    // the bumpers round the corners
    { kind: 'laid', view: 'side', through: [[2.09, HIGH], [2.3, HIGH]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[2.09, LOW], [2.3, LOW]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.35, 0.558], [-2.45, 0.558]], rank: 1 },
    // tail: lamps from the corner to the plate, the bumper that dips under it
    { kind: 'laid', view: 'rear', through: [[0, 0.808], [0.193, 0.808], [0.5, 0.808], [0.8, 0.808]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.32, 0.744], [0.55, 0.744], [0.825, 0.744]], rank: 2 },
    { kind: 'laid', view: 'rear', filled: true, through: [[0.83, 0.68], [0.5, 0.68], [0.193, 0.678], [0.13, 0.606], [0, 0.606]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.193, 0.808], [0.193, 0.678]], rank: 2 },
    { kind: 'laid', view: 'rear', filled: true, through: [[0.81, 0.558], [0.5, 0.558], [0.193, 0.558], [0.13, 0.506], [0, 0.506]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.306, 0.88], [-2.34, 0.66], [-2.356, 0.41]], rank: 2 },
  ],
  lamps: {
    head: [lens(0.468, 0.6, 0.668, 0.78), lens(0.624, 0.765, 0.668, 0.78)],
    tail: [lens(0.32, 0.822, 0.692, 0.796)],
    reverse: [lens(0.205, 0.306, 0.692, 0.796)],
  },
};
