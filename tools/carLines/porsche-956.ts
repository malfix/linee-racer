import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Porsche 956, drawn by hand: no 3D model with a clear licence exists. The
 * long-tail body of Le Mans 1982, the one of the car's notes: the wing stands
 * low, level with the top of the fins (the short tail has it a good deal
 * higher). From the published size (4.77 x 2.0 m, wheelbase 2.65) and from
 * photographs: heights and places along the car were read off a side view of
 * the 1982 winner, scaled by the wheelbase, and compared with two more; the
 * underside of the tail comes from a short-tail car, which has the same.
 * Expect 3-5 cm of error on any single part. Left out: numbers, sponsors and
 * stripes, wiper, aerials, inside.
 *
 * The body is a grid: across it seven points from the middle of the car to
 * the sill, along it one row of them for each place in BODY; round the wheels
 * its lower edge is the arch. The outer edge of the deck rises at the back
 * and becomes the fin. The cabin stands on it.
 *
 * x to the left, y from the ground, z forward, axles at ±1.325.
 */
const AXLE = 1.325, NOSE = 2.325, TAIL = -2.445, SILL = 0.09, LIP = 0.12;

/**
 * `skew`: how much further forward (+) or back the inner four points are;
 * then (x, y) of: channel, foot of the wing, crest, shoulder, widest point;
 * the middle of the car is as high as the channel, plus `c`
 */
