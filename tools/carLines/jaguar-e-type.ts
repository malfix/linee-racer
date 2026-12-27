import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Jaguar E-Type Series 1 fixed-head coupé of 1961, drawn by hand: no 3D model
 * with a clear licence exists. From its published size (4453 x 1657 x 1220 mm,
 * wheelbase 2438, track 1270) and from photographs: the cameras of five of
 * them were worked out from the wheels, and the places of the shut lines,
 * glass, arches and bumpers were read off them, mostly off a view square to
 * the side: good to a few centimetres, the heights of the tail less sure.
 *
 * The body is one surface through cross-sections whose lower edge follows the
 * arches, which hide the top of the tyres as on the real car; the cabin and
 * the tailgate are a second one, sunk into it. Left out: badges, number
 * plate, wipers, mirrors, inside.
 *
 * x to the left, y from the ground, z forward, axles at ±1.219.
 */
type P = [number, number];
type Row = { z: number; p: P[] };

const AXLE = 1.219;

/** the row of points at any place between the given ones (front to back), along a smooth curve through them */
const between = (rows: Row[]) => (z: number): P[] => {
  const n = rows.length, i = Math.max(0, Math.min(n - 2, rows.findIndex((r) => r.z <= z) - 1));
  const at = (k: number): Row => rows[Math.max(0, Math.min(n - 1, k))];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = c.z - b.z, t = Math.max(0, Math.min(1, (z - b.z) / h));
  const mix = (f: (r: Row) => number): number => {
    const m0 = ((f(c) - f(a)) / (c.z - a.z)) * h, m1 = ((f(d) - f(b)) / (d.z - b.z)) * h;
    return f(b) + t * (m0 + t * (3 * (f(c) - f(b)) - 2 * m0 - m1 + t * (2 * (f(b) - f(c)) + m0 + m1)));
  };
  return b.p.map((_, j): P => [Math.max(0, mix((r) => r.p[j][0])), mix((r) => r.p[j][1])]);
};

/** the ends are round seen from above: how far back (or forward) a point is for being off the centre */
const bow = (z: number, x: number): number => {
  const k = z > 1.4 ? -0.4 * ((z - 1.4) / 0.65) ** 2 : z < -1.7 ? 0.3 * ((z + 1.7) / 0.69) ** 2 : 0;
  return z + k * x * x;
};

/** lower edge, middle, waist (the widest), over it, crest of the wing, valley, edge of the bulge, centre */
const row = (z: number, lower: P, waist: P, crest: P, valley: P, edge: P, top: number): Row => {
  const [w, y] = waist, r = (k: number): P => [crest[0] + (w - crest[0]) * Math.cos(k), y + (crest[1] - y) * Math.sin(k)];
  return { z, p: [lower, [w - (w - lower[0]) * 0.3, y + (lower[1] - y) * 0.55], waist, r(0.75), crest, valley, edge, [0, top]] };
};
const BODY = between([
  row(2.02, [0.3, 0.362], [0.375, 0.47], [0.3, 0.552], [0.22, 0.57], [0.11, 0.577], 0.58),
  row(1.985, [0.38, 0.337], [0.47, 0.475], [0.39, 0.575], [0.27, 0.6], [0.13, 0.613], 0.617),
  row(1.925, [0.47, 0.325], [0.575, 0.48], [0.49, 0.608], [0.33, 0.638], [0.15, 0.656], 0.66),
  row(1.85, [0.57, 0.3], [0.675, 0.5], [0.58, 0.655], [0.38, 0.684], [0.16, 0.712], 0.717),
  row(1.72, [0.67, 0.275], [0.752, 0.53], [0.635, 0.712], [0.42, 0.711], [0.17, 0.746], 0.752),
  row(1.55, [0.73, 0.255], [0.79, 0.565], [0.65, 0.765], [0.44, 0.75], [0.18, 0.793], 0.799),
  row(1.2, [0.76, 0.24], [0.81, 0.61], [0.645, 0.812], [0.46, 0.792], [0.2, 0.84], 0.846),
  row(0.8, [0.76, 0.235], [0.82, 0.64], [0.64, 0.82], [0.48, 0.806], [0.215, 0.868], 0.874),
  row(0.3, [0.755, 0.235], [0.825, 0.655], [0.65, 0.815], [0.5, 0.812], [0.235, 0.87], 0.876),
  row(-0.1, [0.755, 0.235], [0.827, 0.66], [0.67, 0.81], [0.5, 0.78], [0.2, 0.78], 0.78),
  row(-0.7, [0.755, 0.24], [0.828, 0.66], [0.69, 0.845], [0.5, 0.78], [0.2, 0.78], 0.78),
  row(-1.2, [0.76, 0.25], [0.828, 0.65], [0.69, 0.855], [0.5, 0.78], [0.2, 0.78], 0.78),
  row(-1.6, [0.735, 0.29], [0.805, 0.625], [0.65, 0.82], [0.46, 0.74], [0.2, 0.74], 0.74),
  row(-1.95, [0.64, 0.335], [0.735, 0.6], [0.58, 0.745], [0.38, 0.68], [0.18, 0.68], 0.68),
  row(-2.2, [0.51, 0.4], [0.62, 0.6], [0.49, 0.71], [0.3, 0.65], [0.15, 0.65], 0.65),
  row(-2.33, [0.4, 0.45], [0.505, 0.595], [0.415, 0.697], [0.25, 0.706], [0.12, 0.709], 0.71),
  row(-2.385, [0.33, 0.475], [0.42, 0.585], [0.365, 0.688], [0.2, 0.698], [0.1, 0.701], 0.702),
]);

