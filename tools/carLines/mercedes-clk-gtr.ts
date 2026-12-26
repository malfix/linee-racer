import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Mercedes-Benz CLK GTR, drawn by hand: no 3D model with a clear licence
 * exists. The race car of the 1997 FIA GT championship, not the road car: low
 * lip, scoop on the roof, high wing on two struts. From the published size
 * (4855 x 1951 mm, wheelbase 2670: found for the road car, and the photographs
 * agree; 18-inch rims) and from four photographs of
 * 1997 cars: some fifty points marked on them were solved together with the
 * places of the cameras, the wheels giving the scale. They agree within 1-3
 * cm; the middle of the car, where few points can be marked, is worth 3-5 cm.
 * Left out: star, numbers, sponsors, wiper, aerials, inside.
 *
 * The body is a grid: across it six points from the middle of the car to the
 * sill, along it one row of them for each place in BODY; round the wheels its
 * lower edge is the arch. Cabin, tail and lip of the tail are other surfaces.
 *
 * x to the left, y from the ground, z forward, axles at ±1.335.
 */
const BACK = -1.68, SILL = 0.09, LIP = 0.14;

/** where the middle and the flank are along the car; height of the middle, and (x, y) of crease, crest, shoulder, widest point */
type Place = [z: number, zf: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, sill: number];
const BODY: Place[] = [
  [2.34, 1.78, 0.385, 0.47, 0.385, 0.76, 0.38, 0.905, 0.372, 0.95, 0.36, LIP],
  [2.2, 1.765, 0.405, 0.41, 0.405, 0.71, 0.395, 0.9, 0.395, 0.955, 0.372, LIP],
  [2.12, 1.75, 0.535, 0.41, 0.528, 0.71, 0.475, 0.9, 0.43, 0.96, 0.385, LIP],
  [1.94, 1.735, 0.58, 0.43, 0.57, 0.74, 0.565, 0.91, 0.5, 0.965, 0.4, LIP],
  [1.72, 1.72, 0.62, 0.45, 0.61, 0.765, 0.635, 0.915, 0.565, 0.968, 0.42, LIP],
  [1.335, 1.335, 0.665, 0.47, 0.66, 0.78, 0.745, 0.925, 0.69, 0.97, 0.55, SILL],
  [1.1, 1.1, 0.69, 0.5, 0.685, 0.785, 0.775, 0.925, 0.69, 0.97, 0.55, SILL],
  [0.85, 0.85, 0.7, 0.6, 0.69, 0.78, 0.735, 0.915, 0.655, 0.962, 0.52, SILL],
  [0.5, 0.5, 0.68, 0.6, 0.675, 0.74, 0.685, 0.905, 0.625, 0.95, 0.5, SILL],
  [0, 0, 0.69, 0.6, 0.69, 0.74, 0.7, 0.905, 0.64, 0.948, 0.5, SILL],
  [-0.6, -0.6, 0.72, 0.6, 0.72, 0.76, 0.73, 0.915, 0.68, 0.955, 0.52, SILL],
  [-1, -1, 0.76, 0.6, 0.76, 0.81, 0.78, 0.925, 0.74, 0.965, 0.56, SILL],
  [-1.335, -1.335, 0.795, 0.55, 0.795, 0.85, 0.81, 0.93, 0.79, 0.968, 0.6, SILL],
  [BACK, BACK, 0.795, 0.55, 0.79, 0.86, 0.795, 0.928, 0.765, 0.945, 0.7, LIP],
];
/** the openings: not round, the front one reaches further forward than its wheel */
const WHEELS = [{ z: 1.375, y: 0.32, r: 0.35, top: 0.385 }, { z: -1.32, y: 0.36, r: 0.365, top: 0.415 }];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [176, 155, 135, 112, 90, 68, 45, 25, 4].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number, sill: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return sill;
}
/** the nose seen from above: nearly straight in the middle, round at the corners */
const swept = (z: number, zf: number, x: number): number => z - (z - zf) * (0.13 * x * x + 0.88 * (x / 0.96) ** 8);

function row(z: number, low: number): V3[] {
  const [, zf, c, kx, ky, sx, sy, tx, ty, rx, ry] = place(z);
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [rx, low]] as P2[]).map(([x, y]): V3 => [x, y, swept(z, zf, x)]);
}

