import { taller, type HandMade, type Section } from './build';
import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

/** a closed circle: the last point repeats the first */
export const ring = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

const AXLE = 1.143;
/**
 * The model's wheels are smaller than the real ones: over each axle its arches
 * go up with the tyres, the top of the wings less.
 */
const lifted = (y: number, z: number): number => {
  const near = Math.exp(-(((Math.abs(z) - AXLE) / 0.36) ** 4)), t = Math.min(1, Math.max(0, (y - 0.15) / 0.45));
  return y + near * (y < 0.6 ? 0.095 * t * t * (3 - 2 * t) : Math.max(0.03, 0.095 - 0.33 * (y - 0.6)));
};
const arch = (p: P2[]): P2[] => p.map(([z, y]) => [z, lifted(y, z)]);

/** a closed surface through sections all round, on this side of the car only */
export function solid(c: HandMade, s: Section[], tone: 'second' | 'trim'): void {
  const n = s[0].p.length, t: V3[] = [];
  for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n);
    t.push([a, a + n, b], [b, a + n, b + n]);
  }
  const e = (s.length - 1) * n;
  for (let j = 1; j + 1 < n; j++) t.push([0, j, j + 1], [e, e + j + 1, e + j]);
  c.shell({ v: s.flatMap((q) => q.p.map(([x, y]): V3 => [x, y, q.z])), t }, tone, false);
}

