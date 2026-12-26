import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Alpine A110, the car of 2017, drawn by hand: no 3D model with a clear
 * licence exists. From the published size (4180 x 1798 x 1252 mm, wheelbase
 * 2420, tyres 205/40 and 235/40 R18) and from photographs: some 40 points of
 * the car were marked in six of them (side, nose, tail, three-quarters) and
 * their places solved together with the six cameras, the wheels and the length
 * giving the scale. They agree to about 5 pixels in 1280, some 2-3 cm on the
 * car. The published length does not say how it is shared: 0.87 m in front of
 * the axle and 0.88 m behind the other fit the photographs. Left out: badges,
 * number plate, wipers, inside, the filler cap (on the right side only).
 *
 * The body is a grid as in mclaren-f1.ts: across it six points from the middle
 * of the car to the sill, along it a row for each place in BODY.
 *
 * x to the left, y from the ground, z forward, axles at ±1.21.
 */
const AXLE = 1.21, LIP = 0.135;

/** height of the middle, then (x, y) of hood edge, crest, shoulder, widest point */
type Place = [z: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number];
const BODY: Place[] = [
  [2.0, 0.56, 0.36, 0.555, 0.6, 0.535, 0.76, 0.51, 0.855, 0.46],
  [1.92, 0.604, 0.37, 0.598, 0.62, 0.565, 0.77, 0.545, 0.856, 0.48],
  [1.764, 0.665, 0.38, 0.655, 0.64, 0.625, 0.78, 0.59, 0.857, 0.5],
  [1.565, 0.725, 0.39, 0.715, 0.67, 0.692, 0.79, 0.655, 0.862, 0.53],
  [1.467, 0.75, 0.395, 0.74, 0.7, 0.722, 0.8, 0.682, 0.866, 0.55],
  [AXLE, 0.8, 0.4, 0.788, 0.69, 0.768, 0.805, 0.72, 0.876, 0.57],
  [0.88, 0.84, 0.42, 0.832, 0.67, 0.808, 0.8, 0.752, 0.87, 0.58],
  [0.5, 0.86, 0.42, 0.85, 0.7, 0.826, 0.8, 0.77, 0.862, 0.56],
  [-0.1, 0.87, 0.42, 0.87, 0.71, 0.85, 0.805, 0.785, 0.862, 0.55],
  [-0.5, 0.88, 0.42, 0.88, 0.71, 0.872, 0.82, 0.8, 0.872, 0.57],
  [-0.8, 0.89, 0.45, 0.89, 0.69, 0.89, 0.825, 0.82, 0.886, 0.6],
  [-AXLE, 0.9, 0.45, 0.89, 0.68, 0.875, 0.82, 0.808, 0.899, 0.62],
  [-1.47, 0.885, 0.46, 0.87, 0.68, 0.843, 0.815, 0.77, 0.893, 0.61],
  [-1.58, 0.872, 0.46, 0.857, 0.68, 0.822, 0.81, 0.75, 0.886, 0.6],
  [-1.82, 0.842, 0.42, 0.832, 0.66, 0.785, 0.785, 0.725, 0.868, 0.585],
  [-2.07, 0.814, 0.34, 0.808, 0.6, 0.772, 0.74, 0.72, 0.852, 0.57],
];
const WHEELS = [{ z: AXLE, y: 0.31, r: 0.35, top: 0.352 }, { z: -AXLE, y: 0.32, r: 0.362, top: 0.368 }];
const ENDS = WHEELS.map((w) => [w.z + w.r, w.z - w.r]);

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, front to back */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [-14, 8, 28, 50, 70, 90, 110, 130, 152, 172, 194].map((d): P2 => [w.z + w.r * Math.cos((Math.max(0, Math.min(180, d)) * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z <= p[i - 1][0] + 1e-9 && z >= p[i][0] - 1e-9 && p[i][0] < p[i - 1][0]) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return LIP;
}
/** seen from above both ends are round: the corners stand a few centimetres from the arches */
function back(z: number, x: number): number {
  if (z > ENDS[0][0]) return z - (z - ENDS[0][0]) * 0.84 * (x / 0.87) ** 2;
  if (z < ENDS[1][1]) return z - (z - ENDS[1][1]) * 0.84 * (x / 0.87) ** 4;
  return z;
}
function row(z: number, low: number): V3[] {
  const [, c, kx, ky, sx, sy, tx, ty, rx, ry] = place(z);
  // the flank leans in towards the sill; a point at the height of the axle, or the step at the ends of an arch would show as a line
  const hip = Math.max(ry, low), hub = Math.max(WHEELS[z > 0 ? 0 : 1].y, low), under = (y: number): number => rx - (0.02 * (hip - y)) / (ry - LIP);
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, hip], [under(hub), hub], [under(low), low]] as P2[]).map(([x, y], i): V3 => [x, y, back(z, i > 4 ? rx : x)]);
}
/** two surfaces as one */
const both = (a: Mesh, b: Mesh): Mesh => ({ v: [...a.v, ...b.v], t: [...a.t, ...b.t.map((t) => t.map((i) => i + a.v.length) as Mesh['t'][number])] });
/** the same surface seen from behind */
const reversed = (m: Mesh): Mesh => ({ v: m.v.map(([x, y, z]): V3 => [x, y, -z]), t: m.t });

