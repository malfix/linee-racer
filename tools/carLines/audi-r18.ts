import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Audi R18 e-tron quattro of 2012, drawn by hand on the measures of the model
 * by Godheim: its wings, nose, deck, fin and tail stand apart with air between
 * them, and the four views of fromModel.ts would melt them together. Heights
 * and widths were read every 8 cm along the model at the published length and
 * width, and are written below; the model is not needed to make the file. From
 * photographs of 2012 and 2013 come what the model paints on (side window, round
 * intake), the wheels, and the arches: the model's tyres are 1 cm too small.
 *
 * The published height, 1.03 m, is measured by the rules from the plane under
 * the floor: the fin is 1.045 m from the ground here, the wing's ends 1.072.
 * Left out: livery, numbers, lettering, aerials, wiper, inside.
 *
 * x to the left, y from the ground, z forward, axles at ±1.475.
 */
const AXLE = 1.475, TAIL = -2.08, FLOOR = 0.05, SIDE = 0.985;

/** half sections of nose, cabin and engine cover, front to back: from the middle outwards and down */
const COVER: [number, ...P2[]][] = [
  [2.385, [0, 0.255], [0.08, 0.255], [0.16, 0.253], [0.21, 0.25], [0.235, 0.235], [0.24, 0.2], [0.225, 0.145]],
  [2.18, [0, 0.349], [0.09, 0.349], [0.18, 0.349], [0.25, 0.345], [0.277, 0.322], [0.285, 0.22], [0.26, 0.145]],
  [1.86, [0, 0.493], [0.1, 0.493], [0.2, 0.492], [0.3, 0.489], [0.337, 0.462], [0.352, 0.3], [0.33, 0.15]],
  [1.37, [0, 0.632], [0.1, 0.628], [0.2, 0.627], [0.34, 0.624], [0.402, 0.59], [0.43, 0.4], [0.42, 0.15]],
  [1.22, [0, 0.761], [0.1, 0.743], [0.2, 0.679], [0.3, 0.628], [0.4, 0.595], [0.433, 0.42], [0.435, 0.15]],
  [1.06, [0, 0.862], [0.1, 0.849], [0.2, 0.809], [0.3, 0.704], [0.385, 0.6], [0.425, 0.46], [0.435, 0.15]],
  [0.86, [0, 0.935], [0.1, 0.932], [0.2, 0.92], [0.3, 0.855], [0.375, 0.74], [0.425, 0.55], [0.44, 0.15]],
  [0.7, [0, 0.95], [0.1, 0.947], [0.2, 0.933], [0.3, 0.88], [0.38, 0.775], [0.435, 0.6], [0.45, 0.15]],
  [0.1, [0, 0.902], [0.1, 0.899], [0.2, 0.888], [0.3, 0.84], [0.385, 0.755], [0.445, 0.62], [0.46, 0.15]],
  [-0.22, [0, 0.85], [0.1, 0.847], [0.2, 0.826], [0.3, 0.77], [0.365, 0.7], [0.41, 0.61], [0.435, 0.15]],
  [-0.46, [0, 0.8], [0.09, 0.8], [0.17, 0.777], [0.25, 0.731], [0.31, 0.675], [0.355, 0.6], [0.39, 0.15]],
  [-0.7, [0, 0.776], [0.05, 0.774], [0.1, 0.743], [0.17, 0.695], [0.23, 0.642], [0.28, 0.59], [0.3, 0.15]],
  [-0.94, [0, 0.715], [0.03, 0.7], [0.06, 0.672], [0.1, 0.632], [0.15, 0.6], [0.19, 0.57], [0.22, 0.15]],
  [-1.5, [0, 0.61], [0.03, 0.58], [0.06, 0.548], [0.1, 0.495], [0.13, 0.46], [0.16, 0.428], [0.19, 0.15]],
  [-1.74, [0, 0.545], [0.03, 0.52], [0.06, 0.488], [0.1, 0.442], [0.13, 0.41], [0.155, 0.382], [0.18, 0.15]],
  [-1.97, [0, 0.492], [0.03, 0.473], [0.06, 0.447], [0.1, 0.41], [0.13, 0.39], [0.15, 0.37], [0.17, 0.15]],
];

