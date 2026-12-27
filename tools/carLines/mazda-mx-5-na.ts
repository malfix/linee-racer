import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2, type Section } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Mazda MX-5 of the first series (NA, 1989-90), hood down, drawn by hand
 * without any 3D model. From the published size (3975 x 1675 mm, wheelbase
 * 2265, tyres 185/60 R14) and from photographs: 37 points of the car were
 * marked in six of them (side, front, one nose and three tails from an angle)
 * and their places solved together with the six cameras, the wheels giving the
 * scale; they agree to 1-3 pixels in 960, about 1 cm on the car (the rounded
 * corners of the windscreen: 5 pixels, 2-3 cm). The drawing was then laid over
 * the same photographs. The pop-up lamps are shut.
 * Left out: badges, number plates, aerial, wipers, side markers (they change
 * with the market), the tail pipe (on the right only).
 *
 * The body is a grid as in lotus-elise-s1.ts: across it seven points from the
 * middle of the car to the lower edge, along it a row for each place in BODY,
 * bent in plan at nose and tail. The bumpers are surfaces of their own.
 *
 * x to the left, y from the ground, z forward, axles at ±1.1325.
 */
const SILL = 0.165;
/** height of the crease round the car, and of the edge of the front bumper that carries it on */
const CREASE = 0.495;

/** `bow`: how much further from the end of the car the flank is than the middle; then height of the middle, and (x, y) of lid edge, crest, shoulder, widest point; lower edge */
type Place = [z: number, bow: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, low: number];
const BODY: Place[] = [
  [1.94, 0.48, 0.505, 0.34, 0.503, 0.59, 0.5, 0.71, 0.498, 0.782, 0.49, 0.47],
  [1.905, 0.458, 0.595, 0.34, 0.555, 0.59, 0.575, 0.71, 0.555, 0.79, 0.5, 0.47],
  [1.83, 0.4, 0.65, 0.35, 0.629, 0.59, 0.637, 0.715, 0.605, 0.795, 0.515, SILL],
  [1.745, 0.34, 0.685, 0.36, 0.671, 0.595, 0.676, 0.72, 0.645, 0.8, 0.53, SILL],
  [1.64, 0.25, 0.733, 0.375, 0.712, 0.605, 0.712, 0.725, 0.68, 0.808, 0.55, SILL],
  [1.5, 0.14, 0.777, 0.38, 0.754, 0.62, 0.742, 0.735, 0.7, 0.817, 0.57, SILL],
  [1.34, 0.05, 0.812, 0.38, 0.79, 0.63, 0.765, 0.742, 0.718, 0.825, 0.59, SILL],
  [1.12, 0, 0.843, 0.4, 0.82, 0.645, 0.79, 0.745, 0.735, 0.83, 0.6, SILL],
  [0.9, 0, 0.862, 0.4, 0.845, 0.655, 0.807, 0.742, 0.755, 0.828, 0.57, SILL],
  [0.62, 0, 0.873, 0.42, 0.86, 0.665, 0.826, 0.733, 0.785, 0.824, 0.54, SILL],
  [0.331, 0, 0.865, 0.45, 0.858, 0.67, 0.826, 0.725, 0.8, 0.823, 0.54, SILL],
  // the cockpit
  [0.33, 0, 0.42, 0.56, 0.42, 0.67, 0.826, 0.725, 0.8, 0.823, 0.54, SILL],
  [-0.719, 0, 0.42, 0.56, 0.42, 0.675, 0.832, 0.735, 0.8, 0.823, 0.55, SILL],
  // the folded hood and the boot
  [-0.72, 0, 0.87, 0.45, 0.872, 0.675, 0.842, 0.737, 0.8, 0.824, 0.56, SILL],
  [-0.92, 0, 0.88, 0.45, 0.88, 0.67, 0.853, 0.742, 0.808, 0.828, 0.59, SILL],
  [-1.13, 0, 0.884, 0.45, 0.88, 0.66, 0.856, 0.745, 0.808, 0.83, 0.6, SILL],
  [-1.3, 0, 0.877, 0.45, 0.872, 0.65, 0.848, 0.745, 0.798, 0.829, 0.59, SILL],
  [-1.5, -0.05, 0.86, 0.45, 0.855, 0.63, 0.828, 0.738, 0.775, 0.823, 0.57, 0.47],
  [-1.67, -0.14, 0.836, 0.45, 0.83, 0.61, 0.802, 0.722, 0.75, 0.812, 0.555, 0.5],
  [-1.79, -0.22, 0.81, 0.44, 0.803, 0.59, 0.772, 0.705, 0.715, 0.8, 0.545, 0.52],
  [-1.865, -0.27, 0.78, 0.43, 0.772, 0.58, 0.735, 0.69, 0.675, 0.79, 0.535, 0.52],
];
/** height of the ends of the openings round the wheels */
const HUB = 0.285;
/** the openings round the wheels; `e`: under 1 squarer than an ellipse */
const WHEELS = [{ z: 1.12, y: HUB, r: 0.325, top: 0.357, e: 1 }, { z: -1.115, y: HUB, r: 0.343, top: 0.36, e: 0.85 }];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [180, 163, 146, 128, 109, 90, 71, 52, 34, 17, 0].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.max(0, Math.sin((d * Math.PI) / 180)) ** w.e]);
/** height of the lower edge of the flank */
function edge(z: number, low: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return low;
}
/** the end of the opening that looks at the bumper, at a height */
function archEnd(w: (typeof WHEELS)[number], y: number): number {
  const s = Math.max(0, (y - w.y) / w.top) ** (1 / w.e);
  return w.z + Math.sign(w.z) * w.r * Math.sqrt(1 - s * s);
}
/** the plan of nose and tail */
const back = (z: number, bow: number, x: number): number => z - bow * (x / 0.78) ** 3;
/** where the row of `z` meets the flank, and the other way round */
const flankOf = (z: number): number => { const p = place(z); return back(z, p[1], p[9]); };
function rowAt(z: number): number {
  let a = BODY[BODY.length - 1][0], b = BODY[0][0];
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (flankOf(m) < z) a = m; else b = m; }
  return (a + b) / 2;
}
/** the flank turns in below its widest point: 3 cm at the sill, everywhere along the same slope, or the ends of the openings show a step */
const turnIn = (ry: number, y: number): number => (0.03 * Math.max(0, ry - y)) / (ry - SILL);
// a point at the height where the openings begin, or the step there leaves a flat triangle that shows as a line up the flank
function row(z: number, low: number): V3[] {
  const [, bow, c, kx, ky, sx, sy, tx, ty, rx, ry] = place(z);
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], ...[Math.max(low, HUB), low].map((y): P2 => [rx - turnIn(ry, y), y])] as P2[]).map(([x, y], i): V3 => [x, y, back(z, bow, i > 4 ? rx : x)]);
}

