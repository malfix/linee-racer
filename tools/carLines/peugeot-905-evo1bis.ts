import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Peugeot 905 Evo 1 Bis, drawn by hand: no 3D model with a clear licence
 * exists. It is the car of 1992 in the trim of the short circuits, with the
 * wing across the whole nose: at Le Mans it ran without it, and the rear wing
 * stood 15-20 cm further back. The published length, 4.80 m, is that of this
 * trim (the Le Mans car measures about 4.55 m on two photographs).
 *
 * From the published size (4.80 x 1.96 x 1.04 m, wheelbase 2.80, tyres
 * 32/64-17 and 36/71-18) and from photographs: heights and places along the
 * car were read off a side view, scaled by the wheelbase; the front wing and
 * the place of the rear one off three views of the 1992 Donington race; the
 * widths judged from front and rear views. Expect 3-5 cm of error on any
 * single part. Left out: numbers, sponsors and stripes, wiper, aerials, tow
 * hooks, the hatches over the front wheels, inside.
 *
 * The body is a grid like that of the Porsche 956: across it seven points from
 * the middle of the car to the sill, along it one row for each place in BODY;
 * round the wheels its lower edge is the arch. The bubble of the cabin stands
 * on it and falls to the tail.
 *
 * x to the left, y from the ground, z forward, axles at ±1.4.
 */
const AXLE = 1.4, NOSE = 1.97, TAIL = -1.9, SILL = 0.075;

/** (x, y) of: channel, foot of the wing, crest, shoulder, widest point; the middle is as high as the channel, plus `c` */
interface Place { z: number; c: number; p: [P2, P2, P2, P2, P2]; sill: number }
const at = (z: number, c: number, p: Place['p'], sill = SILL): Place => ({ z, c, p, sill });
// over the axles the wings are broad and steep on the inside: the tyres reach in to 0.64 and 0.62,
// and rise when the springs give at speed
const BODY: Place[] = [
  at(NOSE, 0, [[0.36, 0.24], [0.55, 0.24], [0.74, 0.25], [0.89, 0.245], [0.95, 0.23]]),
  at(1.88, 0, [[0.36, 0.285], [0.55, 0.3], [0.755, 0.385], [0.905, 0.37], [0.965, 0.29]]),
  at(1.76, 0, [[0.36, 0.34], [0.56, 0.36], [0.73, 0.53], [0.92, 0.51], [0.975, 0.38]]),
  at(1.6, 0.005, [[0.36, 0.4], [0.575, 0.415], [0.63, 0.625], [0.93, 0.615], [0.978, 0.47]]),
  at(AXLE, 0.01, [[0.36, 0.48], [0.585, 0.475], [0.63, 0.69], [0.935, 0.665], [0.98, 0.52]]),
  at(1.1, 0.02, [[0.38, 0.575], [0.59, 0.52], [0.72, 0.685], [0.94, 0.655], [0.98, 0.52]]),
  at(0.8, 0.02, [[0.42, 0.6], [0.6, 0.5], [0.825, 0.665], [0.945, 0.635], [0.98, 0.5]]),
  // the mouth beside the cabin: the channel runs under the deck
  at(0.42, 0, [[0.42, 0.45], [0.62, 0.43], [0.85, 0.645], [0.945, 0.615], [0.98, 0.48]]),
  at(0.42, 0, [[0.42, 0.645], [0.62, 0.645], [0.85, 0.647], [0.945, 0.615], [0.98, 0.48]]),
  at(-0.1, 0, [[0.42, 0.645], [0.62, 0.64], [0.85, 0.645], [0.945, 0.62], [0.98, 0.48]]),
  at(-0.6, 0, [[0.42, 0.66], [0.62, 0.65], [0.84, 0.675], [0.945, 0.65], [0.98, 0.5]]),
  at(-1.05, 0, [[0.42, 0.665], [0.58, 0.66], [0.68, 0.76], [0.94, 0.735], [0.978, 0.55]]),
  at(-AXLE, 0, [[0.42, 0.645], [0.565, 0.645], [0.615, 0.785], [0.93, 0.765], [0.975, 0.58]]),
  at(-1.62, 0, [[0.42, 0.62], [0.565, 0.62], [0.615, 0.735], [0.92, 0.705], [0.968, 0.53]]),
  at(-1.8, 0, [[0.42, 0.595], [0.59, 0.595], [0.785, 0.65], [0.91, 0.615], [0.955, 0.46]], 0.16),
  at(TAIL, 0, [[0.42, 0.575], [0.59, 0.575], [0.78, 0.585], [0.9, 0.55], [0.94, 0.42]], 0.27),
];
const WHEELS = [{ z: AXLE, y: 0.32, r: 0.345, top: 0.325 }, { z: -AXLE, y: 0.355, r: 0.385, top: 0.335 }];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p.z <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = a.z === b.z ? 0 : (a.z - z) / (a.z - b.z);
  return { z, c: mix(a.c, b.c, t), sill: mix(a.sill, b.sill, t), p: a.p.map((q, k): P2 => [mix(q[0], b.p[k][0], t), mix(q[1], b.p[k][1], t)]) as Place['p'] };
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [215, 192, 168, 146, 127, 109, 90, 71, 53, 34, 12, -12, -35].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** first and last point of the arch that make the lower edge of the flank */
const FIRST = 1, LAST = 11;
function edge(z: number, sill: number): number {
  for (const w of WHEELS) {
    const p = arch(w).slice(FIRST + 1, LAST);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return sill;
}
/** the corners of the nose are rounded seen from above */
const round = (z: number, x: number): number => z - 0.2 * Math.max(0, (z - 1.75) / (NOSE - 1.75)) * Math.max(0, (x - 0.5) / 0.45) ** 2.4;

function row(q: Place, low: number): V3[] {
  const [ch, foot, crest, shoulder, wide] = q.p;
  return ([[0, ch[1] + q.c], ch, foot, crest, shoulder, [wide[0], Math.max(wide[1], low)], [wide[0], low]] as P2[]).map(([x, y]): V3 => [x, y, round(q.z, x)]);
}
/** one more point between each two, on a smooth curve that crosses the middle of the car square */
function bent(p: V3[]): V3[] {
  const all = [[-p[1][0], p[1][1], p[1][2]] as V3, ...p, p[p.length - 1]];
  return p.flatMap((b, i) => (i + 1 === p.length ? [b] : [b, [0, 1, 2].map((k) => (9 * (all[i + 1][k] + all[i + 2][k]) - all[i][k] - all[i + 3][k]) / 16) as V3]));
}
/** a closed tube through half ovals: z, middle, half width, half height */
const tube = (s: [number, number, number, number][], n = 6): V3[][] =>
  s.map(([z, y, rx, ry]) => Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * Math.PI; return [i % n ? rx * Math.sin(a) : 0, y - ry * Math.cos(a), z]; }));

