import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, resized, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Porsche 917K as raced in 1970, drawn by hand: no 3D model with a clear
 * licence exists. From the published size (4120 x 1980 x 940 mm,
 * wheelbase 2300, tyres on 15 inch rims) and from photographs: places along
 * the car and heights were read off a side view scaled by its two axles,
 * widths off a view from above (taken in by 1%, to the published one); the parts
 * can be trusted to 3-6 cm. The tail is the one of 1970, two decks that sweep up
 * to a lip on either side of a low open channel; the upright fins are of 1971.
 * Left out: livery (a plain two-line stripe stays), badges, wiper, the wing some
 * cars had across the channel, the mirror (it had one, on one side: a drawing is
 * symmetrical).
 *
 * The body is a grid: across it eight points from the middle of the car to the
 * lower edge, along it one row for each place in BODY. The cabin stands on it.
 * The rear wheels are open at the back, as on the car.
 *
 * x to the left, y from the ground, z forward, axles at ±1.15.
 */
const AXLE = 1.15, SILL = 0.15, CHIN = 0.095;

/** z, `bow` (how much further back the flank is than the middle), height of the middle, then (x, y) of: channel or bonnet, inner edge of the deck, foot of the cabin, crest of the wing, shoulder, widest point */
type Place = [z: number, bow: number, c: number, ax: number, ay: number, kx: number, ky: number, mx: number, my: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number];
const BODY: Place[] = [
  [2.135, 0.2, 0.275, 0.2, 0.275, 0.36, 0.275, 0.55, 0.275, 0.73, 0.275, 0.82, 0.27, 0.86, 0.25],
  [2.02, 0.17, 0.33, 0.2, 0.33, 0.36, 0.332, 0.55, 0.345, 0.73, 0.36, 0.85, 0.335, 0.895, 0.27],
  [1.85, 0.1, 0.4, 0.2, 0.4, 0.36, 0.405, 0.54, 0.435, 0.73, 0.465, 0.87, 0.425, 0.925, 0.3],
  [1.65, 0.04, 0.462, 0.2, 0.462, 0.37, 0.468, 0.53, 0.52, 0.73, 0.565, 0.885, 0.52, 0.95, 0.35],
  [1.45, 0, 0.515, 0.2, 0.515, 0.38, 0.52, 0.52, 0.575, 0.735, 0.64, 0.895, 0.59, 0.96, 0.42],
  [1.15, 0, 0.575, 0.2, 0.575, 0.39, 0.58, 0.52, 0.61, 0.74, 0.685, 0.9, 0.648, 0.968, 0.45],
  [0.85, 0, 0.62, 0.2, 0.62, 0.39, 0.62, 0.52, 0.635, 0.735, 0.685, 0.885, 0.635, 0.945, 0.45],
  [0.45, 0, 0.66, 0.2, 0.66, 0.39, 0.66, 0.535, 0.67, 0.735, 0.685, 0.87, 0.62, 0.92, 0.43],
  [0, 0, 0.938, 0.2, 0.925, 0.3, 0.885, 0.55, 0.69, 0.74, 0.69, 0.875, 0.625, 0.92, 0.43],
  [-0.17, 0, 0.925, 0.27, 0.905, 0.31, 0.885, 0.56, 0.71, 0.75, 0.7, 0.885, 0.64, 0.93, 0.45],
  [-0.5, 0, 0.885, 0.275, 0.87, 0.3, 0.875, 0.55, 0.785, 0.76, 0.745, 0.91, 0.7, 0.965, 0.5],
  [-0.78, 0, 0.845, 0.28, 0.835, 0.295, 0.865, 0.55, 0.835, 0.77, 0.8, 0.93, 0.76, 0.995, 0.55],
  [-AXLE, 0, 0.8, 0.28, 0.79, 0.29, 0.872, 0.55, 0.872, 0.77, 0.86, 0.94, 0.83, 1, 0.7],
  [-1.5, 0, 0.765, 0.28, 0.755, 0.285, 0.9, 0.55, 0.905, 0.77, 0.905, 0.93, 0.88, 0.985, 0.74],
  [-1.85, 0, 0.742, 0.28, 0.735, 0.283, 0.943, 0.55, 0.95, 0.77, 0.952, 0.915, 0.935, 0.95, 0.78],
  [-1.985, 0, 0.735, 0.28, 0.73, 0.282, 0.965, 0.55, 0.973, 0.77, 0.976, 0.905, 0.968, 0.925, 0.86],
];
/** the opening of the front wheel, back to front, and the edge of the tail over the rear one, front to back */
const FRONT: P2[] = [170, 150, 130, 110, 90, 70, 50, 30, 10].map((d): P2 => [1.105 + 0.385 * Math.cos((d * Math.PI) / 180), 0.27 + 0.35 * Math.sin((d * Math.PI) / 180)]);
const REAR: P2[] = [[-0.78, 0.36], [-0.82, 0.47], [-0.9, 0.57], [-1.02, 0.64], [-AXLE, 0.68], [-1.5, 0.715], [-1.85, 0.73], [-1.985, 0.75]];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** height of an edge given by its points, where it reaches */
const along = (p: P2[], z: number): number | null => {
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]], t = (z - a[0]) / (b[0] - a[0]);
    if (t >= -1e-6 && t <= 1 + 1e-6) return mix(a[1], b[1], t);
  }
  return null;
};
function row(z: number, low: number): V3[] {
  const [, bow, c, ax, ay, kx, ky, mx, my, sx, sy, tx, ty, rx, ry] = place(z);
  // the end of the tail leans forward from the lip down
  const lean = z < -1.86 ? 0.55 * ((-1.86 - z) / 0.125) : 0;
  return ([[0, c], [ax, ay], [kx, ky], [mx, my], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [rx - Math.min(0.012, Math.max(0, 0.08 * (ry - low))), low]] as P2[])
    .map(([x, y], j): V3 => [x, y, z - bow * (x / 0.87) ** 4 + (j > 4 ? lean * (0.97 - y) : 0)]);
}

