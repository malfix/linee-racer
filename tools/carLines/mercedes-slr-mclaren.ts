import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { joined, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Mercedes-Benz SLR McLaren, the coupé of 2003, drawn by hand on the sections
 * of the 3D model "Mercedes SLR Mclaren 2003 Low Poly" by Iron Minecart2
 * (CC BY 4.0). Brought to the published size (4656 x 1908 x 1261 mm, wheelbase
 * 2700, overhangs 966 and 990) its three axes differ by 2-5% from its own
 * proportions. It has few, large faces, polygons for wheel arches and no
 * glass: here the body is a grid of sections with round arches, and the roof,
 * the windows, the lamps, the gills and the shut lines come from photographs,
 * the side ones read on one taken from the side and scaled on the wheelbase
 * (by eye, no camera was solved). Left out: the star and the letters, number plate, inside,
 * wipers, the mesh of the grilles.
 *
 * What makes it this car: the nose like the prow of a racing car, with the
 * ring on it, between two pairs of round lamps; the bonnet, almost half of
 * it; the gills behind the front wheel with the exhausts under them; the
 * three-cornered tail lamps.
 *
 * Across the body nine points from the middle to the sill, as in
 * koenigsegg-agera-rs.ts. x to the left, y from the ground, z forward, axles at ±1.35.
 */
const AXLE = 1.35;
const WHEELS = [{ z: AXLE, y: 0.33, r: 0.385, top: 0.385 }, { z: -AXLE, y: 0.33, r: 0.385, top: 0.39 }];

/** `z` in the middle, `bow` how much further back it is at the flank; height in the middle; edge of the raised middle of the bonnet, bonnet, crest, shoulder, four points down the flank */
interface Place { z: number; bow: number; c: number; p: P2[]; on?: 'arch' }
const BODY: Place[] = [
  { z: 1.98, bow: 0.2, c: 0.69, p: [[0.205, 0.68], [0.5, 0.665], [0.7, 0.65], [0.84, 0.61], [0.905, 0.55], [0.93, 0.42], [0.93, 0.28], [0.905, 0.125]] },
  { z: 1.85, bow: 0.115, c: 0.728, p: [[0.21, 0.718], [0.5, 0.703], [0.715, 0.705], [0.86, 0.665], [0.925, 0.6], [0.945, 0.45], [0.945, 0.34], [0.92, 0.12]] },
  { z: 1.85, bow: 0.115, c: 0.728, p: [[0.21, 0.718], [0.5, 0.703], [0.715, 0.705], [0.86, 0.665], [0.925, 0.6], [0.945, 0.45], [0.945, 0.34], [0.9446, 0.33]], on: 'arch' },
  { z: 1.7, bow: 0.08, c: 0.762, p: [[0.21, 0.75], [0.5, 0.735], [0.735, 0.748], [0.87, 0.705], [0.935, 0.66], [0.954, 0.6], [0.954, 0.59], [0.954, 0.58]], on: 'arch' },
  { z: 1.52, bow: 0.03, c: 0.79, p: [[0.215, 0.777], [0.51, 0.76], [0.755, 0.778], [0.88, 0.74], [0.94, 0.7], [0.955, 0.69], [0.955, 0.685], [0.955, 0.68]], on: 'arch' },
  { z: 1.35, bow: 0, c: 0.812, p: [[0.22, 0.797], [0.52, 0.777], [0.77, 0.795], [0.89, 0.76], [0.945, 0.73], [0.955, 0.72], [0.955, 0.718], [0.955, 0.715]], on: 'arch' },
  { z: 1.15, bow: 0, c: 0.83, p: [[0.22, 0.813], [0.54, 0.79], [0.785, 0.81], [0.892, 0.765], [0.945, 0.7], [0.955, 0.68], [0.955, 0.67], [0.955, 0.66]], on: 'arch' },
  { z: 0.965, bow: 0, c: 0.845, p: [[0.22, 0.828], [0.56, 0.803], [0.797, 0.82], [0.893, 0.77], [0.94, 0.67], [0.952, 0.5], [0.949, 0.34], [0.9477, 0.33]], on: 'arch' },
  { z: 0.965, bow: 0, c: 0.845, p: [[0.22, 0.828], [0.56, 0.803], [0.797, 0.82], [0.893, 0.77], [0.94, 0.67], [0.952, 0.5], [0.949, 0.34], [0.92, 0.12]] },
  { z: 0.55, bow: 0, c: 0.872, p: [[0.225, 0.856], [0.58, 0.83], [0.815, 0.84], [0.89, 0.79], [0.925, 0.68], [0.94, 0.5], [0.935, 0.3], [0.915, 0.125]] },
  { z: 0.15, bow: 0, c: 0.87, p: [[0.23, 0.866], [0.6, 0.855], [0.822, 0.862], [0.888, 0.805], [0.92, 0.69], [0.935, 0.5], [0.93, 0.3], [0.91, 0.13]] },
  { z: -0.75, bow: 0, c: 0.88, p: [[0.3, 0.88], [0.6, 0.885], [0.815, 0.9], [0.893, 0.835], [0.932, 0.72], [0.943, 0.5], [0.94, 0.3], [0.92, 0.14]] },
  { z: -0.965, bow: 0, c: 0.89, p: [[0.3, 0.89], [0.6, 0.9], [0.812, 0.914], [0.898, 0.848], [0.94, 0.73], [0.953, 0.55], [0.95, 0.34], [0.925, 0.14]] },
  { z: -0.965, bow: 0, c: 0.89, p: [[0.3, 0.89], [0.6, 0.9], [0.812, 0.914], [0.898, 0.848], [0.94, 0.73], [0.953, 0.55], [0.95, 0.34], [0.9488, 0.33]], on: 'arch' },
  { z: -1.15, bow: 0, c: 0.92, p: [[0.3, 0.92], [0.58, 0.925], [0.805, 0.927], [0.9, 0.858], [0.945, 0.75], [0.955, 0.69], [0.955, 0.68], [0.955, 0.67]], on: 'arch' },
  { z: -1.35, bow: 0, c: 0.96, p: [[0.3, 0.957], [0.56, 0.95], [0.788, 0.94], [0.893, 0.865], [0.945, 0.765], [0.955, 0.73], [0.955, 0.725], [0.955, 0.72]], on: 'arch' },
  { z: -1.55, bow: 0, c: 0.99, p: [[0.3, 0.985], [0.55, 0.97], [0.76, 0.945], [0.88, 0.865], [0.94, 0.76], [0.954, 0.67], [0.954, 0.66], [0.954, 0.65]], on: 'arch' },
  { z: -1.735, bow: 0, c: 1.005, p: [[0.3, 0.998], [0.53, 0.975], [0.73, 0.94], [0.86, 0.86], [0.93, 0.75], [0.95, 0.6], [0.94, 0.35], [0.9365, 0.33]], on: 'arch' },
  { z: -1.735, bow: 0, c: 1.005, p: [[0.3, 0.998], [0.53, 0.975], [0.73, 0.94], [0.86, 0.86], [0.93, 0.75], [0.95, 0.6], [0.94, 0.35], [0.91, 0.18]] },
  { z: -2.02, bow: -0.14, c: 0.99, p: [[0.3, 0.98], [0.52, 0.955], [0.69, 0.915], [0.82, 0.825], [0.895, 0.72], [0.925, 0.58], [0.92, 0.4], [0.88, 0.2]] },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const midway = (a: Place, b: Place): Place => ({ ...a, z: (a.z + b.z) / 2, bow: (a.bow + b.bow) / 2, c: (a.c + b.c) / 2, p: a.p.map(([x, y], j): P2 => [(x + b.p[j][0]) / 2, (y + b.p[j][1]) / 2]) });
/** how much of the bow of nose and tail there is at this distance from the middle */
const bent = (x: number): number => Math.min(1, x / 0.95) ** 2.6;
function arch(z: number): number {
  const w = WHEELS[z > 0 ? 0 : 1], t = Math.min(1, Math.abs((z - w.z) / w.r));
  return w.y + w.top * Math.sqrt(1 - t * t);
}
function row({ z, bow, c, p, on }: Place): V3[] {
  const out = [[0, c] as P2, ...p].map(([x, y], j): V3 => [x, y, z - bow * (j < 5 ? bent(x) : 1)]);
  if (on) {
    const low = arch(out[8][2]);
    for (const v of out.slice(4)) v[1] = Math.max(v[1], low);
    out[8][1] = low;
  }
  return out;
}
/** a value read between the points of a short table */
function table(t: P2[], y: number): number {
  let i = 1;
  while (i < t.length - 1 && y > t[i][0]) i++;
  const [a, b] = [t[i - 1], t[i]];
  return mix(a[1], b[1], Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))));
}
/** the faces of the nose and of the tail: where they are at a distance from the middle and a height */
const noseZ = (x: number, y: number): number => table([[0.12, 2.235], [0.22, 2.27], [0.39, 2.31], [0.52, 2.235], [0.65, 2.1]], y) - 0.55 * bent(x);
const tailZ = (x: number, y: number): number => table([[0.2, -2.2], [0.36, -2.31], [0.58, -2.335], [0.68, -2.285], [0.83, -2.245], [0.965, -2.285]], y) + 0.4 * Math.min(1, x / 0.95) ** 4;

