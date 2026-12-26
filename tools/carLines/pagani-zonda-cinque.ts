import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Pagani Zonda Cinque (the 2009 coupé), drawn by hand: no 3D model with a clear
 * licence exists. From the published wheelbase (2730 mm) and tyres (255/35 ZR19,
 * 335/30 ZR20), the size in the car's data (4395 x 2055 x 1141 mm: sources do not
 * agree on it, a photograph from the side measured on the wheelbase gives 4.40 m)
 * and photographs: the cameras of six of them and some twenty points of the
 * car were solved together, the tyres giving the scale. Most points agree
 * within 1-3 cm; the splitter's corners and the wing less, placed by eye.
 * Left out: badges, signature, number plate, wiper, meshes, the single red lamp
 * behind the right-hand grille.
 *
 * The body is a grid: across it nine points from the middle of the car to the
 * sill, along it the rows of BODY. The nose is bent: a row runs back the more,
 * the further out. The cabin, the scoop and the tail are pieces of their own.
 *
 * x to the left, y from the ground, z forward, axles at ±1.365.
 */
const AXLE = 1.365;
const WHEELS = [{ z: AXLE, y: 0.33, r: 0.353, top: 0.36 }, { z: -AXLE, y: 0.355, r: 0.36, top: 0.375 }];

