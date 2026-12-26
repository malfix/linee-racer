import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import { Panels } from './land-rover-defender-90';
import type { V3 } from './views';

/**
 * Audi Sport quattro S1 E2 (1985), drawn by hand, without any 3D model.
 * Published: 4.240 x 1.860 x 1.344 m, wheelbase 2.224 m. The rest was read on
 * photographs of three cars: a side view scaled on the wheelbase (corrected
 * for perspective), a front view and four of the tail; places are good to
 * about 3 cm, the section of the wing to about 5.
 *
 * The clean car, without what was bolted on for some rallies (round lamps,
 * mudflaps), and without livery, numbers, badges and plates. The slats that
 * the bonnet has on one side only are left out (the format is symmetrical).
 *
 * x to the left, y from the ground, z forward, axles at ±1.112.
 */
type P = [number, number];

const LEFT: V3 = [1, 0, 0], RIGHT: V3 = [-1, 0, 0], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const between = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** straight between the points of a table, sorted by its first column */
const read = (t: P[], v: number): number => {
  if (v <= t[0][0]) return t[0][1];
  const i = t.findIndex((p) => p[0] >= v);
  if (i < 0) return t[t.length - 1][1];
  const [a, x] = t[i - 1], [b, y] = t[i];
  return b - a < 1e-9 ? y : mix(x, y, (v - a) / (b - a));
};
/** a point of a surface given by rows from the bottom up, at a distance from the middle and a height */
const onRows = (rows: V3[][], x: number, y: number, out: number): V3 => {
  const i = Math.max(1, rows.findIndex((r) => r[0][1] >= y - 1e-9)), a = rows[i - 1], b = rows[i];
  const z = (r: V3[]): number => read(r.map((p): P => [p[0], p[2]]), x);
  return [x, y, mix(z(a), z(b), (y - a[0][1]) / (b[0][1] - a[0][1])) + out];
};

const AXLE = 1.112, HUB = 0.31, FLARE = 0.925;
/** the opening round a tyre of 0.31 m, from its rear end to its front one, each at its own height */
const N = 18;
const arch = (z: number, r: number, rear: number, front: number): P[] => {
  const from = Math.PI - Math.asin((rear - HUB) / r), to = Math.asin((front - HUB) / r);
  return Array.from({ length: N + 1 }, (_, i): P => { const t = mix(from, to, i / N); return [z + r * Math.cos(t), HUB + r * Math.sin(t)]; });
};
const REAR = arch(-AXLE, 0.35, 0.285, 0.275), FRONT = arch(AXLE + 0.01, 0.355, 0.24, 0.165);

/** the edge of the front flare: up behind the wheel, over it, and all the way down to the tip of the spoiler */
const EDGE: P[] = [[0.625, 0.24], [0.64, 0.45], [0.675, 0.62], [0.74, 0.705], [0.86, 0.742], [1.1, 0.745], [1.25, 0.722], [1.38, 0.675], [1.62, 0.535], [1.85, 0.375], [2.06, 0.215]];
const flareX = (z: number): number => read([[0.625, 0.8], [0.72, FLARE], [2.06, 0.915]], z);
/** the crease of the rear flare, tail to vent */
const CREASE: V3[] = [[0.9, 0.775, -1.885], [FLARE, 0.765, -1.6], [FLARE, 0.755, -1.1], [FLARE, 0.745, -0.7]];
const rearX = (z: number): number => read([[-1.885, 0.9], [-1.6, FLARE], [0, FLARE]], z);

/** bonnet: heights in the middle, at the shut line and at the edge of the wing */
const HOOD_Z = [0.58, 0.8, 1.1, 1.45, 1.8];
const hood = (z: number): V3[] => {
  const k = (z - 0.58) / 1.22, y = 0.945 - 0.13 * k - 0.04 * k * k, back = k === 0;
  return [[0, y + 0.03 - 0.012 * k, back ? 0.76 : z + 0.05 * k], [0.4, y + 0.026 - 0.012 * k, back ? 0.72 : z + 0.045 * k], [mix(0.7, 0.68, k), y + 0.012 - 0.004 * k, back ? 0.61 : z + 0.02 * k], [mix(0.755, 0.775, k), y - 0.006, z]];
};