/** what the model lacks (the bonnet scoop, a driver), its thin tubes, and what is on one side of the car only */
function byHand(c: HandMade): void {
  // ---- scoop: open towards the nose, flush with the bonnet at its back
  const scoop = c.loft([
    { z: 0.93, p: [[0.185, 0.79], [0.175, 0.875], [0.15, 0.893], [0, 0.898]] },
    { z: 0.6, p: [[0.18, 0.8], [0.172, 0.878], [0.148, 0.896], [0, 0.902]] },
    { z: 0.33, p: [[0.165, 0.8], [0.16, 0.86], [0.14, 0.872], [0, 0.88]] },
  ], 'body', false, 'none');
  scoop.along(1, 2).across(0.93, 1).across(0.33, 2, 1);
  c.line([[0.185, 0.83, 0.93], [0, 0.836, 0.93]], 1);

  // ---- side pipes: the silencer, its tail, and the headers that come out of the wing
  const loop = (z: number, r: number, x = 0.795): V3[] => ring(x, 0.165, r, 6).map(([h, y]): V3 => [h, y, z]);
  const pipe = (z: number, r: number, x?: number): Section => ({ z, p: loop(z, r, x).slice(0, -1).map(([h, y]): P2 => [h, y]) });
  c.loft([pipe(0.4, 0.034), pipe(0.33, 0.052), pipe(-0.56, 0.052), pipe(-0.6, 0.036), pipe(-0.74, 0.036, 0.81)], 'chrome', true);
  c.line(loop(-0.74, 0.036, 0.81), 1, 'chrome');
  for (const [z, y] of [[0.64, 0.27], [0.54, 0.285]]) c.line([[0.72, y, z], [0.79, y - 0.02, z - 0.03], [0.815, 0.18, z - 0.13], [0.815, 0.18, 0.4]], 2, 'chrome');

  // ---- windscreen: only its frame, one sees through it
  c.line([[0, 0.852, 0.128], [0.25, 0.846, 0.126], [0.38, 0.838, 0.118], [0.483, 0.809, 0.105], [0.587, 0.744, 0.077], [0.654, 0.7, 0.056], [0.578, 1.14, -0.195], [0.555, 1.158, -0.185], [0.483, 1.174, -0.173], [0.37, 1.19, -0.16], [0.2, 1.206, -0.15], [0, 1.212, -0.145]], 1, 'chrome');
  c.line([[0.54, 1.128, -0.182], [0.37, 1.166, -0.148], [0, 1.186, -0.13]], 2, 'chrome');

  // ---- seats
  c.strip([[0.13, 0.45, -0.72], [0.13, 0.7, -0.79], [0.18, 0.775, -0.81], [0.33, 0.8, -0.82]], [[0.55, 0.45, -0.72], [0.55, 0.7, -0.79], [0.5, 0.775, -0.81], [0.34, 0.8, -0.82]], 2, 'trim');

  // ---- roll hoop, behind the driver only
  const bow = (r: number, top: number): V3[] => {
    const half = (s: number): V3[] => [[0.264 + s * r, 0.76, -0.985], [0.264 + s * r, top - r * 0.8, -1.025], [0.264 + s * r * 0.86, top - r * 0.42, -1.03], [0.264 + s * r * 0.5, top - r * 0.1, -1.035], [0.264, top, -1.04]];
    return [...half(-1), ...half(1).reverse().slice(1)];
  };
  c.line(bow(0.19, 1.2), 1, 'chrome', false).line(bow(0.15, 1.162), 2, 'chrome', false);
  c.line([[0.264, 1.18, -1.05], [0.264, 0.8, -1.4]], 1, 'chrome', false);

  // ---- driver: helmet, shoulders, and the wheel in front of him
  const X = 0.34;
  solid(c, Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: -0.56 + 0.135 * Math.cos(a), p: ring(0, 0, q, 9).slice(0, -1).map(([x, y]): P2 => [X + x * 0.112, 1 + y * 0.12]) };
  }), 'second');
  c.line([[X - 0.1, 1.03, -0.51], [X - 0.05, 1.036, -0.44], [X + 0.05, 1.036, -0.44], [X + 0.1, 1.03, -0.51]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[X + w, 0.46], [X + w, top - 0.1], [X + w * 0.75, top - 0.03], [X + 0.05, top], [X - 0.05, top], [X - w * 0.75, top - 0.03], [X - w, top - 0.1], [X - w, 0.46]] });
  solid(c, [chest(-0.46, 0.17, 0.83), chest(-0.58, 0.21, 0.885), chest(-0.7, 0.2, 0.88)], 'trim');
  c.line(ring(0.348, 0.76, 0.17, 12).map(([x, y]): V3 => [x, y, -0.05 - (y - 0.76) * 0.3]), 2, 'trim', false);
  for (const s of [-1, 1]) c.line([[X + s * 0.2, 0.78, -0.55], [X + s * 0.21, 0.68, -0.32], [X + s * 0.15, 0.8, -0.07]], 2, 'trim', false);

  // ---- overriders at the nose, the loop of tube at the tail
  c.line([[0.375, 0.24, 1.79], [0.37, 0.36, 1.815], [0.385, 0.49, 1.795], [0.402, 0.36, 1.81], [0.395, 0.24, 1.79], [0.375, 0.24, 1.79]], 1, 'chrome');
  c.line([[0, 0.4, -2.125], [0.44, 0.4, -2.115], [0.515, 0.325, -2.1], [0.44, 0.245, -2.115], [0, 0.245, -2.125]], 1, 'chrome');
  c.line([[0.365, 0.2, -2.12], [0.36, 0.32, -2.145], [0.38, 0.435, -2.12], [0.4, 0.32, -2.145], [0.395, 0.2, -2.12], [0.365, 0.2, -2.12]], 2, 'chrome');
}

/**
 * Shelby Cobra 427 of 1965, from the model by dmitry04: the competition look
 * (S/C) of side pipes, roll hoop and jacking bars for bumpers, with the scoop
 * on the bonnet that the model lacks, from photographs.
 */
