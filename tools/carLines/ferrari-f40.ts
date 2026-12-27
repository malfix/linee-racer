import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Ferrari F40, drawn by hand: no 3D model with a clear licence exists. From
 * the published size (4358 x 1970 x 1124 mm, wheelbase 2450, tyres 245/40 and
 * 335/35 ZR17) and from photographs: a camera was fitted to five of them (by
 * the wheels and the ends of the car) and the drawing laid over each, to move
 * what was out of place. The fits are off by about 10 pixels in 960, some
 * 3-5 cm on the car: that is how far the parts can be trusted. Left out:
 * badges, number plate, inside, the indicators beside the lamps, the mesh of
 * the grilles.
 *
 * The body is a grid: across it six points from the middle of the car to the
 * sill, along it one row of them for each place in BODY; round the wheels its
 * lower edge is the arch. The cabin stands on it, the wing grows out of it.
 *
 * x to the left, y from the ground, z forward, axles at ±1.225.
 */
const AXLE = 1.225, TAIL = -2.083, LIP = 0.135;

/** `bow`: how much further back the flank is than the middle; then height of the middle, and (x, y) of crease, crest, shoulder, rubbing strip */
type Place = [z: number, bow: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, sill: number];
const BODY: Place[] = [
  [2.275, 0.23, 0.375, 0.56, 0.375, 0.76, 0.375, 0.85, 0.372, 0.87, 0.365, LIP],
  [2.2, 0.21, 0.43, 0.56, 0.435, 0.77, 0.43, 0.87, 0.405, 0.89, 0.368, LIP],
  [2.0, 0.16, 0.54, 0.56, 0.55, 0.79, 0.545, 0.89, 0.475, 0.912, 0.374, LIP],
  [1.8, 0.09, 0.625, 0.56, 0.645, 0.8, 0.64, 0.905, 0.545, 0.924, 0.38, LIP],
  [1.572, 0, 0.7, 0.56, 0.725, 0.8, 0.725, 0.912, 0.615, 0.932, 0.388, LIP],
  [AXLE, 0, 0.775, 0.55, 0.79, 0.8, 0.785, 0.912, 0.68, 0.935, 0.4, LIP],
  [0.878, 0, 0.83, 0.54, 0.825, 0.795, 0.79, 0.9, 0.68, 0.928, 0.408, LIP],
  [0.4, 0, 0.83, 0.54, 0.82, 0.795, 0.77, 0.888, 0.67, 0.918, 0.42, LIP],
  [-0.4, 0, 0.83, 0.54, 0.83, 0.805, 0.795, 0.905, 0.695, 0.93, 0.438, LIP],
  [-0.858, 0, 0.83, 0.54, 0.84, 0.85, 0.82, 0.95, 0.73, 0.975, 0.448, LIP],
  [-AXLE, 0, 0.83, 0.54, 0.845, 0.865, 0.835, 0.962, 0.745, 0.985, 0.456, LIP],
  [-1.592, 0, 0.83, 0.54, 0.84, 0.87, 0.84, 0.958, 0.73, 0.98, 0.462, 0.19],
  [-2.06, 0, 0.8, 0.54, 0.8, 0.86, 0.8, 0.935, 0.7, 0.955, 0.468, 0.2],
];
const WHEELS = [{ z: AXLE, y: 0.3, r: 0.347, top: 0.335 }, { z: -AXLE, y: 0.32, r: 0.367, top: 0.355 }];

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [172, 155, 135, 112, 90, 68, 45, 25, 8].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number, sill: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return sill;
}

function row(z: number, low: number): V3[] {
  const [, bow, c, kx, ky, sx, sy, tx, ty, rx, ry] = place(z);
  const back = (x: number): number => z - bow * (x / 0.87) ** 2.6;
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [rx - (low < ry ? 0.012 : 0), low]] as P2[]).map(([x, y]): V3 => [x, y, back(x)]);
}

export const joined = (rows: V3[][]): Mesh => {
  const n = rows[0].length, t: Mesh['t'] = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) {
    const a = i * n + j, c = a + n;
    t.push([a, a + 1, c], [a + 1, c + 1, c]);
  }
  return { v: rows.flat(), t };
};

