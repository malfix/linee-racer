import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import { Panels } from './land-rover-defender-90';
import type { V3 } from './views';

/**
 * Renault 5 Turbo 2, drawn by hand on the measurements of the 3D model
 * "Renault 5 Turbo Low Poly" by Cosmo (CC BY 4.0), a car of flat facets: planes
 * placed by hand keep its folds sharp, where fromModel.ts would melt them.
 *
 * The model, scaled to the real wheelbase (2.43 m), was 2.5% narrow, 1% low
 * and 1% short of the published 3.664 x 1.752 x 1.323 m: corrected here. From
 * photographs of the Turbo 2: round arches over tyres of the real two sizes
 * (the model has four equal wheels under angular ones), the lamps in three
 * parts, the frame of the bonnet slats, the slope of the front bumper. Left
 * out: badges, lettering, number plates (only the panel for the rear one),
 * wipers, inside, and the exhaust and the filler cap, which are on one side
 * only (the format is symmetrical).
 *
 * x to the left, y from the ground, z forward, axles at ±1.215.
 */
type P = [number, number];

const LEFT: V3 = [1, 0, 0], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** straight between the points of a table, sorted by its first column */
const read = (t: P[], v: number): number => {
  if (v <= t[0][0]) return t[0][1];
  const i = t.findIndex((p) => p[0] >= v);
  if (i < 0) return t[t.length - 1][1];
  const [a, x] = t[i - 1], [b, y] = t[i];
  return b - a < 1e-9 ? y : mix(x, y, (v - a) / (b - a));
};

const SILL = 0.28, BELT = 0.835, RAIL = 1.235;

/** the flank from the arches up to the waist, tail to nose: five points (x, y) at each place; the rear corner leans with the tail */
const TAIL_Z = [-1.575, -1.5, -1.44, -1.44, -1.45];
const COLUMNS: { z: number; p: P[] }[] = [
  { z: -1.4, p: [[0.876, 0.665], [0.857, 0.705], [0.822, 0.765], [0.752, 0.805], [0.675, BELT]] },
  { z: -1, p: [[0.876, 0.665], [0.852, 0.705], [0.82, 0.765], [0.752, 0.805], [0.675, BELT]] },
  { z: -0.72, p: [[0.852, 0.665], [0.843, 0.705], [0.812, 0.765], [0.75, 0.805], [0.676, BELT]] },
  { z: -0.6, p: [[0.782, 0.665], [0.778, 0.705], [0.764, 0.765], [0.735, 0.805], [0.676, BELT]] },
  { z: -0.5, p: [[0.729, 0.665], [0.726, 0.705], [0.715, 0.765], [0.704, 0.805], [0.676, BELT]] },
  { z: 0, p: [[0.73, 0.665], [0.726, 0.705], [0.71, 0.765], [0.692, 0.805], [0.671, BELT]] },
  { z: 0.6, p: [[0.73, 0.665], [0.725, 0.705], [0.703, 0.765], [0.69, 0.805], [0.668, BELT]] },
  { z: 0.78, p: [[0.731, 0.64], [0.721, 0.7], [0.703, 0.76], [0.685, 0.8], [0.658, 0.832]] },
  { z: 0.86, p: [[0.768, 0.615], [0.735, 0.655], [0.72, 0.7], [0.697, 0.755], [0.656, 0.821]] },
  { z: 1, p: [[0.798, 0.61], [0.75, 0.65], [0.722, 0.7], [0.698, 0.745], [0.655, 0.802]] },
  { z: 1.2, p: [[0.794, 0.61], [0.748, 0.65], [0.712, 0.695], [0.69, 0.73], [0.65, 0.778]] },
  { z: 1.4, p: [[0.779, 0.61], [0.728, 0.65], [0.697, 0.69], [0.675, 0.715], [0.64, 0.758]] },
  { z: 1.57, p: [[0.75, 0.61], [0.69, 0.655], [0.668, 0.695], [0.64, 0.722], [0.6, 0.745]] },
];
/** half width of the flank at the sill, along the car */
const LOW: P[] = [[-1.575, 0.862], [-1.4, 0.876], [-0.86, 0.876], [-0.72, 0.862], [-0.6, 0.79], [-0.5, 0.724], [0, 0.738], [0.78, 0.738], [0.86, 0.776], [1, 0.8], [1.2, 0.8], [1.4, 0.788], [1.57, 0.768]];

