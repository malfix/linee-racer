import type { Tone } from '../../src/render/lineModel';
import { HandMade, type P2, type Section } from './build';
import type { CarDrawing } from './encode';
import type { V3 } from './views';

/**
 * Porsche 959 Paris-Dakar (1986), drawn by hand: no 3D model with a clear
 * licence exists. Length and width are the published ones of the 959 (4260 x
 * 1840 mm); heights along the car were read from a side photograph of one of
 * the 1986 cars and checked on others from the front and the back.
 *
 * The whole body stands about 0.1 m higher than in that photograph: the tyres
 * of the game (235/85 R16, 0.81 m) are taller than the ones it wears there, and
 * the arches have to clear them.
 *
 * Added to a road 959, as in the photographs: steel guard under the nose and a
 * bar over its grille, mud flaps, two pairs of red lamps on brackets on the
 * roof, a cooler in the hollow under the wing. Left out: the livery, sponsors,
 * number plates, wipers, the inside.
 *
 * x to the left, y from the ground, z forward, axles at ±1.136.
 */
const AXLE = 1.136, NOSE = 2.09, TAIL = -2.17;

/** a value along the car, straight between the given places (front to back) */
type Along = [z: number, v: number][];
const at = (t: Along, z: number): number => {
  if (z >= t[0][0]) return t[0][1];
  const i = t.findIndex((p) => p[0] <= z);
  if (i < 0) return t[t.length - 1][1];
  const [z0, a] = t[i - 1], [z1, b] = t[i];
  return a + ((b - a) * (z - z0)) / (z1 - z0);
};

/** the edge of an arch as seen from the side, from its axle: forward, and up; from its front to its back */
const ARCH: P2[] = [[0.475, 0.44], [0.462, 0.55], [0.41, 0.685], [0.31, 0.79], [0.165, 0.85], [0, 0.866], [-0.165, 0.85], [-0.31, 0.79], [-0.41, 0.685], [-0.462, 0.55], [-0.475, 0.36]];
const FRONT = ARCH.map(([d, y]): P2 => [AXLE + d, y]);
const REAR = [...ARCH].reverse().map(([d, y]): P2 => [-AXLE - d, y]);

/** lower edge of the body */
const EDGE: Along = [[NOSE, 0.47], [2.02, 0.44], [1.78, 0.42], ...FRONT, [0, 0.34], ...REAR, [-1.8, 0.42], [-2.05, 0.44], [TAIL, 0.46]];
/** half width at mid height, and lower down, where the sills stand out from the doors */
const WIDE: Along = [[NOSE, 0.5], [2.06, 0.63], [2.02, 0.71], [1.96, 0.775], [1.88, 0.828], [1.76, 0.872], [1.6, 0.898], [1.15, 0.905], [0.75, 0.893], [0.58, 0.855], [0.38, 0.828], [-0.3, 0.83], [-0.5, 0.86], [-0.72, 0.905], [-1.15, 0.92], [-1.7, 0.9], [-1.95, 0.868], [-2.08, 0.825], [-2.14, 0.77], [TAIL, 0.72]];
const LOW: Along = [[0.72, 0.893], [0.4, 0.89], [-0.45, 0.89], [-0.72, 0.905]];
/** the crest of the wings, which becomes the waist and then the side of the wing at the back */
const CREST: Along = [[NOSE, 0.6], [2.05, 0.64], [1.98, 0.7], [1.88, 0.775], [1.78, 0.84], [1.62, 0.905], [1.45, 0.947], [1.3, 0.968], [1.15, 0.982], [0.9, 0.995], [0.5, 1], [-0.5, 0.985], [-1.15, 0.97], [-1.6, 0.95], [-1.75, 0.948], [-2, 0.962], [TAIL, 0.975]];
const CREST_X: Along = [[NOSE, 0.44], [2.02, 0.57], [1.92, 0.65], [1.7, 0.69], [1.15, 0.715], [0.6, 0.715], [-0.5, 0.735], [-1.15, 0.77], [-1.75, 0.765], [-2.05, 0.735], [TAIL, 0.64]];
/** edge of the bonnet, and of the engine lid behind the cabin */
const LID_X: Along = [[NOSE, 0.3], [1.95, 0.42], [1.6, 0.455], [1.1, 0.5], [0.5, 0.585], [-1.5, 0.6], [-1.75, 0.58], [TAIL, 0.5]];
const LID_Y: Along = [[NOSE, 0.61], [1.98, 0.672], [1.86, 0.728], [1.7, 0.785], [1.45, 0.852], [1.15, 0.912], [0.85, 0.955], [0.5, 0.985], [-1.45, 0.985], [-1.62, 0.945], [-1.78, 0.938], [-2, 0.962], [TAIL, 0.98]];
/** where the wheel wells and the floor end inside */
const INNER = 0.5;