/** the point of a surface seen along an axis (0 from the side, 1 from above, 2 from the front), a hair in front of it */
export function touch(m: Mesh, axis: 0 | 1 | 2, a: number, b: number): V3 | null {
  const [u, v] = [0, 1, 2].filter((i) => i !== axis);
  let best = -Infinity;
  for (const [i, j, l] of m.t) {
    const [p, q, r] = [m.v[i], m.v[j], m.v[l]];
    const d = (q[u] - p[u]) * (r[v] - p[v]) - (r[u] - p[u]) * (q[v] - p[v]);
    if (Math.abs(d) < 1e-9) continue;
    const s = ((a - p[u]) * (r[v] - p[v]) - (r[u] - p[u]) * (b - p[v])) / d, t = ((q[u] - p[u]) * (b - p[v]) - (a - p[u]) * (q[v] - p[v])) / d;
    if (s >= -1e-4 && t >= -1e-4 && s + t <= 1.0002) best = Math.max(best, p[axis] + s * (q[axis] - p[axis]) + t * (r[axis] - p[axis]));
  }
  if (best === -Infinity) return null;
  const out: V3 = [0, 0, 0];
  out[u] = a; out[v] = b; out[axis] = best + 0.005;
  return out;
}

export const circle = (x: number, y: number, z: number, r: number, n = 12): V3[] =>
  Array.from({ length: n }, (_, i): V3 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI), z]);

