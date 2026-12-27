import type { HandMade, Section } from './build';
import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const ring = (x: number, y: number, rx: number, ry = rx, n = 14): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => [x + rx * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** a smooth curve through the given points, straight to the first and from the last */
const curve = (p: P2[], n = 3): P2[] => p.flatMap((b, i) => {
  const a = p[i - 1] ?? b, c = p[i + 1], d = p[i + 2] ?? c;
  if (!c) return [b];
  return Array.from({ length: n }, (_, k): P2 => {
    const t = k / n, at = (j: 0 | 1): number => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])));
    return [at(0), at(1)];
  });
});

/** the round lamp at the end of the front wing */
const HEAD: P2 = [0.552, 0.626];
const TAIL: P2[] = [[0.325, 0.592], [0.53, 0.592], [0.578, 0.572], [0.594, 0.548], [0.578, 0.524], [0.53, 0.504], [0.325, 0.504]];

/** a bumper: a blade that goes round the corner, by the line of its face (x, z) from the centre out */
function bumper(c: HandMade, face: P2[], lo: number, hi: number): void {
  const at = (y: number): V3[] => face.map(([x, z]) => [x, y, z]);
  // the blade, and the ledge on top that joins it to the body
  c.strip(at(hi), at(lo), 1, 'chrome', false);
  const back = face.map(([x, z]): V3 => [Math.max(0, x - 0.05), hi, z - Math.sign(z) * 0.09]);
  c.strip(at(hi), back, 1, 'chrome', false);
  c.line([...at(hi), ...at(lo).reverse()], 1, 'chrome');
}

/** a closed surface through rings, on this side of the car only */
function solid(c: HandMade, s: Section[], tone: 'second' | 'trim'): void {
  const n = s[0].p.length, t: V3[] = [];
  for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n);
    t.push([a, a + n, b], [b, a + n, b + n]);
  }
  const e = (s.length - 1) * n;
  for (let j = 1; j + 1 < n; j++) t.push([0, j, j + 1], [e, e + j + 1, e + j]);
  c.shell({ v: s.flatMap((q) => q.p.map(([x, y]): V3 => [x, y, q.z])), t }, tone, false);
}

function byHand(c: HandMade): void {
  bumper(c, [[0, 1.828], [0.2, 1.812], [0.4, 1.77], [0.53, 1.735], [0.62, 1.672], [0.675, 1.58], [0.708, 1.4]], 0.463, 0.514);
  bumper(c, [[0, -1.955], [0.3, -1.95], [0.5, -1.942], [0.585, -1.915], [0.635, -1.85], [0.665, -1.7], [0.7, -1.466]], 0.39, 0.442);

  // the black overriders that hang under the front bumper, by the grille
  const inner = 0.335, outer = 0.425, side: P2[] = [[1.752, 0.465], [1.805, 0.45], [1.815, 0.31], [1.79, 0.285], [1.66, 0.285]];
  c.strip(side.map(([z, y]): V3 => [inner, y, z]), side.map(([z, y]): V3 => [outer, y, z - 0.012]), 1, 'trim');
  for (const x of [inner, outer]) c.plate([...side, [1.66, 0.465] as P2].map(([z, y]): V3 => [x, y, z - (x === outer ? 0.012 : 0)]), 2, 'trim', false);

  // rims of the headlamps
  c.line(ring(...HEAD, 0.099, 0.095, 18).map(([x, y]): V3 => [x, y, 1.66]), 1, 'chrome');

  // windscreen: only its frame, one sees through it
  c.line([[0, 0.838, 0.41], [0.25, 0.834, 0.4], [0.42, 0.822, 0.36], [0.53, 0.804, 0.305], [0.592, 0.784, 0.2], [0.565, 0.92, 0.082], [0.53, 1.075, -0.045], [0.515, 1.09, -0.045], [0.4, 1.106, -0.015], [0.2, 1.119, 0.018], [0, 1.123, 0.028]], 1);
  c.line([[0, 0.858, 0.375], [0.3, 0.85, 0.355], [0.45, 0.838, 0.32], [0.545, 0.822, 0.255], [0.56, 0.835, 0.2], [0.53, 0.95, 0.09], [0.496, 1.06, -0.012], [0.4, 1.078, 0.008], [0.2, 1.093, 0.038], [0, 1.097, 0.046]], 2, 'chrome');

  // seats, with the headrests of 1970
  c.strip([[0.13, 0.42, -0.42], [0.12, 0.66, -0.53], [0.15, 0.755, -0.57], [0.21, 0.765, -0.575]], [[0.5, 0.42, -0.42], [0.51, 0.66, -0.53], [0.48, 0.755, -0.57], [0.42, 0.765, -0.575]], 2, 'trim');
  c.plate([[0.21, 0.79, -0.56], [0.42, 0.79, -0.56], [0.41, 0.905, -0.585], [0.22, 0.905, -0.585]], 2, 'trim');

  // the driver, and the wheel in front of him
  const X = 0.315;
  solid(c, Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: -0.4 + 0.13 * Math.cos(a), p: ring(0, 0, q, q, 9).slice(0, -1).map(([x, y]): P2 => [X + x * 0.11, 0.965 + y * 0.118]) };
  }), 'second');
  c.line([[X - 0.098, 0.995, -0.35], [X - 0.05, 1.0, -0.28], [X + 0.05, 1.0, -0.28], [X + 0.098, 0.995, -0.35]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[X + w, 0.46], [X + w, top - 0.1], [X + w * 0.75, top - 0.03], [X + 0.05, top], [X - 0.05, top], [X - w * 0.75, top - 0.03], [X - w, top - 0.1], [X - w, 0.46]] });
  solid(c, [chest(-0.3, 0.16, 0.79), chest(-0.4, 0.2, 0.845), chest(-0.52, 0.19, 0.84)], 'trim');
  c.line(ring(X, 0.725, 0.165, 0.158, 12).map(([x, y]): V3 => [x, y, 0.09 - (y - 0.725) * 0.3]), 2, 'trim', false);
  for (const s of [-1, 1]) c.line([[X + s * 0.19, 0.74, -0.38], [X + s * 0.2, 0.65, -0.17], [X + s * 0.145, 0.765, 0.07]], 2, 'trim', false);
}