export function mercedesClkGtr(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, on a surface */
  const laid = (m: Mesh, axis: 0 | 1 | 2, p: P2[], closed = false): V3[] => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03)) : 1; // close steps: a longer one would cut under a ridge
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    return out;
  };

  // ---- the body
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].filter((z) => z >= BACK).sort((a, b) => b - a);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const sill = place(z)[11], e = edge(z, sill), ends = (k: number): boolean => WHEELS.some((w) => Math.abs(arch(w)[k][0] - z) < 1e-6);
    return ends(8) ? [row(z, sill), row(z, e)] : ends(0) ? [row(z, e), row(z, sill)] : [row(z, e)];
  });
  const body = joined(rows);
  // without the empty triangles between two rows in the same place: their sides would be drawn as an outline
  body.t = body.t.filter((t) => { const [p, q, o] = t.map((i) => body.v[i]); return Math.hypot(...[0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return (q[j] - p[j]) * (o[k] - p[k]) - (q[k] - p[k]) * (o[j] - p[j]); })) > 1e-9; });
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid(body, 0, p.map(([z, y]): P2 => [y, z]), closed).map(([x, y, z]): V3 => [x + 0.004, y, z]), rank, tone);
  /** the line through point `k` of every row between two places */
  const along = (k: number, from: number, to: number, rank: Rank): void => draw(rows.filter((r) => r[k][2] <= from && r[k][2] >= to).map((r): V3 => [r[k][0], r[k][1] + 0.003, r[k][2]]), rank);

  // the bumper is upright; under it the lip, a blade that stands out all round the nose
  const brow = rows[0].slice(0, 5), chin = brow.map(([x, , z]): V3 => [x, LIP, z - 0.01]);
  const bumper = joined([brow, chin]);
  c.shell(bumper, 'body');
  const blade = ([[0, 2.425], [0.4, 2.4], [0.65, 2.32], [0.83, 2.17], [0.93, 1.98], [0.968, 1.735]] as P2[]).map(([x, z]): V3 => [x, 0.125, z]);
  c.strip(blade, blade.map(([x, , z], i): V3 => [x * 0.94, 0.15, i > 4 ? z : z - 0.1]), 1, 'body', false);
  draw(blade, 1);
  draw([...chin.slice(0, 4), [0.968, LIP + 0.02, 1.735]], 2);
  draw(brow, 2);

  // arches and sill: its two ends come to a point under the wheels
  const [front, rear] = WHEELS.map((w) => arch(w).map(([z, y]): V3 => [place(z)[9] + 0.003, y, z]));
  const toeF: V3 = [0.968, SILL, 1.1], toeR: V3 = [0.95, SILL, -1.065];
  draw([toeF, ...front, [0.97, 0.155, 1.725]], 1);
  draw([[0.945, 0.15, BACK], ...rear.slice(1), toeR], 1);
  draw([toeF, [0.965, SILL, 0.8], [0.955, SILL, 0], [0.955, SILL, -0.8], toeR], 1);
  for (const [a, b] of [[front[0], toeF], [rear[8], toeR]]) c.plate([a, b, [a[0], SILL, a[2]]], 1, 'body', false);

  // the wings, and the fold of the bonnet between them
  along(2, 1.93, 0.86, 1);
  along(1, 2.14, 1.09, 2);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = SILL + 0.01;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, LIP, 2.38], [0.6, LIP, 2.25], [0.6, FLOOR, -1.6], [0, FLOOR, -1.6]);
  face([0.6, FLOOR, 1.9], [0.6, 0.45, 1.9], [0.6, 0.62, 1.4], [0.6, 0.68, -1.75], [0.6, FLOOR, -1.75]);
  for (const a of [front, rear]) {
    for (let i = 1; i < a.length; i++) face([0.95, a[i - 1][1], a[i - 1][2]], [0.95, a[i][1], a[i][2]], [0.6, a[i][1], a[i][2]], [0.6, a[i - 1][1], a[i - 1][2]]);
    for (const e of [a[0], a[8]]) face([0.6, 0.16, e[2]], [0.94, 0.16, e[2]], [0.94, e[1], e[2]], [0.6, e[1], e[2]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: the grille, the mouth under it, the ducts at the corners, the four lamps
  const nose = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false, m = body): void => draw(laid(m, 2, p, closed), rank, tone);
  nose([[0, 0.525], [0.2, 0.522], [0.385, 0.51], [0.408, 0.49], [0.385, 0.44], [0.34, 0.412], [0.2, 0.402], [0, 0.4]], 1, 'chrome');
  for (const y of [0.433, 0.463, 0.493]) nose([[0, y], [0.375, y - 0.006]], 2, 'chrome');
  nose([[0, 0.402], [0, 0.522]], 2, 'chrome');
  nose([[0, 0.33], [0.46, 0.318], [0.485, 0.29], [0.44, 0.215], [0.36, 0.19], [0, 0.185]], 1, 'body', false, bumper);
  nose(circle(0.64, 0.235, 0, 0.034, 8).map(([x, y]): P2 => [x, y]), 2, 'body', true, bumper);
  // laid on the bumper, which is round here: straight sides would cut under it
  draw(laid(bumper, 0, [[0.34, 1.8], [0.35, 2.06], [0.195, 2.06], [0.185, 1.8]], true).map(([x, y, z]): V3 => [x + 0.008, y, z + 0.008]), 1);
  const lens = (x: number, y: number, r: number, h: number): V3[] => circle(x, y, 0, r, 12).map((p) => touch(body, 2, p[0], y + ((p[1] - y) * h) / r)!);
  const lamps = [lens(0.7, 0.485, 0.088, 0.084), lens(0.51, 0.468, 0.06, 0.06)];

  // ---- cabin: the screen bent round to the doors, the roof falling into the tail
  const screen: V3[][] = [
    [[0, 0.705, 1.03], [0.3, 0.705, 0.985], [0.53, 0.7, 0.92], [0.665, 0.692, 0.83]],
    [[0, 0.835, 0.8], [0.28, 0.83, 0.76], [0.485, 0.81, 0.69], [0.605, 0.795, 0.6]],
    [[0, 0.95, 0.57], [0.255, 0.945, 0.54], [0.44, 0.925, 0.475], [0.55, 0.9, 0.415]],
    [[0, 1.045, 0.35], [0.23, 1.04, 0.33], [0.39, 1.025, 0.3], [0.495, 0.99, 0.265]],
  ];
  const pillar = [screen[3][3], screen[2][3], screen[1][3], screen[0][3]];
  const roof: V3[][] = [
    [screen[3][0], screen[3][1], ...pillar],
    ...([
      [0.1, 1.065, 0.25, 1.06, 0.47, 1.025, 0.565, 0.965, 0.635, 0.8, 0.66, 0.67],
      [-0.3, 1.08, 0.25, 1.075, 0.47, 1.045, 0.56, 1.0, 0.635, 0.83, 0.665, 0.69],
      [-0.65, 1.085, 0.25, 1.075, 0.47, 1.04, 0.555, 0.985, 0.635, 0.85, 0.67, 0.72],
      [-0.95, 1.07, 0.25, 1.058, 0.465, 1.02, 0.54, 0.945, 0.62, 0.84, 0.68, 0.755],
      [-1.3, 1.015, 0.25, 1.0, 0.46, 0.95, 0.53, 0.885, 0.6, 0.83, 0.68, 0.79],
      [-1.64, 0.935, 0.25, 0.925, 0.455, 0.87, 0.52, 0.835, 0.58, 0.81, 0.64, 0.79],
      [-1.95, 0.84, 0.2, 0.835, 0.36, 0.815, 0.42, 0.8, 0.47, 0.79, 0.52, 0.775],
      [-2.1, 0.765, 0.15, 0.765, 0.27, 0.765, 0.32, 0.765, 0.36, 0.765, 0.4, 0.765],
    ].map(([z, y, ...q]): V3[] => [[0, y, z], ...[0, 2, 4, 6, 8].map((i): V3 => [q[i], q[i + 1], z])])),
  ];
  const cabin = joined(roof);
  c.shell(joined(screen), 'glass');
  c.shell(cabin, 'body');
  const lift = (p: V3[], dx: number, dy: number, dz: number): V3[] => p.map(([x, y, z]): V3 => [x && x + dx, y + dy, z + dz]);
  draw([...lift(screen[0], 0, 0.01, 0.006), ...lift([...pillar].reverse(), 0.004, 0.002, 0.004), ...lift([...screen[3]].reverse(), 0, 0.004, 0.002)], 1, 'glass');
  const side = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid(cabin, 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  side([[0.6, 0.69], [0.47, 0.79], [0.26, 0.925], [0.06, 0.975], [-0.24, 0.995], [-0.5, 0.985], [-0.69, 0.95], [-0.87, 0.885], [-0.975, 0.822], [-0.88, 0.785], [-0.55, 0.745], [-0.16, 0.715]], 1, 'glass', true);
  side([[-0.24, 0.99], [-0.2, 0.72]], 2, 'glass');
  side([[-0.53, 0.98], [-0.58, 0.75]], 3, 'glass');
  // the glass over the engine, and its slats
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', m = cabin): void => draw(laid(m, 1, p), rank, tone);
  top([[0, -0.86], [0.3, -0.87], [0.45, -0.91], [0.45, -1.3], [0.44, -1.64], [0.32, -1.85], [0, -1.92]], 1, 'glass');
  for (const z of [-1.1, -1.3, -1.5, -1.7]) top([[0, z], [z < -1.6 ? 0.4 : 0.44, z + 0.03]], 2, 'glass');

  // the scoop on the roof, open at the front
  const duct = c.loft([[0.36, 0.2, 1.045, 1.12], [-0.1, 0.18, 1.06, 1.125], [-0.6, 0.14, 1.065, 1.12], [-0.86, 0.1, 1.06, 1.085]].map(([z, w, lo, hi]) => ({ z, p: [[0, lo], [w, lo], [w - 0.025, hi], [0, hi]] as P2[] })), 'body');
  duct.across(0.36, 1).along(2, 1).along(1, 2);

  // ---- tail: the deck ends in a lip that rises and stands out over the lamps
  const deck: V3[][] = [
    rows[rows.length - 1].slice(0, 5),
    [[0, 0.765, -2.05], [0.55, 0.765, -2.05], [0.87, 0.77, -2.05], [0.93, 0.755, -2.04], [0.945, 0.708, -2.02]],
    [[0, 0.77, -2.25], [0.55, 0.77, -2.25], [0.875, 0.77, -2.25], [0.935, 0.757, -2.24], [0.944, 0.707, -2.2]],
    [[0, 0.8, -2.42], [0.55, 0.8, -2.42], [0.88, 0.8, -2.42], [0.933, 0.798, -2.42], [0.943, 0.707, -2.286]],
  ];
  const lid = joined(deck);
  c.shell(lid, 'body');
  const under: V3[] = [[0, 0.7, -2.36], [0.55, 0.7, -2.345], [0.85, 0.703, -2.31], [0.943, 0.707, -2.286]];
  c.strip([deck[3][0], deck[3][1], deck[3][2], deck[3][3]], under, 1, 'body', false);
  draw([deck[3][0], deck[3][3], deck[3][4], [0.943, 0.703, -1.72]], 1);
  draw(under, 1);
  draw([[0.85, 0.812, -1.335], [0.862, 0.8, BACK], [0.872, 0.775, -2.05], [0.9, 0.775, -2.27], [0.93, 0.8, -2.418]], 2);
  // under it the corners are round: columns from the middle of the car to the arch
  const plan: P2[] = [[0, -2.33], [0.3, -2.325], [0.48, -2.31], [0.66, -2.285], [0.78, -2.24], [0.85, -2.13], [0.89, -1.97], [0.94, BACK]];
  const heights: [y: number, out: number][] = [[0.7, 0], [0.47, 0.02], [0.44, 0.06], [0.33, 0.065], [0.2, 0.05]];
  /** a point of the tail: `u` counts the columns, `y` from the ground */
  const at = (u: number, y: number, off = 0): V3 => {
    const i = Math.min(plan.length - 2, Math.floor(u)), t = u - i, [a, b] = [plan[i], plan[i + 1]];
    const h = Math.max(1, heights.findIndex((q) => q[0] <= y + 1e-9)), [p, q] = [heights[h - 1], heights[h]];
    const o = mix(p[1], q[1], (p[0] - y) / (p[0] - q[0])) + off, z = mix(a[1], b[1], t), turn = Math.min(1, Math.max(0, (u - 3) / 2.5)) * Math.PI / 2;
    const fade = u > 5 ? (7 - u) / 2 : 1;
    return [mix(a[0], b[0], t) + (u ? Math.sin(turn) * (o * 0.5 * fade + off) : 0), y, z - Math.cos(turn) * o];
  };
  const stern = joined(heights.map(([y]) => plan.map((_, u) => at(u, y))));
  c.shell(stern, 'body');
  const wrap = (us: number[], y: number): V3[] => us.map((u) => at(u, y, 0.004));
  const all = plan.map((_, u) => u);
  draw(wrap(all, 0.445), 1);
  draw([...wrap(all.slice(0, 7), 0.2), [0.945, 0.15, BACK]], 1);
  for (const y of [0.405, 0.365, 0.325, 0.285, 0.245]) draw(wrap(y > 0.35 ? [0, 1, 2, 3, 4] : [3, 4], y), y > 0.35 ? 2 : 3);
  draw([at(4, 0.42, 0.004), at(4, 0.23, 0.004)], 2);
  draw([at(1.42, 0.655, 0.004), at(1.2, 0.475, 0.004), at(0, 0.475, 0.004)], 2);
  draw([at(0, 0.325, 0.006), at(0.5, 0.325, 0.006), at(0.5, 0.24, 0.006), at(0, 0.24, 0.006)], 2, 'trim');
  draw(circle(0.43, 0.29, -2.395, 0.045, 10), 1, 'chrome', true);
  // the diffuser and its fences
  c.plate([[0, 0.2, -2.37], [0.7, 0.2, -2.33], [0.7, 0.1, -1.7], [0, 0.1, -1.7]], 3, 'trim', false);
  for (const x of [0.24, 0.62]) c.plate([[x, 0.2, -2.37 + x * 0.05], [x, 0.09, -2.33], [x, 0.09, -1.9]], 2, 'trim');

  // ---- the wing on its two struts, between the end plates
  c.foil([0, 0.925].map((x) => ({ x, le: [-1.99, 1.0] as P2, te: [-2.39, 1.095] as P2, thick: 0.04 })), 1, 'body');
  c.plate([[0.93, 1.112, -1.985], [0.93, 1.1, -2.395], [0.93, 0.957, -2.4], [0.93, 0.971, -2.0]], 1, 'body');
  c.plate([[0.37, 0.775, -2.29], [0.37, 0.775, -2.13], [0.37, 1.0, -2.09], [0.37, 1.03, -2.29]], 1, 'trim');

  // ---- mirrors: a drop on the foot of the pillar
  const cup: V3[] = [[0.71, 0.835, 0.45], [0.75, 0.895, 0.44], [0.83, 0.9, 0.42], [0.858, 0.86, 0.41], [0.82, 0.815, 0.42], [0.75, 0.81, 0.44]];
  c.shell(joined([[...cup, cup[0]], cup.concat([cup[0]]).map(([x, y]): V3 => [mix(x, 0.78, 0.6), mix(y, 0.855, 0.6), 0.55])]), 'body');
  c.plate(cup, 1, 'body');
  c.plate([[0.73, 0.83, 0.47], [0.66, 0.77, 0.56], [0.65, 0.76, 0.62], [0.76, 0.84, 0.54]], 2, 'body');

  // ---- flank: the fold over the hollow of the sill, the outlet behind the front wheel, the door
  flank([[1.0, 0.4], [0.5, 0.405], [-0.4, 0.42], [-0.93, 0.43]], 1);
  flank([[0.69, 0.305], [0, 0.325], [-0.88, 0.34]], 2);
  flank([[0.97, 0.35], [0.69, 0.325], [0.57, 0.115], [0.96, 0.115]], 1, 'body', true);
  flank([[-0.16, 0.695], [-0.17, 0.66], [-0.21, 0.56], [-0.13, 0.42]], 2);
  flank([[0.52, 0.68], [0.5, 0.645], [0.45, 0.42]], 2);
  flank([[-0.53, 0.68], [-0.58, 0.42]], 3);
  flank([[-0.1, 0.565], [0.12, 0.555]], 2);

  const tail = ([[2.0, 0.49], [2.15, 0.59], [2.45, 0.64], [3.2, 0.66], [4.1, 0.64], [4.8, 0.57], [5.3, 0.51], [4.8, 0.482], [4, 0.475], [3, 0.472], [2.2, 0.474]] as P2[]).map(([u, y]) => at(u, y, 0.005));
  draw([at(2.75, 0.65, 0.005), at(2.6, 0.473, 0.005)], 2);
  return {
    id: 'mercedes-clk-gtr',
    wheel: { rim: 0.76, spokes: 16, grooves: 0 },
    shells: c.shells, lines: c.lines,
    lamps: { head: lamps, tail: [tail], reverse: [], beam: [0.48, 2.1] },
  };
}
