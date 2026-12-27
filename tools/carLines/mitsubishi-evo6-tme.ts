import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, zip, type P2 } from './build';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Mitsubishi Lancer Evolution VI Tommi Makinen Edition (2000), drawn by hand:
 * no 3D model with a clear licence exists. Published size (4.35 x 1.77 x
 * 1.405 m, wheelbase 2.51 m, 225/45 R17); the places of the parts come from
 * eight photographs of standing cars solved together, some fifty points in
 * all, the axles giving the scale: the same part agrees within 2-4 cm.
 *
 * What makes it this car: the nose with a slim grille between the lamps and,
 * under it, the wide mouth of this edition with an opening at each side; the
 * two vents in the bonnet; blistered arches; the wing on two tall fins with a
 * second blade low between them; tail lamps with a slanted inner edge.
 * Left out: the exhaust, which is on the left only (a drawing is the same on
 * both sides), stripes, badges, lettering, number plates, mud flaps.
 *
 * x to the left, y from the ground, z forward, axles at ±1.255.
 */
const AXLE = 1.255, HUB = 0.312, ARCH = 0.362, SILL = 0.19, NOSE = 1.64, STERN = -1.96;

/** a table read in between its rows, by falling z */
const read = (t: number[][], z: number): number[] => {
  const f = t.findIndex((r) => r[0] <= z), i = Math.max(1, f < 0 ? t.length - 1 : f), [a, b] = [t[i - 1], t[i]];
  const k = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
};
/** the shoulder, where the flank turns into the top: half width and height */
const SHOULDER = [[1.7, 0.765, 0.657], [1.55, 0.79, 0.715], [1.38, 0.805, 0.765], [1.1, 0.812, 0.815], [0.768, 0.808, 0.853], [0.056, 0.8, 0.872], [-0.8, 0.8, 0.9], [-1.25, 0.797, 0.928], [-1.7, 0.765, 0.945], [STERN, 0.725, 0.945]];
const shoulder = (z: number): V3 => { const [x, y] = read(SHOULDER, z); return [x, y, z]; };
/** the flank under it: the wings swell round the wheels, the bumpers stand out */
const FLANK = [[NOSE, 0.82], [1.2, 0.832], [0.8, 0.835], [-0.9, 0.835], [-1.4, 0.83], [STERN, 0.77]];
const side = (z: number, y: number): number => {
  const [sx, sy] = read(SHOULDER, z), [w] = read(FLANK, z);
  const swell = [AXLE, -AXLE].reduce((m, c) => { const r = Math.hypot(z - c, y - HUB), k = Math.max(0, Math.min(1, 1 - (r - ARCH - 0.02) / 0.1)); return Math.max(m, k * k * (3 - 2 * k)); }, 0);
  const bumper = (z > 1.55 && y < 0.522) || (z < -1.66 && y < 0.677) ? 0.035 : 0;
  const t = Math.max(0, Math.min(1, (y - 0.66) / (sy - 0.66)));
  return w + (sx - w) * t * t + Math.max(0.046 * swell * (1 - t), bumper);
};

/** the nose, from the middle to the corner: across, and rows by falling height */
const XS = [0, 0.33, 0.5, 0.64, 0.765];
const FACE: [number, number[], number?][] = [ // height, z at each x, half width at the corner if not the flank's
  [0.66, [1.965, 1.915, 1.87, 1.82, 1.7], 0.795],
  [0.538, [1.99, 1.955, 1.915, 1.84, 1.71], 0.83],
  [0.52, [2.06, 2.035, 2.0, 1.935, 1.8]],
  [0.43, [2.065, 2.04, 2.01, 1.945, 1.82]],
  [0.25, [2.03, 1.995, 1.945, 1.87, 1.77]],
  [0.225, [2.12, 2.085, 2.03, 1.94, 1.8]],
  [0.16, [2.115, 2.08, 2.015, 1.91, 1.77]],
];
/** its corner, where the flank begins */
const NOSE_EDGE: P2[] = FACE.map(([y, , x1], r) => [x1 ?? side(NOSE, y), [0.673, y, y, y, y, 0.23, 0.16][r]]);
/** the tail, in the same way */
const TX = [0, 0.4, 0.58, 0.68];
const TAIL: [number, number[]][] = [
  [0.7, [-2.125, -2.105, -2.06, -2.02]], [0.676, [-2.21, -2.195, -2.14, -2.09]], [0.55, [-2.23, -2.215, -2.16, -2.11]],
  [0.41, [-2.215, -2.2, -2.145, -2.095]], [0.322, [-2.185, -2.165, -2.1, -2.05]],
];