/** `z` in the middle, `bow` how much further back it is at the flank; middle, bonnet, seam between carbon and paint, foot and top of the crest, shoulder, flank, lower seam, sill */
interface Place { z: number; bow: number; c: number; p: P2[]; on?: 'arch' }
const twice = (q: Place): Place[] => [q, { ...q, on: 'arch' }];
const BODY: Place[] = [
  { z: 2.317, bow: 0.5, c: 0.294, p: [[0.28, 0.285], [0.47, 0.265], [0.64, 0.275], [0.8, 0.3], [0.91, 0.33], [0.94, 0.3], [0.94, 0.25], [0.925, 0.13]] },
  { z: 2.15, bow: 0.37, c: 0.415, p: [[0.28, 0.41], [0.47, 0.4], [0.64, 0.465], [0.8, 0.48], [0.92, 0.44], [0.95, 0.38], [0.95, 0.29], [0.93, 0.125]] },
  ...twice({ z: 2.02, bow: 0.302, c: 0.505, p: [[0.28, 0.5], [0.475, 0.49], [0.64, 0.56], [0.8, 0.58], [0.93, 0.525], [0.97, 0.43], [0.965, 0.3], [0.93, 0.125]] }),
  { z: 1.87, bow: 0.24, c: 0.605, p: [[0.28, 0.6], [0.485, 0.585], [0.62, 0.655], [0.78, 0.675], [0.93, 0.61], [0.971, 0.5], [0.971, 0.5], [0.971, 0.5]], on: 'arch' },
  { z: 1.68, bow: 0.16, c: 0.69, p: [[0.28, 0.685], [0.505, 0.665], [0.61, 0.735], [0.77, 0.75], [0.93, 0.685], [0.974, 0.6], [0.974, 0.6], [0.974, 0.6]], on: 'arch' },
  { z: 1.45, bow: 0.085, c: 0.74, p: [[0.28, 0.738], [0.55, 0.722], [0.63, 0.78], [0.77, 0.797], [0.93, 0.735], [0.974, 0.67], [0.974, 0.67], [0.974, 0.67]], on: 'arch' },
  { z: 1.2, bow: 0, c: 0.74, p: [[0.28, 0.745], [0.605, 0.755], [0.67, 0.782], [0.78, 0.787], [0.93, 0.72], [0.972, 0.65], [0.972, 0.6], [0.972, 0.6]], on: 'arch' },
  ...twice({ z: 1.012, bow: 0, c: 0.72, p: [[0.28, 0.72], [0.69, 0.752], [0.73, 0.762], [0.81, 0.757], [0.925, 0.68], [0.965, 0.55], [0.962, 0.34], [0.93, 0.12]] }),
  { z: 0.88, bow: 0, c: 0.7, p: [[0.28, 0.7], [0.75, 0.738], [0.775, 0.742], [0.825, 0.732], [0.91, 0.655], [0.925, 0.52], [0.92, 0.337], [0.925, 0.12]] },
  { z: 0.3, bow: 0, c: 0.7, p: [[0.28, 0.7], [0.78, 0.725], [0.8, 0.727], [0.84, 0.717], [0.9, 0.645], [0.91, 0.5], [0.9, 0.358], [0.925, 0.12]] },
  { z: -0.25, bow: 0, c: 0.7, p: [[0.28, 0.7], [0.785, 0.752], [0.81, 0.755], [0.86, 0.742], [0.92, 0.665], [0.93, 0.52], [0.905, 0.388], [0.93, 0.12]] },
  { z: -0.65, bow: 0, c: 0.78, p: [[0.28, 0.79], [0.72, 0.822], [0.79, 0.838], [0.89, 0.815], [0.96, 0.72], [0.972, 0.56], [0.95, 0.425], [0.945, 0.12]] },
  ...twice({ z: -1.005, bow: 0, c: 0.84, p: [[0.28, 0.845], [0.65, 0.848], [0.74, 0.882], [0.89, 0.86], [0.985, 0.75], [1.013, 0.6], [1.01, 0.465], [0.965, 0.12]] }),
  { z: -1.2, bow: 0, c: 0.835, p: [[0.28, 0.838], [0.605, 0.845], [0.72, 0.896], [0.9, 0.872], [0.995, 0.77], [1.024, 0.7], [1.024, 0.7], [1.024, 0.7]], on: 'arch' },
  { z: -1.365, bow: 0, c: 0.825, p: [[0.28, 0.828], [0.58, 0.835], [0.71, 0.894], [0.91, 0.868], [1, 0.775], [1.026, 0.73], [1.026, 0.73], [1.026, 0.73]], on: 'arch' },
  { z: -1.55, bow: 0, c: 0.81, p: [[0.28, 0.812], [0.56, 0.815], [0.69, 0.877], [0.91, 0.845], [0.995, 0.745], [1.024, 0.68], [1.024, 0.68], [1.024, 0.68]], on: 'arch' },
  ...twice({ z: -1.725, bow: 0, c: 0.785, p: [[0.28, 0.787], [0.545, 0.785], [0.67, 0.842], [0.905, 0.81], [0.98, 0.7], [1.008, 0.62], [1.01, 0.56], [0.985, 0.2]] }),
  { z: -1.93, bow: -0.035, c: 0.755, p: [[0.28, 0.755], [0.535, 0.75], [0.64, 0.782], [0.88, 0.755], [0.945, 0.67], [0.968, 0.61], [0.97, 0.555], [0.95, 0.27]] },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** height of the opening round a wheel */
function arch(z: number): number {
  const w = WHEELS[z > 0 ? 0 : 1], t = Math.min(1, Math.abs((z - w.z) / w.r));
  return w.y + w.top * Math.sqrt(1 - t * t);
}
function row({ z, bow, c, p, on }: Place): V3[] {
  const out = [[0, c] as P2, ...p].map(([x, y]): V3 => [x, y, z - bow * (x / 0.95) ** 2.4]);
  if (on) { // the lower edge is on the opening, nothing of the flank is under it
    const low = arch(out[8][2]);
    for (const v of out.slice(5)) v[1] = Math.max(v[1], low);
    out[8][1] = low;
    for (const j of [7, 8]) out[j][0] = Math.max(out[j][0], out[6][0]); // flush with the tyre all round
  }
  return out;
}

export function paganiZondaCinque(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (its other two coordinates in order), laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.07)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
  };
  const out = (p: V3[], by = 0.004): V3[] => p.map(([x, y, z]): V3 => [x + by, y, z]);
  const up = (p: V3[], by = 0.004): V3[] => p.map(([x, y, z]): V3 => [x, y + by, z]);

  // ---- the body
  const rows = BODY.map(row), body = joined(rows);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  /** the point `j` of the rows between two places */
  const along = (j: number, from: number, to: number): V3[] => rows.filter((r, i) => !BODY[i].on && r[j][2] <= from && r[j][2] >= to).map((r) => r[j]);
  const every = (j: number, from: number, to: number): V3[] => rows.filter((r) => r[j][2] <= from && r[j][2] >= to).map((r) => r[j]);

  for (const s of [0, 1]) { // arches, each closed down to the sill
    const a = rows.filter((r, i) => BODY[i].on && (s ? r[8][2] < 0 : r[8][2] > 0)).map((r) => r[8]), w = WHEELS[s];
    const round = Array.from({ length: 15 }, (_, k): V3 => {
      const t = (k / 14) * Math.PI, z = w.z + w.r * Math.cos(t), i = Math.max(1, a.findIndex((q) => q[2] <= z + 1e-6)), [p, q] = [a[i - 1], a[i]];
      return [mix(p[0], q[0], (p[2] - z) / (p[2] - q[2])) + 0.006, w.y + w.top * Math.sin(t), z];
    });
    draw([[0.934, 0.125, round[0][2]], ...round, [s ? 0.99 : 0.934, s ? 0.2 : 0.12, round[14][2]]], 1);
  }
  // carbon in the middle, paint outside: one seam from the nose, under the cabin, to the tail
  draw(up(every(2, 3, -3)), 1);
  // the lower edge of the paint, and the sill
  draw(out(along(7, 1.013, -1.006)), 1);
  draw(out(along(8, 1.013, -1.006)), 1);
  draw(out(along(7, -1.7, -3)), 1);

  // ---- nose: the edge, the mouth under it, the splitter all across
  const edge = rows[0];
  const leg: V3[] = [[0.735, 0.262, 2.07], [0.8, 0.2, 2.03], [0.825, 0.155, 2.0]];
  const mouth: V3[] = [edge[0], edge[1], edge[2], [0.66, 0.262, 2.12], leg[0]];
  draw([...mouth, ...leg.slice(1)].map(([x, y, z]): V3 => [x, y, z + 0.004]), 1);
  c.shell(joined([[edge[2], edge[3], edge[4], edge[5], edge[7]], [mouth[3], leg[0], leg[1], [0.88, 0.2, 1.92], edge[7]], [leg[0], leg[1], leg[2], [0.88, 0.13, 1.92], edge[8]]]), 'body');
  const back: V3[] = [[0, 0.28, 2.2], [0.28, 0.27, 2.16], [0.47, 0.26, 2.09], [0.66, 0.25, 2.01], [0.8, 0.22, 1.93]];
  c.shell(joined([mouth, back, back.map(([x, , z]): V3 => [x, 0.11, z])]), 'trim');
  const split: V3[] = [[0, 0.128, 2.335], [0.4, 0.13, 2.28], [0.7, 0.132, 2.17], [0.87, 0.135, 2.02], [0.955, 0.14, 1.83], [0.965, 0.14, 1.725]];
  const under = split.map(([x, y, z], i): V3 => [x, y - 0.034, z - (i < 5 ? 0.012 : 0)]);
  c.shell(joined([split.map(([x, y, z]): V3 => [x * 0.86, y - 0.004, z - 0.2]), split, under]), 'trim');
  draw([...split, ...[...under].reverse()], 1);
  // fog lamps in the mouth
  draw(circle(0.667, 0.192, 2.09, 0.026, 8), 2, 'chrome', true);
  // the stripe down to the splitter
  const stripe = (p: P2[], m: Mesh, rank: Rank): void => lay(m, 1, p, rank);
  stripe([[0.034, 1.8], [0.034, 2.3]], body, 2);
  c.plate([[0, 0.296, 2.322], [0.034, 0.295, 2.32], [0.03, 0.13, 2.31], [0, 0.13, 2.31]], 2, 'body', false);
  draw([[0.034, 0.295, 2.324], [0.03, 0.13, 2.314]], 2);
  lay(body, 1, [[0.06, 2.26], [0.175, 2.03]], 2); // the crease beside it
  lay(body, 1, [[0, 1.79], [0.05, 1.84], [0.062, 1.97]].map(([x, z]): P2 => [x, z - 0.03]), 3);

  // ---- headlamps: two leaves joined, an indicator at their foot
  const face = (p: P2[], rank: Rank, tone: Tone, closed = true): void => lay(body, 2, p, rank, tone, closed);
  face([[0.743, 0.65], [0.803, 0.595], [0.803, 0.51], [0.76, 0.468], [0.7, 0.458], [0.668, 0.404], [0.636, 0.458], [0.572, 0.463], [0.525, 0.505], [0.531, 0.57], [0.597, 0.628], [0.645, 0.585], [0.669, 0.565], [0.692, 0.6]], 1, 'glass');
  const onFace = (x: number, y: number, r: number, n = 10): V3[] => circle(x, y, 0, r, n).map(([a, b]) => touch(body, 2, a, b)!);
  const lens = [onFace(0.746, 0.55, 0.043), onFace(0.587, 0.525, 0.043)];
  draw(onFace(0.668, 0.45, 0.022, 7), 3, 'chrome', true);

  // ---- dive planes on the corners, and the dark panel under them
  c.strip([[0.845, 0.315, 1.985], [0.955, 0.352, 1.885], [0.985, 0.47, 1.79]], [[0.84, 0.29, 1.99], [0.975, 0.305, 1.88], [0.99, 0.385, 1.785]], 1, 'body');
  flank([[1.9, 0.265], [1.725, 0.285]], 2, 'trim');

  // ---- flank: door, side intake in the dark skirt
  flank([[0.915, 0.722], [0.98, 0.64], [1.06, 0.56], [1.003, 0.34]], 1);
  flank([[-0.242, 0.74], [-0.2, 0.61], [-0.12, 0.385]], 1);
  flank([[-0.2, 0.375], [-0.36, 0.28], [-0.55, 0.19], [-0.86, 0.165]], 1, 'trim');
  flank([[-0.885, 0.44], [-0.86, 0.165]], 2, 'trim');
  // vents on top of the front wings
  lay(body, 1, [[0.7, 1.19], [0.84, 1.17], [0.86, 1.05], [0.75, 1.04]], 3, 'trim', true);

  // ---- cabin: a narrow drop, all glass and carbon
  const cowl: V3[] = [[0, 0.745, 1.56], [0.3, 0.75, 1.48], [0.53, 0.765, 1.27], [0.67, 0.765, 1.06], [0.75, 0.742, 0.88]];
  const brow: V3[] = [[0, 1.108, 0.55], [0.12, 1.108, 0.55], [0.23, 1.105, 0.548], [0.32, 1.1, 0.545], [0.405, 1.09, 0.54]];
  const swell = cowl.map((p, i): V3 => { const q = between(p, brow[i], 0.5); return [q[0] + i * 0.006, q[1] + 0.035, q[2] + 0.02]; });
  const pane = joined([cowl, swell, brow]);
  c.shell(pane, 'glass');
  lay(pane, 1, [[0, 1.5], [0.28, 1.42], [0.47, 1.22], [0.585, 1.02], [0.56, 0.86], [0.385, 0.585], [0.2, 0.6], [0, 0.605]], 1, 'glass');
  const roof: V3[][] = [ // middle, edge of the roof, belt
    [brow[0], brow[4], cowl[4]],
    [[0, 1.112, 0.28], [0.445, 1.087, 0.28], [0.78, 0.728, 0.3]],
    [[0, 1.085, 0], [0.45, 1.05, 0], [0.785, 0.74, 0]],
    [[0, 1.01, -0.27], [0.44, 0.975, -0.27], [0.785, 0.755, -0.25]],
    [[0, 0.945, -0.45], [0.42, 0.91, -0.45], [0.755, 0.79, -0.45]],
    [[0, 0.86, -0.8], [0.4, 0.855, -0.78], [0.71, 0.83, -0.72]],
  ];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  draw([cowl[4], swell[4], ...roof.map((r) => r[1])].map(([x, y, z]): V3 => [x + 0.004, y + 0.003, z]), 1);
  draw([[0.172, 1.114, 0.535], [0.32, 1.106, 0.532], brow[4]], 1); // the front edge of the roof
  const side = (p: P2[], rank: Rank): void => lay(cabin, 0, p.map(([z, y]): P2 => [y, z]), rank, 'glass', true);
  side([[0.69, 0.81], [0.6, 0.925], [0.48, 1.025], [0.3, 1.05], [0.09, 1.03], [-0.02, 0.95], [-0.08, 0.84], [0.45, 0.785]], 1);
  side([[-0.055, 1.01], [-0.34, 0.9], [-0.13, 0.855]], 1);

  // ---- the intake on the roof: a flat mouth over the windscreen, a spine down to the engine
  const spine: V3[][] = [
    [[0, 1.137, 0.58], [0.1, 1.133, 0.578], [0.172, 1.112, 0.57], [0.1, 1.092, 0.56], [0, 1.088, 0.56]],
    [[0, 1.141, 0.3], [0.105, 1.137, 0.3], [0.17, 1.11, 0.3], [0.17, 1.09, 0.3], [0, 1.08, 0.3]],
    [[0, 1.118, 0], [0.1, 1.112, 0], [0.162, 1.075, 0], [0.165, 1.05, 0], [0, 1.05, 0]],
    [[0, 1.066, -0.27], [0.095, 1.058, -0.27], [0.155, 1.01, -0.27], [0.16, 0.97, -0.27], [0, 0.97, -0.27]],
    [[0, 0.99, -0.55], [0.085, 0.98, -0.55], [0.14, 0.92, -0.55], [0.15, 0.88, -0.55], [0, 0.88, -0.55]],
    [[0, 0.925, -0.8], [0.06, 0.915, -0.8], [0.105, 0.87, -0.8], [0.11, 0.835, -0.8], [0, 0.835, -0.8]],
    [[0, 0.862, -1], [0.03, 0.86, -1], [0.05, 0.848, -1], [0.05, 0.83, -1], [0, 0.83, -1]],
  ];
  c.shell(joined(spine), 'trim');
  draw(spine[0].map(([x, y, z]): V3 => [x, y, z + 0.004]), 1);
  draw(out(spine.map((s) => s[2])), 1);

  // ---- engine deck: the two shelves beside the spine
  draw(up([[0.705, 0.836, -0.76], [0.46, 0.862, -0.77], [0.3, 0.842, -1.2], [0.17, 0.785, -1.83]], 0.006), 1);
  // snorkels on the haunches
  const ear = (z: number, y: number, h: number, w: number): V3[] => [[0.8 - w, y, z], [0.8 - w * 0.75, y + h * 0.7, z], [0.8, y + h, z], [0.8 + w * 0.85, y + h * 0.6, z], [0.8 + w, y - 0.012, z]];
  const horn = [ear(-0.67, 0.835, 0.125, 0.04), ear(-0.8, 0.86, 0.105, 0.045), ear(-0.94, 0.875, 0.055, 0.035), ear(-1.03, 0.876, 0.012, 0.015)];
  c.shell(joined(horn), 'trim');
  c.plate(horn[0], 1, 'body');
  draw(horn.map((h) => h[2]), 1);

  // ---- mirrors: leaves on thin stalks
  const leaf: V3[] = [[0.865, 0.925, 1.17], [0.9, 0.95, 1.165], [0.96, 0.952, 1.16], [1.048, 0.908, 1.17], [0.985, 0.868, 1.165], [0.9, 0.872, 1.165]];
  c.plate(leaf, 1, 'body');
  c.shell({ v: [...leaf, [0.95, 0.912, 1.29]], t: leaf.map((_, i): [number, number, number] => [i, (i + 1) % 6, 6]) }, 'trim');
  draw([[0.775, 0.792, 1.265], [0.89, 0.905, 1.2]], 1);

  // ---- tail: the paint folds round a flat dark panel that leans back
  const at = (x: number, y: number): V3 => [x, y, -1.945 - (0.745 - y) * 0.27 + (x > 0.8 ? (x - 0.8) * 0.45 : 0)];
  const last = rows[rows.length - 1];
  const fold: V3[] = [at(0.535, 0.745), at(0.72, 0.742), at(0.79, 0.725), at(0.808, 0.66), at(0.812, 0.582), last[7]];
  c.shell(joined([[last[2], last[3], last[4], last[5], last[6], last[7]], fold]), 'body');
  c.shell(joined([[at(0, 0.75), ...fold.slice(0, 5), last[7]], [at(0, 0.4), at(0.5, 0.4), at(0.7, 0.4), at(0.76, 0.4), at(0.79, 0.4), at(0.8, 0.4), last[8]], [at(0, 0.28), at(0.5, 0.28), at(0.7, 0.28), at(0.74, 0.28), at(0.76, 0.28), at(0.78, 0.28), last[8]]]), 'trim');
  const behind = (p: V3[], by = 0.005): V3[] => p.map(([x, y, z]): V3 => [x, y, z - by]);
  draw(behind([at(0, 0.75), ...fold]), 1);
  draw(behind([last[2], last[3], last[4], last[5], last[6], last[7], last[8], at(0.78, 0.28), at(0.655, 0.28)]), 1);
  draw(behind([at(0.57, 0.735), at(0.6, 0.55), at(0.655, 0.29)]), 2, 'trim');
  // the two grilles, the exhaust between them: four pipes in one ring
  draw(behind([at(0.135, 0.672), at(0.525, 0.652), at(0.575, 0.515), at(0.115, 0.476)]), 1, 'trim');
  const ring = (r: number, z: number, n = 16): V3[] => Array.from({ length: n / 2 + 1 }, (_, i): V3 => [r * Math.sin((i / n) * 2 * Math.PI), 0.592 + r * Math.cos((i / n) * 2 * Math.PI), z]);
  c.shell(joined([ring(0.122, -1.95), ring(0.122, -2.045), ring(0.098, -2.05)]), 'trim');
  c.plate(ring(0.098, -2.046), 1, 'trim', false);
  draw(ring(0.122, -2.05), 1, 'chrome');
  for (const y of [0.592 - 0.041, 0.592 + 0.041]) draw(circle(0.041, y, -2.054, 0.034, 10), 1, 'chrome', true);
  draw(behind([at(0, 0.716), at(0.165, 0.714)]), 3, 'trim');
  const round = (x: number, y: number, r: number, by = 0.008): V3[] => behind(circle(x, y, 0, r, 12).map(([a, b]) => at(Math.min(a, 0.8), b)), by);
  // the opening under the panel
  draw(behind([at(0.24, 0.42), at(0.62, 0.42), at(0.635, 0.345), at(0.24, 0.335)]), 2, 'trim', true);

  // ---- diffuser: a wide blade with turned-down ends, and its fences
  const blade: V3[] = [[0.115, 0.274, -2.085], [0.7, 0.271, -2.085], [0.78, 0.2, -2.075], [0.9, 0.15, -2.045]]; // clear of the panel, which ends at -2.071
  c.shell(joined([blade, [[0.09, 0.165, -2.08], [0.6, 0.155, -2.08], [0.74, 0.155, -2.07], [0.88, 0.14, -2.045]], [[0.09, 0.13, -1.75], [0.6, 0.13, -1.75], [0.74, 0.13, -1.8], [0.9, 0.14, -1.8]]]), 'trim');
  draw(behind([[0.09, 0.165, -2.08], ...blade, [0.72, 0.155, -2.072], [0.09, 0.165, -2.08]]), 1);
  for (const x of [0.32, 0.54]) draw([[x, 0.271, -2.09], [x, 0.158, -2.086]], 2, 'trim');

  // ---- wing on two pairs of legs
  c.foil([{ x: 0, le: [-1.82, 0.965], te: [-2.06, 0.988] }, { x: 0.8, le: [-1.81, 0.96], te: [-2.055, 0.984] }].map((s) => ({ x: s.x, le: s.le as P2, te: s.te as P2, thick: 0.03 })), 1, 'body');
  c.plate([[0.805, 0.972, -1.8], [0.812, 0.99, -2.06], [0.835, 0.9, -2], [0.83, 0.905, -1.87]], 1, 'body');
  c.plate([[0.14, 0.79, -1.8], [0.14, 0.785, -1.88], [0.14, 0.965, -2], [0.14, 0.96, -1.95]], 1, 'trim');
  draw([[0.14, 0.815, -1.62], [0.14, 0.95, -1.87]], 1, 'trim');

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.12;
  const wall = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  wall([0, FLOOR, 2.2], [0.6, FLOOR, 2.05], [0.6, FLOOR, -1.75], [0, FLOOR, -1.75]);
  wall([0.6, FLOOR, 1.95], [0.6, 0.45, 1.95], [0.6, 0.62, 1.6], [0.6, 0.72, -1.75], [0.6, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = [0, 40, 75, 105, 140, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180) - 0.004]);
    for (let i = 1; i < a.length; i++) wall([0.93, a[i - 1][1], a[i - 1][0]], [0.93, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[5]]) wall([0.6, 0.14, e[0]], [0.91, 0.14, e[0]], [0.92, e[1], e[0]], [0.6, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'pagani-zonda-cinque',
    wheel: { rim: 0.76, spokes: 14, grooves: 0, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: lens,
      // the upper, smaller one is the indicator: lit with the others, or the column of three is lost
      tail: [round(0.677, 0.69, 0.033), round(0.703, 0.585, 0.052), round(0.735, 0.468, 0.052)],
      reverse: [round(0.703, 0.585, 0.03, 0.012)],
      beam: [0.665, 1.95],
    },
  };
}