/** a rounder line through the same points (Catmull-Rom): each stretch cut in `n` */
function smooth<P extends P2 | V3>(p: P[], n: number, closed = false): P[] {
  const at = (i: number): P => (closed ? p[(i + p.length) % p.length] : p[Math.min(p.length - 1, Math.max(0, i))]);
  const out: P[] = [];
  for (let i = 0; i < (closed ? p.length : p.length - 1); i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(b.map((v, j) => v + (t * (c[j] - a[j] + t * (2 * a[j] - 5 * v + 4 * c[j] - d[j] + t * (3 * (v - c[j]) + d[j] - a[j])))) / 2) as P);
  }
  return closed ? out : [...out, p[p.length - 1]];
}

export function porsche917K(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    draw(out, rank, tone);
  };

  // ---- the body; at the ends of the front opening, and where the rear one starts, the edge steps: two rows in the same place
  const back = FRONT[0][0], fore = FRONT[8][0], open = REAR[0][0];
  const zs = [...new Set([...BODY.map((p) => p[0]), ...FRONT.map((p) => p[0]), ...REAR.map((p) => p[0])])].sort((a, b) => b - a);
  const rows = zs.flatMap((z): V3[][] => {
    const arch = along(FRONT, z), tail = along(REAR, z), low = z > AXLE ? CHIN : SILL;
    if (z === fore) return [row(z, low), row(z, arch!)];
    if (z === back) return [row(z, arch!), row(z, low)];
    if (z === open) return [row(z, low), row(z, tail!)];
    return [row(z, arch ?? tail ?? low)];
  });
  // each stretch between two steps on its own: a step is flat, and the outline of a wall there showed as a stub over the arch
  const body: Mesh = { v: [], t: [] };
  for (let i = 0, from = 0; i < rows.length; i++) if (i === rows.length - 1 || rows[i][0][2] === rows[i + 1][0][2]) {
    const o = body.v.length, part = joined(rows.slice(from, i + 1));
    body.v.push(...part.v);
    body.t.push(...part.t.map(([p, q, r]): [number, number, number] => [p + o, q + o, r + o]));
    from = i + 1;
  }
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);

  // the nose: a blunt round lip over the three openings
  const brow = rows[0].slice(0, 7), tip = brow.map(([x, , z]): V3 => [x * 1.005, 0.19, z + 0.018]), chin = brow.map(([x, , z]): V3 => [x * 0.99, CHIN, z - 0.03]);
  const nose = joined([brow, tip, chin]);
  c.shell(nose, 'body');
  draw([...chin, ...rows.filter((r) => r[7][2] >= fore - 0.02 && r[7][1] < 0.2).map(([,,,,,,, [x, y, z]]): V3 => [x + 0.004, y, z])], 1);
  draw(brow, 2);
  const front = (p: P2[], rank: Rank, closed = false): void => lay(nose, 2, p, rank, 'body', closed);
  front([[0, 0.24], [0.33, 0.24], [0.35, 0.225], [0.35, 0.155], [0.33, 0.14], [0, 0.14]], 1);
  front([[0.42, 0.225], [0.47, 0.24], [0.56, 0.24], [0.61, 0.225], [0.61, 0.185], [0.56, 0.155], [0.47, 0.15], [0.42, 0.165]], 1, true);

  // lower edges and openings
  const lower = rows.map((r): V3 => [r[7][0] + 0.01, r[7][1], r[7][2]]);
  const within = (from: number, to: number): V3[] => lower.filter((p) => p[2] <= from + 1e-6 && p[2] >= to - 1e-6);
  draw(within(fore, back - 0.01), 1);
  draw(within(back, open).slice(1, -1), 1);
  draw(within(open, -2), 1);

  // ---- bonnet: lamp covers, radiator outlet, panel, small ducts; louvres over the wheels
  top(smooth<P2>([[0.6, 1.995], [0.545, 1.88], [0.55, 1.72], [0.6, 1.63], [0.69, 1.58], [0.79, 1.605], [0.855, 1.7], [0.875, 1.81], [0.85, 1.93], [0.74, 2.005]], 2, true), 1, 'glass', true);
  top([[0, 1.67], [0.37, 1.67], [0.37, 1.72], [0, 1.72]], 1);
  top([[0, 1.94], [0.4, 1.94], [0.43, 1.45], [0, 1.45]], 2);
  top([[0.44, 1.79], [0.52, 1.79], [0.49, 1.88]], 2, 'body', true);
  for (let i = 0; i < 4; i++) top([[0.62, 0.98 + i * 0.055], [0.86, 0.98 + i * 0.055]], 3);

  // ---- cabin: a bubble far forward, its screen bent right round
  const screen = ([
    [[0, 0.925, 0.62], [0.1, 0.92, 0.605], [0.2, 0.907, 0.56], [0.27, 0.89, 0.49], [0.3, 0.875, 0.42]],
    [[0, 0.775, 1.03], [0.16, 0.765, 0.99], [0.31, 0.76, 0.85], [0.405, 0.77, 0.64], [0.435, 0.775, 0.43]],
    [[0, 0.545, 1.36], [0.22, 0.56, 1.3], [0.42, 0.61, 1.05], [0.505, 0.65, 0.74], [0.54, 0.68, 0.45]],
  ] as V3[][]).map((r) => smooth(r, 2));
  c.shell(joined(screen), 'glass');
  const roof = joined([screen[0].filter((_, i) => i % 2 === 0), [[0, 0.94, 0.25], [0.1, 0.938, 0.25], [0.2, 0.925, 0.25], [0.27, 0.903, 0.25], [0.302, 0.885, 0.25]], [[0, 0.938, 0], [0.1, 0.934, 0], [0.2, 0.925, 0], [0.27, 0.9, 0], [0.302, 0.885, 0]]]);
  c.shell(roof, 'body');
  const side = joined([screen.map((r) => r[8]), [[0.302, 0.885, 0.25], [0.441, 0.785, 0.25], [0.547, 0.685, 0.25]], [[0.302, 0.885, 0], [0.445, 0.79, 0], [0.552, 0.69, 0]]]);
  c.shell(side, 'body');
  draw([...screen[0], screen[1][8], ...[...screen[2]].reverse()].map(([x, y, z]): V3 => [x, y + 0.004, z]), 1, 'glass');
  lay(side, 0, ([[0.4, 0.86], [0.08, 0.865], [0.06, 0.85], [0.06, 0.72], [0.08, 0.705], [0.4, 0.705]] as P2[]).map(([z, y]): P2 => [y, z]), 1, 'glass', true);
  // the door, cut into the roof
  lay(roof, 1, [[0.16, 0.6], [0.16, 0.02], [0.3, 0.02]], 2);
  lay(side, 0, [[0.88, 0.015], [0.695, 0.015]], 2);
  flank([...smooth<P2>([[0.6, 0.66], [0.635, 0.52], [0.61, 0.36], [0.56, 0.2]], 3), [0.015, 0.2], [0.015, 0.431], [0.015, 0.626], [0.015, 0.68]], 1);

  // ---- tail: the two decks, the channel, the engine under its opening with the fan
  const edge = (j: number, from: number): V3[] => rows.map((r): V3 => [r[j][0], r[j][1] + 0.004, r[j][2]]).filter((p) => p[2] <= from);
  draw(edge(2, 0), 1);
  draw(edge(5, -0.45), 1);
  draw([[0, 0.739, -1.988], [0.28, 0.734, -1.988], ...rows[rows.length - 1].slice(2).map(([x, y, z]): V3 => [x, y, z - 0.003])], 1);
  // under the lip each deck is closed down to the level of the channel
  const lip = rows[rows.length - 1].slice(2), foot = lip.map(([x], j): V3 => (j > 4 ? lip[5] : [x, 0.75, j > 3 ? lip[5][2] - 0.01 : -1.93]));
  c.shell(joined([lip, foot]), 'body');
  draw([[0.28, 0.734, -1.985], ...foot.slice(1).map(([x, y, z]): V3 => [x, y, z - 0.004])], 2);
  draw([[0.28, 0.735, -1.9], [0.28, 0.79, -AXLE], [0.28, 0.82, -0.92]], 2);
  top([[0, -0.17], [0.23, -0.17], [0.265, -0.22], [0.265, -0.87], [0.23, -0.92], [0, -0.92]], 1);
  const spoke = (r: number, a: number): P2 => [r * Math.sin(a), -0.54 + r * Math.cos(a)];
  const ring = (r: number, n: number): P2[] => Array.from({ length: n }, (_, i): P2 => (i % (n - 1) ? spoke(r, (i / (n - 1)) * Math.PI) : [0, i ? -0.54 - r : -0.54 + r]));
  top(ring(0.17, 9), 1, 'chrome');
  top(ring(0.06, 5), 2, 'chrome');
  for (const a of [0.3, 0.9, 1.57, 2.24, 2.84]) top([spoke(0.06, a), spoke(0.17, a + 0.15)], 3, 'chrome');
  // the two scoops in each deck
  top([[0.63, -0.72], [0.8, -0.72], [0.74, -0.52], [0.69, -0.52]], 1, 'body', true);
  top([[0.36, -0.55], [0.46, -0.55], [0.43, -0.37], [0.39, -0.37]], 2, 'body', true);

  // ---- the stripe: two plain lines
  top([[0.17, 2.1], [0.17, 1.73]], 2, 'second');
  top([[0.17, 1.66], [0.17, 1.32]], 2, 'second');
  top([[0.17, -0.94], [0.17, -1.97]], 2, 'second');

  // ---- dark: floor, wheel wells, the wall behind the engine, the underside of the decks
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.12;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2.05], [0.62, FLOOR, 1.95], [0.62, FLOOR, -0.8], [0, FLOOR, -0.8]);
  face([0.62, FLOOR, 1.6], [0.62, 0.5, 1.6], [0.62, 0.6, 0.6], [0.62, FLOOR, 0.6]);
  face([0, FLOOR, -0.8], [0.975, 0.15, -0.8], [0.975, 0.55, -0.8], [0.6, 0.74, -0.8], [0, 0.74, -0.8]);
  face([0, 0.7, -0.8], [0.95, 0.62, -0.95], [0.95, 0.7, -1.88], [0, 0.71, -1.93]);
  c.shell(dark, 'trim');

  // ---- what the open tail shows: gearbox, exhausts, drive shafts, struts
  const box = (z: number, w: number, lo: number, hi: number): { z: number; p: P2[] } => ({ z, p: [[0, lo], [w * 0.7, lo], [w, mix(lo, hi, 0.4)], [w * 0.75, hi], [0, hi]] });
  c.loft([box(-0.9, 0.2, 0.16, 0.56), box(-1.4, 0.15, 0.18, 0.5), box(-1.72, 0.12, 0.22, 0.46)], 'trim').across(-1.72, 1).along(3, 3);
  const pipe = (z: number, x: number, y: number, r: number): { z: number; p: P2[] } => ({ z, p: circle(x, y, 0, r, 8).map(([a, b]): P2 => [a, b]) });
  c.loft([pipe(-1.3, 0.3, 0.4, 0.035), pipe(-1.9, 0.26, 0.4, 0.055)], 'trim', true).across(-1.9, 1, 0, 7, true, 'chrome').along(2, 2);
  draw([[0.14, 0.33, -1.2], [0.6, 0.33, -AXLE]], 2, 'trim');
  draw([[0.55, 0.7, -1.88], [0.55, 0.3, -1.45]], 2, 'trim');
  draw([[0, 0.6, -1.86], [0.55, 0.6, -1.77]], 2, 'trim');

  const spot = (x: number, z: number, r: number): V3[] => circle(x, 0, 0, r, 10).map(([a, b]) => touch(body, 1, a, z + b)!);
  return resized({
    id: 'porsche-917k',
    wheel: { rim: 0.62, spokes: 5, grooves: 3, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [spot(0.735, 1.72, 0.075), spot(0.68, 1.885, 0.06)],
      tail: [[[0.36, 0.6, -1.93], [0.49, 0.6, -1.93], [0.49, 0.67, -1.93], [0.36, 0.67, -1.93]]],
      reverse: [],
      beam: [0.45, 1.8],
    },
  }, ([x, y, z]) => [x * 0.99, y, z]);
}