/** first and last row of the body, on those faces */
const PROW: P2[] = [[0, 0.65], [0.215, 0.635], [0.5, 0.59], [0.68, 0.565], [0.78, 0.53], [0.82, 0.47], [0.845, 0.39], [0.845, 0.25], [0.82, 0.12]];
const STERN: P2[] = [[0, 0.966], [0.3, 0.957], [0.5, 0.925], [0.63, 0.88], [0.75, 0.785], [0.81, 0.69], [0.845, 0.58], [0.84, 0.4], [0.79, 0.23]];

/** windscreen, roof and rear window: along each row the middle, two points, the edge over the side windows; then the foot of the side window under it */
const CABIN: V3[][] = [
  [[0, 0.878, 0.5], [0.27, 0.876, 0.47], [0.52, 0.87, 0.38], [0.745, 0.872, 0.2], [0.765, 0.868, 0.19]],
  [[0, 0.975, 0.32], [0.26, 0.972, 0.295], [0.5, 0.962, 0.215], [0.712, 0.95, 0.08], [0.81, 0.87, 0.08]],
  [[0, 1.08, 0.12], [0.25, 1.075, 0.1], [0.475, 1.06, 0.03], [0.677, 1.04, -0.07], [0.818, 0.873, -0.07]],
  [[0, 1.175, -0.09], [0.24, 1.17, -0.105], [0.45, 1.153, -0.155], [0.635, 1.118, -0.22], [0.82, 0.875, -0.22]],
  [[0, 1.232, -0.3], [0.23, 1.227, -0.31], [0.42, 1.21, -0.335], [0.606, 1.17, -0.38], [0.82, 0.88, -0.38]],
  [[0, 1.255, -0.5], [0.23, 1.25, -0.5], [0.42, 1.233, -0.52], [0.598, 1.19, -0.55], [0.817, 0.888, -0.55]],
  [[0, 1.261, -0.72], [0.23, 1.256, -0.72], [0.42, 1.237, -0.73], [0.6, 1.188, -0.75], [0.813, 0.9, -0.75]],
  [[0, 1.245, -0.96], [0.23, 1.239, -0.96], [0.43, 1.218, -0.96], [0.612, 1.158, -0.96], [0.806, 0.913, -0.96]],
  [[0, 1.197, -1.2], [0.24, 1.191, -1.2], [0.45, 1.167, -1.19], [0.63, 1.095, -1.17], [0.79, 0.925, -1.17]],
  [[0, 1.105, -1.5], [0.235, 1.1, -1.49], [0.45, 1.075, -1.46], [0.65, 1.01, -1.4], [0.755, 0.937, -1.4]],
  [[0, 1, -1.82], [0.22, 0.998, -1.81], [0.44, 0.98, -1.75], [0.68, 0.945, -1.62], [0.71, 0.938, -1.62]],
];