/** the nose under the bonnet, from the bottom of the spoiler up */
const across = (y: number, z: number[], x = [0, 0.4, 0.62, 0.785]): V3[] => x.map((v, i): V3 => [v, y, z[i]]);
const LIP = [0, 0.5, 0.8, 0.915];
const NOSE: V3[][] = [
  across(0.13, [2.18, 2.165, 2.11, 2.045], LIP),
  across(0.21, [2.2, 2.185, 2.13, 2.06], LIP),
  across(0.4, [1.93, 1.92, 1.895, 1.8]),
  across(0.505, [1.92, 1.91, 1.885, 1.8]),
  across(0.55, [1.915, 1.905, 1.88, 1.8]),
  across(0.56, [1.865, 1.86, 1.84, 1.8], [0, 0.4, 0.62, 0.78]),
  hood(1.8).map(([x], i): V3 => [x, 0.77, [1.85, 1.845, 1.82, 1.8][i]]),
];
const F = (x: number, y: number): V3 => onRows(NOSE, x, y, 0.006);

/** the tail, from the bumper to the top of the boot */
const TAIL_X = [0, 0.4, 0.66, 0.83];
const TAIL: V3[][] = [
  across(0.33, [-1.93, -1.925, -1.915, -1.87], TAIL_X),
  across(0.37, [-1.985, -1.98, -1.965, -1.9], TAIL_X),
  across(0.545, [-1.99, -1.985, -1.97, -1.9], TAIL_X),
  across(0.575, [-1.945, -1.94, -1.93, -1.9], TAIL_X),
  across(0.84, [-1.935, -1.93, -1.92, -1.89], TAIL_X),
  across(0.93, [-1.925, -1.92, -1.91, -1.87], [0, 0.4, 0.66, 0.745]),
  across(1.12, [-1.815, -1.81, -1.8, -1.8], [0, 0.4, 0.6, 0.625]),
];
const T = (x: number, y: number): V3 => onRows(TAIL, x, y, -0.006);