/** foot (inside the body), middle of the side glass, gutter, corner of the roof, roof, centre */
const CABIN: Row[] = [
  { z: -0.22, p: [[0.645, 0.78], [0.58, 0.97], [0.5, 1.138], [0.4, 1.17], [0.24, 1.194], [0, 1.202]] },
  { z: -0.5, p: [[0.65, 0.78], [0.59, 0.975], [0.507, 1.15], [0.4, 1.188], [0.24, 1.213], [0, 1.22]] },
  { z: -0.8, p: [[0.655, 0.79], [0.595, 0.98], [0.505, 1.145], [0.395, 1.183], [0.235, 1.209], [0, 1.217]] },
  { z: -1.1, p: [[0.65, 0.81], [0.585, 0.98], [0.49, 1.108], [0.385, 1.15], [0.23, 1.18], [0, 1.19]] },
  { z: -1.4, p: [[0.63, 0.8], [0.56, 0.945], [0.465, 1.037], [0.365, 1.08], [0.22, 1.114], [0, 1.125]] },
  { z: -1.7, p: [[0.585, 0.75], [0.52, 0.865], [0.43, 0.942], [0.335, 0.985], [0.2, 1.017], [0, 1.027]] },
  { z: -2, p: [[0.5, 0.67], [0.45, 0.765], [0.375, 0.828], [0.295, 0.866], [0.175, 0.894], [0, 0.903]] },
  { z: -2.22, p: [[0.41, 0.6], [0.375, 0.68], [0.315, 0.733], [0.25, 0.764], [0.15, 0.786], [0, 0.793]] },
  { z: -2.35, p: [[0.35, 0.55], [0.32, 0.62], [0.275, 0.66], [0.215, 0.683], [0.13, 0.7], [0, 0.705]] },
];
/** the same between two neighbours, straight: what the triangles do, for the lines laid on them */
const straight = (rows: Row[]) => (z: number): P[] => {
  const i = Math.max(1, rows.findIndex((r) => r.z <= z)), [a, b] = [rows[i - 1], rows[i]], t = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z)));
  return a.p.map(([x, y], j): P => [x + (b.p[j][0] - x) * t, y + (b.p[j][1] - y) * t]);
};
const ROOF = straight(CABIN);

/** the arches from the side: a round opening whose centre is under the axle; back to front, `n` steps */
const arch = (z: number, y: number, r: number, h: number, from: number, to: number, n: number): P[] =>
  Array.from({ length: n + 1 }, (_, i): P => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [z + r * Math.cos(a), y + h * Math.sin(a)]; });
const STEPS = 10;
const FRONT = arch(AXLE + 0.012, 0.255, 0.352, 0.325, 0, 180, STEPS);
const REAR = arch(-AXLE - 0.005, 0.26, 0.405, 0.305, 0, 175, STEPS);

/** where a section, from its lower edge up to the crest, is at height y */
const across = (p: P[], y: number, last = 4): number => {
  for (let j = 0; j < last; j++) if (y <= p[j + 1][1] || j === last - 1) return p[j][0] + (p[j + 1][0] - p[j][0]) * ((y - p[j][1]) / (p[j + 1][1] - p[j][1]));
  return 0;
};
/** the height of a section at x, on the upper side */
const over = (p: P[], x: number, first: number): number => {
  for (let j = first; j + 1 < p.length; j++) if (x >= p[j + 1][0]) return p[j + 1][1] + ((p[j][1] - p[j + 1][1]) * (x - p[j + 1][0])) / (p[j][0] - p[j + 1][0] || 1);
  return p[p.length - 1][1];
};

