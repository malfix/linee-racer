import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Shelby GT500 of 1967, drawn by hand: no 3D model with a clear licence
 * exists. From its published size (186.6 x 70.9 x 51.6 in: 4.74 x 1.80 x
 * 1.31 m, wheelbase 108 in) and photographs of standing cars; the split of the
 * overhangs (0.90 m ahead, 1.10 m behind) and the single shapes are by eye.
 *
 * What makes it a 1967 Shelby: the long fibreglass nose over a wide mouth with
 * two high-beam lamps side by side in the middle, the bonnet scoop with two
 * nostrils, the scoops on the pillar (open to the back, unlike those of 1968)
 * and ahead of the rear wheel (open to the front), the ducktail across the
 * whole tail, two wide lamps under it. Ten-spoke wheels, an option of the
 * time. The two stripes along the car were fitted by the dealers. No
 * lettering, no badges, no number plate.
 *
 * x to the left, y from the ground, z forward, axles at ±1.3715.
 */
const F = 1.3715, R = -1.3715, SILL = 0.235;
export type P = [number, number];

/** a table read in between its rows, which go from the nose to the tail */
export const read = (t: number[][], z: number): number[] => {
  const i = Math.max(1, Math.min(t.length - 1, t.findIndex((r) => r[0] <= z) < 0 ? t.length - 1 : t.findIndex((r) => r[0] <= z)));
  const [a, b] = [t[i - 1], t[i]], k = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
};

/** along the car: half width at its widest, height and half width of the shoulder, height of the bonnet in the middle */
const BODY = [
  [2.1, 0.79, 0.735, 0.735, 0.765],
  [1.9, 0.846, 0.79, 0.785, 0.806],
  [1.6, 0.882, 0.832, 0.83, 0.85],
  [1.2, 0.892, 0.86, 0.85, 0.888],
  [0.8, 0.89, 0.874, 0.852, 0.914],
  [0.55, 0.888, 0.88, 0.85, 0.922],
  [0.4, 0.887, 0.878, 0.848, 0.84],
  [-0.4, 0.885, 0.876, 0.848, 0.8],
  [-0.8, 0.887, 0.9, 0.85, 0.8],
  [-1.15, 0.895, 0.936, 0.848, 0.8],
  [-1.5, 0.893, 0.94, 0.832, 0.8],
  [-1.9, 0.868, 0.908, 0.795, 0.8],
  [-2.2, 0.835, 0.914, 0.765, 0.8],
  [-2.4, 0.8, 0.975, 0.75, 0.8],
];
/** the crease along the flank */
const CREASE = 0.735;
const flankX = (z: number, y: number): number => {
  const [w, , sx] = read(BODY, z), end = w - 0.055;
  if (y < 0.5) return end + (w - end) * Math.sqrt(Math.max(0, (y - SILL) / (0.5 - SILL)));
  return y < CREASE ? w - ((y - 0.5) / (CREASE - 0.5)) * 0.012 : Math.max(sx, w - 0.012);
};

/** the wheel openings, from the front backwards, as (z, y) */
const arch = (c: number, r: number, top: number): P[] =>
  Array.from({ length: 13 }, (_, i): P => { const a = -0.2 + (i / 12) * (Math.PI + 0.4); return [c + r * Math.cos(a), i === 0 || i === 12 ? SILL : 0.325 + (Math.sin(a) > 0 ? top : r) * Math.sin(a)]; });
const FRONT = arch(F, 0.365, 0.365), REAR = arch(R, 0.355, 0.345);

/** a surface through rows of points */
export const net = (rows: V3[][]): Mesh => {
  const n = rows[0].length, t: Mesh['t'] = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) {
    const a = i * n + j;
    t.push([a, a + 1, a + n], [a + 1, a + n + 1, a + n]);
  }
  return { v: rows.flat(), t };
};
export const flipped = (m: Mesh): Mesh => ({ v: m.v, t: m.t.map(([a, b, c]) => [a, c, b]) });

