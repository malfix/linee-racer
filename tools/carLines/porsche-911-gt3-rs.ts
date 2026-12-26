import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Porsche 911 GT3 RS of the 992 generation (2022), drawn by hand: no 3D model
 * with a clear licence exists. From the published size (4572 x 1900 x 1322 mm,
 * wheelbase 2457, tyres 275/35 ZR20 and 335/30 ZR21) and from photographs: two
 * from the front and two from the back were solved together (cameras and some
 * thirty points), the drawing was laid over them and corrected. The parts can
 * be trusted to 3-6 cm. Left out: badges, lettering, the stripe on the doors,
 * number plates, wipers, the inside, the strips of the grilles.
 *
 * The body is a grid: across it six points from the middle of the car to the
 * lower edge, along it one row for each place in BODY; round the wheels its
 * edge is the arch. Nose and tail close it, the cabin stands on it, the
 * ducktail and the wing on its swan necks stand on the tail.
 *
 * x to the left, y from the ground, z forward, axles at ±1.2285.
 */
const AXLE = 1.2285, NOSE = 2.278, TAIL = -2.29, SILL = 0.16;

/** `bow`: how much further back the flank is than the middle; then height of the middle, and (x, y) of: edge of the bonnet, crest of the wing, shoulder, widest point; x of the lower edge */
type Place = [z: number, bow: number, c: number, kx: number, ky: number, mx: number, my: number, sx: number, sy: number, tx: number, ty: number, rx: number];
const BODY: Place[] = [
  [NOSE, 0.3, 0.52, 0.44, 0.52, 0.6, 0.52, 0.78, 0.51, 0.87, 0.48, 0.885],
  [2.2, 0.275, 0.6, 0.44, 0.595, 0.62, 0.59, 0.79, 0.57, 0.89, 0.5, 0.9],
  [2.08, 0.235, 0.65, 0.44, 0.64, 0.64, 0.655, 0.81, 0.62, 0.905, 0.51, 0.915],
  [1.9, 0.16, 0.7, 0.46, 0.69, 0.66, 0.735, 0.82, 0.69, 0.92, 0.54, 0.93],
  [1.72, 0.07, 0.742, 0.48, 0.735, 0.68, 0.815, 0.835, 0.76, 0.93, 0.6, 0.94],
  [1.55, 0, 0.78, 0.5, 0.775, 0.69, 0.87, 0.845, 0.815, 0.93, 0.7, 0.945],
  [AXLE, 0, 0.85, 0.54, 0.85, 0.7, 0.905, 0.85, 0.855, 0.925, 0.77, 0.945],
  [0.85, 0, 0.91, 0.58, 0.91, 0.72, 0.922, 0.835, 0.87, 0.9, 0.74, 0.915],
  [0.55, 0, 0.92, 0.62, 0.92, 0.745, 0.932, 0.825, 0.88, 0.875, 0.7, 0.885],
  [-0.35, 0, 0.92, 0.62, 0.92, 0.775, 0.935, 0.845, 0.885, 0.885, 0.7, 0.895],
  [-0.84, 0, 0.92, 0.62, 0.92, 0.775, 0.935, 0.875, 0.885, 0.94, 0.72, 0.95],
  [-AXLE, 0, 0.91, 0.62, 0.91, 0.775, 0.93, 0.885, 0.88, 0.955, 0.76, 0.965],
  [-1.64, 0, 0.885, 0.6, 0.885, 0.76, 0.89, 0.875, 0.845, 0.945, 0.7, 0.955],
  [-1.9, -0.13, 0.86, 0.58, 0.855, 0.73, 0.845, 0.845, 0.8, 0.92, 0.7, 0.935],
  [-2.17, -0.34, 0.775, 0.5, 0.775, 0.68, 0.77, 0.81, 0.76, 0.88, 0.73, 0.9],
];
const WHEELS = [{ z: AXLE, y: 0.35, r: 0.4, top: 0.385 }, { z: -AXLE, y: 0.367, r: 0.412, top: 0.4 }];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [178, 158, 136, 113, 90, 67, 44, 22, 2].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return SILL;
}
/** how far back (or, with a negative bow, forward) a point `x` out of the middle is */
const swept = (x: number, bow: number): number => bow * (x / 0.87) ** 2.6;