/**
 * Triumph Spitfire from the model by Alexios Apokaukos. Its title says "MKIII",
 * but it shows the Mk IV of 1970-74 (and its description says "1972"): the
 * cut-off tail with the lamps in a dark recess, the bonnet without the seams
 * on top of the wings, black overriders under the front bumper. Photographs of
 * 1972 cars say the same, so that is the car of the specs.
 *
 * Remade by hand: bumpers, overriders, windscreen frame, seats, driver. Left
 * out: badges, number plates, wheels, inside, aerial, wipers, the single mirror
 * and the two pairs of tail pipes, that the real car had not.
 */
export const SPITFIRE: Recipe = {
  id: 'triumph-spitfire',
  credit: {
    title: 'Triumph Spitfire MKIII', author: 'Alexios Apokaukos',
    source: 'https://sketchfab.com/3d-models/triumph-spitfire-mkiii-9c5c1a73f65046459051f9d0bf1132a0',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  discard: /tire|wheel_rimrim|leather|WINDOWS|DASHBOARD|CHROME|steeringwheel|gauges|number_plate|\.01[01]_|\.010_9|gone/,
  split: [
    // the frame of the windscreen, that one sees through; axles and exhaust
    { of: /./, lo: [0, 0.8, -0.12], hi: [9, 9, 0.3], as: 'gone' },
    { of: /./, lo: [0.5, 0.772, -0.12], hi: [9, 9, 0.24], as: 'gone' },
    { of: /./, lo: [0, 0.846, -0.12], hi: [9, 9, 0.6], as: 'gone' },
    // what is left inside
    { of: /./, lo: [0, 0.4, -0.6], hi: [0.55, 0.765, 0.3], as: 'gone' },
    { of: /underbody$/, lo: [0, 0, -9], hi: [9, 0.6, 9], as: 'gone' },
    // the glass of the mirror
    { of: /underbody$/, lo: [0.6, 0, -0.3], hi: [9, 9, 0.3], as: 'gone' },
  ],
  // the floor of the cockpit, and the top of the dashboard: without it the back of the bonnet has a ragged edge
  patch: [
    { as: 'lid', corners: [[0, 0.42, 0.33], [0.66, 0.42, 0.33], [0.66, 0.42, -0.72], [0, 0.42, -0.72]] },
    { as: 'lid', corners: [[0, 0.79, 0.45], [0.6, 0.77, 0.36], [0.6, 0.755, 0.17], [0, 0.775, 0.17]] },
  ],
  widthOf: /_0\/carbody/,
  heightOf: /_0\/carbody/,
  tyres: /\/tire$/,
  shells: [],
  bodyTriangles: 385,
  tidy: 0.003,
  over: 0.01,
  plugs: [
    { view: 'front', lo: [0, 0.27], hi: [0.6, 0.48], width: 0.14 },
    { view: 'rear', lo: [0, 0.46], hi: [0.64, 0.66], width: 0.2 },
  ],
  // the wire wheels of the model, an option on the real car
  wheel: { rim: 0.63, spokes: 20, grooves: 0, wire: true },
  lines: [
    // arches and sill, one line
    { kind: 'trace', view: 'side', exact: true, through: [...curve([[1.44, 0.268], [1.404, 0.355], [1.354, 0.455], [1.274, 0.545], [1.174, 0.585], [1.074, 0.593], [0.994, 0.589], [0.894, 0.555], [0.814, 0.485], [0.724, 0.315], [0.682, 0.165]]), ...curve([[-0.722, 0.165], [-0.742, 0.355], [-0.786, 0.485], [-0.866, 0.565], [-0.986, 0.595], [-1.106, 0.595], [-1.206, 0.561], [-1.286, 0.481], [-1.356, 0.375], [-1.406, 0.295]])], rank: 1, rim: true, tol: 0.004 },
    // door; the edge of the bonnet, that opens with the wings
    { kind: 'laid', view: 'side', through: [[-0.606, 0.705], [-0.602, 0.56], [-0.6, 0.415], [-0.572, 0.345], [-0.496, 0.255], [-0.446, 0.237], [-0.1, 0.236], [0.234, 0.237], [0.314, 0.265], [0.35, 0.325], [0.356, 0.395], [0.358, 0.58], [0.358, 0.765]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.36, 0.392], [0.56, 0.392], [0.75, 0.392]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.52, 0.638], [-0.4, 0.638], [-0.39, 0.61], [-0.41, 0.588], [-0.52, 0.588]]), rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: shut([[0.466, 0.548], [0.488, 0.548], [0.488, 0.414], [0.466, 0.414]]), rank: 2, tone: 'chrome' },
    // bonnet: its back edge, and the valleys that run to the lamps
    { kind: 'laid', view: 'top', through: [[0.7, 0.361], [0.604, 0.359], [0.55, 0.37], [0.494, 0.401], [0.4, 0.425], [0.274, 0.437], [0, 0.451]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.524, 0.46], [0.504, 0.7], [0.484, 0.961], [0.47, 1.17], [0.458, 1.361], [0.45, 1.54], [0.448, 1.66]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.448, 0.72], [0.45, 0.62], [0.448, 0.54]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 0.487], [0.272, 0.476], [0.272, 0.446]], rank: 3 },
    // cockpit, and the hood folded behind it
    { kind: 'laid', view: 'top', through: [[0.602, 0.16], [0.604, -0.2], [0.604, -0.62], [0.594, -0.72], [0.562, -0.88], [0.524, -0.99], [0.434, -1.033], [0.2, -1.066], [0, -1.07]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.59, -0.66], [0.41, -0.715], [0.2, -0.73], [0, -0.725]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0, 0.176], [0.3, 0.176], [0.56, 0.176]], rank: 2, tone: 'trim' },
    // boot lid
    { kind: 'laid', view: 'top', through: [[0, -1.269], [0.56, -1.269], [0.562, -1.5], [0.553, -1.862]], rank: 1 },
    // tail: the recess of the lamps
    { kind: 'laid', view: 'rear', filled: true, through: [[0, 0.649], [0.4, 0.643], [0.55, 0.63], [0.61, 0.595], [0.636, 0.55], [0.62, 0.51], [0.57, 0.49], [0.3, 0.487], [0, 0.487]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.296], [0.3, 0.3], [0.52, 0.312]], rank: 2 },
    // nose: the grille between the overriders, the side lamps, the lower edge
    { kind: 'laid', view: 'front', filled: true, through: [[0, 0.4], [0.17, 0.4], [0.33, 0.4]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', filled: true, through: [[0, 0.345], [0.17, 0.345], [0.33, 0.345]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', filled: true, through: [[0, 0.275], [0.3, 0.277], [0.5, 0.278], [0.59, 0.278]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.44, 0.278], [1.5, 0.278], [1.56, 0.278]], rank: 1 },
    { kind: 'laid', view: 'front', filled: true, through: shut([[0.45, 0.45], [0.572, 0.45], [0.572, 0.405], [0.45, 0.405]]), rank: 2, tone: 'chrome' },
  ] satisfies LineRule[],
  extra: byHand,
  lamps: { head: [ring(...HEAD, 0.08, 0.077, 12).slice(0, -1)], tail: [TAIL], reverse: null },
};