const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** a grid of points: rows front to back, each from the outside edge up to the centre */
const grid = (rows: V3[][]): Mesh => {
  const n = rows[0].length, t: Mesh['t'] = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, c = a + n; t.push([a, c, a + 1], [a + 1, c, c + 1]); }
  return { v: rows.flat(), t };
};
/** a fan of triangles facing the way it is told */
const fan = (p: V3[], out: V3): Mesh => {
  const t: Mesh['t'] = [];
  for (let i = 2; i < p.length; i++) {
    const [a, b] = [minus(p[i - 1], p[0]), minus(p[i], p[0])];
    const k = (a[1] * b[2] - a[2] * b[1]) * out[0] + (a[2] * b[0] - a[0] * b[2]) * out[1] + (a[0] * b[1] - a[1] * b[0]) * out[2];
    t.push(k >= 0 ? [0, i - 1, i] : [0, i, i - 1]);
  }
  return { v: p, t };
};

export function jaguarEType(): CarDrawing {
  const c = new HandMade();

  // ---- the body: every row starts at the lower edge, which is the arch over a wheel
  const low = (z: number): number => {
    for (const a of [FRONT, REAR]) for (let i = 1; i < a.length; i++) if (z <= a[i - 1][0] && z >= a[i][0]) return a[i][1] + ((a[i - 1][1] - a[i][1]) * (z - a[i][0])) / (a[i - 1][0] - a[i][0]);
    return -1;
  };
  const section = (z: number, open = true): P[] => {
    const p = BODY(z), y = open ? low(z) : -1;
    if (y <= p[0][1]) return p;
    const q = p.map((v): P => [...v]);
    q[0] = [across(p, y), y];
    q[1] = [across(p, (y + p[2][1]) / 2), (y + p[2][1]) / 2];
    return q;
  };
  const place = (p: P[], z: number): V3[] => p.map(([x, y]): V3 => [x, y, bow(z, x)]);
  const zs = [2.02, 2, 1.965, 1.915, 1.86, 1.77, 1.66, ...FRONT.map((p) => p[0]), 0.55, 0.2, -0.3, ...REAR.map((p) => p[0]), -1.75, -1.9, -2.05, -2.17, -2.27, -2.34, -2.385];
  const skin = straight(zs.map((z) => ({ z, p: BODY(z) })));
  const rows = zs.map((z) => place(section(z), z));
  c.shell(grid(rows), 'body');
  const first = rows[0], last = rows[rows.length - 1];
  c.shell(fan([[0, first[0][1], 2.02], ...first], [0, 0, 1]), 'body');
  c.shell(fan([[0, last[0][1], -2.385], ...last], [0, 0, -1]), 'body');
  // underneath and the wells, dark
  const IN = 0.5, FLOOR = 0.24;
  for (const [a, mid] of [[FRONT, AXLE], [REAR, -AXLE]] as const) {
    const edge = a.map(([z]): V3 => { const q = section(z)[0]; return [q[0], q[1], z]; });
    for (let i = 1; i < edge.length; i++) {
      const [p, q] = [edge[i - 1], edge[i]];
      c.shell(fan([p, q, [IN, q[1], q[2]], [IN, p[1], p[2]]], [0, 0.3 - p[1], mid - p[2]]), 'trim');
    }
    c.shell(fan(edge.map((p): V3 => [IN, p[1], p[2]]), [1, 0, 0]), 'trim');
  }
  const sill = (z: number): V3 => { const p = BODY(z)[0]; return [p[0], p[1], bow(z, p[0])]; };
  for (const [a, b] of [[2.02, 1.85], [1.85, FRONT[0][0]], [FRONT[STEPS][0], REAR[0][0]], [REAR[STEPS][0], -2.05], [-2.05, -2.385]]) {
    const [p, q] = [sill(a), sill(b)];
    c.shell(fan([p, q, [0, q[1], b], [0, p[1], a]], [0, -1, 0]), 'trim');
  }
  for (const a of [FRONT, REAR]) c.shell(fan([[IN, FLOOR, a[0][0]], [IN, FLOOR, a[STEPS][0]], [0, FLOOR, a[STEPS][0]], [0, FLOOR, a[0][0]]], [0, -1, 0]), 'trim');

  // ---- the cabin: windscreen down to its curved foot, roof, tailgate
  const FOOT: V3[] = ([[0.62, 0.805], [0.62, 0.806], [0.62, 0.807], [0.5, 0.822], [0.27, 0.868], [0, 0.88]] as P[]).map(([x, y]): V3 => [x, y, 0.3 - x * x]);
  const cabin = [FOOT, ...CABIN.map((r) => place(r.p, r.z))];
  c.shell(grid(cabin), 'body');
  const end = cabin[cabin.length - 1];
  c.shell(fan([[0, 0.55, -2.35], ...end], [0, 0, -1]), 'body');

  // ---- places on them
  const OFF = 0.01;
  /** on the flank, from the side: z, y */
  const flank = (p: P[], out = OFF): V3[] => p.map(([z, y]): V3 => { const x = across(skin(z), y); return [x + out, y, bow(z, x)]; });
  /** on the bonnet, from above: x, z */
  const bonnet = (p: P[]): V3[] => p.map(([x, z]): V3 => [x, over(skin(z), x, 3) + OFF, bow(z, x)]);
  /** on the cabin: height for the sides, distance from the centre for roof and tailgate */
  const side = (p: P[]): V3[] => p.map(([z, y]): V3 => [across(ROOF(z), y, 2) + OFF, y, z]);
  const roof = (p: P[]): V3[] => p.map(([x, z]): V3 => [x, over(ROOF(z), x, 0) + OFF, bow(z, x)]);
  /** on an end of the body, seen from there: the first place, going towards the middle of the car, where it is as wide and as high */
  const face = (dir: 1 | -1, p: P[], out = OFF): V3[] => p.map(([x, y]): V3 => {
    let [a, b] = dir > 0 ? [2.02, 1.3] : [-2.385, -1.5];
    for (let k = 0; k < 20; k++) {
      const m = (a + b) / 2, s = skin(m), i = s.reduce((w, q, j) => (q[0] > s[w][0] ? j : w), 0);
      if (x <= across(s, y) && y <= over(s, x, i)) b = m; else a = m;
    }
    return [x, y, bow(b, x) + dir * out];
  });
  const line = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** more points along a path, for a line that has to follow the surface */
  const fine = (p: P[], n = 4): P[] => p.slice(1).flatMap((q, i) => Array.from({ length: n }, (_, k): P => [p[i][0] + ((q[0] - p[i][0]) * k) / n, p[i][1] + ((q[1] - p[i][1]) * k) / n])).concat([p[p.length - 1]]);
  const oval = (x: number, y: number, rx: number, ry: number, n: number, lean = 0): P[] =>
    Array.from({ length: n }, (_, i): P => { const a = (i / n) * 2 * Math.PI, v = ry * Math.sin(a); return [x + rx * Math.cos(a) + lean * v, y + v]; });

  const edges = (a: P[]): V3[] => a.map(([z]) => rows[zs.indexOf(z)][0]);

  // ---- lower edge, one line from nose to tail over both wheels
  line([[0, 0.362, 2.024], ...[2.02, 1.97, 1.9, 1.8, 1.68].map(sill), ...edges(FRONT), ...[0.3, -0.3].map(sill), ...edges(REAR), ...[-1.8, -1.95, -2.1, -2.2, -2.3, -2.385].map(sill), [0, 0.475, -2.389]], 1);

  // ---- glass
  const A: V3[] = [[0.624, 0.81, -0.08], [0.504, 1.138, -0.216]];
  line([...FOOT.slice(2).reverse().map((p): V3 => [p[0], p[1] + 0.006, p[2]]), A[1], ...cabin[1].slice(3).map((p): V3 => [p[0], p[1] + 0.002, p[2] + 0.004])], 1, 'glass');
  line(side(fine([[-0.155, 0.835], [-0.285, 1.11], [-0.42, 1.128], [-0.8, 1.126], [-1.05, 1.095], [-1.2, 1.045], [-1.3, 0.985], [-1.345, 0.925], [-1.33, 0.893], [-1.25, 0.88], [-0.7, 0.852], [-0.155, 0.835]], 2)), 1, 'glass');
  line(side(fine([[-0.67, 0.852], [-0.8, 1.126]], 3)), 1, 'glass');
  // the back window, wide and low, in the tailgate that opens sideways
  line(roof([[0, -1.25], [0.2, -1.265], [0.33, -1.31], [0.405, -1.4], [0.432, -1.53], [0.425, -1.67], [0.36, -1.78], [0.2, -1.82], [0, -1.83]]), 1, 'glass');
  line(roof([[0, -1.1], [0.24, -1.12], [0.385, -1.2], [0.46, -1.36], [0.488, -1.6], [0.477, -1.86], [0.425, -2.06], [0.345, -2.18], [0.2, -2.255], [0, -2.275]]), 2);

  // ---- bonnet: the bulge from the mouth to the windscreen, the front wings with it in one piece; louvres
  line(bonnet([[0.11, 1.93], [0.155, 1.8], [0.175, 1.6], [0.195, 1.3], [0.21, 0.95], [0.225, 0.6], [0.235, 0.26]]), 1);
  line([...flank(fine([[0.872, 0.4], [0.41, 0.4], [0.41, 0.755]], 5)), ...bonnet([[0.64, 0.4], [0.56, 0.32], [0.5, 0.24]])], 2);
  for (let k = 0; k < 6; k++) line(bonnet([[0.33, 0.42 + k * 0.07], [0.45, 0.42 + k * 0.07]]), 3);

  // ---- door, handle
  line([...bonnet([[0.62, 0.12], [0.7, 0.17]]), ...flank(fine([[0.2, 0.755], [0.2, 0.4], [-0.585, 0.41], [-0.62, 0.62], [-0.655, 0.84]], 5))], 2);
  line(flank([[-0.46, 0.735], [-0.6, 0.74]], 0.02), 2, 'chrome');

  // ---- mouth, with the bar across it; the lamps behind their covers
  line(face(1, [[0, 0.38], [0.13, 0.384], [0.24, 0.402], [0.318, 0.436], [0.345, 0.475], [0.318, 0.516], [0.24, 0.55], [0.13, 0.569], [0, 0.574]]), 1);
  line(face(1, [[0, 0.476], [0.335, 0.476]], 0.012), 1, 'chrome');
  line(face(1, [[0, 0.462], [0.335, 0.462]], 0.012), 2, 'chrome');
  const cover = oval(0.635, 0.597, 0.097, 0.123, 16, -0.2);
  line(face(1, cover), 1, 'chrome', true);
  line(flank([[1.6, 0.472], [1.7, 0.474], [1.71, 0.503], [1.62, 0.503]]), 2, 'trim', true);

  // ---- bumpers: two blades at each end, that stop at the overriders
  const blade = (p: P[], h: number, end: V3): void => {
    const lower = [...flank(p, 0.028), end], upper = lower.map((q): V3 => [q[0], q[1] + h, q[2]]);
    c.strip(lower, upper, 1, 'chrome');
  };
  blade([[1.58, 0.4], [1.68, 0.402], [1.78, 0.406], [1.87, 0.411], [1.93, 0.416], [1.98, 0.42]], 0.052, [0.435, 0.422, 1.965]);
  blade([[-1.34, 0.535], [-1.55, 0.53], [-1.75, 0.53], [-1.95, 0.533], [-2.1, 0.538], [-2.22, 0.543], [-2.33, 0.548]], 0.064, [0.435, 0.55, -2.345]);
  const rider = (x: number, y: number, z: number, dir: 1 | -1, h: number): void => {
    const p = oval(x, y, 0.03, h, 8).map(([u, v]): V3 => [u, v, z]);
    c.plate(p, 1, 'chrome');
    line([[x, y - h, z - dir * 0.06], [x, y - 0.06, z + dir * 0.012], [x, y + 0.05, z + dir * 0.014], [x, y + h, z - dir * 0.06]], 1, 'chrome');
  };
  rider(0.42, 0.455, 1.985, 1, 0.095);
  rider(0.42, 0.585, -2.375, -1, 0.105);

  // ---- tail: slim lamps over the blades, the hollow of the number plate, the two exhausts side by side
  const slim: P[] = [[0.4, 0.613], [0.385, 0.643], [0.4, 0.668], [0.5, 0.672], [0.6, 0.66], [0.655, 0.642], [0.63, 0.617]];
  // (the lamp draws its own edge, in red: a line of the car on it took the red away)
  line([[0, 0.62, -2.392], [0.35, 0.62, -2.362], [0.36, 0.49, -2.352], [0, 0.49, -2.392]], 2);
  line(oval(0.05, 0.335, 0.032, 0.032, 8).map(([x, y]): V3 => [x, y, -2.33]), 1, 'chrome', true);
  line([[0.082, 0.335, -2.33], [0.082, 0.31, -1.95]], 2, 'chrome');

  return {
    id: 'jaguar-e-type',
    wheel: { rim: 0.62, spokes: 20, grooves: 0, wire: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [face(1, oval(0.638, 0.587, 0.068, 0.08, 10), 0.002)],
      tail: [face(-1, slim, 0.024)],
      reverse: [], beam: [0.59, 1.8],
    },
  };
}