interface Place { z: number; skew: number; c: number; p: [P2, P2, P2, P2, P2]; sill: number }
const at = (z: number, skew: number, c: number, p: Place['p'], sill = SILL): Place => ({ z, skew, c, p, sill });
const BODY: Place[] = [
  at(NOSE, 0, 0, [[0.4, 0.27], [0.58, 0.27], [0.76, 0.275], [0.9, 0.27], [0.945, 0.255]], LIP),
  at(2.2, 0, 0, [[0.4, 0.335], [0.57, 0.345], [0.76, 0.385], [0.91, 0.365], [0.965, 0.29]], LIP),
  at(2, 0, 0, [[0.4, 0.4], [0.56, 0.435], [0.76, 0.505], [0.92, 0.475], [0.98, 0.36]], LIP),
  at(1.8, 0, 0.005, [[0.4, 0.45], [0.55, 0.5], [0.76, 0.595], [0.93, 0.56], [0.988, 0.42]], LIP),
  at(1.6, 0, 0.01, [[0.4, 0.5], [0.55, 0.55], [0.765, 0.655], [0.935, 0.615], [0.992, 0.47]]),
  at(AXLE, 0, 0.015, [[0.4, 0.56], [0.55, 0.59], [0.775, 0.69], [0.935, 0.65], [0.995, 0.5]]),
  at(0.98, 0, 0.02, [[0.4, 0.59], [0.57, 0.585], [0.79, 0.69], [0.94, 0.655], [0.995, 0.5]]),
  at(0.6, 0, 0, [[0.4, 0.57], [0.61, 0.54], [0.83, 0.67], [0.945, 0.65], [0.995, 0.5]]),
  at(0.2, 0, 0, [[0.4, 0.5], [0.62, 0.48], [0.87, 0.655], [0.95, 0.645], [0.995, 0.5]]),
  // the mouth of the side intake: the channel beside the cabin runs under the deck
  at(-0.08, -0.2, 0, [[0.4, 0.46], [0.62, 0.45], [0.9, 0.65], [0.95, 0.645], [0.995, 0.5]]),
  at(-0.08, -0.2, 0, [[0.4, 0.685], [0.62, 0.685], [0.9, 0.67], [0.95, 0.645], [0.995, 0.5]]),
  at(-0.9, 0, 0, [[0.4, 0.7], [0.62, 0.7], [0.88, 0.7], [0.95, 0.675], [0.992, 0.5]]),
  at(-AXLE, 0, 0, [[0.4, 0.71], [0.62, 0.715], [0.88, 0.735], [0.945, 0.725], [0.988, 0.52]]),
  at(-1.72, 0, 0, [[0.4, 0.69], [0.62, 0.69], [0.885, 0.69], [0.94, 0.765], [0.982, 0.5]], 0.24),
  at(-2.1, 0, 0, [[0.4, 0.66], [0.62, 0.66], [0.885, 0.655], [0.932, 0.795], [0.968, 0.54]], 0.355),
  at(TAIL, 0.09, 0, [[0.4, 0.63], [0.62, 0.63], [0.885, 0.63], [0.925, 0.815], [0.95, 0.6]], 0.475),
];
const WHEELS = [{ z: AXLE, y: 0.3, r: 0.355, top: 0.305 }, { z: -AXLE, y: 0.32, r: 0.375, top: 0.32 }];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p.z <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = a.z === b.z ? 0 : (a.z - z) / (a.z - b.z);
  return { z, skew: mix(a.skew, b.skew, t), c: mix(a.c, b.c, t), sill: mix(a.sill, b.sill, t), p: a.p.map((q, k): P2 => [mix(q[0], b.p[k][0], t), mix(q[1], b.p[k][1], t)]) as Place['p'] };
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [195, 172, 150, 130, 110, 90, 70, 50, 30, 8, -15].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number, sill: number): number {
  for (const w of WHEELS) {
    const p = arch(w).slice(1, -1);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return sill;
}
/** the nose is rounded seen from above: how far back the flank is */
const round = (z: number, x: number): number => z - 0.24 * Math.max(0, (z - 1.7) / (NOSE - 1.7)) ** 1.5 * (x / 0.95) ** 3.2;

/** the flank is upright under its widest point: if it leaned in, the step at each end of an arch would have a face */
function row(q: Place, low: number): V3[] {
  const [ch, foot, crest, shoulder, wide] = q.p, y5 = Math.max(wide[1], low);
  const inner = ([[0, ch[1] + q.c], ch, foot] as P2[]).map(([x, y]): V3 => [x, y, round(q.z, x) + q.skew]);
  const tail = q.z < -2 ? q.skew : 0;
  return [...inner, [crest[0], crest[1], round(q.z, crest[0]) + tail], ...([shoulder, [wide[0], y5], [wide[0], low]] as P2[]).map(([x, y]): V3 => [x, y, round(q.z, x)])];
}

export function porsche956(): CarDrawing {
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
  const places = [...BODY, ...WHEELS.flatMap((w) => arch(w).slice(1, -1).map((p) => p[0])).filter((z) => !BODY.some((b) => Math.abs(b.z - z) < 1e-6)).map(place)].sort((a, b) => b.z - a.z);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = places.flatMap((q): V3[][] => {
    const e = edge(q.z, q.sill), ends = (k: number): boolean => WHEELS.some((w) => Math.abs(arch(w)[k][0] - q.z) < 1e-6);
    return ends(9) ? [row(q, q.sill), row(q, e)] : ends(1) ? [row(q, e), row(q, q.sill)] : [row(q, e)];
  });
  const body = joined(rows);
  // without the empty triangles between two rows in the same place: their sides would be drawn as an outline
  body.t = body.t.filter((t) => { const [p, q, o] = t.map((i) => body.v[i]); return Math.hypot(...[0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return (q[j] - p[j]) * (o[k] - p[k]) - (q[k] - p[k]) * (o[j] - p[j]); })) > 1e-9; });
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);
  /** the line through point `k` of every row between two places */
  const along = (k: number, from: number, to: number, rank: Rank): void => draw(rows.filter((r) => r[4][2] <= from && r[4][2] >= to).map((r): V3 => [r[k][0] + (k > 3 ? 0.003 : 0), r[k][1] + 0.003, r[k][2]]), rank);

  // the front: upright, its lower edge raised between the brake ducts, where the air for the tunnels goes in
  const brow = rows[0].slice(0, 6);
  const chin = brow.map(([x, , z], i): V3 => [x * 0.985, i < 2 ? 0.185 : LIP, z - 0.015]);
  const bumper = joined([brow, chin]);
  c.shell(bumper, 'body');
  draw([...chin, ...rows.filter((r) => r[6][2] > 1.65 && r[6][1] < 0.2).map((r) => r[6])], 1);
  draw(brow.slice(0, 5), 1);

  // arches, sill, and the lower edge of the tail going up to the back
  for (const w of WHEELS) {
    const a = arch(w).slice(1, -1).map(([z, y]): V3 => [place(z).p[4][0] + 0.003, y, z]);
    const foot = (p: V3): V3 => [p[0], place(p[2]).sill, p[2]];
    draw([foot(a[0]), ...a, foot(a[8])], 1);
  }
  const out = ([x, y, z]: V3): V3 => [x + 0.004, y, z];
  draw(rows.filter((r) => Math.abs(r[6][2]) < 0.98 && r[6][1] < 0.1).map((r) => out(r[6])), 1);
  draw(rows.filter((r) => r[6][2] < -1.69 && r[6][1] < 0.5).map((r) => out(r[6])), 1);

  // the wings: the inner foot at the front, the shoulder all along the car up into the fin
  along(2, 2.3, 0.9, 1);
  along(4, 1.85, -3, 1); // from the back of the lamp cover
  draw([rows[rows.length - 1][4], rows[rows.length - 1][5], rows[rows.length - 1][6]], 1);

  // ---- floor, wheel wells, the open tail: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = SILL + 0.01;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR + 0.05, 2.2], [0.6, FLOOR + 0.02, 2.2], [0.6, FLOOR, -1.2], [0, FLOOR, -1.2]);
  face([0.6, FLOOR, 2.1], [0.6, 0.38, 2.1], [0.6, 0.55, 1.4], [0.6, 0.55, -1.75], [0.6, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = arch(w).slice(1, -1);
    for (let i = 1; i < a.length; i++) face([0.97, a[i - 1][1], a[i - 1][0]], [0.97, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[8]]) face([0.6, 0.2, e[0]], [0.97, 0.2, e[0]], [0.97, e[1], e[0]], [0.6, e[1], e[0]]);
  }
  face([0, 0.17, -1.8], [0.62, 0.17, -1.8], [0.62, 0.65, -2.0], [0, 0.65, -2.0]);
  c.shell(dark, 'trim');

  // ---- nose: a clear cover with two lamps on the front of each wing, the brake duct under it
  const front = (p: P2[], rank: Rank, closed = false): void => lay(bumper, 2, p, rank, 'body', closed);
  top([[0.63, 2.24], [0.6, 2.05], [0.64, 1.87], [0.87, 1.76], [0.935, 1.82], [0.93, 2.0], [0.9, 2.1], [0.8, 2.18]], 1, 'glass', true);
  front([[0.63, 0.25], [0.84, 0.25], [0.84, 0.15], [0.66, 0.15]], 1, true);
  const lamp = (x: number, z: number, r: number): V3[] => Array.from({ length: 10 }, (_, i) => touch(body, 1, x + r * Math.cos((i * Math.PI) / 5), z + r * 1.15 * Math.sin((i * Math.PI) / 5))!);

  // ---- cabin: the screen, bent round to the doors, and the roof falling to a point on the deck
  const screen: V3[][] = [
    [[0, 0.615, 1.2], [0.28, 0.61, 1.11], [0.49, 0.6, 0.87], [0.605, 0.57, 0.5]],
    [[0, 0.76, 0.98], [0.27, 0.75, 0.91], [0.455, 0.72, 0.73], [0.555, 0.69, 0.46]],
    [[0, 0.895, 0.72], [0.24, 0.88, 0.67], [0.41, 0.845, 0.54], [0.495, 0.8, 0.41]],
    [[0, 1.0, 0.42], [0.2, 0.99, 0.41], [0.33, 0.965, 0.38], [0.4, 0.93, 0.35]],
  ];
  const pillar = [screen[3][3], screen[2][3], screen[1][3], screen[0][3]];
  const roof: V3[][] = [
    [screen[3][0], screen[3][1], ...pillar],
    ...([
      [0.15, 1.03, 0.2, 1.02, 0.4, 0.945, 0.505, 0.81, 0.565, 0.69, 0.615, 0.48],
      [-0.12, 1.015, 0.2, 1.005, 0.4, 0.935, 0.505, 0.805, 0.57, 0.69, 0.62, 0.46],
      [-0.28, 0.99, 0.2, 0.98, 0.39, 0.915, 0.495, 0.8, 0.555, 0.72, 0.61, 0.686],
      [-0.7, 0.92, 0.18, 0.91, 0.34, 0.86, 0.43, 0.785, 0.5, 0.725, 0.55, 0.697],
      [-1.1, 0.845, 0.14, 0.837, 0.26, 0.805, 0.33, 0.765, 0.38, 0.73, 0.42, 0.705],
      [-1.5, 0.765, 0.08, 0.76, 0.14, 0.745, 0.18, 0.73, 0.21, 0.715, 0.23, 0.702],
      [-1.72, 0.7, 0.02, 0.7, 0.03, 0.698, 0.04, 0.696, 0.045, 0.694, 0.05, 0.692],
    ].map(([z, y, ...q]): V3[] => [[0, y, z], ...[0, 2, 4, 6, 8].map((i): V3 => [q[i], q[i + 1], z])])),
  ];
  const cabin = joined(roof);
  c.shell(joined(screen), 'glass');
  c.shell(cabin, 'body');
  draw(screen[0].map(([x, y, z]): V3 => [x, y + 0.012, z + 0.006]), 1, 'glass');
  draw(pillar.map(([x, y, z]): V3 => [x + 0.004, y, z + 0.004]), 1, 'glass');
  draw(screen[3].map(([x, y, z]): V3 => [x, y + 0.004, z]), 1, 'glass');
  const side = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(cabin, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  side([[0.38, 0.68], [0.36, 0.8], [0.3, 0.9], [0.12, 0.915], [-0.06, 0.88], [-0.1, 0.82], [-0.1, 0.655], [0.38, 0.645]], 1, 'glass', true);
  // where the cabin meets the deck, and the cut behind the door
  draw([...roof.slice(3).map((r): V3 => [r[5][0] + 0.012, r[5][1] + 0.014, r[5][2]]), [0, 0.705, -1.77]], 1);
  side([[-0.17, 0.62], [-0.17, 0.82], [-0.14, 0.95]], 2);
  side(Array.from({ length: 8 }, (_, i): P2 => [-0.36 + 0.05 * Math.cos((i * Math.PI) / 4), 0.84 + 0.05 * Math.sin((i * Math.PI) / 4)]), 2, 'body', true);

  // ---- the side intake: the lip of the deck, and the channel that leads the air to it
  const lipRow = rows[places.findIndex((q) => q.z === -0.08) + 2 + 1]; // two rows more: the ends of the front arch
  draw([[0.615, 0.69, lipRow[2][2]], [0.9, 0.675, lipRow[3][2]], [0.95, 0.65, lipRow[4][2]]], 1);
  draw([[0.612, 0.69, -0.277], [0.618, 0.47, -0.27], [0.9, 0.655, -0.075]], 1);
  // the outlets in the deck, ahead of the rear wheels
  top([[0.6, -1.2], [0.8, -1.2], [0.8, -1.36], [0.63, -1.36]], 2, 'body', true);

  // ---- flank: the cut behind the front wheel, louvres, the exhaust in its plate
  flank([[0.55, 0.64], [0.55, 0.24], [0.96, 0.24]], 2);
  flank([[0.55, 0.24], [-0.93, 0.24]], 2);
  for (let i = 0; i < 4; i++) flank([[-0.36 - i * 0.045, 0.4], [-0.36 - i * 0.045, 0.27]], 2);
  flank([[-0.56, 0.38], [-0.62, 0.42], [-0.72, 0.4], [-0.9, 0.3], [-0.88, 0.26], [-0.62, 0.27]], 2, 'body', true);
  flank(Array.from({ length: 8 }, (_, i): P2 => [-0.66 + 0.055 * Math.cos((i * Math.PI) / 4), 0.345 + 0.05 * Math.sin((i * Math.PI) / 4)]), 2, 'chrome', true);

  // ---- tail: the edge of the deck, the corner panels with the lamps, the tunnels under it
  const end = TAIL + 0.09;
  draw([[0, 0.633, end - 0.004], [0.885, 0.633, end - 0.004], [0.925, 0.815, TAIL]], 1);
  const corner: V3[] = [[0.62, 0.625, end], [0.945, 0.625, end], [0.937, 0.475, end], [0.8, 0.475, end]];
  c.plate(corner, 1, 'body', false);
  draw([corner[0], corner[3], corner[2]], 1);
  draw([[0, 0.6, end - 0.003], [0.637, 0.6, end - 0.003]], 2);
  draw([[0.13, 0.2, -1.83], [0.13, 0.42, -1.925], [0.2, 0.5, -1.955], [0.5, 0.5, -1.955], [0.57, 0.42, -1.925], [0.57, 0.2, -1.83]], 1, 'trim');

  // ---- the wing: from fin to fin, on two pairs of stays
  c.foil([0, 0.922].map((x) => ({ x, le: [-1.97, 0.775] as P2, te: [-2.42, 0.812] as P2, thick: 0.045 })), 1, 'body');
  draw([[0.36, 0.785, -2.1], [0.36, 0.64, -2.26], [0.36, 0.8, -2.34]], 2, 'trim');

  // ---- mirrors on the pillars
  const glass: V3[] = [[0.49, 0.87, 0.3], [0.6, 0.86, 0.29], [0.605, 0.94, 0.29], [0.51, 0.95, 0.3]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.55, 0.45), mix(y, 0.9, 0.45), 0.42]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw(cup, 2, 'body', true);

  return {
    id: 'porsche-956',
    // the discs of 1982, with a hub cap: neither spokes nor grooves in the tyres
    wheel: { rim: 0.7, spokes: 0, grooves: 0 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp(0.7, 2.05, 0.064), lamp(0.85, 1.98, 0.064)],
      tail: [([[0.7, 0.6], [0.88, 0.6], [0.88, 0.535], [0.735, 0.535]] as P2[]).map(([x, y]): V3 => [x, y, end - 0.006]), circle(0, 0.55, end - 0.006, 0.03, 8)],
      reverse: [],
      beam: [0.48, 2],
    },
  };
}