const STATIONS = [NOSE, 2.06, 2.02, 1.96, 1.88, 1.76, ...FRONT.map((p) => p[0]), 0.58, 0.4, 0.24, -0.3, -0.5, ...REAR.map((p) => p[0]), -1.78, -1.95, -2.08, -2.14, TAIL];

const section = (z: number): Section => {
  const e = at(EDGE, z), w = at(WIDE, z), top = at(CREST, z), cx = at(CREST_X, z), h = top - e;
  const low = Math.abs(z) > 0.72 ? w : at(LOW, z);
  return {
    z, p: [
      [low, e], [low, e + h * 0.17], [w, e + h * 0.27], [w, e + h * 0.66], [cx + (w - cx) * 0.68, e + h * 0.88], [cx, top],
      [at(LID_X, z), at(LID_Y, z)], [0, at(LID_Y, z) + (z > 0 ? 0.012 : 0)],
    ],
  };
};
/** on the flank, as seen from the side */
const flank = (z: number, y: number): V3 => {
  const p = section(z).p, i = Math.max(1, p.findIndex((q, k) => k > 0 && q[1] >= y)), [x0, y0] = p[i - 1], [x1, y1] = p[i];
  return [x0 + ((x1 - x0) * (y - y0)) / (y1 - y0 || 1) + 0.018, y, z];
};

// ---- the cabin: columns of the glass and the roof from the middle out, rows from front to back
const COL_X = [0, 0.4, 0.7, 0.89, 1], COL_DROP = [0, 0.07, 0.27, 0.58, 1];
interface Row { mid: P2; edge: V3 }
const ROOF: Row[] = [
  { mid: [0.1, 1.388], edge: [0.515, 1.318, -0.04] }, { mid: [-0.2, 1.42], edge: [0.53, 1.342, -0.25] }, { mid: [-0.48, 1.415], edge: [0.535, 1.335, -0.5] },
  { mid: [-0.75, 1.37], edge: [0.54, 1.285, -0.75] }, { mid: [-1, 1.268], edge: [0.555, 1.195, -1] }, { mid: [-1.25, 1.138], edge: [0.59, 1.09, -1.25] },
  { mid: [-1.52, 0.985], edge: [0.655, 0.975, -1.5] },
];
const COWL: Row = { mid: [0.64, 1.003], edge: [0.68, 0.998, 0.29] };
const WAIST: V3[] = [[0.68, 0.998, 0.29], [0.7, 0.99, -0.25], [0.71, 0.988, -0.5], [0.72, 0.984, -0.75], [0.725, 0.98, -1], [0.715, 0.976, -1.25], [0.655, 0.97, -1.5]];
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** a point of a row, at column `c` (it may lie between two) */
const on = ({ mid, edge }: Row, c: number): V3 => {
  const i = Math.min(3, Math.floor(c)), t = c - i, x = COL_X[i] + (COL_X[i + 1] - COL_X[i]) * t, d = COL_DROP[i] + (COL_DROP[i + 1] - COL_DROP[i]) * t;
  return [edge[0] * x, mid[1] + (edge[1] - mid[1]) * d, mid[0] + (edge[2] - mid[0]) * d];
};
const between = (r: Row, q: Row, t: number): Row => ({ mid: [r.mid[0] + (q.mid[0] - r.mid[0]) * t, r.mid[1] + (q.mid[1] - r.mid[1]) * t], edge: mix(r.edge, q.edge, t) });
/** a row from the middle out to column `to`, just above the surface */
const across = (r: Row, to: number): V3[] => [0, 1, 2, 3, to].map((k) => { const p = on(r, k); return [p[0], p[1] + 0.004, p[2]]; });
/** on the side of the cabin, as seen from there */
const side = ([z, y]: P2): V3 => {
  const col = (p: V3[], k: number): number => at(p.map((q) => [q[2], q[k]]), z), edge = ROOF.map((r) => r.edge);
  const t = (y - col(WAIST, 1)) / (col(edge, 1) - col(WAIST, 1));
  return [col(WAIST, 0) + (col(edge, 0) - col(WAIST, 0)) * t + 0.005, y, z];
};