const net = (rows: V3[][]): Mesh => {
  const n = rows[0].length, t: Mesh['t'] = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j; t.push([a, a + 1, a + n], [a + 1, a + n + 1, a + n]); }
  return { v: rows.flat(), t };
};
const flipped = (m: Mesh): Mesh => ({ v: m.v, t: m.t.map(([a, b, c]) => [a, c, b]) });
const joined = (a: Mesh, b: Mesh): Mesh => ({ v: [...a.v, ...b.v], t: [...a.t, ...b.t.map(([i, j, k]): [number, number, number] => [i + a.v.length, j + a.v.length, k + a.v.length])] });

/** the point of a surface under (u, v), seen along an axis: the outermost one */
const touch = (m: Mesh, axis: 0 | 1 | 2, sign: 1 | -1, u: number, v: number): number => {
  const a = axis === 0 ? 2 : 0, b = axis === 1 ? 2 : 1;
  let best: number | null = null;
  for (const t of m.t) {
    const [p, q, r] = t.map((i) => m.v[i]), d = (q[a] - p[a]) * (r[b] - p[b]) - (r[a] - p[a]) * (q[b] - p[b]);
    if (Math.abs(d) < 1e-9) continue;
    const k = ((u - p[a]) * (r[b] - p[b]) - (r[a] - p[a]) * (v - p[b])) / d, l = ((q[a] - p[a]) * (v - p[b]) - (u - p[a]) * (q[b] - p[b])) / d;
    if (k < -1e-6 || l < -1e-6 || k + l > 1 + 1e-6) continue;
    const at = p[axis] + k * (q[axis] - p[axis]) + l * (r[axis] - p[axis]);
    if (best === null || at * sign > best * sign) best = at;
  }
  if (best === null) throw new Error(`nothing under ${u}, ${v}`);
  return best;
};
/** points between the given ones, close enough to follow a surface */
const dense = (p: P2[], step: number): P2[] => p.flatMap((a, i): P2[] => {
  if (!i) return [a];
  const b = p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / step));
  return Array.from({ length: n }, (_, k): P2 => [b[0] + ((a[0] - b[0]) * (k + 1)) / n, b[1] + ((a[1] - b[1]) * (k + 1)) / n]);
});
/** part of a circle round a wheel, as (z, y) */
const ring = (z: number, r: number, from: number, to: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const a = from + ((to - from) * i) / n; return [z + r * Math.cos(a), HUB + r * Math.sin(a)]; });