export function ferrariF40(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03)) : 1; // close steps: a longer one would cut under a ridge
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
  };

  // ---- the body
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].sort((a, b) => b - a);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const sill = place(z)[11], e = edge(z, sill);
    const first = WHEELS.some((w) => Math.abs(arch(w)[8][0] - z) < 1e-6), last = WHEELS.some((w) => Math.abs(arch(w)[0][0] - z) < 1e-6);
    return first ? [row(z, sill), row(z, e)] : last ? [row(z, e), row(z, sill)] : [row(z, e)];
  });
  const body = joined(rows);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);

  // the bumper: upright, it leans in a little towards the lip
  const brow = rows[0].slice(0, 5), chin = brow.map(([x, , z]): V3 => [x * 0.985, LIP, z - 0.015]);
  const bumper = joined([brow, chin]);
  c.shell(bumper, 'body');
  draw([...chin, ...rows.filter((r) => r[5][2] > 1.5 && r[5][1] < 0.2).map((r) => r[5])], 1);

  // the rubbing strip runs round the whole car, broken only by the wheels
  const strip = rows.map((r): V3 => [r[4][0] + 0.004, r[4][1], r[4][2]]).filter((_, i) => rows[i][4][1] > rows[i][5][1] + 0.01);
  draw([...brow.slice(0, 4).map((p): V3 => [p[0], p[1], p[2] + 0.004]), ...strip.filter((p) => p[2] > 1.5)], 1);
  draw(strip.filter((p) => Math.abs(p[2]) < 0.95), 1);
  draw([...strip.filter((p) => p[2] < -1.5), [0.955, 0.468, TAIL], [0, 0.468, TAIL]], 1);

  // arches and sill
  for (const w of WHEELS) {
    const a = arch(w).map(([z, y]): V3 => [place(z)[9] + 0.003, y, z]);
    draw([[a[0][0], place(a[0][2])[11], a[0][2]], ...a, [a[8][0], place(a[8][2])[11], a[8][2]]], 1);
  }
  draw([[0.92, LIP, 0.878], [0.906, LIP, 0.4], [0.918, LIP, -0.4], [0.963, LIP, -0.858]], 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = LIP + 0.01;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2], [0.6, FLOOR, 2], [0.6, FLOOR, -1.7], [0, FLOOR, -1.7]);
  face([0.6, FLOOR, 2], [0.6, 0.5, 2], [0.6, 0.7, 1.6], [0.6, 0.7, -1.7], [0.6, FLOOR, -1.7]);
  for (const w of WHEELS) {
    const a = arch(w);
    for (let i = 1; i < a.length; i++) face([0.92, a[i - 1][1], a[i - 1][0]], [0.92, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[8]]) face([0.6, 0.2, e[0]], [0.92, 0.2, e[0]], [0.92, e[1], e[0]], [0.6, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: grille mouth, side ducts, lamps under their covers, pop-ups, creases, NACA ducts
  const front = (p: P2[], rank: Rank, closed = false): void => lay(bumper, 2, p, rank, 'body', closed);
  front([[0, 0.335], [0.46, 0.335], [0.5, 0.31], [0.43, 0.255], [0, 0.245]], 1);
  front([[0.6, 0.325], [0.76, 0.325], [0.76, 0.225], [0.63, 0.225]], 1, true);
  top([[0.55, 1.93], [0.55, 1.5], [0.54, 1], [0.56, 0.86]], 1);
  top([[0.575, 2.15], [0.565, 1.9], [0.845, 1.84], [0.865, 1.96], [0.82, 2.06]], 1, 'glass', true);
  top([[0.575, 1.86], [0.575, 1.6], [0.8, 1.57], [0.83, 1.8]], 1, 'body', true);
  top([[0.2, 1.35], [0.31, 1.35], [0.275, 1.48], [0.235, 1.48]], 1, 'body', true);

  // ---- cabin: roof, windscreen, and the engine cover between the two sails
  const roof: V3[][] = [
    [[0, 1.092, 0.3], [0.4, 1.08, 0.27], [0.53, 1.055, 0.24]],
    [[0, 1.124, -0.02], [0.4, 1.113, -0.02], [0.56, 1.075, -0.02]],
    [[0, 1.118, -0.4], [0.4, 1.106, -0.4], [0.565, 1.065, -0.4]],
    [[0, 1.075, -0.72], [0.4, 1.064, -0.72], [0.57, 1.02, -0.72]],
    [[0, 0.97, -1.1], [0.4, 0.96, -1.1], [0.585, 0.935, -1.1]],
    [[0, 0.85, -1.52], [0.4, 0.85, -1.52], [0.6, 0.845, -1.52]],
  ];
  const cowl: V3[] = [[0, 0.835, 0.98], [0.5, 0.838, 0.85], [0.735, 0.806, 0.62]];
  const belt: V3[] = [cowl[2], [0.755, 0.785, 0.24], [0.76, 0.785, -0.02], [0.765, 0.795, -0.4], [0.775, 0.82, -0.72], [0.76, 0.84, -1.1], [0.7, 0.842, -1.52]];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  c.shell(joined([cowl, roof[0]]), 'glass');
  const eave = [roof[0][2], ...roof.map((r) => r[2])];
  c.shell(joined(eave.map((p, i): V3[] => [p, belt[i]])), 'body');
  draw([...cowl, roof[0][2]], 1, 'glass');
  draw(roof[0], 1);
  draw(eave.slice(1, 5), 1);
  // the windows, on the slope between eave (k = 0) and belt (k = 1)
  const pane = (z: number, k: number): V3 => {
    const i = Math.max(2, belt.findIndex((p) => p[2] <= z)), t = (belt[i - 1][2] - z) / (belt[i - 1][2] - belt[i][2]);
    return [0, 1, 2].map((q) => mix(mix(eave[i - 1][q], eave[i][q], t), mix(belt[i - 1][q], belt[i][q], t), k) + (q ? 0 : 0.004)) as V3;
  };
  const pillar = (k: number): V3 => [mix(eave[0][0], cowl[2][0], k) + 0.004, mix(eave[0][1], cowl[2][1], k), mix(eave[0][2], cowl[2][2], k) - 0.06];
  draw([pillar(0.94), pillar(0.1), pane(-0.02, 0.1), pane(-0.4, 0.12), pane(-0.4, 0.94), pane(-0.02, 0.96), pane(0.24, 0.96)], 1, 'glass', true);
  draw([pane(-0.43, 0.12), pane(-0.56, 0.16), pane(-0.86, 0.86), pane(-0.72, 0.89), pane(-0.43, 0.94)], 1, 'glass', true);
  // the cover: clear, with its two ranks of louvres
  const lid = (p: P2[], rank: Rank, closed = false): void => lay(cabin, 1, p, rank, 'glass', closed);
  lid([[0, -0.76], [0.5, -0.77], [0.555, -0.86], [0.575, -1.36], [0.5, -1.47], [0, -1.51]], 1);
  for (const z of [-0.86, -0.97, -1.08, -1.19, -1.3]) lid([[0.07, z], [0.45, z], [0.45, z - 0.045], [0.07, z - 0.045]], 2, true);

  // ---- flank: door, ducts, slots
  flank([[0.76, 0.745], [0.76, 0.225], [-0.2, 0.225], [-0.33, 0.33], [-0.395, 0.5], [-0.41, 0.735]], 1);
  flank([[-0.41, 0.735], [-0.565, 0.735], [-0.575, 0.6], [-0.4, 0.585]], 1);
  flank([[-0.4, 0.37], [-0.7, 0.395], [-0.67, 0.265]], 1, 'body', true);
  flank([[0.83, 0.74], [0.8, 0.45], [0.82, 0.2]], 2, 'trim');
  for (let i = 0; i < 4; i++) flank([[-1.745 - i * 0.055, 0.7], [-1.75 - i * 0.055, 0.52]], 1);

  // ---- tail: the dark panel with the lamps, the bumper with the exhausts
  const back: V3[] = [[0, 0.8, -2.06], [0.86, 0.8, -2.06], [0.935, 0.7, -2.06], [0.955, 0.468, TAIL], [0, 0.468, TAIL]];
  const low: V3[] = [[0, 0.468, TAIL], [0.955, 0.468, TAIL], [0.945, 0.2, -2.05], [0.62, 0.2, -2.05], [0.5, 0.235, -2.055], [0, 0.235, -2.055]];
  c.plate(back, 1, 'body', false);
  c.plate(low, 1, 'body', false);
  draw([[0.98, 0.19, -1.592], ...low.slice(2)], 1);
  draw(low.slice(1, 3), 1);
  draw([[0, 0.785, -2.068], [0.835, 0.785, -2.068], [0.86, 0.49, -2.09], [0, 0.49, -2.09]], 1, 'trim');
  const mouth: V3[] = [[0, 0.355, -2.09], [0.14, 0.355, -2.09], [0.17, 0.325, -2.09], [0.17, 0.275, -2.09], [0.14, 0.245, -2.09], [0, 0.245, -2.09]];
  c.plate(mouth, 2, 'trim', false);
  draw(mouth, 2, 'trim');
  for (const x of [0, 0.094]) {
    const p = circle(x, 0.3, -2.096, 0.042, 8);
    c.line([...p, p[0]], 1, 'chrome', x > 0);
  }

  // the red reflectors in the bumper
  draw([[0.62, 0.39, -2.088], [0.78, 0.39, -2.088], [0.78, 0.325, -2.08], [0.62, 0.325, -2.08]], 2, 'body', true);

  // the slots in the deck behind the cover
  for (const z of [-1.68, -1.76]) top([[0.24, z], [0.62, z]], 2);

  // ---- the wing: a blade across two uprights that are the flanks going on upwards
  const lean = (y: number): number => mix(0.862, 0.83, (y - 0.8) / 0.29);
  const fin: P2[] = [[-1.5, 0.842], [-1.66, 0.88], [-1.75, 0.98], [-1.8, 1.095]];
  const outer = fin.map(([z, y]): V3 => [lean(y), y, z]), rear = fin.map(([, y]): V3 => [lean(y), y, -2.066]);
  const moved = (p: V3[], by: number): V3[] => p.map(([x, y, z]): V3 => [x + by, y, z]), WIDE = -0.055;
  c.shell(joined([moved(rear, WIDE), moved(outer, WIDE), outer, rear, moved(rear, WIDE)]), 'body');
  // the lines stand a hair off the faces, or they would break up seen along them
  draw([...moved([...outer, rear[3], [0.86, 0.8, -2.066], [0.935, 0.7, -2.066]], 0.004), [0.957, 0.468, TAIL]], 1);
  draw(moved(outer, WIDE - 0.004), 2);
  draw(moved([rear[3], rear[0]], WIDE - 0.004), 1);
  c.foil([0, 0.83].map((x) => ({ x, le: [-1.8, 1.095] as P2, te: [-2.07, 1.095] as P2, thick: 0.03 })), 1, 'body');
  // from behind the far edge lies just under the crest of the blade: its line stands on the crest
  draw([[0, 1.108, -1.85], [0.83, 1.108, -1.85]], 1);

  // ---- mirrors
  const glass: V3[] = [[0.835, 0.8, 0.52], [0.985, 0.805, 0.5], [0.99, 0.905, 0.5], [0.85, 0.91, 0.52]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.9, 0.35), mix(y, 0.84, 0.4), 0.64]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw(cup, 2, 'body', true);
  for (const i of [1, 2]) draw([glass[i], cup[i]], 2);
  draw([[0.77, 0.79, 0.56], [0.87, 0.82, 0.56]], 2);

  return {
    id: 'ferrari-f40',
    wheel: { rim: 0.68, spokes: 5, grooves: 3, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [([[0.6, 2.03], [0.6, 1.94], [0.71, 1.92], [0.71, 2.01]] as P2[]).map(([x, z]) => touch(body, 1, x, z)!)],
      tail: [circle(0.56, 0.645, -2.095, 0.075), circle(0.74, 0.645, -2.095, 0.075)],
      reverse: [([[0.62, 0.39], [0.78, 0.39], [0.78, 0.325], [0.62, 0.325]] as P2[]).map(([x, y]): V3 => [x, y, -2.088])],
      beam: [0.6, 2],
    },
  };
}