/** the low deck between nose and wings: height, how far out it goes */
const DECK: [z: number, y: number, x: number][] = [
  [2.1, 0.3, 0.6], [1.94, 0.35, 0.6], [1.6, 0.43, 0.55], [1.22, 0.48, 0.6], [1.18, 0.405, 0.62], [1.06, 0.427, 0.663], [0.9, 0.456, 0.72], [0.74, 0.498, 0.76], [0.5, 0.522, 0.7],
  [0.34, 0.523, 0.703], [0.02, 0.524, 0.826], [-0.3, 0.528, 0.937], [-0.42, 0.54, 0.955], [-0.5, 0.548, 0.76], [-0.86, 0.572, 0.64], [-1.02, 0.563, 0.6],
  [-1.18, 0.531, 0.6], [-1.5, 0.43, 0.6], [-1.66, 0.393, 0.6], [-1.82, 0.379, 0.6], [-2.0, 0.372, 0.6],
];
/** the side under it, between the two wheels, open under the panel behind the front one: where along the car, then its two bends */
const POD: [z: number, mid: P2, foot: P2][] = [
  [1.06, [0.68, 0.34], [0.93, 0.19]], [0.74, [0.74, 0.35], [0.95, 0.19]], [0.5, [0.77, 0.34], [0.965, 0.18]], [0.34, [0.805, 0.34], [0.965, 0.18]],
  [0.02, [0.905, 0.3], [0.972, 0.18]], [-0.3, [0.95, 0.3], [0.976, 0.18]], [-0.42, [0.965, 0.3], [0.978, 0.18]],
];
const deckAt = (z: number): number => {
  const i = Math.max(1, DECK.findIndex((d) => d[0] <= z + 1e-9)), a = DECK[i - 1], b = DECK[i];
  return mix(a[1], b[1], (a[0] - z) / (a[0] - b[0]));
};

/** a wing: inner wall, height at its top, the crest between two places, the outer shoulder, the flank; x and y of each */
type Wing = [z: number, inner: P2, crest: P2, out: P2, shoulder: P2, flank: P2];
const FRONT: Wing[] = [
  [2.225, [0.71, 0.2], [0.735, 0.25], [0.83, 0.25], [0.855, 0.22], [0.87, 0.16]],
  [2.13, [0.615, 0.38], [0.655, 0.44], [0.865, 0.45], [0.91, 0.4], [0.93, 0.24]],
  [1.97, [0.555, 0.51], [0.62, 0.57], [0.87, 0.585], [0.95, 0.54], [0.975, 0.36]],
  [1.76, [0.505, 0.625], [0.58, 0.685], [0.87, 0.7], [0.965, 0.665], [SIDE, 0.58]],
  [1.46, [0.49, 0.7], [0.56, 0.755], [0.87, 0.773], [0.965, 0.76], [SIDE, 0.738]],
  [1.14, [0.56, 0.69], [0.62, 0.738], [0.87, 0.755], [0.962, 0.74], [0.98, 0.7]],
  [0.82, [0.735, 0.655], [0.77, 0.688], [0.88, 0.7], [0.945, 0.692], [0.96, 0.66]],
  [0.5, [0.87, 0.605], [0.885, 0.615], [0.91, 0.617], [0.94, 0.614], [0.958, 0.6]],
];
const REAR: Wing[] = [
  [-0.3, [0.92, 0.52], [0.925, 0.53], [0.935, 0.53], [0.94, 0.53], [0.95, 0.52]],
  [-0.5, [0.75, 0.6], [0.77, 0.655], [0.86, 0.672], [0.955, 0.655], [0.972, 0.6]],
  [-0.78, [0.635, 0.66], [0.675, 0.71], [0.87, 0.71], [0.96, 0.683], [0.978, 0.63]],
  [-1.475, [0.53, 0.675], [0.575, 0.747], [0.84, 0.765], [0.965, 0.745], [0.98, 0.735]],
  [-1.78, [0.545, 0.635], [0.6, 0.698], [0.84, 0.72], [0.965, 0.69], [0.98, 0.62]],
  [TAIL, [0.6, 0.59], [0.645, 0.65], [0.84, 0.688], [0.965, 0.66], [0.98, 0.56]],
];
const WHEELS = [{ z: AXLE, r: 0.392, top: 0.384 }, { z: -AXLE, r: 0.388, top: 0.38 }];