function row(z: number, low: number): V3[] {
  const [, bow, c, kx, ky, mx, my, sx, sy, tx, ty, rx] = place(z), t = Math.max(ty, low + 0.02);
  return ([[0, c], [kx, ky], [mx, my], [sx, sy], [tx, t], [rx, Math.min(t - 0.01, Math.max(0.4, low))], [rx - (low < 0.3 ? 0.012 : 0), low]] as P2[]).map(([x, y]): V3 => [x, y, z - swept(x, bow)]);
}

export function porsche911Gt3Rs(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
  };

  // ---- the body
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].sort((a, b) => b - a);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const e = edge(z), first = WHEELS.some((w) => Math.abs(arch(w)[8][0] - z) < 1e-6), last = WHEELS.some((w) => Math.abs(arch(w)[0][0] - z) < 1e-6);
    return first ? [row(z, SILL), row(z, e)] : last ? [row(z, e), row(z, SILL)] : [row(z, e)];
  });
  const body = joined(rows);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);

  for (const w of WHEELS) {
    const a = arch(w).map(([z, y]): V3 => [place(z)[11] + 0.003, y, z]);
    // on the side of the sill it goes down to it; at the other one the blade closes it
    draw(w.z > 0 ? [[a[0][0] - 0.012, SILL, a[0][2]], ...a] : [...a, [a[8][0] - 0.012, SILL, a[8][2]]], 1);
  }
  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = SILL + 0.01;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 1.95], [0.6, FLOOR, 1.95], [0.6, FLOOR, -1.9], [0, FLOOR, -1.9]);
  face([0.6, FLOOR, 1.95], [0.6, 0.45, 1.95], [0.6, 0.73, 1.6], [0.6, 0.8, -1.7], [0.6, FLOOR, -1.9]);
  for (const w of WHEELS) {
    const a = arch(w), x = w.z > 0 ? 0.93 : 0.945;
    for (let i = 1; i < a.length; i++) face([x, a[i - 1][1], a[i - 1][0]], [x, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[8]]) face([0.6, SILL, e[0]], [x - 0.03, SILL, e[0]], [x - 0.03, e[1], e[0]], [0.6, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: under the paint a black mask with a wide mouth and a slot at each side, and the lip
  const cap = (brow: V3[], levels: [y: number, out: number, shrink: number][]): V3[][] => [brow, ...levels.map(([y, out, s]) => brow.map(([x, , z]): V3 => [x * s, y, z + out]))];
  // from the bottom up, so that it faces the same way as the body behind it
  const nose = joined(cap(rows[0].slice(0, 6).map(([x, y, z], i): V3 => [x, i === 5 ? 0.45 : y, z]), [[0.4, -0.005, 1], [SILL, -0.045, 0.985]]).reverse());
  c.shell(nose, 'body');
  const front = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(nose, 2, p, rank, tone, closed);
  front([[0, 0.405], [0.4, 0.405], [0.5, 0.455], [0.765, 0.465], [0.815, 0.17]], 1);
  front([[0, 0.36], [0.54, 0.355], [0.6, 0.23], [0, 0.215]], 1);
  front([[0, 0.3], [0.6, 0.3]], 3, 'trim');
  front([[0.7, 0.45], [0.5, 0.435], [0.46, 0.415], [0.7, 0.425]], 2, 'body', true);
  const lip = [0, 0.4, 0.65, 0.8, 0.9, 0.945].map((x): V3 => [x, 0.125, NOSE + 0.005 - swept(x, 0.22)]);
  c.strip(lip, lip.map(([x, , z]): V3 => [x * 0.96, SILL + 0.02, z - 0.05]), 1, 'trim', false);
  draw([...lip, [0.955, 0.13, 1.7]], 1);

  // ---- bonnet: shut line, the two outlets; the lamps
  top([[0, 2.13], [0.3, 2.105], [0.435, 2.05], [0.465, 1.8], [0.53, 1.35], [0.58, 0.98], [0.6, 0.8]], 1);
  top([[0.09, 1.3], [0.34, 1.4], [0.31, 1.62], [0.13, 1.52]], 1, 'body', true);
  top([[0.34, 1.4], [0.13, 1.52]], 2, 'trim');
  const ring = (r: number, out: number): V3[] => circle(0, 0, 0, r, 14).map(([u, v]): V3 => [0.705 + u * 0.96 - v * 0.08, 0.752 + v * 0.72 - u * 0.22 + out * 0.75, 1.745 - v * 0.95 - u * 0.36 + out * 0.6]);
  const lens = ring(0.13, 0.045), bezel = ring(0.148, 0.038);
  c.plate(lens, 1, 'glass', false);
  c.strip([...lens, lens[0]], [...bezel, bezel[0]], 1, 'body', false);
  draw(bezel, 1, 'body', true);

  // ---- wings at the front: the louvres on top, the blade before the wheel, the cut behind it
  top([[0.67, 1.2], [0.86, 1.16], [0.84, 0.86], [0.7, 0.92]], 1, 'body', true);
  for (const z of [1.11, 1.03, 0.95]) top([[0.685, z + 0.02], [0.85, z - 0.03]], 2, 'body');
  c.plate([[0.955, 0.135, 1.7], [0.955, 0.135, 1.62], [0.95, 0.42, 1.635], [0.94, 0.62, 1.6], [0.938, 0.64, 1.66], [0.952, 0.44, 1.71]], 1, 'body');
  flank([[0.83, 0.17], [0.825, 0.62], [0.73, 0.64], [0.72, 0.3], [0.68, 0.17]], 1, 'trim');
  // the blade behind the rear wheel
  c.plate([[0.965, 0.14, -1.65], [0.95, 0.14, -1.82], [0.95, 0.4, -1.74], [0.95, 0.6, -1.7], [0.965, 0.6, -1.62]], 1, 'body');

  // ---- flank: sill, door, the intake in the haunch
  flank([[0.827, 0.165], [-0.815, 0.165]], 1);
  flank([[0.7, 0.25], [-0.8, 0.27]], 1, 'trim');
  flank([[0.58, 0.9], [0.62, 0.7], [0.6, 0.36], [0.5, 0.29], [-0.25, 0.29], [-0.42, 0.45], [-0.49, 0.7], [-0.45, 0.9]], 1);
  flank([[-0.27, 0.735], [-0.42, 0.735]], 2);
  flank([[-0.66, 0.8], [-0.71, 0.82], [-0.75, 0.79], [-0.755, 0.64], [-0.72, 0.54], [-0.68, 0.53], [-0.67, 0.6]], 1, 'body', true);

  // ---- cabin
  const roof: V3[][] = [
    [[0, 1.27, 0.36], [0.38, 1.258, 0.32], [0.585, 1.215, 0.24]],
    [[0, 1.32, 0], [0.38, 1.305, 0], [0.605, 1.245, 0]],
    [[0, 1.305, -0.35], [0.38, 1.29, -0.35], [0.6, 1.23, -0.35]],
    [[0, 1.25, -0.68], [0.37, 1.232, -0.68], [0.585, 1.17, -0.68]],
    [[0, 1.15, -1], [0.37, 1.13, -1], [0.57, 1.068, -1]],
    [[0, 1.035, -1.35], [0.37, 1.02, -1.35], [0.58, 0.972, -1.35]],
    [[0, 0.925, -1.75], [0.37, 0.92, -1.75], [0.61, 0.898, -1.75]],
  ];
  const cowl: V3[] = [[0, 0.915, 0.98], [0.45, 0.925, 0.88], [0.735, 0.932, 0.62]];
  const belt: V3[] = [cowl[2], [0.765, 0.934, 0.24], [0.775, 0.936, 0], [0.775, 0.936, -0.35], [0.765, 0.938, -0.68], [0.73, 0.938, -1], [0.68, 0.925, -1.35], [0.63, 0.89, -1.75]];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  c.shell(joined([cowl, roof[0]]), 'glass');
  const eave = [roof[0][2], ...roof.map((r) => r[2])];
  c.shell(joined(eave.map((p, i): V3[] => [p, belt[i]])), 'body');
  draw([...cowl, roof[0][2]], 1, 'glass');
  draw(roof[0].map(([x, y, z]): V3 => [x, y + 0.008, z]), 1, 'glass');
  draw(eave.slice(1), 1);
  const pane = (z: number, k: number): V3 => {
    const i = Math.max(2, belt.findIndex((p) => p[2] <= z)), t = (belt[i - 1][2] - z) / (belt[i - 1][2] - belt[i][2]);
    return [0, 1, 2].map((q) => mix(mix(eave[i - 1][q], eave[i][q], t), mix(belt[i - 1][q], belt[i][q], t), k) + (q ? 0 : 0.014)) as V3;
  };
  const pillar = (k: number): V3 => [mix(eave[0][0], cowl[2][0], k) + 0.014, mix(eave[0][1], cowl[2][1], k), mix(eave[0][2], cowl[2][2], k) - 0.06];
  draw([pillar(0.9), pillar(0.12), pane(0, 0.12), pane(-0.32, 0.12), pane(-0.38, 0.9), pane(0, 0.9), pane(0.2, 0.9)], 1, 'glass', true);
  draw([pane(-0.36, 0.13), pane(-0.6, 0.16), pane(-0.82, 0.32), pane(-1.03, 0.72), pane(-1.05, 0.84), pane(-0.98, 0.9), pane(-0.42, 0.9)], 1, 'glass', true);
  const lid = (p: P2[], rank: Rank, tone: Tone, closed = false): void => lay(cabin, 1, p, rank, tone, closed);
  // the rear screen, and the louvres over the engine
  lid([[0, -0.68], [0.36, -0.7], [0.47, -0.78], [0.47, -1.3], [0, -1.34]], 1, 'glass');
  lid([[0.47, -1.3], [0.45, -1.7], [0, -1.73]], 1, 'trim');
  for (const x of [0.12, 0.24, 0.36]) lid([[x, -1.38], [x, -1.69]], 2, 'trim');

  // ---- tail: the ducktail, the light from side to side under it, the black bumper with its diffuser
  const tail = joined(cap(rows[rows.length - 1].slice(0, 6).map(([x, y, z], i): V3 => [x, i === 5 ? 0.7 : y, z]), [[0.62, -0.05, 1], [0.5, -0.12, 1.02], [0.17, -0.06, 1]]));
  c.shell(tail, 'body');
  const rear = (x: number, y: number): V3 => {
    // seen from behind: the furthest back point of the surface
    const m = touch({ v: tail.v.map(([a, b, z]): V3 => [a, b, -z]), t: tail.t }, 2, x, y);
    return m ? [m[0], m[1], -m[2]] : [x, y, TAIL];
  };
  const back = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p;
    draw(q.flatMap((b, i): V3[] => { const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1)) : 1; return Array.from({ length: n }, (_, k) => rear(mix(a[0], b[0], (k + 1) / n), mix(a[1], b[1], (k + 1) / n))); }), rank, tone);
  };
  const duck: V3[] = [[0, 0.915, -2.2], [0.3, 0.912, -2.185], [0.52, 0.9, -2.13], [0.66, 0.875, -2.02], [0.72, 0.862, -1.86]];
  const root: V3[] = [[0, 0.925, -1.75], [0.3, 0.92, -1.75], [0.45, 0.91, -1.75], [0.61, 0.898, -1.75], [0.72, 0.87, -1.75]];
  c.strip(root, duck, 1, 'body', false);
  c.strip(duck, duck.map(([x, , z]): V3 => [x * 0.98, 0.765, z + 0.05]), 1, 'body', false);
  draw(duck, 1);
  back([[0, 0.525], [0.72, 0.525], [0.83, 0.5], [0.84, 0.26], [0.88, 0.2]], 1);
  back([[0, 0.672], [0.6, 0.672], [0.78, 0.655]], 2, 'trim');
  back([[0, 0.175], [0.3, 0.175], [0.62, 0.21], [0.88, 0.18]], 1, 'trim');
  back([[0.14, 0.31], [0.62, 0.3], [0.66, 0.21]], 1, 'trim');
  for (const x of [0.2, 0.34, 0.48]) c.plate([[x, 0.3, -2.25], [x, 0.14, -2.2], [x, 0.17, -2.02], [x, 0.3, -2.1]], 2, 'trim');
  const pipe = circle(0.056, 0.255, TAIL - 0.005, 0.048, 10);
  c.plate(pipe, 1, 'chrome');

  // ---- the wing: main plane, flap over its back edge, end plates, two necks that hold it from above.
  // Porsche gives no height for it, only that its upper edge is higher than the roof (1322 mm), a first on its production
  // cars; two photographs from the side, with the roof as the measure, put the end plates 1-2 cm above it, give or take 2
  const WING = 0.83;
  c.foil([0, WING].map((x) => ({ x, le: [-1.73, 1.23] as P2, te: [-2.03, 1.255] as P2, thick: 0.035 })), 1, 'body');
  c.foil([0, WING].map((x) => ({ x, le: [-1.99, 1.285] as P2, te: [-2.22, 1.33] as P2, thick: 0.025 })), 1, 'body');
  c.plate([[WING, 1.13, -1.69], [WING, 1.305, -1.7], [WING, 1.35, -2.24], [WING, 1.295, -2.25], [WING, 1.18, -2.14]], 1, 'body');
  const neck: P2[] = [[-1.62, 0.93], [-1.6, 1.15], [-1.63, 1.265], [-1.72, 1.315], [-1.9, 1.3], [-1.9, 1.265], [-1.74, 1.27], [-1.7, 1.23], [-1.68, 1.15], [-1.8, 0.905]];
  c.shell({ v: neck.map(([z, y]): V3 => [0.33, y, z]), t: [0, 1, 2, 3].map((k) => [k, k + 1, 9 - k]).concat([0, 1, 2, 3].map((k) => [k + 1, 8 - k, 9 - k])) as Mesh['t'] }, 'trim');
  draw(neck.map(([z, y]): V3 => [0.33, y, z]), 1, 'body', true);

  // ---- mirrors
  const glass: V3[] = [[0.85, 0.895, 0.45], [1.005, 0.905, 0.42], [1.012, 1, 0.42], [0.87, 1.01, 0.45]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.92, 0.35), mix(y, 0.945, 0.4), 0.58]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw(cup, 2, 'body', true);
  draw([[0.8, 0.9, 0.5], [0.88, 0.915, 0.49]], 2);

  /** round the corner under the ducktail, just off the surface */
  const corner = (x: number, y: number): V3 => [x, y, -2.185 - (0.76 - y) * 0.36 + swept(x, 0.34)];
  // the light: a narrow bar that widens at the corners and turns round them
  const bar: P2[] = [[0, 0.735], [0.3, 0.735], [0.5, 0.735], [0.68, 0.74], [0.8, 0.745], [0.87, 0.74], [0.9, 0.728], [0.86, 0.7], [0.72, 0.69], [0.5, 0.7], [0.3, 0.715], [0, 0.715]];
  return {
    id: 'porsche-911-gt3-rs',
    wheel: { rim: 0.73, spokes: 10, grooves: 3, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lens],
      tail: [bar.map(([x, y]) => corner(x, y))],
      reverse: [([[0.56, 0.44], [0.78, 0.44], [0.78, 0.405], [0.56, 0.405]] as P2[]).map(([x, y]) => rear(x, y))],
      beam: [0.76, 1.95],
    },
  };
}