export function peugeot905(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) { v[axis] += 0.006; out.push(v); } }
    });
    c.line(out, rank, tone);
  };

  // ---- the body
  const inArch = WHEELS.flatMap((w) => arch(w).slice(FIRST + 1, LAST).map((p) => p[0]));
  const places = [...BODY, ...inArch.filter((z) => !BODY.some((b) => Math.abs(b.z - z) < 1e-6)).map(place)].sort((a, b) => b.z - a.z);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = places.flatMap((q): V3[][] => {
    const e = edge(q.z, q.sill), end = (k: number): boolean => WHEELS.some((w) => Math.abs(arch(w)[k][0] - q.z) < 1e-6);
    return end(LAST - 1) ? [row(q, q.sill), row(q, e)] : end(FIRST + 1) ? [row(q, e), row(q, q.sill)] : [row(q, e)];
  });
  const body = joined(rows);
  // without the empty triangles between two rows in the same place: their sides would be drawn as an outline
  body.t = body.t.filter((t) => { const [p, q, o] = t.map((i) => body.v[i]); return Math.hypot(...[0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return (q[j] - p[j]) * (o[k] - p[k]) - (q[k] - p[k]) * (o[j] - p[j]); })) > 1e-9; });
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);
  /** the line through point `k` of every row between two places */
  const along = (k: number, from: number, to: number, rank: Rank): void => draw(rows.filter((_, i) => i === 0 || rows[i - 1][3][2] !== rows[i][3][2]).filter((r) => r[4][2] <= from && r[4][2] >= to).map((r): V3 => [r[k][0] + (k > 3 ? 0.003 : 0), r[k][1] + 0.01, r[k][2]]), rank);

  // the front: upright, a dark lip under it
  const brow = rows[0].slice(0, 6), chin = brow.map(([x, , z]): V3 => [x * 0.99, SILL, z - 0.01]);
  const bumper = joined([brow, chin]);
  c.shell(bumper, 'body');
  draw([...chin, ...rows.filter((r) => r[6][2] > 1.74 && r[6][1] < 0.2).map((r) => r[6])], 2);
  draw(brow, 1);

  // arches, sill, tail edge
  for (const w of WHEELS) {
    const a = arch(w).slice(FIRST + 1, LAST).map(([z, y]): V3 => [place(z).p[4][0] + 0.004, y, z]);
    const foot = (p: V3): V3 => [p[0], place(p[2]).sill, p[2]];
    draw([foot(a[0]), ...a, foot(a[a.length - 1])], 1);
  }
  draw(rows.filter((r) => Math.abs(r[6][2]) < 1.07 && r[6][1] < 0.1).map(([, , , , , , p]): V3 => [p[0] + 0.004, p[1], p[2]]), 1);
  flank([[1.02, 0.2], [-0.98, 0.2]], 2);

  // the wave of the wings, from the lamps over the front wheel, down at the door, up over the rear wheel
  along(4, 1.62, -3, 1);
  // the inner foot of the front wings, down into the mouth beside the cabin
  along(2, 1.9, 0.43, 1);
  draw([[0.5, 0.65, 0.424], [0.85, 0.652, 0.424], [0.62, 0.44, 0.424], [0.5, 0.445, 0.424]], 1, 'body', true);

  // ---- floor, wheel wells, the open tail: dark
  const dark: Mesh = { v: [], t: [] };
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, SILL + 0.01, 1.9], [0.6, SILL + 0.01, 1.8], [0.6, SILL + 0.01, -1.2], [0, SILL + 0.01, -1.2]);
  face([0.6, SILL, 1.78], [0.6, 0.35, 1.78], [0.6, 0.47, 1.4], [0.6, 0.5, -1.86], [0.6, 0.2, -1.86], [0.6, SILL, -1.4]);
  for (const w of WHEELS) {
    const a = arch(w).slice(FIRST + 1, LAST);
    // flat up to the crest of the wing, then down under the bonnet and the deck, which are lower than the opening
    const under = (x: number, [z, y]: P2): V3 => [x, Math.min(y, touch(body, 1, x, z)![1] - 0.03), z];
    for (let i = 1; i < a.length; i++) {
      const [p, q] = [a[i - 1], a[i]];
      face([0.955, p[1], p[0]], [0.955, q[1], q[0]], under(0.79, q), under(0.79, p));
      face(under(0.79, p), under(0.79, q), under(0.6, q), under(0.6, p));
    }
  }
  face([0, 0.1, -1.5], [0.6, 0.1, -1.5], [0.6, 0.56, -1.86], [0, 0.56, -1.86]);
  c.shell(dark, 'trim');

  // ---- lamps: an upright clear cover on the front of each wing, two round ones under it
  const cover: P2[] = [[0.7, 1.83], [0.71, 1.69], [0.76, 1.63], [0.88, 1.63], [0.925, 1.69], [0.925, 1.8], [0.88, 1.86], [0.76, 1.89]];
  top(cover, 1, 'glass', true);
  // each is a true circle, tilted like the wing and just clear of it
  const lamp = (x: number, z: number, r: number): V3[] => {
    const m = touch(body, 1, x, z)!;
    return Array.from({ length: 10 }, (_, i): V3 => { const u = r * Math.cos((i * Math.PI) / 5), v = r * Math.sin((i * Math.PI) / 5); return [x + u, m[1] + 0.022 - 0.7 * v, z + 0.022 + 0.7 * v]; });
  };
  // the split air intake at the foot of the screen
  top(circle(0, 1.25, 0, 0.12, 12).map(([x, y]): P2 => [x, y]).filter(([x]) => x >= -1e-6).sort((a, b) => a[1] - b[1]), 2);

  // ---- the bubble: screen, dark pillar, side window, the roof falling to the tail
  const screen = ([
    [[0, 0.635, 1.14], [0.27, 0.632, 1.04], [0.44, 0.625, 0.8], [0.515, 0.615, 0.44]],
    [[0, 0.79, 0.92], [0.245, 0.775, 0.84], [0.395, 0.755, 0.67], [0.47, 0.74, 0.4]],
    [[0, 0.905, 0.66], [0.205, 0.89, 0.61], [0.335, 0.865, 0.51], [0.405, 0.84, 0.35]],
    [[0, 0.975, 0.36], [0.155, 0.965, 0.35], [0.255, 0.945, 0.33], [0.315, 0.92, 0.3]],
  ] as V3[][]).map(bent);
  const pillar = [screen[3], screen[2], screen[1], screen[0]].map((r) => r[r.length - 1]);
  const roof: V3[][] = [
    [screen[3][0], screen[3][2], ...pillar],
    ...([
      [0.05, 0.985, 0.16, 0.977, 0.31, 0.93, 0.41, 0.845, 0.475, 0.745, 0.52, 0.62],
      [-0.2, 0.97, 0.155, 0.962, 0.3, 0.915, 0.4, 0.84, 0.47, 0.745, 0.52, 0.635],
      [-0.5, 0.92, 0.14, 0.912, 0.265, 0.875, 0.36, 0.81, 0.43, 0.735, 0.5, 0.65],
      [-0.9, 0.815, 0.12, 0.81, 0.23, 0.79, 0.32, 0.755, 0.39, 0.71, 0.46, 0.657],
      [-1.35, 0.72, 0.11, 0.717, 0.21, 0.707, 0.29, 0.69, 0.36, 0.672, 0.43, 0.645],
      [TAIL, 0.6, 0.1, 0.599, 0.2, 0.595, 0.28, 0.59, 0.35, 0.582, 0.42, 0.572],
    ].map(([z, y, ...q]): V3[] => [[0, y, z], ...[0, 2, 4, 6, 8].map((i): V3 => [q[i], q[i + 1], z])])),
  ];
  const cabin = joined(roof);
  c.shell(joined(screen), 'glass');
  c.shell(cabin, 'body');
  draw(screen[0].map(([x, y, z]): V3 => [x, y + 0.012, z + 0.006]), 1, 'glass');
  draw(pillar.map(([x, y, z]): V3 => [x + 0.004, y, z + 0.004]), 1, 'glass');
  draw(screen[3].map(([x, y, z]): V3 => [x, y + 0.004, z]), 1, 'glass');
  const side = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(cabin, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  side([[0.32, 0.69], [0.24, 0.89], [0.05, 0.9], [-0.2, 0.89], [-0.21, 0.71]], 1, 'glass', true);
  // the dark tail of the bubble, down to its point on the engine cover
  side([[-0.21, 0.71], [-0.55, 0.735], [-0.85, 0.77]], 2);
  draw(roof[4].slice(0, 5).map(([x, y, z]): V3 => [x, y + 0.006, z]), 2);

  // ---- the air intake on the roof
  const pod: [number, number, number, number][] = [[-0.36, 0.99, 0.125, 0.052], [-0.5, 0.975, 0.13, 0.062], [-0.68, 0.9, 0.11, 0.065], [-0.84, 0.8, 0.05, 0.02]];
  const scoop = tube(pod);
  c.shell(joined(scoop), 'body');
  const lid: Mesh = { v: scoop[0], t: scoop[0].slice(2).map((_, i): [number, number, number] => [0, i + 1, i + 2]) };
  c.shell(lid, 'trim');
  draw(scoop[0].map(([x, y, z]): V3 => [x, y, z + 0.003]), 1);
  // its foot on the roof, closed at the back
  const seam: V3[] = [];
  for (let z = -0.37; z > -0.84; z -= 0.03) {
    const i = pod.findIndex((q) => q[0] <= z), t = (pod[i - 1][0] - z) / (pod[i - 1][0] - pod[i][0]), [, y, rx, ry] = pod[i].map((b, k) => mix(pod[i - 1][k], b, t));
    let x = rx;
    while (x > 0 && y + ry * Math.sqrt(1 - (x / rx) ** 2) < touch(cabin, 1, x, z)![1]) x -= 0.004;
    const on = Math.max(0, x);
    seam.push([on, touch(cabin, 1, on, z)![1] + 0.008, z]);
    if (x <= 0) break;
  }
  draw(seam, 2);

  // ---- the two cooling scoops on the engine cover
  const fin = (x: number): V3[] => [[x, 0.655, -1.12], [x, 0.84, -1.15], [x, 0.885, -1.2], [x, 0.87, -1.3], [x, 0.64, -1.5]];
  const [inner, outer] = [fin(0.47), fin(0.56)];
  c.strip(inner, outer, 2, 'body', false);
  c.plate(inner, 2, 'body', false);
  c.plate(outer, 2, 'body');
  draw([outer[0], inner[0], inner[1], outer[1]], 2);

  // ---- tail: the edge of the deck, a panel behind each wheel with a wide lamp, between them the dark opening
  const back = TAIL - 0.004;
  draw([[0, 0.602, back], [0.2, 0.597, back], [0.42, 0.577, back], [0.59, 0.577, back], [0.78, 0.587, back], [0.9, 0.55, back - 0.01]], 1);
  const panel: V3[] = [[0.46, 0.575, back], [0.78, 0.585, back], [0.9, 0.55, back], [0.94, 0.42, back], [0.93, 0.24, back], [0.6, 0.22, back], [0.5, 0.36, back]];
  c.plate(panel, 1, 'body', false);
  draw([panel[3], panel[4], panel[5], panel[6], panel[0]], 1);

  // ---- the wing at the back, on two levels between the end plates, on one pillar and the gearbox
  const END = 0.9, LEAD = -1.93, LAST_Z = -2.395;
  c.foil([0, END].map((x) => ({ x, le: [LEAD - 0.02, 0.555] as P2, te: [LAST_Z + 0.02, 0.62] as P2, thick: 0.05 })), 1, 'body');
  c.foil([0, END].map((x) => ({ x, le: [-2.13, 0.945] as P2, te: [LAST_Z + 0.01, 0.995] as P2, thick: 0.035 })), 1, 'body');
  c.plate([[END, 1.0, LAST_Z], [END, 1.0, -2.1], [END, 0.9, -2.0], [END, 0.6, LEAD + 0.03], [END, 0.32, LEAD], [END, 0.16, -1.98], [END, 0.16, LAST_Z + 0.07]], 1, 'body');
  const post: V3[] = [[0.012, 0.57, -2.03], [0.012, 0.95, -2.18], [0.012, 0.95, -2.3], [0.012, 0.6, -2.2]];
  c.plate(post, 1, 'body');
  c.plate([[0.05, 0.5, TAIL], [0.05, 0.56, -2.1], [0.05, 0.5, -2.1], [0.05, 0.36, TAIL]], 2, 'trim');

  // ---- the wing at the front: a plane across the whole car ahead of the nose, a flap, and the end plates
  const TIP = 2.405, WIDE = 0.955;
  c.foil([0, WIDE].map((x) => ({ x, le: [TIP - 0.03, 0.085] as P2, te: [2.12, 0.125] as P2, thick: 0.03 })), 1, 'body');
  c.foil([0, WIDE].map((x) => ({ x, le: [2.15, 0.15] as P2, te: [1.975, 0.225] as P2, thick: 0.02 })), 1, 'body');
  c.plate([[WIDE, 0.07, 1.86], [WIDE, 0.07, TIP - 0.04], [WIDE, 0.12, TIP], [WIDE, 0.17, TIP - 0.05], [WIDE, 0.33, 2.0], [WIDE, 0.34, 1.93], [WIDE, 0.25, 1.86]], 1, 'body');

  return {
    id: 'peugeot-905-evo1bis',
    wheel: { rim: 0.68, spokes: 6, grooves: 0, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp(0.825, 1.77, 0.07), lamp(0.815, 1.675, 0.045)],
      tail: [([[0.53, 0.53], [0.8, 0.545], [0.89, 0.52], [0.92, 0.43], [0.56, 0.42]] as P2[]).map(([x, y]): V3 => [x, y, back - 0.005]), [[0.23, 0.35], [0.36, 0.35], [0.36, 0.385], [0.23, 0.385]].map(([x, y]): V3 => [x, y, back - 0.005])],
      reverse: [],
      beam: [0.45, 1.8],
    },
  };
}