const circle = (x: number, y: number, z: number, r: number, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, k): V3 => [x + r * Math.sin((k / n) * 2 * Math.PI), y + r * Math.cos((k / n) * 2 * Math.PI), z]);

export function porsche959Dakar(): CarDrawing {
  const c = new HandMade();
  const hidden = (p: V3[], tone: Tone = 'body'): void => { c.plate(p, 1, tone, false); };

  // ---- body: flank, wings, bonnet and, at the back, the wing that grows out of the flanks
  const s = STATIONS.map(section);
  const body = c.loft(s, 'body', false, 'none');
  hidden([[0, 0.47, NOSE], ...s[0].p.map(([x, y]): V3 => [x, y, NOSE])]);
  // the wells and the floor, dark
  const edge = s.map((q): V3 => [q.p[0][0], q.p[0][1], q.z]);
  c.strip(edge, edge.map(([, y, z]): V3 => [INNER, y, z]), 3, 'trim', false);
  c.strip([[INNER, 0.36, 1.9], [INNER, 0.36, -1.95]], [[INNER, 0.7, 1.9], [INNER, 0.93, -1.95]], 3, 'trim', false);
  hidden([[0, 0.36, 1.86], [0, 0.36, -1.95], [INNER, 0.36, -1.95], [INNER, 0.36, 1.86]], 'trim');

  // lower edge, round the nose and the arches
  c.line([[0, 0.47, NOSE + 0.005], ...s.filter((q) => q.z > 1.7).map((q): V3 => [q.p[0][0] + 0.005, q.p[0][1], q.z + 0.005])], 1);
  body.along(0, 1, 1.76, -2.08);
  body.along(5, 1, 1.76, 0.24).along(5, 1, -0.5, TAIL);
  body.along(6, 1, 1.88, 0.4).across(1.88, 1, 6, 7);
  c.line([flank(0.6, 0.45), flank(0.4, 0.45), flank(-0.45, 0.45), flank(-0.6, 0.45)], 2);
  const DOOR: P2[] = [[0.44, 0.985], [0.49, 0.9], [0.5, 0.78], [0.5, 0.6], [0.42, 0.53], [-0.2, 0.53], [-0.4, 0.6], [-0.52, 0.74], [-0.56, 0.87], [-0.57, 0.97]];
  c.line(DOOR.map(([z, y]) => flank(z, y)), 2);
  c.line([flank(-0.5, 0.9), flank(-0.38, 0.9)], 3, 'trim');

  // ---- cabin
  const rows = [COWL, ...ROOF].map((r) => COL_X.map((_, k) => on(r, k)));
  for (let i = 1; i < rows.length; i++) c.strip(rows[i - 1], rows[i], 1, 'body', false);
  c.strip(ROOF.map((r) => r.edge), WAIST, 1, 'body', false);
  c.line([...across(between(COWL, ROOF[0], 0.05), 3.75), ...across(between(COWL, ROOF[0], 0.95), 3.75).reverse()], 1, 'glass');
  const back = (k: number, t: number, to: number): V3[] => across(between(ROOF[k], ROOF[k + 1], t), to);
  c.line([...back(2, 0.9, 3.3), back(3, 0.98, 3.4)[4], back(4, 0.98, 3.4)[4], ...back(5, 0.6, 3.3).reverse()], 1, 'glass');
  const door: P2[] = [[0.22, 1.02], [0.1, 1.15], [-0.03, 1.28], [-0.25, 1.31], [-0.5, 1.3], [-0.6, 1.283], [-0.56, 1.012]];
  const quarter: P2[] = [[-0.66, 1.272], [-0.82, 1.21], [-1, 1.115], [-1.12, 1.04], [-1.135, 1.012], [-1.1, 1], [-0.61, 1.01]];
  for (const g of [door, quarter]) c.line([...g, g[0]].map(side), 1, 'glass');
  c.line([side([-0.08, 1.29]), side([-0.03, 1.02])], 3, 'glass');
  // the front edge of the wing, across from one flank to the other
  const lip = (x: number, z: number): V3 => [x, at(LID_Y, z) + 0.005, z];
  c.line([[at(CREST_X, -1.62), at(CREST, -1.62) + 0.004, -1.62], lip(0.585, -1.71), lip(0.45, -1.77), lip(0.25, -1.795), lip(0, -1.8)], 1);
  // slats of the engine lid
  for (const z of [-1.57, -1.61]) c.line([[0, at(LID_Y, z) + 0.004, z], [0.42, at(LID_Y, z) + 0.004, z]], 3, 'trim');

  // ---- the hollow under the wing: its floor, its back wall with the cooler, its mouth
  const BACK = -2.06;
  const tail = (p: P2[]): V3[] => p.map(([x, y]): V3 => [x, y, TAIL - 0.004]);
  hidden([[0, 0.46, TAIL], [0.72, 0.46, TAIL], [0.72, 0.782, TAIL], [0, 0.782, TAIL]]);
  hidden([[0.69, 0.79, TAIL], [0.72, 0.782, TAIL], [0.72, 0.8, TAIL], [0.693, 0.913, TAIL], [0.672, 0.89, TAIL]]);
  hidden([[0.672, 0.89, TAIL], [0.693, 0.913, TAIL], [0.64, 0.975, TAIL], [0.61, 0.945, TAIL]]);
  hidden([[0, 0.95, TAIL], [0.61, 0.945, TAIL], [0.64, 0.975, TAIL], [0, 0.98, TAIL]]);
  hidden([[0, 0.782, TAIL], [0.72, 0.782, TAIL], [0.78, 0.79, BACK], [0, 0.79, BACK]]);
  hidden([[0, 0.78, BACK], [0.78, 0.78, BACK], [0.7, 0.95, BACK], [0, 0.95, BACK]], 'trim');
  c.line(tail([[0, 0.95], [0.61, 0.945], [0.672, 0.89], [0.69, 0.79], [0.66, 0.782], [0, 0.782]]), 1);
  c.line([[0.4, 0.8, BACK - 0.005], [0.4, 0.94, BACK - 0.005]], 2);
  for (const y of [0.83, 0.865, 0.9]) c.line([[0, y, BACK - 0.005], [0.4, y, BACK - 0.005]], 2, 'trim');
  c.line(tail([[0.64, 0.975], [0.5, 0.98], [0, 0.98]]), 1);
  // the row of vents, the edge of the bumper, the exhausts
  for (const x of [0, 0.13, 0.26, 0.39]) c.line(circle(x, 0.705, TAIL - 0.004, 0.042, 8), 2, 'trim', x > 0);
  c.line([...tail([[0, 0.46], [0.72, 0.46]]), [0.829, 0.443, -2.08]], 1);
  c.line([...tail([[0, 0.61], [0.72, 0.61]]), flank(-2.14, 0.61), flank(-2.08, 0.61), flank(-1.95, 0.61)], 2);
  c.line(circle(0.42, 0.41, TAIL - 0.01, 0.04, 10), 2, 'chrome');

  // ---- nose: turn lamps, grille with a bar over it, the steel guard under it
  c.line([[0, 0.505, NOSE + 0.004], [0.42, 0.505, NOSE + 0.004], [0.42, 0.575, NOSE + 0.004], [0, 0.575, NOSE + 0.004]], 1, 'trim');
  c.line([[0, 0.54, NOSE + 0.004], [0.42, 0.54, NOSE + 0.004]], 3, 'trim');
  c.line([[0, 0.592, NOSE + 0.01], [0.46, 0.592, NOSE + 0.01], [0.47, 0.592, NOSE - 0.01]], 1, 'chrome');
  const TURN: P2[] = [[2.055, 0.575], [2.02, 0.575], [1.96, 0.575], [1.9, 0.575], [1.9, 0.525], [1.96, 0.525], [2.02, 0.525], [2.055, 0.525], [2.055, 0.575]];
  c.line(TURN.map(([z, y]) => flank(z, y)), 2);
  const GUARD: V3[] = [[0, 0.325, 1.92], [0.48, 0.325, 1.92], [0.6, 0.345, 1.9]];
  c.strip([[0, 0.465, NOSE - 0.01], [0.49, 0.465, NOSE - 0.01], [0.7, 0.435, 2.01]], GUARD, 1, 'chrome', false);
  c.line([...GUARD, [0.7, 0.435, 2.01]], 1, 'chrome');

  // ---- mud flaps
  c.plate([[0.6, 0.44, 0.69], [0.885, 0.44, 0.69], [0.885, 0.24, 0.665], [0.6, 0.24, 0.665]], 2, 'second');
  c.plate([[0.62, 0.5, -1.62], [0.895, 0.5, -1.62], [0.895, 0.25, -1.69], [0.62, 0.25, -1.69]], 1, 'second');

  // ---- mirrors
  c.plate([[0.72, 1.03, 0.2], [0.86, 1.035, 0.17], [0.875, 1.09, 0.17], [0.84, 1.125, 0.17], [0.74, 1.115, 0.2]], 1, 'trim');

  // ---- the lamps on the roof, looking back, in brackets that slope down forward
  const low: V3[] = [[0.28, 1.4, -0.55], [0.46, 1.36, -0.55]], foot: V3[] = [[0.28, 1.37, -0.73], [0.46, 1.34, -0.73]], top: V3[] = [[0.28, 1.485, -0.73], [0.46, 1.46, -0.73]];
  hidden([foot[0], foot[1], top[1], top[0]]);
  for (const k of [0, 1]) hidden([foot[k], top[k], low[k]]);
  c.strip(top, low, 1, 'body');
  const roofLamp: V3[] = [[0.285, 1.41, -0.735], [0.455, 1.385, -0.735], [0.455, 1.455, -0.735], [0.285, 1.48, -0.735]];

  // ---- lamps: round, on the slope of the wings
  const ring = (r: number, out: number): V3[] => Array.from({ length: 14 }, (_, k): V3 => {
    const a = (k / 14) * 2 * Math.PI, u = r * Math.sin(a), v = r * 1.14 * Math.cos(a);
    return [0.652 + u * 0.95, 0.752 + v * 0.74 + out * 0.6, 1.925 - v * 0.67 - u * 0.3 + out * 0.8];
  });
  const lens = ring(0.108, 0.025), bezel = ring(0.124, 0.012);
  hidden(lens);
  c.strip([...lens, lens[0]], [...bezel, bezel[0]], 1, 'body', false);
  c.line([...bezel, bezel[0]], 1);
  const Z = TAIL - 0.006;
  const rear: V3[] = [[0.5, 0.66, Z], [0.72, 0.66, Z], [0.775, 0.66, -2.146], [0.832, 0.66, -2.08], [0.825, 0.75, -2.08], [0.77, 0.75, -2.146], [0.72, 0.75, Z], [0.5, 0.75, Z]];

  return {
    id: 'porsche-959-dakar',
    wheel: { rim: 0.54, spokes: 7, grooves: 4 },
    shells: c.shells, lines: c.lines,
    lamps: { head: [lens], tail: [rear, roofLamp], reverse: [], beam: [0.75, 2] },
  };
}