/** the tail, bumper to waist: six points across, from the middle to the corner of the flank */
const TAIL: V3[][] = [
  [[0, 0.46, -1.764], [0.4, 0.46, -1.745], [0.6, 0.46, -1.724], [0.705, 0.46, -1.7], [0.8, 0.46, -1.655], [0.862, 0.46, -1.575]],
  [[0, 0.625, -1.764], [0.4, 0.625, -1.745], [0.6, 0.625, -1.724], [0.705, 0.625, -1.7], [0.8, 0.625, -1.655], [0.868, 0.625, TAIL_Z[0]]],
  [[0, 0.7, -1.7], [0.4, 0.7, -1.682], [0.598, 0.7, -1.655], [0.693, 0.7, -1.605], [0.79, 0.7, -1.555], [0.85, 0.7, TAIL_Z[1]]],
  [[0, 0.765, -1.645], [0.4, 0.765, -1.626], [0.594, 0.765, -1.592], [0.683, 0.765, -1.525], [0.755, 0.765, -1.49], [0.81, 0.765, TAIL_Z[2]]],
  [[0, 0.805, -1.61], [0.4, 0.805, -1.59], [0.59, 0.805, -1.557], [0.677, 0.805, -1.485], [0.71, 0.805, -1.465], [0.745, 0.805, TAIL_Z[3]]],
  [[0, BELT, -1.585], [0.4, BELT, -1.565], [0.586, BELT, -1.53], [0.672, BELT, TAIL_Z[4]], [0.672, BELT, TAIL_Z[4]], [0.672, BELT, TAIL_Z[4]]],
  [[0, RAIL, -1.216], [0.4, RAIL, -1.195], [0.51, RAIL, -1.168], [0.578, RAIL, -1.1], [0.578, RAIL, -1.1], [0.578, RAIL, -1.1]],
];
/** the nose: across at five heights, the outermost point being the corner of the flank */
const NOSE: V3[][] = [
  [[0, 0.48, 1.7], [0.4, 0.48, 1.704], [0.62, 0.48, 1.684], [0.72, 0.48, 1.65], [0.768, 0.48, 1.57]],
  [[0, 0.61, 1.692], [0.4, 0.61, 1.69], [0.62, 0.61, 1.668], [0.705, 0.61, 1.63], [0.75, 0.61, 1.57]],
  [[0, 0.655, 1.68], [0.4, 0.655, 1.676], [0.62, 0.655, 1.653], [0.662, 0.655, 1.625], [0.69, 0.655, 1.57]],
  [[0, 0.695, 1.664], [0.4, 0.695, 1.66], [0.61, 0.695, 1.636], [0.645, 0.695, 1.612], [0.668, 0.695, 1.57]],
  [[0, 0.722, 1.645], [0.4, 0.722, 1.64], [0.595, 0.722, 1.615], [0.62, 0.722, 1.6], [0.64, 0.722, 1.57]],
];
/** a point on a surface given by rows, at a distance from the middle and a height */
const onRows = (rows: V3[][], x: number, y: number, out: number): V3 => {
  const i = Math.max(1, Math.min(rows.length - 1, rows.findIndex((r) => r[0][1] >= y - 1e-9)));
  const z = (r: V3[]): number => read(r.map((p): P => [p[0], p[2]]), x);
  return [x, y, mix(z(rows[i - 1]), z(rows[i]), (y - rows[i - 1][0][1]) / (rows[i][0][1] - rows[i - 1][0][1])) + out];
};
const T = (x: number, y: number): V3 => onRows(TAIL, x, y, -0.005);
const F = (x: number, y: number): V3 => onRows(NOSE, x, y, 0.005);

/** half width of the flank at a place on it */
const side = (z: number, y: number): number => {
  const all = [{ z: -1.575, p: TAIL.slice(1, 6).map((r): P => [r[5][0], r[5][1]]) }, ...COLUMNS];
  const at = (c: { z: number; p: P[] }): number => read([[SILL, read(LOW, c.z)], ...c.p.map(([x, h]): P => [h, x])], y);
  return read(all.map((c): P => [c.z, at(c)]), z);
};
/** half width of the cabin at a height */
const cabin = (y: number): number => read([[BELT, 0.675], [RAIL, 0.584]], y);