export function mercedesSlrMclaren(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (its other two coordinates in order), laid on surfaces; `out` = -1: from behind */
  const laid = (m: Mesh[], axis: 0 | 1 | 2, p: P2[], closed = false, out: 1 | -1 = 1): V3[] => {
    const q = closed ? [...p, p[0]] : p, line: V3[] = [];
    const on = out > 0 ? m : m.map((s): Mesh => ({ v: s.v.map(([x, y, z]): V3 => [x, y, -z]), t: s.t }));
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08)) : 1;
      for (let k = 1; k <= n; k++) {
        const hit = on.map((s) => touch(s, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n))).filter((v) => v !== null);
        if (hit.length) line.push(hit.reduce((u, v) => (v[axis] > u[axis] ? v : u)));
      }
    });
    return line.map(([x, y, z]): V3 => [x + (axis === 0 ? 0.003 : 0), y + (axis === 1 ? 0.004 : 0), out * (z + (axis === 2 ? 0.004 : 0))]);
  };
  const round = (x: number, y: number, r: number, n = 14, ry = r): P2[] =>
    Array.from({ length: n }, (_, i): P2 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);

  // ---- the body
  const PLACES = BODY.flatMap((b, i) => (b.on && BODY[i + 1]?.on ? [b, midway(b, BODY[i + 1])] : [b])); // round arches
  const prow = PROW.map(([x, y]): V3 => [x, y, noseZ(x, y)]), stern = STERN.map(([x, y]): V3 => [x, y, tailZ(x, y)]);
  const middle = PLACES.map(row), body = joined([prow, ...middle, stern]);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body], 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  for (const s of [0, 1]) { // arches, each closed down to the sill
    const a = middle.filter((r, i) => PLACES[i].on && (s ? r[8][2] < 0 : r[8][2] > 0)).map((r) => r[8]);
    const down = middle.filter((r, i) => !PLACES[i].on && [a[0], a[a.length - 1]].some((e) => Math.abs(e[2] - r[8][2]) < 1e-6)).map((r) => r[8]);
    draw([down[0], ...a, down[1]].map(([x, y, z]): V3 => [x + 0.004, y, z]), 1);
  }

  // the foot of the body from the wheels to the ends
  const foot = (p: V3[]): void => draw(p.map(([x, y, z]): V3 => [x + 0.004, y, z]), 1);
  foot([prow[8], middle[0][8], middle[1][8]]);
  foot([middle[middle.length - 2][8], middle[middle.length - 1][8], stern[8]]);

  // ---- nose and tail: a face each, from the first (last) row of the body down
  const face = (top: V3[], levels: number[][], at: (x: number, y: number) => number): Mesh => joined([
    top.slice(0, 6), ...levels.map((y, k): V3[] => [...[0, 0.215, 0.42, 0.6, 0.73].map((x, i): V3 => [x, y[i], at(x, y[i])]), top[6 + k]]),
  ]);
  const nose = face(prow, [[0.39, 0.39, 0.39, 0.39, 0.39], [0.24, 0.24, 0.24, 0.245, 0.25], [0.115, 0.115, 0.115, 0.115, 0.118]], noseZ);
  const tail = face(stern, [[0.59, 0.59, 0.588, 0.585, 0.58], [0.42, 0.42, 0.42, 0.41, 0.4], [0.32, 0.32, 0.315, 0.295, 0.255]], tailZ);
  nose.t = nose.t.map(([a, b, d]) => [a, d, b]); // looking forward, as the rest looks outwards: turned the other way its edge shows as a stroke
  c.shell(nose, 'body');
  c.shell(tail, 'body');
  const ahead = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([nose, body], 2, p, closed), rank, tone);
  const behind = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([tail, body], 2, p, closed, -1), rank, tone);

  // the prow: the raised middle of the bonnet runs out into a V, with the ring on it
  ahead([[0.215, 0.665], [0.215, 0.634], [0.218, 0.61], [0.19, 0.545], [0.085, 0.4], [0.055, 0.378], [0, 0.37]], 1);
  ahead(Array.from({ length: 10 }, (_, i): P2 => [0.108 * Math.sin((i / 9) * Math.PI), 0.565 + 0.085 * Math.cos((i / 9) * Math.PI)]), 1, 'chrome');
  // the slots beside it, each with a blade across, up to the lamps
  ahead([[0.235, 0.648], [0.36, 0.652], [0.5, 0.65], [0.5, 0.545], [0.36, 0.535], [0.18, 0.525]], 1);
  ahead([[0.24, 0.592], [0.36, 0.597], [0.49, 0.6]], 1, 'chrome');
  // two round lamps a side, the outer one larger, under one glass
  const LAMPS = [[0.73, 0.627, 0.104], [0.565, 0.6, 0.078]] as const;
  for (const [x, y, r] of LAMPS) {
    ahead(round(x, y, r, 14), 1, 'chrome', true);
  }
  // mouth: low and wide, two bent struts, a double blade from corner to corner
  ahead([[0.085, 0.4], [0.3, 0.4], [0.5, 0.392], [0.585, 0.375], [0.65, 0.33], [0.69, 0.26]], 1);
  ahead([[0.29, 0.4], [0.35, 0.35], [0.385, 0.29], [0.4, 0.21]], 1, 'chrome');
  ahead([[0, 0.238], [0.3, 0.24], [0.6, 0.25], [0.78, 0.268]], 1, 'chrome');
  ahead([[0, 0.205], [0.3, 0.208], [0.6, 0.22], [0.78, 0.245]], 1);
  draw(nose.v.slice(-6).map(([x, y, z]): V3 => [x, y, z + 0.006]), 1);
  ahead(round(0.73, 0.35, 0.034, 8), 2, 'chrome', true);
  // where the bumpers end: from the lamps to the wheels
  draw(laid([body], 0, [[0.588, 1.84], [0.598, 1.71]]).map(([x, y, z]): V3 => [x + 0.008, y, z]), 1);
  flank([[-1.56, 0.71], [-1.72, 0.79]], 1);

  // ---- cabin: one surface, glass and roof
  const cabin = joined(CABIN.map((r) => [...r.slice(0, 4), r[3].map((v, k) => (v + r[4][k]) / 2 + (k === 0 ? 0.012 : 0)) as V3, r[4]]));
  c.shell(cabin, 'body');
  const lift = (p: V3[], x = 0.004, y = 0.005): V3[] => p.map((v): V3 => [v[0] ? v[0] + x : 0, v[1] + y, v[2]]);
  // windscreen: foot, pillar, edge of the roof
  draw(lift([...CABIN[0].slice(0, 4), ...CABIN.slice(1, 5).map((r) => r[3]), ...CABIN[4].slice(0, 3).reverse()]), 1, 'glass');
  // side windows in one arch, and the pillar that parts them
  const side = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([cabin, body], 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  side([[0.09, 0.9], [0, 0.965], [-0.15, 1.055], [-0.28, 1.115], [-0.42, 1.15], [-0.6, 1.162], [-0.78, 1.15], [-0.95, 1.112], [-1.08, 1.05], [-1.2, 0.965], [-0.93, 0.94], [-0.5, 0.908], [-0.1, 0.893]], 1, 'glass', true);
  side([[-0.92, 1.115], [-0.945, 0.94]], 1, 'trim');
  // the roof goes on over the windows into the tail
  draw(lift(CABIN.slice(4).map((r) => r[3])), 1);
  draw(laid([body], 1, [[0.683, -1.62], [0.655, -1.9], [0.61, -2.2]]), 2);
  const lid = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body, cabin], 1, p, closed), rank, tone);
  lid([[0, -1.215], [0.25, -1.215], [0.47, -1.225], [0.575, -1.26], [0.61, -1.33], [0.615, -1.5], [0.58, -1.64], [0.46, -1.735], [0.25, -1.795], [0, -1.81]], 1, 'glass');

  // ---- bonnet
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body], 1, p, closed), rank, tone);
  top([[0.225, 0.52], [0.222, 1], [0.219, 1.4], [0.21, 1.7], [0.207, 1.92], [0.215, 2.085]], 1);
  top([[0.765, 0.24], [0.8, 0.5], [0.79, 0.9], [0.76, 1.3], [0.725, 1.6], [0.7, 1.73]], 2);
  for (const z of [0.72, 0.82, 0.92]) top([[0.33, z + 0.055], [0.6, z]], 3, 'trim');

  // ---- flank: door, gills, exhausts
  flank([[0.27, 0.84], [0.29, 0.71], [0.262, 0.5], [0.22, 0.365], [-0.25, 0.4], [-0.68, 0.43], [-0.82, 0.49], [-0.93, 0.6], [-1.02, 0.76], [-1.03, 0.84], [-0.98, 0.89]], 1);
  flank([[0.915, 0.64], [0.88, 0.677], [0.6, 0.69], [0.31, 0.7], [0.29, 0.56], [0.235, 0.385], [0.53, 0.385], [0.68, 0.42], [0.82, 0.495], [0.89, 0.57], [0.915, 0.64]], 1);
  flank([[0.98, 0.592], [0.27, 0.61]], 1, 'chrome');
  flank([[0.94, 0.485], [0.23, 0.5]], 1, 'chrome');
  for (const [z, low] of [[0.46, 0.385], [0.61, 0.393], [0.76, 0.43]]) flank([[z, 0.69], [z - 0.03, 0.54], [z - 0.075, low]], 2);
  flank([[0.95, 0.18], [0.82, 0.18], [0.73, 0.235], [0.45, 0.24], [0.36, 0.19], [-0.95, 0.205]], 2);
  for (const z of [0.66, 0.5]) flank(round(z, 0.17, 0.062, 8, 0.036), 1, 'chrome', true);
  draw([[0.92, 0.12, 0.965], [0.915, 0.125, 0.55], [0.91, 0.135, -0.35], [0.925, 0.14, -0.965]].map(([x, y, z]): V3 => [x + 0.003, y, z]), 1);

  // ---- mirrors on their arms
  const glass: V3[] = [[0.93, 0.95, -0.05], [1, 0.925, -0.055], [1.075, 0.945, -0.055], [1.09, 0.99, -0.055], [1.05, 1.03, -0.055], [0.97, 1.035, -0.05], [0.925, 1, -0.05]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 1.005, 0.62), mix(y, 0.98, 0.62), 0.05]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(cup, 1, 'body', false);
  c.plate(glass, 1, 'body');
  draw([[0.81, 0.885, 0.1], [0.87, 0.925, 0.06], [0.95, 0.955, 0.01]], 1);

  // ---- tail: lip of the lid, lamps, lid, bumper with its dark band, diffuser
  draw(lift(stern.slice(0, 4), 0, 0.006).map(([x, y, z]): V3 => [x, y, z - 0.004]), 1);
  const rear = (p: P2[]): V3[] => laid([tail, body], 2, p, false, -1);
  const round_ = (p: P2[]): V3[] => laid([body], 0, p.map(([z, y]): P2 => [y, z]));
  /** on the edge between flank and tail, or a line across it would cut through the body */
  const corner = (y: number): V3 => { const x = table(STERN.slice(4, 7).map(([u, v]): P2 => [v, u]).reverse(), y); return [x + 0.006, y, tailZ(x, y) - 0.006]; };
  // the three-cornered lamp, from beside the lid round to its point on the flank
  draw([...rear([[0.455, 0.69], [0.52, 0.775], [0.605, 0.88]]), ...laid([body], 1, [[0.68, -2.1], [0.755, -1.95]]), ...round_([[-1.83, 0.845], [-1.72, 0.79], [-1.85, 0.725], [-1.98, 0.69]]), corner(0.69), ...rear([[0.77, 0.675], [0.62, 0.672], [0.455, 0.69]])], 1, 'chrome');
  behind([[0.455, 0.69], [0.4, 0.665], [0.25, 0.65], [0, 0.645]], 1);
  behind([[0, 0.87], [0.3, 0.86], [0.335, 0.84], [0.285, 0.71], [0, 0.7]], 2);
  behind([[0, 0.565], [0.25, 0.56], [0.46, 0.545], [0.72, 0.49], [0.46, 0.492], [0, 0.505]], 1, 'trim');
  draw(tail.v.slice(-6).map(([x, y, z]): V3 => [x, y, z - 0.006]), 1);
  c.shell(joined([[[0, 0.34, -2.24], [0.45, 0.34, -2.23], [0.7, 0.31, -2.08]], [[0, 0.17, -2.17], [0.45, 0.17, -2.16], [0.7, 0.17, -2.02]], [[0, 0.13, -1.7], [0.45, 0.13, -1.7], [0.7, 0.13, -1.7]]]), 'trim');
  draw([[0, 0.17, -2.18], [0.45, 0.17, -2.17], [0.7, 0.17, -2.03]], 1, 'trim');
  for (const x of [0.15, 0.31, 0.47]) draw([[x, 0.32, -2.255], [x, 0.17, -2.185]], 2, 'trim');

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.125;
  const flat = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  flat([0, FLOOR, 2.1], [0.62, FLOOR, 1.9], [0.62, FLOOR, -1.7], [0, FLOOR, -1.7]);
  flat([0.62, FLOOR, 1.85], [0.62, 0.5, 1.85], [0.62, 0.7, 1.6], [0.62, 0.74, -1.75], [0.62, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = [0, 40, 75, 105, 140, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
    for (let i = 1; i < a.length; i++) flat([0.925, a[i - 1][1], a[i - 1][0]], [0.925, a[i][1], a[i][0]], [0.62, a[i][1], a[i][0]], [0.62, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[5]]) flat([0.62, 0.18, e[0]], [0.9, 0.18, e[0]], [0.925, e[1], e[0]], [0.62, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'mercedes-slr-mclaren',
    credit: {
      title: 'Mercedes SLR Mclaren 2003 Low Poly', author: 'Iron Minecart2',
      source: 'https://sketchfab.com/3d-models/mercedes-slr-mclaren-2003-low-poly-263494ed4e1d4e5a8eff71a4f1486093',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.74, spokes: 10, grooves: 0 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: LAMPS.map(([x, y, r]) => laid([nose, body], 2, round(x + 0.004, y - 0.02, r * 0.6, 10))),
      tail: [[...rear([[0.505, 0.715], [0.55, 0.785], [0.615, 0.865]]), ...laid([body], 1, [[0.69, -2.07]]), ...round_([[-1.93, 0.835], [-1.79, 0.785], [-1.95, 0.715]]), corner(0.71), ...rear([[0.75, 0.702], [0.68, 0.698], [0.6, 0.7]])]],
      reverse: [rear([[0.57, 0.75], [0.7, 0.75], [0.7, 0.775], [0.585, 0.775]])],
      beam: [0.62, 1.95],
    },
  };
}