export function audiS1E2(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  const lift = ([x, y, z]: V3): V3 => [x ? x + 0.004 : 0, y + 0.004, z];

  const b = new Panels();
  const door = (z: number): V3[] => [[0.79, 0.28, z], [0.81, 0.6, z], [0.803, 0.78, z], [0.745, 0.905, z]];
  const d0 = door(-0.57);

  // ---- rear flare: the flank cut by the arch, its sloping top, and the vent in its front end
  const foot: P[] = [[-1.885, 0.365], [-1.6, 0.31], ...REAR, [-0.69, 0.27]];
  b.strip(foot.map(([z, y]): V3 => [rearX(z), y, z]), foot.map(([z]): V3 => [rearX(z), read(CREASE.map((p): P => [p[2], p[1]]), z), z]), LEFT);
  const waist: V3[] = [[0.745, 0.93, -1.87], [0.745, 0.915, -1.6], [0.745, 0.905, -1.1], [0.745, 0.905, -0.7]];
  b.strip(CREASE, waist, [0.6, 1, 0]);
  const vent: V3[] = [CREASE[3], d0[2], [0.8, 0.31, -0.51], [FLARE, 0.27, -0.68]];
  b.face(vent, [1, 0, 1]).face([CREASE[3], d0[2], d0[3], waist[3]], UP);
  // and the one in its rear end, beside the lamp
  const gill: V3[] = [TAIL[4][3], CREASE[0], [0.9, 0.365, -1.885], TAIL[1][3]];
  b.face(gill, BACK).face([TAIL[4][3], TAIL[5][3], CREASE[0]], [0.5, 1, -0.5]);

  // ---- front flare: the flank under its edge, the ledge over it, the side of the wing
  const under: P[] = [[0.625, 0.24], [0.68, 0.24], ...FRONT, [1.62, 0.15], [1.85, 0.14], [2.045, 0.13]];
  const over = (z: number): V3 => [flareX(z), read(EDGE, z), z];
  b.strip(under.map(([z, y]): V3 => [flareX(z), y, z]), under.map(([z]) => over(z)), LEFT);
  const outer = EDGE.slice(1).map(([z]) => over(z)), last = outer.length - 1;
  const inner = outer.map(([, y, z], i): V3 => (i === last ? outer[i] : z > 1.8 ? NOSE[2][3] : [mix(0.803, 0.785, Math.max(0, (z - 0.7) / 1.1)), y + 0.012, z]));
  b.strip(outer, inner, [0.4, 1, 0]).face([NOSE[2][3], outer[last - 1], outer[last]], [0.5, 1, 0.5]);
  const top = (z: number): V3 => hood(Math.max(0.58, Math.min(1.8, z)))[3];
  const wing = [...inner.filter((p) => p[2] >= 0.7 && p[2] < 1.8), NOSE[2][3]];
  b.strip(wing, wing.map(([, , z]) => top(z)), LEFT);
  // the door ends on the first point of the wing: an edge that is not shared shows as a stray stroke
  const d1: V3[] = [[0.79, 0.28, 0.7], [0.81, 0.6, 0.7], wing[0], [0.745, 0.905, 0.58]];
  for (let k = 1; k < 4; k++) b.face([d0[k - 1], d1[k - 1], d1[k], d0[k]], LEFT);
  b.face([d1[2], top(wing[0][2]), top(0.58), d1[3]], LEFT);

  // ---- bonnet, nose, spoiler
  const H = HOOD_Z.map(hood);
  for (let k = 1; k < 4; k++) b.strip(H.map((h) => h[k - 1]), H.map((h) => h[k]), UP);
  for (let i = 1; i < 5; i++) b.strip(NOSE[i - 1], NOSE[i], [0, 0.2, 1]);
  b.strip(NOSE[4], NOSE[5], [0, 1, 0.1]).strip(NOSE[6], H[4], [0, 1, 1]);

  // ---- cabin: base, rail, edge of the roof, crown
  const ZR = [0.03, -0.4, -0.88];
  const base: V3[] = [[0.735, 0.94, 0.56], [0.735, 0.905, 0.3], [0.735, 0.905, -0.88], [0.735, 0.925, -1.84]];
  const rail = ZR.map((z, i): V3 => [0.59, [1.255, 1.268, 1.255][i], z]);
  const edge = ZR.map((z, i): V3 => [0.55, [1.292, 1.305, 1.292][i], z + [0.03, 0, -0.02][i]]);
  const crown = ZR.map((z, i): V3 => [0, [1.328, 1.344, 1.33][i], z + [0.13, 0, -0.05][i]]);
  const tip = TAIL[6][3], low: V3[] = [[0, 1.11, -1.6], [0.4, 1.105, -1.59], [0.59, 1.09, -1.56]];
  b.face([base[0], base[1], rail[0]], LEFT).face([base[1], base[2], rail[2], rail[1], rail[0]], LEFT);
  b.face([rail[2], base[2], base[3], tip], LEFT).face([rail[2], tip, low[2], edge[2]], [1, 1, 0]);
  b.strip(rail, edge, [1, 1, 0]).strip(edge, crown, UP);
  const scuttle: V3[] = [H[0][0], H[0][1], H[0][2], base[0]];
  const brow: V3[] = [crown[0], [0.4, 1.31, 0.115], edge[0], rail[0]];
  b.strip(scuttle, brow, AHEAD).face([H[0][2], H[0][3], base[0]], UP);
  const eave: V3[] = [crown[2], [0.4, 1.312, -0.92], edge[2]];
  b.strip(eave, low, [0, 1, -0.5]).strip(low, TAIL[6].slice(0, 3), UP).face([low[2], TAIL[6][2], tip], UP);

  // ---- tail
  for (let i = 1; i < TAIL.length; i++) b.strip(TAIL[i - 1], TAIL[i], i === 3 ? [0, 1, -0.2] : BACK);
  b.face([TAIL[5][3], tip, base[3]], LEFT);
  c.shell({ v: b.v, t: b.t }, 'body');

  // ---- dark: the grille, the wells, the floor
  const u = new Panels(), IN = 0.5;
  u.strip(NOSE[5], NOSE[6], AHEAD);
  for (const [o, x, z] of [[REAR, rearX, -AXLE], [FRONT, flareX, AXLE]] as const) for (let i = 1; i < o.length; i++) {
    const p = o[i - 1], q = o[i];
    u.face([[x(p[0]), p[1], p[0]], [x(q[0]), q[1], q[0]], [IN, q[1], q[0]], [IN, p[1], p[0]]], [0, HUB - p[1], z - p[0]]);
  }
  u.face([[IN, 0.27, -1.6], [IN, 0.27, 1.9], [IN, 0.66, 1.75], [IN, 0.66, -1.6]], LEFT).face([[0, 0.27, -1.6], [IN, 0.27, -1.6], [IN, 0.27, 1.9], [0, 0.27, 1.9]], DOWN);
  c.shell({ v: u.v, t: u.t }, 'trim');

  // ---- the sill sticks out like a step between the flares
  const s = new Panels();
  const root: V3[] = [[0.8, 0.335, -0.51], [0.802, 0.335, 0.62]], step: V3[] = [[0.905, 0.265, -0.66], [0.905, 0.265, 0.69]], hem = step.map(([x, , z]): V3 => [x - 0.005, 0.19, z]);
  s.strip(root, step, UP).strip(step, hem, LEFT);
  c.shell({ v: s.v, t: s.t }, 'body');
  draw([...step, hem[1], hem[0]], 1, 'body', true);
  draw(root.map(lift), 2);

  // ---- the lines of the flares: arches, edges, vents
  const side = (f: (z: number) => number, p: P[]): V3[] => p.map(([z, y]): V3 => [f(z) + 0.005, y, z]);
  draw(side(rearX, foot), 1); // every point of the flank's foot: a shorter way would run inside the bulge
  draw(CREASE.map(lift), 1);
  draw(side(flareX, [...FRONT, [2.045, 0.13], [2.06, 0.215], ...EDGE.slice(0, -1).reverse(), under[1], FRONT[0]]), 1);
  const inset = (q: V3[], k: number, dz: number): V3[] => {
    const m = between(between(q[0], q[2], 0.5), between(q[1], q[3], 0.5), 0.5);
    return q.map((p): V3 => { const r = between(p, m, k); return [r[0] + 0.005, r[1], r[2] + dz]; });
  };
  const grid = (q: V3[], n: number, rank: Rank): void => { for (let k = 1; k < n; k++) draw([between(q[0], q[3], k / n), between(q[1], q[2], k / n)], rank, 'trim'); };
  const duct = inset(vent, 0.04, 0.005), slot = inset(gill, 0.1, -0.006);
  draw(duct, 1, 'trim', true); grid(duct, 6, 2);
  draw(slot, 1, 'trim', true); grid(slot, 6, 3);
  draw([CREASE[0], [0.9, 0.365, -1.885]].map(([x, y, z]): V3 => [x + 0.004, y, z - 0.004]), 1);

  // ---- waist, door, side windows
  draw([...[1.8, 1.45, 1.1, 0.8, 0.58].map(top), base[1], [0.747, 0.905, -0.57], waist[1], waist[0]].map((p) => lift(p as V3)), 1);
  draw([[0.794, 0.34, -0.505], [0.814, 0.6, -0.54], [0.807, 0.78, -0.57], [0.75, 0.905, -0.575]], 2);
  draw([[0.796, 0.34, 0.62], [0.814, 0.6, 0.62], [0.807, 0.78, 0.62], [0.75, 0.915, 0.59]], 1);
  const cabin = (z: number, y: number): V3 => [mix(0.735, 0.59, (y - 0.905) / 0.36) + 0.005, y, z];
  draw([cabin(-0.5, 0.925), cabin(-0.51, 1.235), cabin(0.02, 1.225), cabin(0.3, 0.99), cabin(0.34, 0.925)], 1, 'glass', true);
  draw([cabin(-0.6, 0.925), cabin(-0.61, 1.235), cabin(-0.84, 1.225), cabin(-1.2, 0.94), cabin(-1.19, 0.925)], 1, 'glass', true);
  draw([base[0], ...rail, tip].map(lift), 1);
  // the slats behind the rear window
  const slat = (z: number, k: number): V3 => { const p = between([0.745, 0.918, z], [0.86, 0.81, z], k); return [p[0] + 0.004, p[1] + 0.004, z]; };
  draw([slat(-1.8, 0.05), slat(-1.32, 0.05), slat(-1.32, 0.3), slat(-1.8, 0.3)], 2, 'trim', true);

  // ---- roof and screens
  draw(brow.map(([x, y, z]): V3 => [x, y + 0.004, z + 0.006]), 1);
  draw(eave.map(([x, y, z]): V3 => [x, y + 0.005, z]), 1);
  const pane = (a: V3[], d: V3[], p: P[], dz: number): V3[] => p.map(([x, k]): V3 => {
    const at = (r: V3[], i: 1 | 2): number => read(r.map((q): P => [q[0], q[i]]), x);
    return [x, mix(at(a, 1), at(d, 1), k) + 0.005, mix(at(a, 2), at(d, 2), k) + dz];
  });
  draw(pane(scuttle, brow, [[0, 0.06], [0.4, 0.06], [0.655, 0.08], [0.53, 0.93], [0.4, 0.95], [0, 0.95]], 0.005), 1, 'glass');
  draw(pane(low, eave, [[0, 0.04], [0.4, 0.04], [0.55, 0.05], [0.515, 0.93], [0.4, 0.95], [0, 0.95]], -0.003), 1, 'glass');

  // ---- bonnet: shut line, the triangles that let the heat out
  const on = (x: number, z: number): V3 => [x, read(hood(z).map((p): P => [p[0], p[1]]), x) + 0.006, z];
  draw([F(0.68, 0.77), ...HOOD_Z.slice(1).reverse().map((z): V3 => lift(hood(z)[2])), lift(H[0][2])], 1);
  draw([H[0][0], H[0][1], H[0][2]].map(lift), 1);
  draw([on(0.09, 1.2), on(0.3, 1.2), on(0.19, 1.4)], 1, 'trim', true);
  draw([on(0, 1.42), on(0.11, 1.23), on(0, 1.23)], 2, 'trim');

  // ---- nose: grille with a lamp at each end, bumper, ducts, spoiler
  draw([F(0, 0.768), F(0.4, 0.768), F(0.68, 0.768), F(0.773, 0.768), F(0.778, 0.562), F(0.62, 0.562), F(0.4, 0.562), F(0, 0.562)], 1, 'trim');
  for (const y of [0.6, 0.64, 0.68, 0.72]) draw([F(0, y), F(0.4, y), F(0.555, y)], y === 0.64 || y === 0.72 ? 2 : 3, 'trim');
  const lamp: V3[] = [F(0.585, 0.605), F(0.585, 0.735), F(0.76, 0.735), F(0.76, 0.605)];
  draw([F(0, 0.506), F(0.4, 0.506), F(0.62, 0.506), F(0.785, 0.506)], 1);
  draw([F(0.7, 0.42), F(0.7, 0.492), F(0.783, 0.492), F(0.783, 0.42)], 1, 'chrome', true);
  draw([F(0.46, 0.41), F(0.46, 0.49), F(0.62, 0.49), F(0.685, 0.49), F(0.685, 0.42), F(0.62, 0.41)], 1, 'trim', true);
  draw([F(0, 0.49), F(0.265, 0.49), F(0.265, 0.41), F(0, 0.41)], 1, 'trim');
  for (const i of [0, 1]) draw(NOSE[i].map(([x, y, z]): V3 => [x, y + 0.002, z + 0.004]), 1);

  // ---- tail: two grilles, lamps, bumper with its long mesh
  const box = (x0: number, x1: number, y0: number, y1: number, r: number): V3[] => [T(x0 + r, y0), T(x0, y0 + r), T(x0, y1 - r), T(x0 + r, y1), T(x1 - r, y1), T(x1, y1 - r), T(x1, y0 + r), T(x1 - r, y0)];
  draw(box(0.025, 0.6, 0.615, 0.83, 0.03), 1, 'trim', true);
  for (const y of [0.66, 0.7, 0.745, 0.79]) draw([T(0.025, y), T(0.6, y)], y === 0.7 || y === 0.79 ? 3 : 2, 'trim');
  const red: V3[] = [T(0.655, 0.6), T(0.655, 0.835), T(0.82, 0.835), T(0.822, 0.6)];
  draw([T(0, 0.93), T(0.4, 0.93), T(0.635, 0.93), T(0.74, 0.93)], 1);
  draw([T(0.635, 0.93), T(0.635, 0.578)], 2);
  for (const i of [1, 2]) draw(TAIL[i].map(([x, y, z]): V3 => [x, y, z - 0.005]), 1);
  draw([T(0, 0.51), T(0.4, 0.51), T(0.62, 0.51), T(0.62, 0.41), T(0.4, 0.41), T(0, 0.41)], 2, 'trim');
  draw(TAIL[6].slice(0, 3).map(([x, y, z]): V3 => [x, y + 0.004, z - 0.003]), 1);

  // ---- the wing: a trough whose rear edge stands as high as the roof, on two fins that rise from the tail (flat plates: a bent one shows its triangles)
  const HALF = 0.8, FIN = 0.66;
  const SECTION: P[] = [[-1.46, 1.225], [-1.66, 1.165], [-1.85, 1.19], [-1.98, 1.26], [-2.04, 1.34]], DEPTH = [0, 0.045, 0.05, 0.035, 0];
  const station = (x: number, d: number): V3[] => SECTION.map(([z, y], i): V3 => [x, y - DEPTH[i] * d, z]);
  const w = new Panels();
  w.strip(station(0, 0), station(HALF, 0), UP).strip(station(0, 1), station(HALF, 1), DOWN);
  // the plate at each end, deeper than the trough
  const cheek: V3[] = [[HALF, 1.255, -1.72], [HALF, 1.225, -1.46], [HALF, 1.12, -1.54], [HALF, 1.09, -1.68], [HALF, 1.125, -1.86], [HALF, 1.23, -2], [HALF, 1.34, -2.04]];
  w.face(cheek, LEFT);
  c.shell({ v: w.v, t: w.t }, 'body');
  for (const [y, z] of [[1.34, -2.044], [1.225, -1.456], [1.138, -1.855]]) draw([[0, y, z], [HALF, y, z]], 1);
  draw(cheek.map(([x, y, z]): V3 => [x + 0.004, y, z]), 1, 'body', true);
  c.plate([[FIN, 1.1, -1.95], [FIN, 1.245, -2], [FIN, 1.145, -1.8], [FIN, 1.15, -1.56], [FIN, 1, -1.73], [FIN, 0.935, -1.925]], 1, 'body');

  // ---- mirrors
  const m = new Panels(), mirror = (z: number, k: number): V3[] => ([[0.79, 0.93], [0.925, 0.945], [0.925, 1.025], [0.79, 1.02]] as P[]).map(([x, y]): V3 => [mix(0.8, x, k), mix(0.975, y, k), z]);
  const face = mirror(0.33, 1), shell = mirror(0.44, 0.7);
  m.face(face, BACK).face(shell, AHEAD);
  [DOWN, LEFT, UP, RIGHT].forEach((out, i) => m.face([face[i], face[(i + 1) % 4], shell[(i + 1) % 4], shell[i]], out));
  c.shell({ v: m.v, t: m.t }, 'trim');
  draw(face, 2, 'trim', true);

  return {
    id: 'audi-s1-e2',
    wheel: { rim: 0.72, spokes: 5, grooves: 2, star: true },
    shells: c.shells, lines: c.lines,
    lamps: { head: [lamp], tail: [red], reverse: [[T(0.67, 0.61), T(0.67, 0.655), T(0.805, 0.655), T(0.807, 0.61)]], beam: [0.67, 1.86] },
  };
}