/** the lower edge of the panel behind the front wheel: back under its tail, then down a narrow strut beside the wheel */
const TAIL_EDGE: P2[] = [[0.5, 0.47], [0.82, 0.425], [0.98, 0.35], [1.03, 0.1]];

const at = (list: Wing[], z: number): Wing => {
  const i = Math.max(1, list.findIndex((p) => p[0] <= z + 1e-9)), a = list[i - 1], b = list[i], t = (a[0] - z) / (a[0] - b[0]);
  return [z, ...[1, 2, 3, 4, 5].map((k): P2 => { const [p, q] = [a[k] as P2, b[k] as P2]; return [mix(p[0], q[0], t), mix(p[1], q[1], t)]; })] as unknown as Wing;
};
/** the opening round a wheel, back to front; its first and last point are the feet */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [168, 149, 129, 109, 90, 71, 51, 31, 12].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), 0.348 + w.top * Math.sin((d * Math.PI) / 180)]);

export function audiR18(): CarDrawing {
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
  const zy = (p: P2[]): P2[] => p.map(([z, y]): P2 => [y, z]);
  const dark: Mesh = { v: [], t: [] };
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };

  // ---- the two pairs of wings: the lower edge of the flank follows the arch
  const wing = (list: Wing[], w: (typeof WHEELS)[number], low: number, tail: P2[] = []): { mesh: Mesh; rows: V3[][] } => {
    const a = arch(w), zs = [...new Set([...list.map((p) => p[0]), ...a.map((p) => p[0]), ...tail.map((p) => p[0])])].sort((p, q) => q - p);
    const edge = (z: number): number => {
      for (const e of [a, tail]) for (let i = 1; i < e.length; i++) if (z >= e[i - 1][0] - 1e-9 && z <= e[i][0] + 1e-9) return mix(e[i - 1][1], e[i][1], (z - e[i - 1][0]) / (e[i][0] - e[i - 1][0]));
      return low;
    };
    const row = (z: number, foot: number): V3[] => {
      const [, inner, crest, out, shoulder, flank] = at(list, z), y = Math.max(flank[1], foot);
      return ([[inner[0], 0.1], inner, crest, out, [shoulder[0], Math.max(shoulder[1], y)], [flank[0], y], [flank[0], foot]] as P2[]).map(([p, q]): V3 => [p, q, z]);
    };
    const rows = zs.flatMap((z): V3[][] => (Math.abs(z - a[0][0]) < 1e-6 ? [row(z, edge(z)), row(z, low)] : Math.abs(z - a[8][0]) < 1e-6 ? [row(z, low), row(z, edge(z))] : [row(z, edge(z))]));
    const mesh = joined(rows);
    // no empty triangles: their sides would be drawn as an outline
    mesh.t = mesh.t.filter((t) => { const [p, q, o] = t.map((i) => mesh.v[i]); return Math.hypot(...[0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return (q[j] - p[j]) * (o[k] - p[k]) - (q[k] - p[k]) * (o[j] - p[j]); })) > 1e-9; });
    c.shell(mesh, 'body');
    // the arch, foot to foot, and the roof of the well behind it
    const flankAt = (z: number): number => at(list, z)[5][0];
    draw([[flankAt(a[0][0]) + 0.003, low, a[0][0]], ...a.map(([z, y]): V3 => [flankAt(z) + 0.003, y, z]), [flankAt(a[8][0]) + 0.003, low, a[8][0]]], 1);
    for (let i = 1; i < a.length; i++) face([0.95, a[i - 1][1], a[i - 1][0]], [0.95, a[i][1], a[i][0]], [0.55, a[i][1], a[i][0]], [0.55, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[8]]) face([0.55, 0.12, e[0]], [0.95, 0.12, e[0]], [0.95, e[1], e[0]], [0.55, e[1], e[0]]);
    return { mesh, rows };
  };
  const front = wing(FRONT, WHEELS[0], 0.1, TAIL_EDGE), rear = wing(REAR, WHEELS[1], 0.1);
  /** the line through point `k` of the rows of a wing between two places */
  const along = (rows: V3[][], k: number, from: number, to: number, rank: Rank): void =>
    draw(rows.filter((r) => r[0][2] <= from && r[0][2] >= to).map((r): V3 => [r[k][0] + (k > 3 ? 0.003 : 0), r[k][1] + 0.004, r[k][2]]), rank);
  along(front.rows, 2, 2.2, 0.5, 1);
  along(front.rows, 4, 1.9, 0.5, 1);
  along(rear.rows, 2, -0.4, TAIL, 1);
  along(rear.rows, 4, -0.3, TAIL, 1);

  // ---- nose, cabin, engine cover: one surface
  const cover = joined(COVER.map(([z, ...p]) => p.map(([x, y]): V3 => [x, y, z])));
  c.shell(cover, 'body');
  const tip = COVER[0].slice(1) as P2[], blunt = tip.map(([x, y]): V3 => [x, y, 2.387]);
  c.shell({ v: [...blunt, [0, 0.145, 2.387]], t: blunt.slice(1).map((_, i): [number, number, number] => [i, i + 1, 7]) }, 'body');
  const over = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(cover, 1, p, rank, tone, closed);
  const beside = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(cover, 0, zy(p), rank, tone, closed);
  // the edge of the nose, round its tip
  draw([[0, 0.258, 2.39], ...blunt.slice(1, 5).map(([x, y]): V3 => [x, y + 0.003, 2.39]), ...COVER.slice(1, 8).map(([z, , , , , p]): V3 => [p[0] + 0.003, p[1] + 0.004, z])], 1);
  draw([[0, 0.142, 2.39], [0.225, 0.142, 2.39], [0.243, 0.2, 2.39], [0.238, 0.237, 2.39]], 1);
  draw([[0, 0.165, 2.392], [0.17, 0.165, 2.392], [0.17, 0.192, 2.392], [0, 0.192, 2.392]], 2, 'trim');
  // where it meets the deck
  const foot = [...new Set([...COVER, ...DECK].map((q) => q[0]))].filter((z) => z < 1.15 && z > -2).sort((a, b) => b - a).map((z): V3 => {
    const k = Math.max(1, COVER.findIndex((q) => q[0] <= z)), [za, ...pa] = COVER[k - 1], [zb, ...pb] = COVER[k], t = (za - z) / (za - zb);
    const p = pa.map((q, i): P2 => [mix(q[0], pb[i][0], t), mix(q[1], pb[i][1], t)]);
    const y = deckAt(z), i = Math.max(1, p.findIndex((q) => q[1] <= y)), [a, b] = [p[i - 1], p[i]];
    return [mix(a[0], b[0], (a[1] - y) / (a[1] - b[1])) + 0.01, y + 0.01, z];
  });
  draw(foot, 1);

  // glass: the screen, wrapped round to the doors, and the side window
  draw([[0, 0.65, 1.378], [0.1, 0.662, 1.355], [0.2, 0.678, 1.29], [0.29, 0.685, 1.18], [0.352, 0.688, 1.07], [0.388, 0.69, 0.95]], 1, 'glass');
  over([[0, 0.93], [0.12, 0.915], [0.22, 0.87], [0.29, 0.81]], 1, 'glass');
  over([[0.375, 0.95], [0.34, 0.87], [0.29, 0.81]], 1, 'glass');
  beside([[0.02, 0.77], [0.15, 0.862], [0.46, 0.875], [0.74, 0.79], [0.85, 0.7], [0.64, 0.61], [0.385, 0.65]], 1, 'glass', true);
  // door, and the round intake behind it
  beside([[0.9, 0.62], [0.7, 0.56], [0.12, 0.56], [0.02, 0.62], [-0.02, 0.72], [0.0, 0.83]], 2);
  beside(Array.from({ length: 10 }, (_, i): P2 => [-0.15 + 0.06 * Math.cos((i * Math.PI) / 5), 0.655 + 0.055 * Math.sin((i * Math.PI) / 5)]), 1, 'body', true);

  // ---- the intake on the roof and the fin behind it
  const SCOOP: [number, number, number][] = [[0.95, 0.09, 1.03], [0.45, 0.085, 1.045], [0.05, 0.035, 1.045], [-0.12, 0.004, 1.045]];
  c.loft(SCOOP.map(([z, x, y]) => ({ z, p: [[x * 0.95, 0.8], [x, y - 0.03], [x * 0.75, y], [0, y]] as P2[] })), 'body', false, 'front');
  draw([[0, 1.035, 0.953], [0.07, 1.033, 0.953], [0.094, 1.002, 0.953], [0.09, 0.925, 0.953]], 1);
  draw([[0, 1.013, 0.955], [0.06, 1.01, 0.955], [0.066, 0.965, 0.955], [0, 0.96, 0.955]], 2, 'trim');
  draw(SCOOP.map(([z, x, y]): V3 => [x + 0.004, y - 0.028, z]), 2);
  const FIN: P2[] = [[-0.1, 1.045], [-1.78, 1.045], [-1.86, 1.03], [-1.88, 0.98], [-1.84, 0.8], [-1.8, 0.7], [-1.82, 0.5]];
  c.shell({ v: [...FIN, [-0.1, 0.8] as P2].map(([z, y]): V3 => [0.003, y, z]), t: [[7, 0, 1], [7, 1, 2], [7, 2, 3], [7, 3, 4], [7, 4, 5], [7, 5, 6]] }, 'body');
  c.line([[0, 1.05, 0.6], ...FIN.map(([z, y]): V3 => [0, y + (z > -1.8 ? 0.005 : 0), z - (z < -1.8 ? 0.004 : 0)])].map((p): V3 => [0.006, p[1], p[2]]), 1); // outside the fin, or its two faces hide it from afar

  // ---- the low deck and the side of the car
  c.shell(joined(DECK.map(([z, y, x]): V3[] => [[0.1, y, z], [x, y, z]])), 'body');
  const pod = joined(POD.map(([z, mid, low]): V3[] => { const d = DECK.find((q) => q[0] === z)!; return [[d[2], d[1], z], [...mid, z], [...low, z], [SIDE, low[1] - 0.02, z], [SIDE, FLOOR, z]]; }));
  c.shell(pod, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(pod, 0, zy(p), rank, tone, closed);
  // its upper edge, from the door to the rear wing; the hollow pressed into the side; the sill
  draw(DECK.filter(([z]) => z <= 0.5 && z >= -0.42).map(([z, y, x]): V3 => [x + 0.003, y + 0.004, z]), 1);
  flank([[0.45, 0.47], [0.3, 0.39], [0.1, 0.3], [-0.1, 0.22], [-0.28, 0.17], [-0.42, 0.16]], 2);
  const sill: V3[] = [[0.99, FLOOR, 1.09], [0.99, FLOOR, -1.09]];
  draw(sill, 1);
  // the panel behind the front wheel: its tail, and its lower edge that turns forward and down beside the wheel
  draw([[0.962, 0.6, 0.497], ...TAIL_EDGE.map(([z, y]): V3 => [at(FRONT, z)[5][0] + 0.003, y, z - 0.003])], 1);
  // the foot of the rear corner
  draw([[0.984, 0.1, -1.86], [0.988, 0.1, TAIL]], 1);
  // the edge of the plane between nose and wing, over the opening
  draw([[0.3, 0.304, 2.104], [0.63, 0.304, 2.104]], 1);
  // louvres: in the flank behind the door, on the crest over the front wheel
  const slats = (m: Mesh, axis: 0 | 1, box: P2[], n: number, rank: Rank): void => {
    lay(m, axis, box, rank, 'body', true);
    for (let i = 1; i < n; i++) lay(m, axis, [[mix(box[0][0], box[3][0], i / n), mix(box[0][1], box[3][1], i / n)], [mix(box[1][0], box[2][0], i / n), mix(box[1][1], box[2][1], i / n)]], rank === 1 ? 2 : 3, 'trim');
  };
  slats(rear.mesh, 0, zy([[-0.5, 0.52], [-0.6, 0.62], [-0.9, 0.655], [-0.8, 0.52]]), 5, 1);
  slats(front.mesh, 1, [[0.7, 1.32], [0.87, 1.32], [0.87, 1.0], [0.79, 1.0]], 5, 2);

  // ---- floor, and the splitter in front of it
  face([0, FLOOR + 0.01, 2.1], [0.55, FLOOR + 0.01, 2.1], [0.55, FLOOR + 0.01, -1.9], [0, FLOOR + 0.01, -1.9]);
  face([0.55, FLOOR + 0.01, 1.08], [0.98, FLOOR + 0.01, 1.08], [0.98, FLOOR + 0.01, -1.08], [0.55, FLOOR + 0.01, -1.08]);
  face([0, FLOOR, 1.95], [0.55, FLOOR, 1.95], [0.55, 0.35, 1.95], [0, 0.35, 1.95]);
  // (x, height of the top, height of the bottom, how far forward)
  const SPLIT: [number, number, number, number][] = [[0, 0.135, 0.085, 2.435], [0.35, 0.133, 0.08, 2.435], [0.5, 0.125, 0.062, 2.435], [0.66, 0.1, 0.035, 2.435], [0.86, 0.095, 0.032, 2.43], [0.95, 0.095, 0.032, 2.38], [0.995, 0.095, 0.032, 2.28]];
  const lip = SPLIT.map(([x, y, , z]): V3 => [x, y, z]), under = SPLIT.map(([x, , y, z]): V3 => [x, y, z]);
  const behind = SPLIT.map(([x, y]): V3 => [x, y, 1.86]);
  c.shell(joined([behind, lip, under]), 'body');
  c.shell({ v: [[0.995, 0.095, 2.28], [0.995, 0.032, 2.28], [0.995, 0.032, 1.866], [0.995, 0.095, 1.866]], t: [[0, 1, 2], [0, 2, 3]] }, 'body');
  draw([...lip, [0.997, 0.095, 1.866]], 1);
  draw([...under, [0.997, 0.032, 1.866], [0.997, 0.095, 1.866]], 1);
  // the small winglets on its corners
  c.plate([[0.73, 0.165, 2.4], [0.985, 0.245, 2.4], [0.99, 0.25, 2.13], [0.9, 0.225, 2.13], [0.73, 0.17, 2.24]], 1, 'body');

  // ---- headlamps: tall lenses down the front of the wings
  const LENS: P2[] = [[0.9, 0.6], [0.88, 0.655], [0.79, 0.655], [0.695, 0.625], [0.655, 0.55], [0.66, 0.46], [0.705, 0.36], [0.77, 0.255], [0.865, 0.265], [0.89, 0.42]];
  // a point half way along each side, and all of them a little in front: the wing bulges between the corners
  const lens = (p: P2[]): V3[] => p.flatMap(([x, y], i): P2[] => { const q = p[(i + 1) % p.length]; return [[x, y], [(x + q[0]) / 2, (y + q[1]) / 2]]; })
    .map(([x, y]) => touch(front.mesh, 2, x, y)).filter((v): v is V3 => v !== null).map(([x, y, z]): V3 => [x, y + 0.004, z + 0.008]);

  // the reflector inside
  lay(front.mesh, 2, [[0.7, 0.44], [0.78, 0.47], [0.885, 0.45]], 2, 'glass');

  // ---- mirrors, each on its stalk
  const glass: V3[] = [[0.8, 0.8, 0.75], [0.955, 0.8, 0.73], [0.965, 0.85, 0.73], [0.81, 0.86, 0.75]];
  const cup = glass.map(([x, y, z]): V3 => [mix(x, 0.88, 0.25), mix(y, 0.83, 0.35), z + 0.2]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  c.plate(cup, 2, 'body');
  c.strip([[0.87, 0.81, 0.78], [0.87, 0.69, 0.76]], [[0.87, 0.81, 0.88], [0.87, 0.7, 0.92]], 2, 'body');

  // ---- tail: the back of the wings with its louvres, the edge of the deck, the bar, the tunnels under it
  const end = TAIL - 0.002;
  const rim: V3[] = [[0.6, 0.27, end], [0.6, 0.59, end], [0.645, 0.65, end], [0.84, 0.688, end], [0.965, 0.66, end], [0.98, 0.56, end], [0.98, 0.27, end]];
  c.plate(rim, 1, 'body', false);
  draw(rim, 1);
  const box: V3[] = [[0.64, 0.275, end - 0.004], [0.64, 0.56, end - 0.004], [0.945, 0.56, end - 0.004], [0.945, 0.275, end - 0.004]];
  draw(box, 1, 'trim');
  for (const y of [0.33, 0.39, 0.45, 0.51]) draw([[0.64, y, end - 0.004], [0.945, y, end - 0.004]], 2, 'trim');
  const bar: V3[] = [[0.54, 0.27, end], [0.985, 0.27, end], [0.985, 0.11, end], [0.95, 0.08, end], [0.55, 0.06, end]];
  c.plate(bar, 1, 'body');
  c.shell({ v: [[0.985, 0.27, end], [0.985, 0.11, end], [0.985, 0.1, -1.85], [0.98, 0.27, -1.85]], t: [[0, 1, 2], [0, 2, 3]] }, 'body');
  draw([[0, 0.43, -2.005], [0.06, 0.4, -2.005], [0.17, 0.374, -2.005], [0.6, 0.374, -2.005]], 1);
  draw([[0, 0.38, -2.005], [0.17, 0.335, -2.005], [0.6, 0.335, -2.005]], 2);
  c.shell({ v: [[0, 0.44, -2.002], [0.06, 0.4, -2.002], [0.17, 0.374, -2.002], [0.6, 0.374, -2.002], [0.6, 0.335, -2.002], [0.17, 0.335, -2.002], [0, 0.375, -2.002]], t: [[0, 1, 6], [1, 5, 6], [1, 2, 5], [2, 4, 5], [2, 3, 4]] }, 'body');
  // the bar goes on between the wings, thinner; the diffuser and its fences under it
  draw([[0, 0.27, end], [0.54, 0.27, end]], 1);
  draw([[0.54, 0.245, end], [0, 0.245, end]], 2);
  c.plate([[0, 0.27, end + 0.002], [0.54, 0.27, end + 0.002], [0.54, 0.245, end + 0.002], [0, 0.245, end + 0.002]], 2, 'body', false);
  face([0, 0.06, -1.7], [0.54, 0.06, -1.7], [0.54, 0.34, -1.9], [0, 0.34, -1.9]);
  draw([[0.347, 0.245, end], [0.347, 0.06, end], [0.347, 0.06, -1.75]], 1, 'trim');
  c.plate([[0.347, 0.245, end], [0.347, 0.06, end], [0.347, 0.06, -1.75], [0.347, 0.245, -1.85]], 2, 'trim', false);
  draw([[0, 0.24, -2.04], [0.09, 0.18, -2.0], [0.19, 0.11, -1.9], [0.19, 0.06, -1.88]], 2, 'trim');

  // ---- rear wing: two planes between their ends, which stand on the wings
  c.foil([0, 0.768].map((x) => ({ x, le: [-2.035, 0.94] as P2, te: [-2.2, 0.985] as P2, thick: 0.03 })), 1, 'body');
  c.foil([0, 0.768].map((x) => ({ x, le: [-1.94, 0.83] as P2, te: [-2.1, 0.842] as P2, thick: 0.02 })), 2, 'body');
  const END: P2[] = [[-2.205, 0.69], [-2.205, 1.06], [-2.19, 1.072], [-1.93, 1.072], [-1.86, 1.05], [-1.81, 0.98], [-1.8, 0.72], [-2.08, 0.69]];
  c.plate(END.map(([z, y]): V3 => [0.785, y, z]), 1, 'body');

  const lights: V3[] = [[0.777, 0.72, -2.213], [0.795, 0.72, -2.213], [0.795, 1.06, -2.213], [0.777, 1.06, -2.213]];
  c.shell(dark, 'trim');
  return {
    id: 'audi-r18',
    credit: {
      title: 'AUDI R18', author: 'Godheim',
      source: 'https://sketchfab.com/3d-models/audi-r18-3a5f4938e662429b8633120aa62805a4',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.68, spokes: 12, grooves: 0, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lens(LENS)],
      // the strips on the ends of the wing
      tail: [lights],
      reverse: [],
      beam: [0.48, 2.12],
    },
  };
}