/** the point of a surface under (u, v), seen along an axis: the outermost one */
export const touch = (m: Mesh, axis: 0 | 1 | 2, sign: 1 | -1, u: number, v: number): number | null => {
  const a = axis === 0 ? 2 : 0, b = axis === 1 ? 2 : 1;
  let best: number | null = null;
  for (const t of m.t) {
    const [p, q, r] = t.map((i) => m.v[i]);
    const d = (q[a] - p[a]) * (r[b] - p[b]) - (r[a] - p[a]) * (q[b] - p[b]);
    if (Math.abs(d) < 1e-9) continue;
    const k = ((u - p[a]) * (r[b] - p[b]) - (r[a] - p[a]) * (v - p[b])) / d;
    const l = ((q[a] - p[a]) * (v - p[b]) - (u - p[a]) * (q[b] - p[b])) / d;
    if (k < -1e-6 || l < -1e-6 || k + l > 1 + 1e-6) continue;
    const at = p[axis] + k * (q[axis] - p[axis]) + l * (r[axis] - p[axis]);
    if (best === null || at * sign > best * sign) best = at;
  }
  return best;
};

export const circle = (x: number, y: number, z: number, r: number, n = 14): V3[] =>
  Array.from({ length: n }, (_, i): V3 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI), z]);
/** points between the given ones, close enough to follow a surface */
export const dense = (p: P[]): P[] => p.flatMap((a, i): P[] => {
  if (!i) return [a];
  const b = p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.06));
  return Array.from({ length: n }, (_, k): P => [b[0] + ((a[0] - b[0]) * (k + 1)) / n, b[1] + ((a[1] - b[1]) * (k + 1)) / n]);
});