export function alpineA110(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** the points of a line given as seen along an axis, on a surface */
  const on = (m: Mesh, axis: 0 | 1 | 2, p: P2[], closed = false): V3[] => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    return out;
  };
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(on(m, axis, p, closed), rank, tone); };

  // ---- the body
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].sort((a, b) => b - a);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const w = WHEELS.find((q) => Math.abs(q.z - z) < 0.5);
    if (w && Math.abs(w.z + w.r - z) < 1e-6) return [row(z, LIP), row(z, w.y)];
    if (w && Math.abs(w.z - w.r - z) < 1e-6) return [row(z, w.y), row(z, LIP)];
    return [row(z, edge(z))];
  });
  const body = joined(rows);
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);

  // arches and sill
  for (const w of WHEELS) {
    const a = arch(w).map(([z, y]): V3 => [place(z)[8] + 0.003, y, z]);
    draw([[a[0][0] - 0.02, LIP, a[0][2]], ...a.slice(1, -1), [a[10][0] - 0.02, LIP, a[10][2]]], 1);
  }
  draw([[0.85, LIP, ENDS[0][1]], [0.843, LIP, 0.2], [0.852, LIP, -0.5], [0.868, LIP, ENDS[1][0]]], 1);

  // ---- nose: a full face under the hood, the lip hangs lower either side of the middle
  const brow = rows[0].slice(0, 5);
  const across = (xs: number[], ys: number[], z: number): V3[] => xs.map((x, i): V3 => [x, ys[i], back(z, x)]);
  const chin = across([0, 0.37, 0.415, 0.7, 0.85], [0.185, 0.185, 0.145, 0.138, LIP], 2.075);
  const nose = joined([brow, across([0, 0.36, 0.6, 0.76, 0.857], [0.45, 0.45, 0.44, 0.42, 0.4], 2.045), across([0, 0.37, 0.6, 0.74, 0.853], [0.24, 0.24, 0.24, 0.24, 0.25], 2.05), chin]);
  // one skin, or the seam between them would show as an edge
  const ahead = both(nose, body);
  const front = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(ahead, 2, p, rank, tone, closed);
  draw([...chin, [0.856, LIP, ENDS[0][0]]], 1);
  front([[0, 0.39], [0.45, 0.395], [0.56, 0.377], [0.64, 0.3], [0.683, 0.232], [0.5, 0.212], [0, 0.208]], 1);
  front([[0, 0.3], [0.63, 0.3]], 2, 'trim');
  front([[0.8, 0.475], [0.717, 0.391], [0.762, 0.27]], 1, 'body', true);
  front([[0.722, 0.385], [0.79, 0.385]], 3);

  // ---- hood: its shut line, the spine down the middle, the lamps
  top([[0.665, 0.86], [0.62, 1.2], [0.55, 1.48], [0.44, 1.7], [0.28, 1.86], [0.12, 1.915], [0, 1.925]], 1);
  top([[0.3, 0.97], [0.2, 1.35], [0.09, 1.72], [0.05, 1.9]], 1);
  const lamp: P2[] = [[0.495, 0.567], [0.505, 0.595], [0.54, 0.634], [0.6, 0.674], [0.675, 0.708], [0.72, 0.713], [0.755, 0.697], [0.778, 0.66], [0.778, 0.615], [0.75, 0.576], [0.69, 0.545], [0.6, 0.535]];
  front(lamp, 1, 'glass', true);
  // the shut line of the bumper, from the lamp to the arch
  top([[0.785, 1.53], [0.835, 1.5]], 2);

  // ---- cabin
  const roof: V3[][] = [
    [[0, 1.195, 0.31], [0.3, 1.182, 0.28], [0.53, 1.143, 0.184]],
    [[0, 1.24, -0.03], [0.3, 1.226, -0.04], [0.555, 1.178, -0.05]],
    [[0, 1.252, -0.3], [0.3, 1.238, -0.3], [0.57, 1.175, -0.3]],
    [[0, 1.236, -0.55], [0.3, 1.222, -0.55], [0.57, 1.135, -0.55]],
    [[0, 1.175, -0.83], [0.3, 1.155, -0.835], [0.545, 1.07, -0.86]],
    [[0, 1.075, -1.12], [0.3, 1.055, -1.12], [0.56, 0.97, -1.12]],
    [[0, 0.965, -1.38], [0.3, 0.95, -1.375], [0.545, 0.89, -1.36]],
    [[0, 0.892, -1.55], [0.3, 0.885, -1.53], [0.5, 0.862, -1.47]],
  ];
  const cowl: V3[] = [[0, 0.85, 1.03], [0.35, 0.845, 0.98], [0.58, 0.828, 0.88], [0.697, 0.818, 0.79]];
  const header: V3[] = [roof[0][0], [0.2, 1.189, 0.297], [0.4, 1.168, 0.245], roof[0][2]];
  const eave = [roof[0][2], ...roof.map((r) => r[2])];
  const belt: V3[] = [cowl[3], [0.712, 0.824, 0.55], [0.715, 0.848, -0.05], [0.713, 0.86, -0.3], [0.705, 0.874, -0.55], [0.68, 0.892, -0.86], [0.65, 0.885, -1.12], [0.6, 0.868, -1.36], [0.53, 0.853, -1.47]];
  const cabin = joined(roof), screen = joined([cowl, header]), side = joined(eave.map((p, i): V3[] => [p, belt[i]]));
  c.shell(screen, 'glass');
  const above = both(cabin, side);
  c.shell(above, 'body');
  draw([...cowl, roof[0][2]], 1, 'glass');
  draw(header, 1);
  // the roof rail, from the pillar down to the glass behind
  draw([roof[0][2], roof[1][2], roof[2][2], roof[3][2], roof[4][2]], 2);
  const pane = (p: P2[], rank: Rank, closed = false): void => lay(side, 0, p.map(([z, y]): P2 => [y, z]), rank, 'glass', closed);
  pane([[0.58, 0.835], [0.36, 0.985], [0.17, 1.085], [-0.05, 1.13], [-0.3, 1.132], [-0.537, 1.097], [-0.7, 1.02], [-0.79, 0.93], [-0.8, 0.9], [-0.47, 0.88], [0, 0.856]], 1, true);
  pane([[-0.467, 0.88], [-0.545, 1.09]], 1);
  // the glass behind goes round the corners; slats under it
  lay(above, 1, [[0, -0.84], [0.3, -0.845], [0.46, -0.875], [0.56, -0.95], [0.61, -1.08], [0.61, -1.24], [0.565, -1.365], [0.45, -1.44], [0.25, -1.485], [0, -1.5]], 1, 'glass');
  lay(above, 1, [[0.52, -1.34], [0.4, -1.32], [0.2, -1.345], [0, -1.35]], 1, 'glass');
  for (const z of [-1.4, -1.45]) lay(above, 1, [[0.42, z + 0.03], [0.2, z + 0.005], [0, z]], 2, 'trim');

  // ---- flank: door, handle, the hollow that rises into the hip
  flank([[0.7, 0.8], [0.72, 0.6], [0.69, 0.26], [0.64, 0.19], [-0.36, 0.19], [-0.45, 0.25], [-0.57, 0.55], [-0.585, 0.86]], 1);
  flank([[0.55, 0.3], [0.1, 0.36], [-0.3, 0.5], [-0.62, 0.69], [-0.95, 0.745]], 1);
  flank([[-0.34, 0.725], [-0.49, 0.73]], 1, 'trim');

  // ---- deck and tail
  top([[0.45, -1.5], [0.44, -1.65], [0.4, -1.85], [0.325, -2.0]], 1);
  const end = rows[rows.length - 1], lip = end.slice(0, 5);
  // at the corner it takes the last points of the flank: an open seam there would leave the car without an outline
  const low = [...across([0, 0.45, 0.6, 0.74], [0.222, 0.222, 0.215, LIP + 0.02], -2.03), end[6]];
  const tail = joined([lip, [...across([0, 0.34, 0.6, 0.74], [0.62, 0.62, 0.61, 0.58], -2.04), end[4]], [...across([0, 0.36, 0.6, 0.76], [0.46, 0.46, 0.46, 0.45], -2.085), end[5]], low]);
  c.shell(both(ahead, tail), 'body');
  const seen = reversed(tail);
  const behind = (p: P2[], closed = false): V3[] => on(seen, 2, p, closed).map(([x, y, z]): V3 => [x, y, -z]);
  const rear = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(behind(p, closed), rank, tone); };
  draw(lip.slice(0, 4).map(([x, y, z]): V3 => [x, y + 0.003, z - 0.004]), 1);
  // the shut line of the bumper goes on to the arch
  flank([[-1.78, 0.725], [-1.62, 0.69], [-1.5, 0.6]], 1);
  // the face hangs in a hollow between the lamps
  rear([[0.735, 0.69], [0.66, 0.56], [0.55, 0.49], [0.4, 0.463], [0, 0.457]], 1);
  // the black tray, closed below, with the pipe in its middle
  rear([[0.72, 0.17], [0.62, 0.3], [0.54, 0.35], [0, 0.36]], 1);
  draw([...low, [0.869, LIP, ENDS[1][1]]], 1);
  const PIPE: P2[] = [[0, 0.342], [0.075, 0.342], [0.115, 0.3], [0.08, 0.255], [0, 0.255]];
  draw(PIPE.map(([x, y]): V3 => [x, y, -2.06]), 1, 'chrome');
  draw(PIPE.map(([x, y]): V3 => [x * 0.8, 0.299 + (y - 0.299) * 0.68, -2.06]), 2, 'chrome');
  const LENS: P2[] = [[0.325, 0.762], [0.5, 0.757], [0.72, 0.712], [0.67, 0.685], [0.455, 0.668]];
  rear(LENS, 1, 'glass', true);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = LIP + 0.012, IN = 0.58;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR + 0.06, 1.95], [IN, FLOOR, 1.75], [IN, FLOOR, -1.8], [0, FLOOR + 0.09, -1.95]);
  face([IN, FLOOR, 1.75], [IN, 0.4, 1.75], [IN, 0.65, 1.5], [IN, 0.7, -1.7], [IN, FLOOR, -1.8]);
  for (const w of WHEELS) {
    const a = arch(w).slice(1, -1), n = a.length - 1;
    for (let i = 1; i <= n; i++) face([0.86, a[i - 1][1], a[i - 1][0]], [0.86, a[i][1], a[i][0]], [IN, a[i][1], a[i][0]], [IN, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[n]]) face([IN, 0.2, e[0]], [0.84, 0.2, e[0]], [0.86, e[1], e[0]], [IN, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  // ---- mirrors on a foot at the corner of the window
  const glass: V3[] = [[0.83, 0.865, 0.43], [0.955, 0.87, 0.41], [0.985, 0.93, 0.41], [0.95, 0.985, 0.41], [0.84, 0.965, 0.43]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.9, 0.45), mix(y, 0.92, 0.45), 0.56]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  c.plate(cup, 2, 'body');
  draw([[0.735, 0.822, 0.52], [0.84, 0.87, 0.47]], 1);

  // ---- lamps: two round ones a side, the inner one lower and in the bumper
  const eye = circle(0.645, 0, 0, 0.056, 10).map(([x, y]) => touch(ahead, 2, x, 0.622 + y * 0.85)!);
  const fog = (r: number): V3[] => circle(0.375, 0.495, 0, r, 12).map(([x, y]) => touch(ahead, 2, x, y)!);
  draw(fog(0.08), 1, 'body', true);
  return {
    id: 'alpine-a110',
    wheel: { rim: 0.74, spokes: 10, grooves: 3, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [eye, fog(0.056)],
      // two strokes that cross
      tail: [behind([[0.345, 0.756], [0.69, 0.694], [0.712, 0.711], [0.46, 0.675]])],
      reverse: [behind([[0.38, 0.737], [0.46, 0.728], [0.47, 0.712], [0.42, 0.71]])],
      beam: [0.6, 1.75],
    },
  };
}
