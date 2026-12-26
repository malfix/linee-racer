import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import { simplify } from './trace';
import type { V3 } from './views';

/**
 * Dodge Viper GTS, drawn by hand: no 3D model with a clear licence exists.
 * From the published size (4488 x 1924 x 1195 mm, wheelbase 2444, tyres
 * 275/40 and 335/35 ZR17) and from photographs: 40 points of the car were
 * marked in six of them (side, nose, tail, three-quarters) and their places
 * solved together with the six cameras, the axles giving the scale. They agree
 * to about 4 pixels in 1280, some 2 cm on the car. The nose is 0.82 m in front
 * of the axle, the tail 1.22 m behind the other. Left out: badges, lettering,
 * number plate, wipers, inside.
 *
 * The body is a grid: across it seven points from the middle of the car to the
 * sill, along it a row for each place in BODY. The ends of the car are round
 * in plan: a row is placed where it meets the flank, its middle is `bow`
 * further forward (behind: further back). The last row is the lip of the tail,
 * that runs down its sides; panel, bumpers and cabin are surfaces of their own.
 *
 * x to the left, y from the ground, z forward, axles at ±1.222.
 */
const LOW = 0.135, NOSE = 1.6, REAR = -1.62;

/** flank z, bow, then the height of the middle, (x, y) of hood, fold, crest, shoulder, widest point, and the lower edge */
type Place = [f: number, bow: number, c: number, kx: number, ky: number, mx: number, my: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, low: number];
const BODY: Place[] = [
  [NOSE, 0.285, 0.585, 0.4, 0.587, 0.6, 0.6, 0.74, 0.622, 0.845, 0.632, 0.888, 0.6, 0.2],
  [1.5, 0.27, 0.65, 0.4, 0.648, 0.6, 0.658, 0.75, 0.68, 0.86, 0.675, 0.905, 0.6, LOW],
  [1.38, 0.22, 0.725, 0.4, 0.717, 0.6, 0.713, 0.75, 0.728, 0.868, 0.713, 0.918, 0.59, LOW],
  [1.213, 0.13, 0.8, 0.4, 0.783, 0.6, 0.757, 0.75, 0.768, 0.87, 0.745, 0.928, 0.58, LOW],
  [1, 0.04, 0.843, 0.38, 0.826, 0.58, 0.785, 0.75, 0.792, 0.868, 0.762, 0.926, 0.57, LOW],
  [0.8, 0, 0.855, 0.36, 0.838, 0.57, 0.792, 0.75, 0.796, 0.86, 0.765, 0.915, 0.56, LOW],
  [0.35, 0, 0.855, 0.36, 0.842, 0.6, 0.805, 0.76, 0.795, 0.852, 0.763, 0.9, 0.56, LOW],
  [-0.1, 0, 0.85, 0.36, 0.84, 0.6, 0.81, 0.77, 0.797, 0.862, 0.763, 0.91, 0.57, LOW],
  [-0.6, 0, 0.85, 0.36, 0.84, 0.6, 0.825, 0.8, 0.81, 0.885, 0.765, 0.94, 0.58, LOW],
  [-0.98, 0, 0.86, 0.36, 0.86, 0.6, 0.85, 0.815, 0.843, 0.902, 0.79, 0.957, 0.6, LOW],
  [-1.215, 0, 0.88, 0.36, 0.88, 0.6, 0.87, 0.815, 0.865, 0.908, 0.8, 0.962, 0.62, LOW],
  [-1.45, -0.05, 0.9, 0.36, 0.9, 0.6, 0.885, 0.805, 0.875, 0.903, 0.805, 0.958, 0.62, LOW],
  [REAR, -0.13, 0.915, 0.36, 0.915, 0.6, 0.895, 0.795, 0.872, 0.892, 0.8, 0.95, 0.6, 0.44],
  [-1.79, -0.25, 0.928, 0.36, 0.926, 0.6, 0.91, 0.775, 0.86, 0.87, 0.775, 0.918, 0.6, 0.48],
];
/** the lip of the tail, from the middle outwards and down to the bumper */
const LIP: V3[] = [[0, 1.01, -2.3], [0.36, 1.01, -2.295], [0.6, 0.985, -2.25], [0.755, 0.9, -2.14], [0.838, 0.78, -2.035], [0.872, 0.635, -1.97], [0.878, 0.53, -1.955]];
const WHEELS = [{ z: 1.213, y: 0.3, r: 0.383, top: 0.362 }, { z: -1.215, y: 0.32, r: 0.4, top: 0.392 }];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, front to back */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [194, 172, 152, 130, 110, 90, 70, 50, 28, 8, -14].reverse().map((d): P2 => [w.z + w.r * Math.cos((Math.max(0, Math.min(180, d)) * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number, low: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z <= p[i - 1][0] + 1e-9 && z >= p[i][0] - 1e-9 && p[i][0] < p[i - 1][0]) return Math.max(low, mix(p[i - 1][1], p[i][1], (p[i - 1][0] - z) / (p[i - 1][0] - p[i][0])));
  }
  return low;
}
function row(z: number, low: number): V3[] {
  const [, bow, c, kx, ky, mx, my, sx, sy, tx, ty, rx, ry] = place(z);
  // the flank leans in below the fold, but not where it meets the edge of the nose
  const tuck = 0.02 * Math.min(1, (NOSE - z) / 0.25);
  const at = (x: number): number => z + bow * (1 - Math.min(1, x / 0.9) ** 3);
  return ([[0, c], [kx, ky], [mx, my], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [rx - (low < ry ? tuck : 0), low]] as P2[]).map(([x, y], i): V3 => [x, y, i > 4 ? z : at(x)]);
}

export function dodgeViperGts(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (from behind: `back`), laid on a surface */
  const laid = (m: Mesh, axis: 0 | 1 | 2, p: P2[], closed = false, back = false): V3[] => {
    const seen: Mesh = back ? { v: m.v.map(([x, y, z]): V3 => [x, y, -z]), t: m.t } : m;
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(seen, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(back ? [v[0], v[1], -v[2]] : v); }
    });
    return out;
  };
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false, back = false): void => { c.line(simplify(laid(m, axis, p, closed, back), 0.0035), rank, tone); };
  /** the same, given as seen from the side: (z, y) */
  const lateral = (m: Mesh, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(m, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);

  // ---- the body
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].filter((z) => z <= NOSE && z >= -1.79).sort((a, b) => b - a);
  const ends = WHEELS.map((w) => [w.z + w.r, w.z - w.r]);
  // at both ends of an arch the edge steps from the sill up to the opening: `step` is that corner
  const rows: V3[][] = [], step: (V3 | null)[] = [];
  for (const z of zs) {
    const low = place(z)[13], w = WHEELS.find((q) => Math.abs(q.z - z) < 0.5), end = ends.some((e) => e.some((q) => Math.abs(q - z) < 1e-6));
    rows.push(row(z, end ? (z < -1.5 ? 0.43 : low) : edge(z, low)));
    step.push(end && z > -1.5 ? row(z, w!.y)[6] : null);
  }
  const body = joined([...rows, LIP]);
  // the strip on the arch's side ends at the step, the one on the other side goes on down to the sill
  step.forEach((p, i) => {
    if (!p) return;
    const up = i * 7 + 5, low = up + 1, k = body.v.push(p) - 1, ahead = Math.abs(zs[i]) > 1.222 === zs[i] > 0;
    body.t.splice(0, Infinity, ...body.t.flatMap((q): Mesh['t'] => {
      const swap = (from: number): Mesh['t'][number] => q.map((v) => (v === from ? k : v)) as Mesh['t'][number];
      if (!q.includes(low)) return [q];
      const inArch = q.some((v) => (ahead ? v > low : v < up - 1) && v < body.v.length - 1);
      return inArch ? [swap(low)] : q.includes(up) ? [swap(up), swap(low)] : [q];
    }));
  });
  c.shell(body, 'body');
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lateral(body, p, rank, tone, closed);

  // ---- nose: one round piece from the shut line of the hood to the splitter
  const brow = rows[0].slice(0, 6), X = [0, 0.4, 0.6, 0.74, 0.845, 0.89];
  const level = (y: number[], z: number[]): V3[] => X.map((x, i): V3 => [x, y[i], z[i]]);
  const flat = (y: number): number[] => X.map(() => y);
  const crease = level([0.225, 0.23, 0.245, 0.262, 0.275, 0.283], [1.975, 1.915, 1.85, 1.765, 1.65, NOSE]);
  const blade = level(flat(0.165), [2.045, 1.985, 1.91, 1.81, 1.69, NOSE]);
  const under = level([0.115, 0.11, 0.1, 0.095, 0.09, 0.09], [2.025, 1.965, 1.89, 1.79, 1.675, NOSE - 0.003]);
  // (from the bottom up: the outline of the car needs its faces turned like those of the body)
  const nose = joined([brow, level([0.53, 0.53, 0.53, 0.53, 0.53, 0.52], [1.985, 1.925, 1.845, 1.745, 1.635, NOSE]), level(flat(0.45), [2.04, 1.975, 1.89, 1.785, 1.66, NOSE]), level(flat(0.39), [2.03, 1.965, 1.885, 1.78, 1.66, NOSE]), crease, blade, under].reverse());
  c.shell(nose, 'body');
  const front = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(nose, 2, p, rank, tone, closed);
  draw([brow[0], brow[1], [0.42, 0.588, 1.852]].map(([x, y, z]): V3 => [x, y + 0.004, z]), 1);
  // its end, from the lamp to the arch
  const outer = (y: number, z: number): V3 => { const [x] = touch(body, 0, y, z)!; return [x + 0.006, y, z]; };
  draw([outer(0.632, 1.56), outer(0.632, 1.48), outer(0.635, 1.375)], 1);
  draw(crease, 1);
  draw([...blade.slice(1, 5).reverse(), blade[0]], 2);
  draw([...under, crease[5]], 1);
  // the mouth, split by a bar across and a post in the middle; the lamps at its sides
  front([[0, 0.4], [0.3, 0.395], [0.44, 0.375], [0.5, 0.325], [0.44, 0.27], [0.3, 0.25], [0, 0.245]], 1);
  front([[0.03, 0.335], [0.47, 0.328]], 2);
  front([[0.03, 0.312], [0.47, 0.31]], 2);
  front([[0.035, 0.395], [0.025, 0.32], [0.035, 0.25]], 2);
  front(circle(0.733, 0.374, 0, 0.066, 10).map((p): P2 => [p[0], p[1]]), 1, 'body', true);
  draw([[0.862, 0.475, 1.685], [0.893, 0.475, 1.625], [0.893, 0.44, 1.625], [0.862, 0.44, 1.685]], 2, 'body', true);

  // ---- arches and sill
  for (const w of WHEELS) {
    const a = arch(w).filter(([, y], i, l) => i > 0 && i < l.length - 1 && y > 0).map(([z, y]): V3 => [place(z)[11] + (z > 1.4 ? 0.009 : 0.003), y, z]), f = w.z > 0;
    draw([[f ? 0.897 : 0.93, f ? 0.09 : 0.205, w.z + w.r + (f ? 0.006 : 0)], ...a, [f ? 0.905 : 0.94, LOW, w.z - w.r]], 1);
  }
  draw([0.83, 0.35, -0.1, -0.6, -0.815].map((z): V3 => [place(z)[11] - 0.014, LOW, z]), 1);
  flank([[0.83, 0.3], [0, 0.31], [-0.815, 0.315]], 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = LOW + 0.012, IN = 0.58;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 1.95], [IN, FLOOR, 1.8], [IN, 0.26, -2.1], [0, 0.3, -2.2]);
  face([IN, FLOOR, 1.8], [IN, 0.56, 1.8], [IN, 0.7, -2.1], [IN, 0.26, -2.1]);
  for (const w of WHEELS) {
    const a = arch(w).slice(1, -1), n = a.length - 1, out = w.z > 0 ? 0.88 : 0.93;
    for (let i = 1; i <= n; i++) face([out, a[i - 1][1], a[i - 1][0]], [out, a[i][1], a[i][0]], [IN, a[i][1], a[i][0]], [IN, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[n]]) face([IN, 0.2, e[0]], [out - 0.02, 0.2, e[0]], [out, e[1], e[0]], [IN, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  // ---- hood: headlamp lenses, scoop, louvres
  const lens = ([[0.53, 1.775], [0.62, 1.715], [0.71, 1.64], [0.78, 1.59], [0.83, 1.558]] as P2[]).map(([x, z]) => touch(body, 1, x, z)!);
  const lensLow = ([[0.852, 0.6], [0.81, 0.583], [0.72, 0.568], [0.6, 0.56], [0.5, 0.567]] as P2[]).map(([x, y]) => touch(nose, 2, x, y)!);
  const lamp: V3[] = [[0.415, 0.594, 1.858], ...lens.map(([x, y, z]): V3 => [x, y + 0.004, z]), outer(0.655, 1.56), outer(0.632, 1.56), [0.874, 0.617, 1.632], ...lensLow.map(([x, y, z]): V3 => [x, y, z + 0.005])];
  top([[0, 1.655], [0.1, 1.655], [0.055, 1.705], [0, 1.705]], 1);
  top([[0, 1.625], [0.14, 1.63], [0.045, 1.77], [0.04, 1.845], [0, 1.85]], 2);
  top([[0.497, 1.02], [0.5, 1.33], [0.808, 1.4], [0.8, 1.075]], 2, 'body', true);
  for (const k of [0.25, 0.5, 0.75]) top([[0.53, mix(1.04, 1.33, k)], [0.775, mix(1.085, 1.38, k)]], 2);

  // ---- cabin: windscreen, roof with a bubble over each seat, rear window as long as the tail
  // across: middle, top of the bubble, edge of the roof, belly of the side, foot
  const roof: V3[][] = ([
    [-0.245, 1.134, 1.152, 0.6, 1.115, 0.758, 0.798],
    [-0.45, 1.158, 1.187, 0.62, 1.128, 0.785, 0.8],
    [-0.8, 1.158, 1.196, 0.62, 1.128, 0.805, 0.82],
    [-1.02, 1.148, 1.185, 0.61, 1.105, 0.81, 0.842],
    [-1.3, 1.118, 1.135, 0.64, 1.045, 0.8, 0.868],
    [-1.6, 1.06, 1.068, 0.635, 0.985, 0.76, 0.88],
    [-1.85, 1, 1.002, 0.58, 0.95, 0.68, 0.895],
    [-2.09, 0.945, 0.945, 0.47, 0.93, 0.55, 0.915],
  ] as const).map(([z, cy, py, ex, ey, bx, by]): V3[] => [[0, cy, z], [0.3, py, z], [ex, ey, z], [mix(ex, bx, 0.6) + 0.022, mix(ey, by, 0.5), z], [bx, by, z]]);
  roof[0][4][2] = -0.09; roof[0][3][2] = -0.165;
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  const cowl: V3[] = [[0, 0.85, 0.36], [0.34, 0.842, 0.3], [0.62, 0.815, 0.09], roof[0][4]];
  const header: V3[] = [roof[0][0], roof[0][1], [0.5, 1.135, -0.245], roof[0][2]];
  const screen = joined([cowl, header]);
  c.shell(screen, 'glass');
  draw([...cowl, roof[0][3], roof[0][2]].map(([x, y, z]): V3 => [x, y + 0.004, z]), 1, 'glass');
  draw(header.map(([x, y, z]): V3 => [x, y + 0.004, z]), 1);
  const side = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lateral(cabin, p, rank, tone, closed);
  side([[-0.21, 0.825], [-0.3, 0.98], [-0.42, 1.06], [-0.62, 1.092], [-0.85, 1.095], [-1.02, 1.075], [-1.05, 1.05], [-1.01, 0.9], [-0.985, 0.86], [-0.8, 0.838], [-0.5, 0.82]], 1, 'glass', true);
  side([[-0.83, 0.845], [-0.99, 1.075]], 2, 'glass');
  side(circle(-1.2, 0.965, 0, 0.055, 8).map((p): P2 => [p[0], p[1]]), 1, 'chrome', true);
  lay(cabin, 1, [[0, -1], [0.36, -1.005], [0.5, -1.05], [0.59, -1.14], [0.632, -1.32], [0.628, -1.6], [0.57, -1.84], [0.46, -1.98], [0.28, -2.06], [0, -2.08]], 1, 'glass');

  // ---- flank: the big outlet behind the front wheel, a dark sickle from the mirror down to the sill, and the door behind it
  const fender: P2[] = [[-0.1, 0.785], [0.08, 0.735], [0.22, 0.672], [0.31, 0.59], [0.35, 0.49], [0.35, 0.4], [0.325, 0.315]];
  const door: P2[] = [[0.225, 0.315], [0.25, 0.4], [0.245, 0.49], [0.2, 0.585], [0.09, 0.675], [-0.05, 0.745], [-0.2, 0.79]];
  flank([...fender, ...door], 1);
  flank([[-0.96, 0.835], [-0.93, 0.73], [-0.86, 0.6], [-0.77, 0.47], [-0.625, 0.315]], 1);

  // ---- tail: the hollow panel under the lip, then the bumper round the whole back
  const panel = joined([LIP, [[0, 0.92, -2.24], [0.36, 0.915, -2.235], [0.58, 0.885, -2.2], [0.725, 0.81, -2.105], [0.81, 0.715, -2.015], [0.855, 0.61, -1.96], [0.872, 0.53, -1.95]],
    [[0, 0.77, -2.295], [0.36, 0.77, -2.29], [0.57, 0.755, -2.265], [0.715, 0.715, -2.175], [0.8, 0.65, -2.07], [0.85, 0.575, -1.98], [0.87, 0.528, -1.95]],
    [[0, 0.59, -2.33], [0.36, 0.59, -2.32], [0.57, 0.58, -2.28], [0.72, 0.565, -2.19], [0.805, 0.55, -2.08], [0.855, 0.535, -1.985], [0.872, 0.525, -1.95]]]);
  c.shell(panel, 'body');
  draw(LIP.map(([x, y, z]): V3 => [x, y + 0.004, z - 0.003]), 1);
  const plan: P2[] = [[0, -2.43], [0.36, -2.405], [0.6, -2.335], [0.76, -2.22], [0.87, -2.05], [0.925, -1.85], [0.95, REAR]];
  const ring = (y: number[], d: number): V3[] => plan.map(([x, z], i): V3 => [Math.max(0, x - d * (i / 6) * 0.6), y[i], z + d * (1 - i / 6)]);
  const shelf: V3[] = [[0, 0.59, -2.33], [0.36, 0.59, -2.32], [0.57, 0.58, -2.28], [0.72, 0.565, -2.19], [0.86, 0.532, -1.99], [0.912, 0.49, -1.82], [0.95, 0.44, REAR]];
  const skirt = ring([0.405, 0.4, 0.38, 0.345, 0.295, 0.245, 0.205], 0.07);
  const crown = ring([0.565, 0.565, 0.555, 0.54, 0.512, 0.47, 0.43], 0.012);
  const bumper = joined([shelf, crown, ring([0.51, 0.51, 0.5, 0.485, 0.455, 0.415, 0.38], 0), skirt]);
  c.shell(bumper, 'body');
  draw(shelf.slice(4).map(([x, y, z]): V3 => [x + 0.005, y + 0.008, z - 0.005]), 1);
  draw(crown.slice(0, 4), 2);
  draw(skirt, 1);
  const tail = (m: Mesh, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(m, 2, p, rank, tone, closed, true);
  tail(panel, [[0, 0.795], [0.245, 0.795], [0.27, 0.76], [0.265, 0.61]], 2);
  tail(panel, [[0.505, 0.655], [0.775, 0.655], [0.8, 0.635], [0.775, 0.61], [0.505, 0.615]], 2, 'body', true);
  draw(circle(0.062, 0.34, -2.335, 0.038, 8), 1, 'chrome', true);

  // ---- two plain stripes from the mouth to the tail
  top([[0.262, 1.86], [0.262, 0.34]], 1, 'second');
  top([[0.05, 1.6], [0.05, 0.37]], 1, 'second');
  for (const x of [0.05, 0.262]) {
    front([[x, 0.41], [x, 0.575]], 1, 'second');
    front([[x, 0.235], [x, 0.12]], 2, 'second');
    lay(cabin, 1, [[x, -0.25], [x, -0.99]], 1, 'second');
    // over the lip, down the panel and over the bumper without a break
    const deck = laid(body, 1, [[x, -2.1], [x, -2.285]]), down = [...laid(panel, 2, [[x, 1], [x, 0.6]], false, true), ...laid(bumper, 2, [[x, 0.575], [x, 0.41]], false, true)];
    draw(simplify([...deck.map(([a, y, z]): V3 => [a, y + 0.004, z]), ...down.map(([a, y, z]): V3 => [a, y + 0.002, z - 0.006])], 0.007), 1, 'second');
  }

  // ---- mirrors
  const glass: V3[] = [[0.84, 0.8, -0.28], [0.98, 0.8, -0.275], [1.005, 0.85, -0.27], [0.975, 0.9, -0.27], [0.85, 0.905, -0.28]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.91, 0.45), mix(y, 0.845, 0.45), -0.13]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  c.plate(cup, 2, 'body');
  draw([[0.79, 0.8, -0.16], [0.88, 0.805, -0.19]], 2);

  const rear = (p: P2[]): V3[] => laid(panel, 2, p, false, true).map(([x, y, z]) => [x, y, z - 0.006]);
  return {
    id: 'dodge-viper-gts',
    wheel: { rim: 0.67, spokes: 5, grooves: 2, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp],
      tail: [rear([[0.55, 0.785], [0.515, 0.765], [0.51, 0.71], [0.545, 0.68], [0.7, 0.672], [0.8, 0.662], [0.84, 0.672], [0.835, 0.7], [0.78, 0.755], [0.7, 0.782]])],
      reverse: [rear([[0.505, 0.655], [0.625, 0.655], [0.625, 0.612], [0.505, 0.614]])],
      beam: [0.6, 1.75],
    },
  };
}