export function shelbyGt500(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** lay a line on a surface: from the side as (z, y), from above as (x, z) */
  const onSide = (m: Mesh, p: P[], rank: Rank, tone: Tone = 'body'): void => draw(dense(p).map(([z, y]): V3 => [(touch(m, 0, 1, z, y) ?? flankX(z, y)) + 0.004, y, z]), rank, tone);
  const onTop = (m: Mesh, p: P[], rank: Rank, tone: Tone = 'body'): void => draw(dense(p).map(([x, z]): V3 => {
    const y = touch(m, 1, 1, x, z);
    if (y === null) throw new Error(`nothing under ${x}, ${z}`);
    return [x, y + 0.004, z];
  }), rank, tone);

  // ---- the body up to the shoulder, and the bonnet
  const edge: P[] = [[2.1, 0.3], [2.0, 0.27], ...FRONT, [0.5, SILL], [-0.2, SILL], ...REAR, [-1.95, 0.27], [-2.2, 0.31], [-2.4, 0.36]];
  for (const z of [1.9, 1.6]) if (!edge.some((p) => Math.abs(p[0] - z) < 0.03)) edge.push([z, z > F + 0.36 ? 0.26 : 0.325 + Math.sqrt(Math.max(0, 0.365 ** 2 - (z - F) ** 2))]);
  // the arches come back under themselves: the flank wants its stations in order
  edge.sort((a, b) => b[0] - a[0]);
  const flank = net(edge.map(([z, y]): V3[] => {
    const [, sy, sx] = read(BODY, z), mid = Math.max(0.5, y + 0.01);
    const row: V3[] = [[sx, sy, z], [flankX(z, CREASE), Math.min(CREASE, sy - 0.02), z], [flankX(z, mid), Math.min(mid, sy - 0.03), z], [flankX(z, y), y, z]];
    // both ends lean: the nose back towards the bumper, the tail in under the ducktail
    const lean = z === 2.1 ? [0, 0.012, 0.05, 0.1] : z === -2.4 ? [0, -0.055, -0.06, -0.075] : [0, 0, 0, 0];
    return row.map((q, i): V3 => [q[0], q[1], z - lean[i]]);
  }));
  c.shell(flank, 'body');
  /** the ends of the flank, where the nose and the tail begin: a point of them at a height */
  const endAt = (row: V3[], y: number): V3 => {
    const i = Math.max(1, row.findIndex((q) => q[1] <= y)), [a, b] = [row[i - 1], row[i]], k = Math.max(0, Math.min(1, (a[1] - y) / (a[1] - b[1])));
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  };
  const prow = (y: number): V3 => endAt(flank.v.slice(0, 4), y), stern = (y: number): V3 => endAt(flank.v.slice(-4), y);
  const topAt = [2.1, 1.9, 1.6, 1.2, 0.8, 0.55, 0.4];
  const bonnet = net([
    [[0, 0.758, 2.2], [0.25, 0.757, 2.192], [0.5, 0.752, 2.17], [0.735, 0.735, 2.1]],
    ...topAt.slice(1).map((z): V3[] => { const [, sy, sx, my] = read(BODY, z); const k = Math.max(sy, my); return [[0, k, z], [0.25, k - 0.002, z], [0.56, sy + (k - sy) * 0.6, z], [sx, sy, z]]; }),
  ]);
  c.shell(bonnet, 'body');

  // ---- cabin, sail panels and deck in one surface, from the middle down to the shoulder
  const roof = net([
    [[0, 0.92, 0.66], [0.42, 0.915, 0.61], [0.665, 0.9, 0.47], [0.76, 0.88, 0.4]],
    [[0, 1.262, 0.03], [0.4, 1.25, -0.01], [0.55, 1.222, -0.09], [0.762, 0.88, 0.02]],
    [[0, 1.307, -0.38], [0.41, 1.293, -0.4], [0.562, 1.24, -0.42], [0.77, 0.882, -0.4]],
    [[0, 1.293, -0.78], [0.43, 1.276, -0.8], [0.57, 1.222, -0.8], [0.79, 0.895, -0.78]],
    [[0, 1.208, -1.12], [0.47, 1.188, -1.13], [0.6, 1.137, -1.13], [0.82, 0.926, -1.12]],
    [[0, 1.105, -1.42], [0.51, 1.087, -1.42], [0.64, 1.045, -1.42], [0.81, 0.936, -1.42]],
    [[0, 1.022, -1.66], [0.545, 1.005, -1.64], [0.665, 0.975, -1.64], [0.8, 0.932, -1.64]],
    [[0, 0.958, -1.95], [0.5, 0.95, -1.95], [0.67, 0.932, -1.95], [0.785, 0.907, -1.95]],
    [[0, 0.944, -2.2], [0.5, 0.936, -2.2], [0.68, 0.922, -2.2], [0.765, 0.91, -2.2]],
    [[0, 1.004, -2.435], [0.5, 1, -2.43], [0.7, 0.988, -2.415], [0.75, 0.975, -2.4]],
  ]);
  c.shell(roof, 'body');

  // ---- the front: a lip over a mouth, the lamps set back under the ends of the wings
  const lip: V3[] = [[0, 0.758, 2.2], [0.25, 0.757, 2.192], [0.5, 0.752, 2.17], [0.735, 0.735, 2.1], prow(0.715)];
  const face = net([lip, [[0, 0.72, 2.18], [0.25, 0.719, 2.17], [0.5, 0.714, 2.15], [0.72, 0.7, 2.095], prow(0.69)], [[0, 0.51, 2.17], [0.25, 0.51, 2.16], [0.5, 0.51, 2.13], [0.72, 0.51, 2.075], prow(0.51)], [[0, 0.4, 2.15], [0.25, 0.4, 2.145], [0.5, 0.4, 2.12], [0.7, 0.4, 2.06], prow(0.42)], [[0, 0.29, 2.09], [0.25, 0.29, 2.085], [0.5, 0.29, 2.07], [0.68, 0.3, 2.03], prow(0.3)]]);
  c.shell(flipped(face), 'body');
  const onFace = (x: number, y: number, by = 0.004): V3 => [x, y, touch(face, 2, 1, x, y)! + by];

  // ---- the tail: a panel that leans in under the ducktail
  const tail = net([
    [[0, 1.004, -2.435], [0.5, 1, -2.43], [0.7, 0.988, -2.415], [0.75, 0.975, -2.4]],
    [[0, 0.79, -2.39], [0.5, 0.79, -2.385], [0.7, 0.79, -2.37], stern(0.79)],
    [[0, 0.58, -2.385], [0.5, 0.58, -2.38], [0.7, 0.58, -2.365], stern(0.58)],
    [[0, 0.36, -2.36], [0.5, 0.36, -2.355], [0.68, 0.36, -2.34], stern(0.38)],
  ]);
  c.shell(tail, 'body');
  const onTail = ([x, y]: P): V3 => [x, y, touch(tail, 2, -1, x, y)! - 0.006];

  // ---- under the car: dark wells round the wheels, and the floor
  const IN = 0.57;
  for (const a of [FRONT, REAR]) c.shell(net(a.slice(1, 12).map(([z, y]): V3[] => [[flankX(z, y) - 0.012, y, z], [IN, y, z]])), 'trim');
  c.shell(net([2.0, -2.3].map((z): V3[] => [[IN, 0.8, z], [IN, 0.25, z], [0, 0.25, z]])), 'trim');

  // ---- bumpers: chrome bars that turn the corner
  const bumper = (plan: P[], y0: number, y1: number, s: 1 | -1): void => {
    const row = (y: number, by: number): V3[] => plan.map(([x, z], i): V3 => [i > 2 ? x - by : x, y, z - by * s]);
    const m = net([row(y1, 0.05), row(y1 - 0.02, 0), row(y0 + 0.02, 0), row(y0, 0.05)]);
    c.shell(s > 0 ? flipped(m) : m, 'chrome');
    draw([...row(y1 - 0.01, 0), row(y0 + 0.01, 0)[plan.length - 1], ...row(y0 + 0.01, 0).reverse()], 1, 'chrome');
  };
  bumper([[0, 2.27], [0.3, 2.258], [0.58, 2.215], [0.75, 2.15], [0.85, 2.04], [0.888, 1.87]], 0.43, 0.525, 1);
  bumper([[0, -2.467], [0.4, -2.457], [0.68, -2.425], [0.8, -2.37], [0.858, -2.28], [0.878, -2.08]], 0.475, 0.57, -1);

  // ---- lines of the front
  draw(lip, 1);
  draw([0.735, 0.715, 0.6, 0.52].map((y): V3 => { const q = prow(y); return [q[0] + 0.003, q[1], q[2] + 0.004]; }), 1);
  const mouth: P[] = [[0, 0.718], [0.42, 0.712], [0.53, 0.695], [0.545, 0.66], [0.47, 0.55], [0.44, 0.53], [0, 0.53]];
  draw(dense(mouth).map(([x, y]) => onFace(x, y)), 1);
  for (const y of [0.655, 0.59]) draw([onFace(0.235, y), onFace(y > 0.6 ? 0.53 : 0.49, y)], 3, 'trim');
  draw([[0, 0.375], [0.4, 0.375], [0.44, 0.3], [0, 0.295]].map(([x, y]) => onFace(x, y)), 2, 'trim');
  // the lower edge goes on round the corner to the wheel
  draw([onFace(0.44, 0.3), onFace(0.67, 0.305), prow(0.3), [flankX(1.98, 0.265) + 0.004, 0.265, 1.98], [flankX(...FRONT[0]) + 0.004, FRONT[0][1], FRONT[0][0]]], 2);
  const LAMP: P = [0.668, 0.618];
  const round = (r: number, by: number): V3[] => circle(LAMP[0], LAMP[1], 0, r, 12).map(([x, y]) => onFace(x, y, by));
  draw(round(0.1, 0.008), 2, 'chrome', true);

  // ---- bonnet: its cut, the scoop with two nostrils
  onTop(bonnet, [[0.5, 2.16], [0.6, 1.6], [0.655, 0.62]], 1);
  const S0 = 1.24, S1 = 0.72, W0 = 0.27;
  const by = (x: number, z: number, up: number): V3 => [x, touch(bonnet, 1, 1, x, z)! + up, z];
  const lipOf: V3[] = [by(0, S0, 0.05), by(0.2, S0 - 0.005, 0.05), by(W0, S0 - 0.05, 0.03)];
  c.shell(net([lipOf, [by(0, S1, 0.004), by(0.22, S1, 0.004), by(W0 + 0.03, S1, 0.002)]]), 'body');
  c.shell(net([lipOf.map(([x, , z]) => by(x, z, 0)), lipOf]), 'trim');
  draw([...lipOf, by(W0 + 0.03, S1, 0.006)], 1);
  draw([by(0, S0 + 0.02, 0.005), by(0.2, S0 + 0.015, 0.005), by(W0 + 0.02, S0 - 0.05, 0.005), lipOf[2]], 2);
  draw([by(0.028, S0 + 0.02, 0.005), by(0.028, S0, 0.05)], 2);

  // ---- glass
  draw([[0, 0.93, 0.64], [0.42, 0.925, 0.59], [0.655, 0.91, 0.455], [0.545, 1.21, -0.07], [0.4, 1.24, 0.012], [0, 1.253, 0.052]].map(([x, y, z]): V3 => [x, y + 0.003, z + 0.004]), 1, 'glass');
  const pane: P[] = [[0.31, 0.905], [-0.55, 0.905], [-0.625, 0.93], [-0.655, 0.99], [-0.6, 1.11], [-0.545, 1.17], [-0.44, 1.198], [-0.13, 1.185], [0.31, 0.905]];
  onSide(roof, pane, 1, 'glass');
  onSide(roof, [[0.09, 0.905], [0.05, 1.07]], 2, 'glass');
  onTop(roof, [[0, -0.83], [0.4, -0.85], [0.44, -0.9], [0.535, -1.55], [0.51, -1.615], [0, -1.635]], 1, 'glass');

  // ---- roof, deck and ducktail
  onSide(roof, [[-0.09, 1.216], [-0.42, 1.234], [-0.8, 1.215], [-1.13, 1.13], [-1.42, 1.04], [-1.64, 0.97]], 1);
  onTop(roof, [[0.6, -1.66], [0.655, -1.8], [0.69, -2.2]], 2);
  onTop(roof, [[0, -1.7], [0.6, -1.66]], 2);
  onTop(roof, [[0, -2.2], [0.68, -2.2]], 2);
  draw([[0, 1.006, -2.438], [0.5, 1.002, -2.433], [0.7, 0.99, -2.418], [0.752, 0.977, -2.403]], 1);

  // ---- the shoulder and the flank
  const shoulder = (from: number, to: number): V3[] => [from, ...BODY.map((r) => r[0]).filter((z) => z < from && z > to), to].map((z): V3 => { const [, sy, sx] = read(BODY, z); return [sx + 0.003, sy + 0.003, z]; });
  draw(shoulder(2.1, -2.4), 1);
  onSide(flank, [[1.98, CREASE - 0.01], [1.2, CREASE], [0.4, CREASE], [-0.62, CREASE]], 2);
  for (const a of [FRONT, REAR]) draw(a.map(([z, y]): V3 => [flankX(z, y) + 0.004, y, z]), 1);
  draw([FRONT[12], REAR[0]].map(([z, y]): V3 => [flankX(z, y) + 0.004, y, z]), 1);
  onSide(flank, [REAR[12], [-1.95, 0.27], [-2.2, 0.31]], 1);
  draw([[flankX(-2.2, 0.31) + 0.004, 0.31, -2.2], stern(0.36)], 1);
  onSide(flank, [[0.99, 0.31], [-0.99, 0.31]], 2, 'second');
  onSide(flank, [[0.46, 0.87], [0.47, 0.7], [0.42, 0.33]], 2);
  onSide(flank, [[-0.6, 0.88], [-0.62, 0.7], [-0.6, 0.45], [-0.53, 0.33]], 2);
  onSide(flank, [[-0.38, 0.79], [-0.53, 0.79]], 2, 'chrome');

  // ---- the scoop ahead of the rear wheel: open to the front, dark inside
  const out = (z: number, y: number, k: number): V3 => [flankX(z, y) + k, y, z];
  const low = { a: out(-0.68, 0.775, 0.018), b: out(-0.78, 0.44, 0.018), c: out(-0.98, 0.76, 0.002), d: out(-0.965, 0.5, 0.002) };
  c.shell(net([[low.a, low.c], [low.b, low.d]]), 'body');
  draw([low.c, low.a, low.b, low.d], 1);
  draw([out(-0.655, 0.775, 0.003), out(-0.745, 0.44, 0.003)], 2, 'trim');
  draw([low.a, out(-0.655, 0.775, 0.003)], 2);

  // ---- the scoop on the pillar: grows out of it and opens to the back
  const sail = (z: number, y: number, k: number): V3 => [touch(roof, 0, 1, z, y)! + k, y, z];
  const [t0, b0, t1, b1] = [sail(-0.72, 1.135, 0.003), sail(-0.745, 0.985, 0.003), sail(-1.0, 1.125, 0.05), sail(-0.955, 0.975, 0.045)];
  c.shell(net([[t0, t1], [b0, b1]]), 'body');
  c.shell(net([[t1, sail(-1.0, 1.125, 0)], [b1, sail(-0.955, 0.975, 0)]]), 'trim');
  c.shell(net([[sail(-1.0, 1.125, 0), t1], [t0, t0]]), 'body');
  draw([t0, t1, b1, b0, t0], 1);
  draw([t1, sail(-1.0, 1.125, 0.004), sail(-0.955, 0.975, 0.004), b1], 1);

  // ---- lines of the tail: its corners, the filler cap, what is under the bumper
  draw([0.975, 0.85, 0.735, 0.58].map((y): V3 => { const q = stern(y); return [q[0] + 0.003, q[1], q[2] - 0.004]; }), 1);
  draw(circle(0, 0.68, -2.405, 0.066, 12).filter((p) => p[0] > -1e-9).sort((a, b) => a[1] - b[1]).map(([x, y, z]): V3 => [Math.abs(x) < 1e-6 ? 0 : x, y, z]), 1, 'chrome');
  draw([...([[0, 0.362], [0.5, 0.362], [0.68, 0.365]] as P[]).map(onTail), stern(0.36)], 1);
  const pipe = (z: number): V3[] => circle(0.5, 0.285, z, 0.036, 8);
  c.shell(flipped(net([-2.2, -2.44].map((z): V3[] => { const p = pipe(z); return [...p, p[0]]; }))), 'trim');
  draw(pipe(-2.44), 1, 'chrome', true);

  // ---- the two stripes, by their edges
  for (const x of [0.045, 0.25]) {
    onTop(bonnet, [[x, 2.18], [x, S0 + 0.03]], 2, 'second');
    onTop(roof, [[x, 0.0], [x, -0.82]], 2, 'second');
    onTop(roof, [[x, -1.68], [x, -2.42]], 2, 'second');
    draw(([[x, 0.99], [x, 0.79], [x, x < 0.1 ? 0.755 : 0.775]] as P[]).map(onTail), 2, 'second');
  }

  return {
    id: 'shelby-gt500-1967',
    wheel: { rim: 0.6, spokes: 10, grooves: 2 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [round(0.084, 0.012), circle(0.112, 0.62, 2.196, 0.088)],
      tail: [([[0.115, 0.62], [0.115, 0.745], [0.135, 0.76], [0.5, 0.76], [0.67, 0.76], [0.7, 0.74], [0.712, 0.685], [0.7, 0.62], [0.67, 0.605], [0.5, 0.605], [0.135, 0.605]] as P[]).map(onTail)],
      reverse: [circle(0.64, 0.425, -2.365, 0.036, 8)],
      beam: [0.62, 2.1],
    },
  };
}