/** radius of the opening over each tyre (190/55-340 in front, 220/55-365 behind), and the height of its two ends */
const N = 16;
const arch = (z: number, hub: number, r: number, ends: P): P[] => {
  const a = ends.map((y) => Math.asin((y - hub) / r)), from = Math.PI - a[0];
  return Array.from({ length: N + 1 }, (_, i): P => { const t = from + ((a[1] - from) * i) / N; return [z + r * Math.cos(t), hub + r * Math.sin(t)]; });
};
const REAR = arch(-1.215, 0.303, 0.34, [0.29, SILL]), FRONT = arch(1.215, 0.275, 0.312, [SILL, 0.215]);
/** where an arch is at a height, on its rear (s < 0) or front side */
const reach = (a: P[], y: number, s: number): number => read(a.slice(s < 0 ? 0 : N / 2, s < 0 ? N / 2 : N + 1).map(([z, h]): P => [h, z]).sort((p, q) => p[0] - q[0]), y);

export function renault5Turbo2(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line on the flank, with a point wherever it bends between the given ones */
  const flank = (p: P[], rank: Rank, tone: Tone = 'body', closed = false, before: V3[] = []): void => {
    const q = closed ? [...p, p[0]] : p;
    draw([...before, ...q.flatMap(([z, y], i): V3[] => {
      const n = i ? Math.max(1, Math.ceil(Math.hypot(z - q[i - 1][0], y - q[i - 1][1]) / 0.04)) : 1;
      return Array.from({ length: n }, (_, k): V3 => {
        const [a, b] = i ? [mix(q[i - 1][0], z, (k + 1) / n), mix(q[i - 1][1], y, (k + 1) / n)] : [z, y];
        return [side(a, b) + 0.004, b, a];
      });
    })], rank, tone);
  };
  const glass = (p: P[], rank: Rank, tone: Tone): void => draw(p.map(([z, y]): V3 => [cabin(y) + 0.004, y, z]), rank, tone, true);

  // ---- the flank: below, a strip cut by the two arches; above, the flares and the waist
  const b = new Panels();
  const corner = TAIL.slice(1, 6).map((r) => r[5]);
  const cols: V3[][] = [corner, ...COLUMNS.map(({ z, p }) => p.map(([x, y]): V3 => [x, y, z]))];
  const row = (k: number): V3[] => cols.map((q) => q[k]);
  const foot: P[] = [[-1.575, 0.29], ...REAR, ...[-0.72, -0.6, -0.5, 0, 0.6, 0.78].map((z): P => [z, SILL]), ...FRONT, [1.57, 0.215]];
  const above = (z: number): V3 => { const r = row(0); return [read(r.map((p): P => [p[2], p[0]]), z), read(r.map((p): P => [p[2], p[1]]), z), z]; };
  b.strip(foot.map(([z, y]): V3 => [read(LOW, z), y, z]), foot.map(([z]) => above(z)), LEFT);
  for (let k = 1; k < 5; k++) b.strip(row(k - 1), row(k), [1, 0.4, 0]);

  // ---- the cabin
  const waist: V3[] = [corner[4], [0.676, BELT, -0.5], [0.672, BELT, 0.3], [0.664, 0.843, 0.54]];
  const rail: V3[] = [TAIL[6][3], [0.584, RAIL, -0.5], [0.584, RAIL, 0], [0.578, 1.232, 0.19]];
  b.strip(waist, rail, LEFT).face([[0.668, BELT, 0.6], waist[3], [0.672, BELT, 0.3]], LEFT);
  const ZR = [-1.1, -0.5, 0, 0.19];
  const edge = ZR.map((z, i): V3 => [[0.53, 0.54, 0.54, 0.52][i], [1.277, 1.281, 1.275, 1.255][i], z]);
  const ridge = ZR.map((z, i): V3 => [0.38, [1.304, 1.306, 1.296, 1.272][i], z + [-0.02, 0, 0, 0.02][i]]);
  const crown = ZR.map((z, i): V3 => [0, [1.316, 1.317, 1.306, 1.28][i], z + [-0.03, 0, 0, 0.045][i]]);
  b.strip(rail, edge, [1, 1, 0]).strip(edge, ridge, UP).strip(ridge, crown, UP);

  // ---- bonnet and wings, scuttle to nose
  const wing = [[0.664, 0.843, 0.54] as V3, ...row(4).slice(8)];
  const HY: [number, number, number][] = [[0.862, 0.862, 0.857], [0.854, 0.852, 0.848], [0.845, 0.843, 0.838], [0.829, 0.827, 0.822], [0.806, 0.803, 0.798], [0.782, 0.779, 0.774], [0.754, 0.752, 0.75]];
  const HZ = [0.71, 0.78, 0.86, 1, 1.2, 1.4, 1.57];
  const hood = HZ.map((z, i): V3[] => [[0, HY[i][0], z], [0.4, HY[i][1], i ? z : 0.675], [i === 6 ? 0.58 : 0.597, HY[i][2], i ? z : 0.61]]);
  const lane = (k: number): V3[] => hood.map((h) => h[k]);
  b.strip(wing.slice(-7).map((p, i) => (i ? p : wing[0])), lane(2), UP).strip(lane(2), lane(1), UP).strip(lane(1), lane(0), UP);
  for (let i = 1; i < NOSE.length; i++) b.strip(NOSE[i - 1], NOSE[i], AHEAD);
  b.strip(NOSE[4].map((p, i): V3 => (i < 4 ? p : row(4)[row(4).length - 1])), [hood[6][0], hood[6][1], hood[6][2], row(4)[row(4).length - 1], row(4)[row(4).length - 1]], [0, 1, 1]);

  // ---- windscreen and tail
  const low: V3[] = [[0, 0.866, 0.7], [0.4, 0.864, 0.665], [0.597, 0.858, 0.605], waist[3]], high: V3[] = [crown[3], ridge[3], edge[3], rail[3]];
  b.strip(low, high, [0, 1, 1]);
  for (let i = 1; i < TAIL.length; i++) b.strip(TAIL[i - 1], TAIL[i], BACK);
  b.strip(TAIL[6].slice(0, 4), [crown[0], ridge[0], edge[0], rail[0]], [0, 1, -1]);
  c.shell({ v: b.v, t: b.t }, 'body');

  // ---- wells and floor, dark
  const u = new Panels(), IN = 0.5;
  for (const [o, z] of [[REAR, -1.215], [FRONT, 1.215]] as const) for (let i = 1; i < o.length; i++) {
    const [p, q] = [o[i - 1], o[i]], x = (d: P): number => read(LOW, d[0]);
    u.face([[x(p), p[1], p[0]], [x(q), q[1], q[0]], [IN, q[1], q[0]], [IN, p[1], p[0]]], [0, 0.29 - p[1], z - p[0]]);
  }
  u.face([[IN, 0.24, -1.6], [IN, 0.24, 1.6], [IN, 0.62, 1.6], [IN, 0.62, -1.6]], LEFT).face([[0, 0.24, -1.6], [IN, 0.24, -1.6], [IN, 0.24, 1.6], [0, 0.24, 1.6]], DOWN);
  // the skirt under the doors, wider and wider towards the rear wheel
  const skirt: P[] = [[-0.873, 0.88], [-0.72, 0.876], [-0.58, 0.834], [0, 0.794], [0.6, 0.768], [0.903, 0.788]];
  const hem = skirt.map(([z, x]): V3 => [x, 0.195, z]), top = skirt.map(([z, x]): V3 => [Math.max(x - 0.012, read(LOW, z) + 0.004), SILL, z]);
  u.strip(hem, top, LEFT).strip(top, skirt.map(([z]): V3 => [read(LOW, z) - 0.01, SILL, z]), UP);
  c.shell({ v: u.v, t: u.t }, 'trim');
  draw(hem, 1, 'trim');
  draw(top, 1);

  // ---- the lines of the flank
  // the arches: down to the sill at one end, only to the top of the bumper at the other, whose own end goes on from there
  flank([[reach(REAR, 0.485, -1), 0.485], ...REAR.filter(([z, y]) => z > -1.215 || y > 0.485)], 1);
  flank([...FRONT.filter(([z, y]) => z < 1.215 || y > 0.535), [reach(FRONT, 0.535, 1), 0.535]], 1);
  flank([[1.57, 0.655], [1.2, 0.65], [1, 0.65], [0.86, 0.635], [0.78, 0.54], [0.735, SILL]], 1, 'body', false, [F(0.632, 0.655), F(0.662, 0.655)]); // the edge of the front flare, from the lamp
  draw([...row(3).slice(0, 3), [0.8, 0.775, -0.715]].map(([x, y, z]): V3 => [x + 0.006, y + 0.007, z]), 1);
  flank([[-0.708, 0.71], [-0.7, 0.765], [-0.6, 0.795], [-0.5, 0.826]], 1); // and the fold that brings it to the door // the shoulder of the rear one
  draw([T(0.672, BELT), ...[-1.3, -0.5, 0.3].map((z): V3 => [cabin(BELT) + 0.008, BELT + 0.002, z]), [0.668, 0.845, 0.54]], 1);
  flank([[0.64, SILL], [0.63, 0.6], [0.6, 0.73], [0.52, 0.825]], 1); // the door
  flank([[-0.495, SILL], [-0.495, 0.7], [-0.465, 0.79], [-0.43, 0.83]], 1);
  flank([[-0.42, 0.735], [-0.42, 0.76], [-0.35, 0.76], [-0.35, 0.735]], 3, 'trim', true);
  // the intakes in the front of the flares: two grilles one over the other, the lower one narrower
  const back = (y: number): number => mix(-0.655, -0.712, (y - 0.3) / 0.4);
  for (const [y0, y1] of [[0.3, 0.485], [0.51, 0.7]]) {
    flank([[-0.522, y0], [-0.522, y1], [back(y1), y1], [back(y0), y0]], 1, 'trim', true);
    for (let k = 1; k < 4; k++) { const y = mix(y0, y1, k / 4); draw([[side(-0.522, y) + 0.004, y, -0.522], [side(-0.6, y) + 0.004, y, -0.6], [side(back(y), y) + 0.004, y, back(y)]], 2, 'trim'); }
  }

  // ---- side windows, and the dark gutter from the scuttle to the tail
  glass([[0.38, 0.85], [0.1, 1.17], [0.03, 1.21], [-0.4, 1.21], [-0.4, 0.85]], 1, 'glass');
  glass([[-0.465, 0.85], [-0.465, 1.21], [-0.92, 1.21], [-0.985, 1.18], [-1.235, 0.9], [-1.225, 0.85]], 1, 'glass');
  const lift = ([x, y, z]: V3): V3 => [x ? x + 0.004 : 0, y + 0.004, z];
  draw([waist[3], rail[3], rail[2], rail[1], rail[0]].map(lift), 1);
  draw([low[2], high[2], edge[2], edge[1], edge[0]].map(lift), 1, 'trim');
  draw(high.map(([x, y, z]): V3 => [x, y + 0.008, z + 0.006]), 1);

  // ---- the lip over the tailgate
  const lipIn: V3[] = [[0, 1.316, -1.13], [0.38, 1.304, -1.12], [0.53, 1.277, -1.1], [0.584, RAIL, -1.07]], lipOut: V3[] = [[0, 1.323, -1.262], [0.38, 1.312, -1.25], [0.535, 1.284, -1.215], [0.588, RAIL - 0.012, -1.13]];
  c.strip(lipIn, lipOut, 1, 'trim', false);
  const under = lipOut.map(([x, y, z]): V3 => [x, y - 0.028, z + 0.012]);
  c.strip(lipOut, under, 1, 'trim', false);
  draw(lipOut.map(lift), 1, 'trim'); draw(under, 2, 'trim');

  // ---- windscreen and tailgate glass
  const pane = (p: P[]): V3[] => p.map(([x, k]): V3 => {
    const at = (r: V3[], i: 1 | 2): number => read(r.map((q): P => [q[0], q[i]]), x);
    return [x, mix(at(low, 1), at(high, 1), k) + 0.004, mix(at(low, 2), at(high, 2), k) + 0.006];
  });
  draw(pane([[0, 0.08], [0.4, 0.08], [0.585, 0.09], [0.5, 0.9], [0.47, 0.94], [0.36, 0.95], [0, 0.95]]), 1, 'glass');
  draw([T(0, 0.875), T(0.4, 0.878), T(0.485, 0.885), T(0.498, 0.905), T(0.495, 0.98), T(0.455, 1.205), T(0.425, 1.222), T(0.4, 1.225), T(0, 1.23)], 1, 'glass');

  // ---- the tail: lamps, the slats in the pillar over them and in the flare beside them
  const lampOut = (y: number): number => read([[0.63, 0.7], [0.7, 0.692], [0.765, 0.682], [BELT, 0.668]], y);
  const lens = (y0: number, y1: number): V3[] => [T(0.6, y0), T(0.605, y1), T(lampOut(y1), y1), ...[0.7, 0.765].filter((y) => y > y0 && y < y1).reverse().map((y) => T(lampOut(y), y)), T(lampOut(y0), y0)];
  draw([T(0.605, 0.7), T(0.692, 0.7)], 2, 'trim');
  draw([T(0.603, BELT), T(0.53, 1.215), T(0.565, 1.215), T(0.655, 0.85)], 1, 'trim');
  for (let k = 1; k < 5; k++) { const y = mix(0.85, 1.215, k / 5); draw([T(mix(0.603, 0.53, k / 5), y), T(mix(0.655, 0.565, k / 5), y)], 3, 'trim'); }
  const vent = (y: number): number => read([[0.63, 0.808], [0.66, 0.825], [0.7, 0.806], [0.74, 0.77], [0.77, 0.72]], y);
  draw([T(0.714, 0.63), ...[0.63, 0.66, 0.7, 0.74, 0.77].map((y) => T(vent(y), y)), T(0.696, 0.77), T(0.706, 0.7)], 1, 'trim', true);
  for (const y of [0.66, 0.69, 0.72, 0.745]) draw([T(0.71 - (y - 0.63) * 0.1, y), T(vent(y), y)], 2, 'trim');
  // tailgate: its lower edge and sides, and the hollow for the plate
  draw([T(0, 0.535), T(0.4, 0.535), T(0.575, 0.535), T(0.585, 0.625), T(0.585, 0.7), T(0.583, 0.765), T(0.578, BELT), T(0.505, 1.225)], 2);
  draw([T(0, 0.79), T(0.285, 0.79), T(0.285, 0.7), T(0.285, 0.645), T(0, 0.645)], 2);
  draw(TAIL.slice(0, 5).map((r) => r[5]).map(([x, y, z]): V3 => [x + 0.006, y, z - 0.007]), 1);

  // ---- bumpers: rows of points from the middle round to the arch
  const beam = (rows: V3[][], out: V3): void => {
    const p = new Panels();
    for (let i = 1; i < rows.length; i++) p.strip(rows[i - 1], rows[i], out);
    c.shell({ v: p.v, t: p.t }, 'trim');
  };
  const plan = (y: number, p: P[], back: number, end: number): V3[] => p.map(([x, z], i): V3 => [Math.max(0, x - (i > 3 ? back * 0.3 : 0)), y, i === p.length - 1 ? end : z - Math.sign(z) * back]);
  const RP: P[] = [[0, -1.85], [0.4, -1.838], [0.64, -1.812], [0.77, -1.775], [0.85, -1.7], [0.882, -1.55]];
  const rearRows = ([[0.495, 0.07], [0.48, 0.005], [0.395, 0], [0.385, 0.018], [0.29, 0.07]] as P[]).map(([y, d]) => plan(y, RP, d, reach(REAR, y, -1) - 0.004));
  beam(rearRows, [0.4, 0, -1]);
  draw([...rearRows[1], ...rearRows.slice(2).map((q) => q[5])], 1, 'trim'); draw(rearRows[2], 2, 'trim'); draw(rearRows[4], 1, 'trim');
  const FP: P[] = [[0, 1.812], [0.4, 1.8], [0.62, 1.772], [0.72, 1.728], [0.775, 1.65], [0.806, 1.52]];
  const frontRows = ([[0.54, 0.06], [0.53, 0.002], [0.425, 0], [0.412, 0.022], [0.25, 0.045], [0.228, 0.01], [0.197, 0]] as P[]).map(([y, d]) => plan(y, FP, d, reach(FRONT, Math.max(y, 0.216), 1) + 0.004));
  beam(frontRows, [0.4, 0, 1]);
  draw([...frontRows[1], ...frontRows.slice(2).map((q) => q[5])], 1, 'trim');
  for (const [i, r] of [[3, 1], [5, 2], [6, 1]] as const) draw(frontRows[i], r, 'trim');
  const B = (x: number, y: number): V3 => {
    const i = frontRows.findIndex((r) => r[0][1] <= y), at = (r: V3[]): number => read(r.map((p): P => [p[0], p[2]]), x);
    return [x, y, mix(at(frontRows[i]), at(frontRows[i - 1]), (y - frontRows[i][0][1]) / (frontRows[i - 1][0][1] - frontRows[i][0][1])) + 0.005];
  };
  draw([B(0, 0.512), B(0.32, 0.512), B(0.32, 0.44), B(0, 0.44)], 1, 'trim');
  draw([B(0.11, 0.512), B(0.11, 0.44)], 2, 'trim');
  draw([B(0.37, 0.505), B(0.62, 0.505), B(0.69, 0.505), B(0.69, 0.442), B(0.62, 0.442), B(0.37, 0.442)], 1, 'chrome', true);
  draw([B(0.53, 0.505), B(0.53, 0.442)], 2, 'chrome');
  draw([B(0.43, 0.37), B(0.6, 0.37), B(0.6, 0.265), B(0.43, 0.265)], 1, 'chrome', true);

  // ---- the nose: lamps, grille between them, bonnet cut round them
  const GR = 0.375;
  draw([F(0, 0.65), F(GR, 0.65), F(GR + 0.012, 0.719)], 1);
  for (const y of [0.625, 0.6, 0.575]) draw([F(0, y), F(GR, y)], 2, 'trim');
  const lamp: V3[] = [F(0.392, 0.545), F(0.392, 0.7), F(0.405, 0.714), F(0.585, 0.714), F(0.61, 0.695), F(0.625, 0.61), F(0.625, 0.545)];
  draw([F(GR + 0.012, 0.719), F(0.59, 0.72), ...[...lane(2)].reverse().map(lift)], 1);
  draw([low[0], low[1], low[2], waist[3]].map(lift), 1);
  // the raised middle of the bonnet, and the slats at the end of it
  const H = (x: number, z: number): V3 => { const at = (k: number): number => read(lane(k).map((p): P => [p[2], p[1]]), z); return [x, mix(at(0), at(1), x / 0.4) + 0.006, z]; };
  draw([H(0.255, 0.75), H(0.255, 1), H(0.255, 1.425), H(0, 1.425)], 2);
  draw([H(0, 1.395), H(0.235, 1.395), H(0.235, 1.215), H(0, 1.215)], 1, 'trim');
  for (const z of [1.25, 1.285, 1.32, 1.355]) draw([H(0, z), H(0.235, z)], 2, 'trim');

  // ---- door mirrors
  const m = new Panels(), mirror = (z: number, k: number, dx: number): V3[] => ([[0.715, 0.825], [0.872, 0.825], [0.872, 0.92], [0.715, 0.92]] as P[]).map(([x, y]): V3 => [x - dx, 0.872 + (y - 0.872) * k, z]);
  const face = mirror(0.4, 1, 0), shell = mirror(0.47, 0.75, 0.03);
  m.face(face, BACK).face(shell, AHEAD);
  ([[0, DOWN], [1, LEFT], [2, UP]] as const).forEach(([i, out]) => m.face([face[i], face[i + 1], shell[i + 1], shell[i]], out));
  c.shell({ v: m.v, t: m.t }, 'trim');
  draw(face, 2, 'trim', true);

  return {
    id: 'renault-5-turbo-2',
    credit: {
      title: 'Renault 5 Turbo Low Poly', author: 'Cosmo',
      source: 'https://sketchfab.com/3d-models/renault-5-turbo-low-poly-145b026b63194f0d9a729857a5a402ce',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.62, spokes: 12, grooves: 2 },
    shells: c.shells, lines: c.lines,
    lamps: { head: [lamp], tail: [lens(0.63, BELT)], reverse: [[T(0.61, 0.705), T(0.608, 0.765), T(0.64, 0.765), T(0.645, 0.705)]], beam: [0.63, 1.7] },
  };
}