export function mitsubishiEvo6Tme(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  const out = (z: number, y: number): V3 => [side(z, y) + 0.005, y, z];
  const onSide = (p: P2[], rank: Rank, step: number): void => draw(dense(p, step).map(([z, y]) => out(z, y)), rank);

  // ---- the flank, from its lower edge with the two arches up to the shoulder
  const front = ring(AXLE, ARCH, 0, Math.PI, 12), rear = ring(-AXLE, ARCH, 0, Math.PI, 12);
  const foot: P2[] = [[NOSE, 0.16], [AXLE + ARCH + 0.004, 0.16], ...front, [AXLE - ARCH - 0.004, SILL], [0.82, SILL], [0.768, SILL], [0.056, SILL], [-0.8, SILL], [-0.845, SILL], [-AXLE + ARCH + 0.004, SILL], ...rear, [-AXLE - ARCH - 0.004, 0.25], [-1.655, 0.25], [-1.665, 0.25], [-1.8, 0.29], [STERN, 0.32]];
  for (const z of [1.55, 1.38, 1.1]) foot.push([z, HUB + Math.sqrt(ARCH ** 2 - (z - AXLE) ** 2)]);
  foot.sort((a, b) => b[0] - a[0]);
  const rows = foot.map(([z, y]): V3[] => {
    const top = shoulder(z), mid = Math.max(0.52, y + 0.012), rise = top[1] - mid;
    return [top, ...[mid + rise * 0.7, mid + rise * 0.35, mid, y].map((v): V3 => [side(z, v), v, z])];
  });
  // its two ends have the corners of the nose and of the tail: where they differed the outline had no edge to draw, and the car no sides from behind
  const noseEnd = NOSE_EDGE.map(([x, y]): V3 => [x, y, NOSE]), tailEnd: V3[] = [shoulder(STERN), ...TAIL.map(([y]): V3 => [side(STERN, y - 0.001), y, STERN])];
  const flank = joined(joined(zip(noseEnd, rows[1]), net(rows.slice(1, -1))), zip(rows[rows.length - 2], tailEnd));
  c.shell(flank, 'body');
  /** on the flank as its triangles have it, which cut the corners of the swelling */
  const onFlank = (p: P2[], rank: Rank, step = 0.06): void => draw(dense(p, step).map(([z, y]): V3 => [Math.max(side(z, y), touch(flank, 0, 1, z, y)) + 0.005, y, z]), rank);
  const IN = 0.58;
  for (const a of [front, rear]) c.shell(net(a.map(([z, y]): V3[] => [[side(z, y) - 0.01, y, z], [IN, y, z]])), 'trim');
  c.shell(net([1.9, -2.05].map((z): V3[] => [[IN, 0.62, z], [IN, 0.21, z], [0, 0.21, z]])), 'trim');

  // ---- bonnet and wings
  const bonnet = net([
    [shoulder(1.7), [0.637, 0.66, 1.82], [0.336, 0.655, 1.915], [0, 0.66, 1.965]],
    [shoulder(1.55), [0.642, 0.742, 1.6], [0.336, 0.765, 1.7], [0, 0.775, 1.73]],
    [shoulder(1.38), [0.648, 0.79, 1.4], [0.336, 0.832, 1.44], [0, 0.842, 1.45]],
    [shoulder(1.1), [0.66, 0.842, 1.1], [0.34, 0.882, 1.1], [0, 0.892, 1.1]],
    [shoulder(0.768), [0.673, 0.888, 0.768], [0.4, 0.91, 0.89], [0, 0.918, 0.94]],
  ]);
  c.shell(flipped(bonnet), 'body');
  const onTop = (m: Mesh, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(dense(closed ? [...p, p[0]] : p, 0.15).map(([x, z]): V3 => [x, touch(m, 1, 1, x, z) + 0.005, z]), rank, tone);

  // ---- cabin and boot in one surface, from the shoulder to the middle
  const cabin = net([
    [shoulder(0.056), [0.72, 0.9, 0.056], [0.5, 1.302, 0.056], [0.3, 1.345, 0.095], [0, 1.352, 0.11]],
    [shoulder(-0.35), [0.722, 0.917, -0.35], [0.555, 1.318, -0.35], [0.33, 1.383, -0.35], [0, 1.4, -0.35]],
    [shoulder(-0.8), [0.722, 0.938, -0.8], [0.565, 1.322, -0.8], [0.35, 1.38, -0.8], [0, 1.397, -0.8]],
    [shoulder(-1.17), [0.72, 0.96, -1.17], [0.57, 1.265, -1.17], [0.36, 1.32, -1.19], [0, 1.34, -1.2]],
    [shoulder(-1.45), [0.71, 0.985, -1.45], [0.63, 1.14, -1.45], [0.4, 1.172, -1.46], [0, 1.185, -1.47]],
    [shoulder(-1.7), [0.69, 0.998, -1.7], [0.665, 1.03, -1.7], [0.42, 1.045, -1.72], [0, 1.05, -1.75]],
    [shoulder(STERN), [0.66, 0.975, -2.0], [0.56, 0.984, -2.04], [0.4, 0.99, -2.075], [0, 0.995, -2.09]],
  ]);
  const brow: V3[] = [[0, 1.352, 0.11], [0.3, 1.345, 0.095], [0.5, 1.302, 0.056]], scuttle: V3[] = [[0, 0.918, 0.94], [0.4, 0.91, 0.89], [0.673, 0.888, 0.768]];
  c.shell(flipped(net([brow, scuttle])), 'glass');
  // the corner of the side glass goes on forward to the foot of the pillar; one surface with the cabin, or its edge would show
  const foot0: V3 = [0.72, 0.9, 0.056];
  const glazed = joined({ v: [brow[2], scuttle[2], foot0, shoulder(0.768), shoulder(0.056)], t: [[0, 2, 1], [1, 2, 3], [2, 4, 3]] }, cabin);
  c.shell(flipped(glazed), 'body');

  // ---- the nose: lamps and grille lean back, the bumper stands out under them, the lip further still
  const face = net(FACE.map(([y, z], r): V3[] => [...XS.map((x, i): V3 => [x, y, z[i]]), noseEnd[r]]));
  c.shell(flipped(face), 'body');
  const F = (x: number, y: number, by = 0.006): V3 => [x, y, touch(face, 2, 1, x, y) + by];
  const onFace = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(dense(closed ? [...p, p[0]] : p, 0.17).map(([x, y]) => F(x, y)), rank, tone);

  // ---- the tail: boot lid and lamps, the bumper that stands out under them
  const tail = net([
    [[0, 0.995, -2.09], [0.4, 0.99, -2.075], [0.56, 0.984, -2.04], [0.66, 0.975, -2.0], shoulder(STERN)],
    ...TAIL.map(([y, z], r): V3[] => [...TX.map((x, i): V3 => [x, y, z[i]]), tailEnd[r + 1]]),
  ]);
  c.shell(tail, 'body');
  const B = (x: number, y: number, by = 0.006): V3 => [x, y, touch(tail, 2, -1, x, y) - by];
  const onTail = (p: P2[], rank: Rank): void => draw(dense(p, 0.17).map(([x, y]) => B(x, y)), rank);

  // ---- lines of the nose
  draw([[0, 0.662, 1.969], [0.336, 0.658, 1.919], [0.637, 0.663, 1.824], [0.768, 0.66, 1.703], [0.8, 0.669, NOSE]], 1);
  onFace([[0, 0.616], [0.262, 0.612], [0.232, 0.548], [0, 0.548]], 1, 'trim');
  onFace([[0, 0.582], [0.245, 0.58]], 3, 'trim');
  const across = (r: number, y: number, end: V3): V3[] => [...XS.map((x, i): V3 => [x, y, FACE[r][1][i] + 0.004]), end];
  draw(across(2, 0.522, out(NOSE, 0.52)), 1);
  onFace([[0, 0.44], [0.315, 0.436], [0.34, 0.41], [0.335, 0.262], [0, 0.262]], 1, 'trim');
  for (const y of [0.395, 0.35, 0.305]) onFace([[0, y], [0.335, y]], 2, 'trim');
  onFace([[0.46, 0.448], [0.59, 0.453], [0.57, 0.28], [0.45, 0.264]], 1, 'trim', true);
  onFace(Array.from({ length: 10 }, (_, i): P2 => [0.69 + 0.042 * Math.cos((i / 5) * Math.PI), 0.365 + 0.05 * Math.sin((i / 5) * Math.PI)]), 2, 'trim', true);
  draw(across(5, 0.227, out(NOSE, 0.232)), 1);
  draw([...across(6, 0.162, out(NOSE, 0.16)), out(AXLE + ARCH + 0.004, 0.16), ...front.map(([z, y]) => out(z, y)), out(AXLE - ARCH - 0.004, SILL)], 1);

  // ---- bonnet: its shut line, the two vents
  onTop(bonnet, [[0.637, 1.815], [0.642, 1.6], [0.648, 1.4], [0.66, 1.1], [0.672, 0.775]], 1);
  onTop(bonnet, [[0.305, 1.51], [0.07, 1.51], [0.065, 1.67], [0.275, 1.63]], 1, 'trim', true);
  onTop(bonnet, [[0.068, 1.565], [0.297, 1.55]], 2, 'trim');
  onTop(bonnet, [[0.066, 1.62], [0.287, 1.59]], 2, 'trim');

  // ---- glass and roof
  draw([...brow, ...[...scuttle].reverse()].map(([x, y, z]): V3 => [x, y + 0.004, z + 0.004]), 1, 'glass');
  const pane = (p: P2[], rank: Rank): void => draw(dense(p, 0.25).map(([z, y]): V3 => [touch(glazed, 0, 1, z, y) + 0.005, y, z]), rank, 'glass');
  pane([[0.62, 0.905], [0.05, 1.235], [-0.08, 1.272], [-0.35, 1.288], [-0.75, 1.278], [-0.93, 1.235], [-1.05, 1.15], [-1.19, 0.985], [-1.16, 0.968], [-0.35, 0.926], [0.056, 0.908], [0.62, 0.905]], 1);
  pane([[-0.33, 0.93], [-0.35, 1.286]], 1);
  pane([[-0.95, 0.96], [-0.9, 1.24]], 2);
  draw([[0.5, 1.306, 0.056], [0.555, 1.322, -0.35], [0.565, 1.326, -0.8], [0.572, 1.269, -1.17], [0.632, 1.144, -1.45], [0.667, 1.034, -1.7]], 1);
  onTop(cabin, [[0, -1.215], [0.4, -1.205], [0.5, -1.22], [0.6, -1.63], [0.42, -1.685], [0, -1.71]], 1, 'glass');

  // ---- shoulder, flank, doors
  draw(SHOULDER.map((r): V3 => [r[1] + 0.003, r[2] + 0.003, r[0]]), 2);
  onSide([[AXLE - ARCH, SILL], [-AXLE + ARCH, SILL], ...rear, [-AXLE - ARCH, 0.255]], 1, 9);
  onSide([[0.85, 0.3], [-0.84, 0.3]], 2, 9);
  // the blister over the rear wheel, where the door ends
  onFlank(ring(-AXLE, 0.475, 0.1, 2.3, 12), 1, 1);
  onFlank([[0.8, 0.845], [0.825, 0.7], [0.825, 0.5], [0.8, 0.3]], 1);
  onFlank([[-0.33, 0.88], [-0.33, 0.3]], 1, 0.2);
  draw([[touch(cabin, 0, 1, -1.0, 0.953) + 0.004, 0.953, -1.0], ...([[-1.0, 0.905], [-0.98, 0.76], [-0.912, 0.64]] as P2[]).map(([z, y]) => out(z, y))], 1);
  for (const z of [-0.12, -0.8]) onFlank([[z, 0.8], [z - 0.15, 0.805], [z - 0.15, 0.775], [z, 0.77], [z, 0.8]], 2, 1);

  // ---- mirror
  const m0: V3[] = [[0.745, 0.915, 0.46], [0.91, 0.925, 0.43], [0.915, 1.015, 0.43], [0.76, 1.03, 0.46]], m1: V3[] = [[0.745, 0.925, 0.55], [0.88, 0.935, 0.55], [0.88, 0.995, 0.55], [0.76, 1.01, 0.55]];
  c.shell(net([...m0, m0[0]].map((p, i): V3[] => [p, m1[i % 4]])), 'body');
  c.plate(m0, 1, 'body');
  c.plate(m1, 2, 'body', false);
  draw([m0[1], m1[1], m1[2], m0[2]], 2);

  // ---- lines of the tail
  draw([[0, 0.999, -2.095], [0.4, 0.994, -2.08], [0.56, 0.988, -2.045], [0.66, 0.979, -2.004]], 1);
  draw([...TX.map((x, i): V3 => [x, 0.679, TAIL[1][1][i] - 0.004]), out(STERN, 0.675), out(-1.8, 0.675), out(-1.665, 0.668), out(-1.573, 0.665)], 1);
  // the lower part of the bumper, with its step up behind the wheel
  draw([...dense([[0, 0.41], [0.36, 0.41], [0.41, 0.43], [0.68, 0.408]], 0.17).map(([x, y]) => B(x, y)), out(STERN, 0.4), out(-1.88, 0.44), out(-1.66, 0.435)], 2);
  draw([...TX.map((x, i): V3 => [x, 0.324, TAIL[4][1][i] - 0.004]), out(STERN, 0.322), out(-1.8, 0.293), out(-1.67, 0.254), out(-1.62, 0.254)], 1);
  // the lid ends inside the lamps; the recess of the plate
  onTail([[0.21, 0.86], [0.24, 0.735], [0, 0.735]], 2);
  onTail([[0.21, 0.86], [0, 0.86]], 2);

  // ---- the wing: two tall fins, a blade across their tops, a second one low between them
  const FIN: P2[] = [[-1.72, 1.03], [-1.93, 1.245], [-2.1, 1.255], [-2.11, 1.06], [-2.03, 1.0]];
  const fin = (by: number): V3[] => FIN.map(([z, y]): V3 => [0.635 + by - (y - 1.0) * 0.2, y, z]);
  const outer = fin(0), inner = fin(-0.05);
  c.plate(outer, 1, 'body');
  c.shell(net([...outer, outer[0]].map((p, i): V3[] => [p, inner[i % 5]])), 'body');
  c.plate(inner, 1, 'body', false);
  draw([outer[1], inner[1], inner[2], inner[3], outer[3]], 1);
  draw([outer[2], inner[2]], 1);
  c.foil([0, 0.545].map((x) => ({ x, le: [-1.945, 1.225] as P2, te: [-2.105, 1.25] as P2, thick: 0.02 })), 1, 'body');
  c.foil([{ x: 0, le: [-1.98, 1.082], te: [-2.17, 1.105], thick: 0.03 }, { x: 0.3, le: [-1.97, 1.075], te: [-2.165, 1.097], thick: 0.03 }, { x: 0.585, le: [-1.93, 1.03], te: [-2.12, 1.052], thick: 0.03 }], 1, 'body');
  c.plate([[0.05, 0.995, -2.0], [0.05, 1.08, -2.0], [0.05, 1.09, -2.09], [0.05, 0.99, -2.085]], 3, 'body');

  const lamp = (p: P2[]): V3[] => p.map(([x, y]) => F(x, y, 0.01));
  return {
    id: 'mitsubishi-evo6-tme',
    wheel: { rim: 0.7, spokes: 10, grooves: 2 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp([[0.335, 0.648], [0.5, 0.65], [0.63, 0.65], [0.63, 0.55], [0.5, 0.547], [0.345, 0.547]]), lamp([[0.645, 0.65], [0.763, 0.65], [0.785, 0.62], [0.79, 0.565], [0.763, 0.552], [0.645, 0.55]])],
      tail: [[B(0.388, 0.73, 0.01), B(0.525, 0.955, 0.01), B(0.635, 0.95, 0.01), B(0.695, 0.89, 0.01), B(0.745, 0.8, 0.01), B(0.745, 0.76, 0.01), B(0.7, 0.735, 0.01), B(0.56, 0.735, 0.01)]],
      reverse: [[B(0.435, 0.8, 0.014), B(0.485, 0.872, 0.014), B(0.6, 0.872, 0.014), B(0.63, 0.8, 0.014)]],
      beam: [0.6, 1.95],
    },
  };
}