/** a bumper: levels from the top down, each with its height, the place of its middle and how wide it is; it ends at the opening of the wheel */
const ACROSS = [0, 0.32, 0.5, 0.63, 0.72, 0.79];
/** the flank at a place, a hair outside it */
function lipAt(z: number, y: number): number { const p = place(rowAt(z)); return p[9] - turnIn(p[10], y) + 0.004; }
function bumper(w: (typeof WHEELS)[number], levels: [y: number, z: number, bow: number, wide: number][]): V3[][] {
  const s = Math.sign(w.z);
  // its last three points are on the flank, or the body would come out through it.
  const side = (y: number, more: number): V3 => { const z = archEnd(w, y) + s * more; return [lipAt(z, y), y, z]; };
  return levels.map(([y, z, bow, wide]) => [...ACROSS.map((x, i): V3 => {
    const at = s * Math.max(s * z - bow * (x / 0.78) ** 3, s * archEnd(w, y) + 0.035);
    return [i === ACROSS.length - 1 ? lipAt(at, y) : x * wide, y, at];
  }), side(y, 0.015), side(y, 0)]);
}

export function mazdaMx5Na(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** the points of a line given as seen along an axis, laid on a surface */
  const laid = (m: Mesh, axis: 0 | 1 | 2, p: P2[], closed = false): V3[] => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    return out;
  };
  /** seen from behind the nearest point is the lowest z: the mesh turned round */
  const turned = (m: Mesh): Mesh => ({ v: m.v.map(([x, y, z]): V3 => [x, y, -z]), t: m.t });
  const behind = (m: Mesh, p: P2[], closed = false): V3[] => laid(turned(m), 2, p, closed).map(([x, y, z]): V3 => [x, y, -z]);

  // ---- the body
  const ends = WHEELS.map((w) => [w.z + w.r, w.z - w.r]);
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => rowAt(p[0]))).filter((z) => BODY.every((p) => Math.abs(p[0] - z) > 0.004))])].sort((a, b) => b - a);
  // at both ends of an opening the edge steps from the sill to the wheel: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const low = place(z)[11], f = flankOf(z), i = ends.findIndex((e) => e.some((q) => Math.abs(q - f) < 1e-6));
    if (i < 0) return [row(z, edge(f, low))];
    if (low > HUB) return [row(z, low)]; // the bumper is in front of the step
    const pair = [row(z, low), row(z, WHEELS[i].y)];
    return Math.abs(ends[i][0] - f) < 1e-6 ? pair : pair.reverse();
  });
  const body = joined(rows);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid(body, 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid(body, 1, p, closed), rank, tone);

  // ---- bumpers and tail
  const [WF, WR] = WHEELS;
  const noseRows = bumper(WF, [[0.505, 1.9425, 0.48, 1], [0.475, 1.938, 0.48, 1], [0.4, 1.925, 0.48, 1], [0.3, 1.893, 0.48, 0.99], [0.215, 1.825, 0.4, 0.975]]);
  // from the lower edge up: from the top down its faces would look inwards, and the outline would drop the folds that make it
  const nose = joined([...noseRows].reverse());
  c.shell(nose, 'body');
  const LAST = rows[rows.length - 1].slice(0, 5);
  const face = joined([LAST, LAST.map(([x, y, z], i): V3 => [x, mix(y, 0.53, 0.45), z - [0.012, 0.012, 0.01, 0.005, 0][i]]), LAST.map(([x, , z]): V3 => [x, 0.525, z])]);
  c.shell(face, 'body');
  const tailRows = bumper(WR, [[0.535, -1.87, 0.262, 1], [0.518, -2.015, 0.49, 1], [0.49, -2.0325, 0.49, 1.005], [0.42, -2.0325, 0.49, 1.005], [0.34, -1.99, 0.47, 0.99], [0.275, -1.92, 0.42, 0.965]]);
  const tail = joined(tailRows);
  c.shell(tail, 'body');

  // ---- openings and lower edge, one line round the car
  const lip = (w: (typeof WHEELS)[number]): V3[] => arch(w).map(([z, y]): V3 => [lipAt(z, y), y, z]);
  const [front, rear] = WHEELS.map(lip);
  const foot = (z: number): V3 => [lipAt(z, SILL), SILL - 0.003, z];
  const [chin, skirt] = [noseRows[4], tailRows[5]];
  draw([...chin, ...[...front].reverse(), foot(WF.z - WF.r), foot(0.3), foot(-0.4), foot(WR.z + WR.r), ...[...rear].reverse(), ...[...skirt].reverse()], 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = SILL + 0.012, IN = 0.55;
  const wall = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  wall([0, 0.22, 1.8], [IN, 0.22, 1.62], [IN, 0.28, -1.72], [0, 0.28, -1.88]);
  wall([IN, 0.22, 1.62], [IN, 0.45, 1.62], [IN, 0.66, 1.4], [IN, 0.7, -1.4], [IN, 0.5, -1.7], [IN, 0.28, -1.72]);
  wall([0, FLOOR, 0.8], [0.76, FLOOR, 0.79], [0.76, FLOOR, -0.77], [0, FLOOR, -0.77]);
  for (const a of [front, rear]) {
    const n = a.length - 1;
    for (let i = 1; i <= n; i++) wall(a[i - 1], a[i], [IN, a[i][1], a[i][2]], [IN, a[i - 1][1], a[i - 1][2]]);
    for (const e of [a[0], a[n]]) wall([IN, 0.2, e[2]], [e[0] - 0.02, 0.2, e[2]], e, [IN, e[1], e[2]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: the edge of the bumper, the mouth, the lamps
  draw([...noseRows[0].map(([x, y, z]): V3 => [x, y - 0.004, z + 0.005]).slice(0, -2), [lipAt(archEnd(WF, CREASE), CREASE) + 0.003, CREASE, archEnd(WF, CREASE)]], 1);
  draw(laid(nose, 2, [[0, 0.402], [0.25, 0.402], [0.335, 0.39], [0.375, 0.36], [0.365, 0.325], [0.3, 0.297], [0.2, 0.287], [0, 0.284]]), 1);
  // front lid, the pop-up lamps in its corners, the seam from there to the bumper
  const LID: P2[] = [[0.6, 1.662], [0.618, 1.55], [0.632, 1.414], [0.655, 1.15], [0.672, 0.85], [0.675, 0.65], [0.663, 0.507]];
  top([[0, 1.765], [0.2, 1.75], [0.375, 1.708], ...LID], 1);
  top([[0.375, 1.708], [0.38, 1.47], [0.395, 1.445], [0.425, 1.432], [0.632, 1.414]], 1);
  draw(laid(body, 2, [[0.603, 0.655], [0.66, 0.615], [0.712, 0.56], [0.74, 0.51]]), 2);

  // ---- windscreen: only its frame, one looks through it
  const cowl: V3[] = [[0, 0.877, 0.745], [0.3, 0.872, 0.705], [0.5, 0.858, 0.625], [0.62, 0.842, 0.53], [0.68, 0.83, 0.42]];
  const header: V3[] = [[0, 1.203, -0.03], [0.25, 1.197, -0.04], [0.42, 1.18, -0.058], [0.51, 1.16, -0.075], [0.56, 1.125, -0.075]];
  const inner: V3[] = [[0, 1.165, 0.025], [0.25, 1.16, 0.015], [0.42, 1.143, -0.005], [0.485, 1.12, -0.012], [0.515, 1.09, 0.012]];
  const low: V3[] = [[0, 0.89, 0.71], [0.3, 0.885, 0.67], [0.48, 0.872, 0.59], [0.58, 0.858, 0.5], [0.625, 0.85, 0.42]];
  c.strip(header, inner, 1, 'body', false).strip([header[4], cowl[4]], [inner[4], low[4]], 1, 'body', false).strip(cowl, low, 1, 'body', false);
  draw([...cowl, ...[...header].reverse()], 1);
  draw([...low, ...[...inner].reverse()], 1, 'glass');
  // the pillar is as deep as it is wide; behind it the bar of the small window
  c.strip([header[4], cowl[4]], [[0.55, 1.1, -0.115], [0.685, 0.828, 0.31]], 1, 'trim', false);
  draw([[0.55, 1.11, -0.115], [0.685, 0.828, 0.31]], 2, 'trim');
  draw([[0.555, 1.105, -0.11], [0.63, 0.96, -0.03], [0.695, 0.83, 0.035]], 2, 'glass');

  // ---- cockpit: its edge, and round the folded hood
  draw([[0.68, 0.832, 0.41], [0.688, 0.832, 0], [0.69, 0.838, -0.6], [0.685, 0.851, -0.8], [0.655, 0.864, -0.95], [0.57, 0.882, -1.06], [0.4, 0.893, -1.13], [0, 0.898, -1.16]], 1);
  draw([[0.68, 0.852, -0.715], [0.45, 0.884, -0.715], [0, 0.882, -0.715]], 1, 'trim');
  draw([[0.67, 0.832, 0.33], [0.45, 0.864, 0.33], [0, 0.871, 0.33]], 2, 'trim');
  // seats
  c.strip([[0.15, 0.42, -0.4], [0.14, 0.72, -0.56], [0.17, 0.82, -0.6], [0.245, 0.84, -0.61]], [[0.56, 0.42, -0.4], [0.57, 0.72, -0.56], [0.54, 0.82, -0.6], [0.465, 0.84, -0.61]], 2, 'trim');
  c.plate([[0.245, 0.84, -0.605], [0.465, 0.84, -0.605], [0.47, 0.96, -0.655], [0.43, 1.005, -0.675], [0.28, 1.005, -0.675], [0.24, 0.96, -0.655]], 1, 'trim');

  // ---- the driver (European car: on the left), and the wheel in front of him
  const X = 0.355;
  const solid = (s: Section[], tone: Tone): void => {
    const n = s[0].p.length, t: Mesh['t'] = [], e = (s.length - 1) * n;
    for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n); t.push([a, a + n, b], [b, a + n, b + n]); }
    for (let j = 1; j + 1 < n; j++) t.push([0, j, j + 1], [e, e + j + 1, e + j]);
    c.shell({ v: s.flatMap((q) => q.p.map(([x, y]): V3 => [x, y, q.z])), t }, tone, false);
  };
  solid(Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: -0.44 + 0.13 * Math.cos(a), p: circle(0, 0, 0, q, 9).map(([x, y]): P2 => [X + x * 0.11, 1.045 + y * 0.118]) };
  }), 'second');
  c.line([[X - 0.098, 1.075, -0.39], [X - 0.05, 1.08, -0.32], [X + 0.05, 1.08, -0.32], [X + 0.098, 1.075, -0.39]], 2, 'second', false);
  const chest = (z: number, w: number, y: number): Section => ({ z, p: [[X + w, 0.46], [X + w, y - 0.1], [X + w * 0.75, y - 0.03], [X + 0.05, y], [X - 0.05, y], [X - w * 0.75, y - 0.03], [X - w, y - 0.1], [X - w, 0.46]] });
  solid([chest(-0.34, 0.16, 0.86), chest(-0.44, 0.2, 0.925), chest(-0.55, 0.19, 0.92)], 'trim');
  c.line(circle(X, 0.83, 0, 0.178, 12).concat([[X + 0.178, 0.83, 0]]).map(([x, y]): V3 => [x, y, 0.07 - (y - 0.83) * 0.45]), 2, 'trim', false);
  for (const s of [-1, 1]) c.line([[X + s * 0.19, 0.82, -0.42], [X + s * 0.2, 0.74, -0.2], [X + s * 0.15, 0.86, 0.05]], 2, 'trim', false);

  // ---- flank: door, handle, crease, the dark sill
  flank([[0.407, 0.812], [0.485, 0.775], [0.518, 0.7], [0.533, 0.58], [0.531, CREASE], [0.516, 0.38], [0.495, 0.285]], 1);
  flank([[-0.598, 0.818], [-0.613, 0.74], [-0.613, 0.64], [-0.587, CREASE], [-0.55, 0.38], [-0.508, 0.285]], 1);
  flank([[archEnd({ ...WF, r: -WF.r }, CREASE) - 0.004, CREASE], [0, CREASE], [archEnd({ ...WR, r: -WR.r }, CREASE) + 0.004, CREASE]], 1);
  flank([[0.76, 0.285], [0, 0.285], [-0.75, 0.285]], 2);
  flank([[-0.42, 0.722], [-0.53, 0.722], [-0.545, 0.708], [-0.53, 0.694], [-0.42, 0.694], [-0.405, 0.708]], 2, 'chrome', true);
  draw(circle(0, 0, 0, 0.024, 8).map(([x, y]) => touch(body, 0, 0.615 + y, 0.76 + x)!), 3, 'second', true);

  // ---- boot lid, tail
  top([[0, -1.24], [0.35, -1.235], [0.505, -1.215], [0.52, -1.35], [0.525, -1.6], [0.522, -1.783]], 1);
  const rearFace = (p: P2[], rank: Rank, tone: Tone = 'body'): void => draw(behind(face, p), rank, tone);
  draw([LAST[0], LAST[1], LAST[1].map((v, k) => mix(v, LAST[2][k], 0.6)) as V3].map(([x, y, z]): V3 => [x, y + 0.004, z - 0.005]), 1);
  rearFace([[0, 0.715], [0.2, 0.715], [0.352, 0.706]], 1);
  rearFace([[0.58, 0.578], [0.582, 0.54]], 2);
  // the top of the bumper, and the crease that runs round it
  draw([...tailRows[0].slice(0, 6).map(([x, y, z]): V3 => [x, y + 0.008, z - 0.008]), ...[-1.53, archEnd(WR, 0.543)].map((z): V3 => [lipAt(z, 0.543) + 0.003, 0.543, z])], 1);
  draw(tailRows[2].map(([x, y, z]): V3 => [x + 0.004, y, z - 0.005]), 1);

  // ---- mirrors, round and on a short foot
  const oval = (rx: number, ry: number, z: number): V3[] => circle(0, 0, 0, 1, 10).map(([x, y]): V3 => [0.83 + x * rx, 0.885 + y * ry, z]);
  const glass = oval(0.066, 0.052, 0.0), cup = oval(0.05, 0.038, 0.085);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  c.plate(cup, 2, 'body');
  draw([[0.7, 0.822, 0.08], [0.785, 0.85, 0.06]], 1);

  /** a lens: a rounded box, as seen from the front or from behind */
  const lens = (cx: number, cy: number, rx: number, ry: number, lean: number, at: (p: P2) => V3 | null): V3[] => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * 2 * Math.PI, x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * rx, y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * ry;
    return at([cx + x, cy + y + lean * x]);
  }).filter((p): p is V3 => !!p);
  const onNose = (p: P2): V3 | null => touch(body, 2, ...p), onTail = (p: P2): V3 | null => behind(face, [p])[0] ?? null;
  return {
    id: 'mazda-mx-5-na',
    // the seven-spoke alloy of the first cars: fat short spokes round a large cap
    wheel: { rim: 0.675, spokes: 7, grooves: 3, star: true, blades: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lens(0.472, 0.556, 0.13, 0.026, 0.06, onNose)],
      tail: [lens(0.515, 0.655, 0.168, 0.072, -0.03, onTail)],
      reverse: [circle(0.418, 0.668, 0, 0.036, 8).map(([x, y]) => onTail([x, y])!)],
      beam: [0.565, 1.8],
    },
  };
}