export const COBRA: Recipe = {
  id: 'shelby-cobra-427',
  credit: {
    title: 'Shelby Cobra 427', author: 'dmitry04',
    source: 'https://sketchfab.com/3d-models/shelby-cobra-427-452789440b5e46c682cb827eaed538d2',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: 'quarter',
  // kept: the body and its floor, bonnet, boot lid, doors (the parts are numbered, their names are in Russian)
  discard: /^(?!([^/]*[^\d](2|3|6|7|8|22)\/|lid$))/,
  widthOf: /[^\d]2\//,
  heightOf: /003_16\//,
  tyres: /^Circle\.00[357]_/,
  // the points were read on a car 1.21 m high to the top of the windscreen: it is 1.24 (published, 48 to 49 inches)
  size: { height: 1.17 },
  after: taller(0.34, (1.24 - 0.34) / (1.212 - 0.34)),
  shape: ([x, y, z]) => {
    // the front wings come out as far as the wheels
    const wing = Math.exp(-(((z - AXLE) / 0.34) ** 4)) * Math.min(1, Math.max(0, (Math.abs(x) - 0.45) / 0.3));
    // and their crests are round and full, over the valley beside the bonnet
    const crest = 0.028 * Math.exp(-(((Math.abs(x) - 0.65) / 0.13) ** 2) - ((z - 1.1) / 0.42) ** 2) * Math.min(1, Math.max(0, (y - 0.5) / 0.12));
    return [x + Math.sign(x) * 0.03 * wing, lifted(y * 1.038, z) + crest, z];
  },
  // the floor of the cockpit; the opening behind the front wheel, with the notch of the pipes under it; the seats of the lamps
  patch: [
    { as: 'lid', corners: [[0, 0.42, 0.06], [0.66, 0.42, 0.06], [0.66, 0.42, -0.98], [0, 0.42, -0.98]] },
    { as: 'lid', corners: [[0.735, 0.136, 0.38], [0.735, 0.136, 0.68], [0.735, 0.52, 0.68], [0.735, 0.52, 0.38]] },
    { as: 'lid', corners: [[0.42, 0.24, 1.69], [0.7, 0.24, 1.69], [0.7, 0.64, 1.69], [0.42, 0.64, 1.69]] },
    { as: 'lid', corners: [[0.5, 0.34, -2.03], [0.64, 0.34, -2.03], [0.64, 0.57, -2.03], [0.5, 0.57, -2.03]] },
  ],
  plugs: [{ view: 'front', lo: [0, 0.1], hi: [0.36, 0.6], width: 0.34 }, { view: 'front', lo: [0.4, 0.2], hi: [0.5, 0.44], width: 0.1 }],
  shells: [],
  bodyTriangles: 330,
  // a star of six spokes, close to the pin-drive magnesium wheels of the time
  wheel: { rim: 0.62, spokes: 6, grooves: 0, star: true },
  lines: [
    // arches and sill, one line
    { kind: 'trace', view: 'side', snap: 0.006, through: arch([[1.544, 0.198], [1.514, 0.322], [1.45, 0.432], [1.33, 0.552], [1.15, 0.602], [0.97, 0.558], [0.83, 0.442], [0.75, 0.282], [0.734, 0.152], [-0.746, 0.132], [-0.77, 0.282], [-0.85, 0.432], [-0.96, 0.552], [-1.12, 0.61], [-1.29, 0.562], [-1.4, 0.472], [-1.5, 0.322], [-1.54, 0.152]]), rank: 1, rim: true, round: true, smooth: 60, tol: 0.009 },
    // the valleys between the wings and the bonnet, and the haunches at the back
    { kind: 'laid', view: 'top', through: [[0.386, 1.53], [0.396, 1.23], [0.436, 0.93], [0.506, 0.53], [0.596, 0.17]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.576, -0.95], [0.496, -1.17], [0.482, -1.4], [0.476, -1.57], [0.46, -1.8], [0.454, -1.91], [0.45, -1.96], [0.444, -1.995], [0.442, -2.02]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.44, 0.59], [0.438, 0.56], [0.436, 0.44], [0.436, 0.24]], rank: 2 },
    // edge of the cockpit
    { kind: 'laid', view: 'top', through: [[0, 0.045], [0.3, 0.033], [0.5, 0.012], [0.645, -0.01], [0.645, -0.4], [0.643, -0.76], [0.64, -0.87], [0.52, -0.935], [0.35, -0.96], [0, -0.962]], rank: 1 },
    // door
    { kind: 'trace', view: 'side', through: arch([[-0.76, 0.68], [-0.73, 0.502], [-0.65, 0.372], [-0.53, 0.292], [-0.39, 0.266], [-0.19, 0.262], [-0.08, 0.292], [-0.01, 0.382], [0.016, 0.502], [-0.01, 0.72]]), rank: 2 },
    // the vent behind the front wheel
    { kind: 'laid', view: 'side', through: [[0.406, 0.386], [0.426, 0.522], [0.64, 0.522], [0.615, 0.386], [0.406, 0.386]], rank: 1 },
    ...[0.485, 0.56].map((z): LineRule => ({ kind: 'laid', view: 'side', through: [[z - 0.012, 0.4], [z + 0.012, 0.508]], rank: 2, tone: 'trim' })),
    // bonnet, boot lid
    { kind: 'trace', view: 'top', through: [[0, 1.36], [0.226, 1.362], [0.296, 1.272], [0.45, 0.352], [0.386, 0.272], [0, 0.25]], rank: 2 },
    { kind: 'trace', view: 'top', through: [[0, -1.56], [0.24, -1.56], [0.33, -1.62], [0.348, -1.75], [0.345, -1.98]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0.346, 0.62], [0.316, 0.382], [0.29, 0.34], [0.246, 0.322], [0, 0.322]], rank: 2 },
    // the pair of stripes: over the nose and the bonnet (the inner edges stop at the scoop), over the tail
    { kind: 'laid', view: 'top', through: [[0.21, 1.64], [0.21, 1.4], [0.21, 0.9], [0.21, 0.5], [0.21, 0.14]], rank: 1, tone: 'second' },
    { kind: 'laid', view: 'top', through: [[0.045, 1.66], [0.045, 1.4], [0.045, 0.94]], rank: 2, tone: 'second' },
    ...[[0.21, 1], [0.045, 2]].flatMap(([x, r]): LineRule[] => [
      { kind: 'laid', view: 'top', through: [[x, -0.97], [x, -1.3], [x, -1.7], [x, -1.86], [x, -1.93], [x, -1.98], [x, -2.02]], rank: r as 1 | 2, tone: 'second' },
      { kind: 'laid', view: 'front', through: [[x, 0.68], [x, 0.59]], rank: r as 1 | 2, tone: 'second' },
      { kind: 'laid', view: 'rear', through: [[x, 0.66], [x, 0.6], [x, 0.53], [x, 0.43]], rank: r as 1 | 2, tone: 'second' },
    ]),
    // nose: the mouth, its bars, the small one below, lamps
    { kind: 'laid', view: 'front', through: [[0, 0.572], [0.13, 0.565], [0.226, 0.542], [0.285, 0.502], [0.32, 0.45], [0.328, 0.4], [0.318, 0.345], [0.285, 0.295], [0.236, 0.266], [0, 0.264]], rank: 1, filled: true },
    ...[0.46, 0.37].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.15, y], [0.3, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: [[0, 0.238], [0.18, 0.238], [0.207, 0.22], [0.212, 0.19], [0.207, 0.16], [0.18, 0.142], [0, 0.142]], rank: 1, filled: true },
    { kind: 'free', through: ring(0.57, 0.534, 0.105, 12).map(([x, y]): V3 => [x, y, 1.728]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: ring(0.596, 0.31, 0.04, 6), rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: ring(0.568, 0.408, 0.038, 8), rank: 2, tone: 'chrome' },
  ],
  extra: byHand,
  lamps: { head: [ring(0.57, 0.534, 0.082, 12).slice(0, -1)], tail: [ring(0.568, 0.502, 0.046, 10).slice(0, -1)], reverse: null },
};
