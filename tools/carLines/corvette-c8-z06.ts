import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Chevrolet Corvette C8 Z06, drawn by hand: no 3D model with a clear licence
 * exists. From the published size (4685 x 2025 x 1234 mm, wheelbase 2722,
 * tyres 275/30 ZR20 and 345/25 ZR21) and from photographs: the cameras of six
 * of them and thirty points of the car were solved together (the wheels give
 * the scale, the two halves of the car are the same). The points agree within
 * some 3 cm; the middle of the nose and of the tail, which no photograph shows
 * from the side, are set by the published length. The coupé, with the rear
 * wing. Left out: badges, lettering, number plate, inside, wipers, meshes.
 *
 * The body is a grid like the one of the F40: across it eight points from the
 * middle of the car to the sill, along it the rows of BODY. The nose and the
 * tail are bent: a row there runs back (or forward) the more, the further out.
 * Behind the door the grid steps out: that step is the side intake.
 *
 * x to the left, y from the ground, z forward, axles at ±1.361.
 */
const AXLE = 1.361;
const WHEELS = [{ z: AXLE, y: 0.336, r: 0.365, top: 0.357 }, { z: -AXLE, y: 0.353, r: 0.4, top: 0.405 }];

/** `z` in the middle, `bow` how much further back it is at the flank; height in the middle, then bonnet, foot of the crest, crest, shoulder, flank, lower flank, sill (a third number: how much further forward) */
interface Place { z: number; bow: number; c: number; p: [number, number, number?][]; on?: 'arch' }
const BODY: Place[] = [
  { z: 2.3, bow: 0.5, c: 0.405, p: [[0.28, 0.43], [0.55, 0.46], [0.81, 0.505], [0.875, 0.5], [0.9, 0.42], [0.91, 0.32], [0.9, 0.19]] },
  { z: 2.25, bow: 0.5, c: 0.53, p: [[0.28, 0.542], [0.55, 0.565], [0.8, 0.615], [0.89, 0.58], [0.925, 0.46], [0.932, 0.34], [0.92, 0.18]] },
  { z: 2.15, bow: 0.43, c: 0.572, p: [[0.28, 0.582], [0.55, 0.605], [0.79, 0.675], [0.915, 0.635], [0.96, 0.5], [0.965, 0.36], [0.95, 0.17]] },
  { z: 2.15, bow: 0.43, c: 0.572, p: [[0.28, 0.582], [0.55, 0.605], [0.79, 0.675], [0.915, 0.635], [0.96, 0.5], [0.965, 0.36], [0.98, 0.36]], on: 'arch' },
  { z: 2, bow: 0.37, c: 0.622, p: [[0.28, 0.63], [0.55, 0.645], [0.8, 0.72], [0.925, 0.68], [0.975, 0.6], [0.98, 0.6], [0.98, 0.6]], on: 'arch' },
  { z: 1.8, bow: 0.29, c: 0.675, p: [[0.29, 0.68], [0.56, 0.69], [0.81, 0.758], [0.93, 0.72], [0.98, 0.66], [0.98, 0.66], [0.98, 0.66]], on: 'arch' },
  { z: 1.55, bow: 0.19, c: 0.735, p: [[0.32, 0.735], [0.58, 0.728], [0.8, 0.793], [0.93, 0.75], [0.98, 0.7], [0.98, 0.7], [0.98, 0.7]], on: 'arch' },
  { z: 1.3, bow: 0.1, c: 0.782, p: [[0.36, 0.782], [0.62, 0.765], [0.79, 0.818], [0.92, 0.765], [0.977, 0.68], [0.98, 0.66], [0.98, 0.66]], on: 'arch' },
  { z: 1.08, bow: 0, c: 0.795, p: [[0.4, 0.795], [0.66, 0.795], [0.78, 0.828], [0.905, 0.775], [0.965, 0.6], [0.975, 0.5], [0.975, 0.5]], on: 'arch' },
  { z: 0.999, bow: 0, c: 0.795, p: [[0.4, 0.795], [0.68, 0.81], [0.775, 0.83], [0.895, 0.785], [0.955, 0.6], [0.965, 0.42], [0.965, 0.3]], on: 'arch' },
  { z: 0.999, bow: 0, c: 0.795, p: [[0.4, 0.795], [0.68, 0.81], [0.775, 0.83], [0.895, 0.785], [0.955, 0.6], [0.965, 0.42], [0.955, 0.168]] },
  { z: 0.8, bow: 0, c: 0.795, p: [[0.4, 0.795], [0.7, 0.82], [0.78, 0.838], [0.87, 0.805], [0.92, 0.62], [0.955, 0.4], [0.96, 0.17]] },
  { z: 0.4, bow: 0, c: 0.795, p: [[0.4, 0.795], [0.7, 0.84], [0.795, 0.858], [0.845, 0.812], [0.88, 0.62], [0.94, 0.37], [0.965, 0.172]] },
  { z: 0.06, bow: 0, c: 0.8, p: [[0.4, 0.8], [0.7, 0.88], [0.785, 0.897], [0.83, 0.808], [0.865, 0.62], [0.925, 0.355], [0.97, 0.174]] },
  { z: -0.25, bow: 0, c: 0.85, p: [[0.4, 0.85], [0.68, 0.94], [0.785, 0.945], [0.835, 0.79, -0.1], [0.865, 0.7, -0.25], [0.905, 0.353], [0.975, 0.175]] },
  { z: -0.27, bow: 0, c: 0.85, p: [[0.4, 0.85], [0.68, 0.945], [0.79, 0.95], [0.895, 0.81, -0.1], [0.99, 0.704, -0.25], [0.945, 0.353], [0.975, 0.175]] },
  { z: -0.75, bow: 0, c: 0.9, p: [[0.4, 0.95], [0.67, 1], [0.83, 0.985], [0.945, 0.86], [0.995, 0.67], [0.995, 0.4], [0.985, 0.176]] },
  { z: -0.963, bow: 0, c: 0.95, p: [[0.4, 0.97], [0.67, 1.005], [0.845, 1.005], [0.955, 0.87], [1.002, 0.65], [1.005, 0.45], [0.99, 0.178]] },
  { z: -0.963, bow: 0, c: 0.95, p: [[0.4, 0.97], [0.67, 1.005], [0.845, 1.005], [0.955, 0.87], [1.002, 0.65], [1.01, 0.45], [1.015, 0.4]], on: 'arch' },
  { z: -1.06, bow: 0, c: 0.96, p: [[0.4, 0.97], [0.66, 1.005], [0.85, 1.012], [0.96, 0.88], [1.01, 0.68], [1.015, 0.66], [1.015, 0.62]], on: 'arch' },
  { z: -1.2, bow: 0, c: 0.96, p: [[0.4, 0.97], [0.66, 1.005], [0.855, 1.02], [0.965, 0.89], [1.013, 0.75], [1.015, 0.73], [1.015, 0.73]], on: 'arch' },
  { z: -AXLE, bow: 0, c: 0.96, p: [[0.4, 0.97], [0.66, 1], [0.86, 1.023], [0.965, 0.895], [1.013, 0.77], [1.015, 0.76], [1.015, 0.76]], on: 'arch' },
  { z: -1.52, bow: 0, c: 0.965, p: [[0.4, 0.97], [0.66, 0.995], [0.86, 1.02], [0.96, 0.895], [1.01, 0.75], [1.015, 0.73], [1.015, 0.73]], on: 'arch' },
  { z: -1.66, bow: 0, c: 0.97, p: [[0.4, 0.972], [0.66, 0.985], [0.86, 1.012], [0.95, 0.89], [1.005, 0.7], [1.012, 0.65], [1.012, 0.64]], on: 'arch' },
  { z: -1.9, bow: -0.14, c: 0.97, p: [[0.4, 0.97], [0.66, 0.975], [0.855, 0.995], [0.94, 0.875], [1, 0.68], [1.008, 0.5], [1.01, 0.4]], on: 'arch' },
  { z: -1.9, bow: -0.14, c: 0.97, p: [[0.4, 0.97], [0.66, 0.975], [0.855, 0.995], [0.94, 0.875], [1, 0.68], [1.008, 0.5], [0.985, 0.245]] },
  { z: -2.16, bow: -0.2, c: 0.955, p: [[0.4, 0.955], [0.66, 0.955], [0.84, 0.955], [0.91, 0.83], [0.955, 0.7], [0.965, 0.55], [0.955, 0.27]] },
];
/** a place between two others: the arches are steep at their ends and need one more there */
const between = (i: number, t: number): Place => {
  const a = BODY[i], b = BODY[i + 1];
  return { ...a, z: mix(a.z, b.z, t), bow: mix(a.bow, b.bow, t), c: mix(a.c, b.c, t), p: a.p.map((q, j) => [0, 1, 2].map((k) => mix(q[k] ?? 0, b.p[j][k] ?? 0, t)) as [number, number, number]) };
};
const ENDS: Record<number, number> = { 3: 0.35, 8: 0.7, 18: 0.35, 23: 0.7 };
const PLACES = BODY.flatMap((b, i) => (i in ENDS ? [b, between(i, ENDS[i])] : [b]));

const REACH = 0.95;
/** height of the opening round a wheel */
function arch(z: number): number {
  const w = WHEELS[z > 0 ? 0 : 1], t = Math.min(1, Math.abs((z - w.z) / w.r));
  return w.y + w.top * Math.sqrt(1 - t * t);
}
/** how far back the nose is at `x`, and the tail forward */
const bend = (z: number, bow: number, x: number): number => z - bow * (Math.min(x, REACH) / REACH) ** 1.75;
function row({ z, bow, c, p, on }: Place): V3[] {
  const out = [[0, c] as [number, number, number?], ...p].map(([x, y, dz = 0], j): V3 => [x, y, (j < 4 ? bend(z, bow, x) : z - bow) + dz]);
  if (on) { // the lower edge is on the opening, nothing of the flank is under it
    const low = arch(out[7][2]);
    for (const v of out.slice(4)) v[1] = Math.max(v[1], low);
    out[7][1] = low;
  }
  return out;
}

export function corvetteC8Z06(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (its other two coordinates in order), laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
  };
  const off = (p: V3[], x: number, y = 0, z = 0): V3[] => p.map((v): V3 => [v[0] ? v[0] + x : 0, v[1] + y, v[2] + z]);

  // ---- the body
  const rows = PLACES.map(row), body = joined(rows);
  c.shell(body, 'body');
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const along = (j: number, from: number, to: number): V3[] => rows.filter((r) => r[j][2] <= from && r[j][2] >= to).map((r) => r[j]);
  for (const s of [0, 1]) { // arches, each closed down to the sill
    const a = rows.filter((r, i) => PLACES[i].on && (s ? r[7][2] < 0 : r[7][2] > 0)).map((r) => r[7]);
    const down = rows.filter((r, i) => !PLACES[i].on && [a[0], a[a.length - 1]].some((e) => Math.abs(e[2] - r[7][2]) < 1e-6)).map((r) => r[7]);
    draw(off([down[0], ...a, down[1]], 0.004), 1);
  }
  draw(off(along(7, 1, -0.97).filter((v) => v[1] < 0.2), 0.004), 1); // the sill

  // ---- nose: its pointed edge, two tall vents outside, the wide mouth between, the splitter
  const face = (x: number, y: number, by = 0): V3 => [x, y, bend(2.3, 0.5, x) + by];
  const edge = rows[0];
  draw(off(edge.slice(0, 4), 0, 0, 0.004), 1);
  c.shell(joined([edge.slice(0, 4), [face(0, 0.17, -0.06), face(0.28, 0.17, -0.06), face(0.55, 0.17, -0.06), face(0.8, 0.2, -0.06)]]), 'trim');
  const cheek: V3[][] = [edge.slice(3), [face(0.805, 0.225), [0.86, 0.225, 1.835], [0.89, 0.225, 1.805], [0.9, 0.2, 1.8], [0.9, 0.19, 1.8]]];
  c.shell(joined(cheek), 'body');
  // the leaning strut between mouth and vent, one piece with the bar under both
  const strut: V3[] = [face(0.46, 0.448), face(0.5, 0.4), face(0.51, 0.233), face(0.805, 0.227), face(0.86, 0.17), face(0.6, 0.165), face(0.377, 0.168), face(0.45, 0.35), face(0.4, 0.44)];
  c.shell({ v: strut, t: [[0, 1, 8], [1, 7, 8], [1, 2, 7], [2, 6, 7], [2, 5, 6], [2, 3, 5], [3, 4, 5]] }, 'body');
  draw(off([strut[1], strut[2], strut[3], edge[3]], 0, 0, 0.004), 1);
  draw(off([strut[8], strut[7], strut[6], face(0.2, 0.185), face(0, 0.185)], 0, 0, 0.004), 1);
  draw([face(0.52, 0.33, -0.03), face(0.8, 0.36, -0.03)], 3, 'trim');
  draw([face(0, 0.33, -0.03), face(0.44, 0.35, -0.03)], 2, 'trim');
  const lip: V3[] = [[0, 0.15, 2.36], [0.36, 0.14, 2.285], [0.6, 0.135, 2.13], [0.84, 0.14, 1.93], [0.955, 0.16, 1.73]];
  c.shell(joined([[face(0, 0.187), face(0.377, 0.168), face(0.6, 0.165), face(0.86, 0.17), [0.95, 0.19, 1.72]], lip, lip.map(([x, , z]): V3 => [x * 0.9, 0.13, z - 0.3])]), 'trim');
  draw(lip, 1, 'trim');
  c.plate([[0.955, 0.16, 1.73], [0.92, 0.17, 1.86], [0.945, 0.27, 1.72]], 1, 'trim');

  // ---- bonnet: two creases that close in on the point of the nose, the shut line
  top([[0.5, 1.06], [0.36, 1.55], [0.2, 2.02], [0.07, 2.22]], 1);
  top([[0.7, 1.13], [0.66, 1.5], [0.5, 1.86], [0.27, 2.06], [0, 2.1]], 2);
  // the crest of the front wing
  draw(off(along(3, 1.75, 0.9), 0, 0.004), 2);
  // headlamps: a blade, wide by the wheel and pointed at the nose
  const lamp: P2[] = [[0.43, 2.06], [0.55, 1.93], [0.73, 1.71], [0.85, 1.5], [0.9, 1.6], [0.885, 1.74], [0.81, 1.86], [0.62, 2.015]];
  top(lamp, 1, 'glass', true);
  top([[0.55, 1.99], [0.75, 1.8], [0.87, 1.6]], 2, 'glass');

  // ---- flank: the boomerang behind the door, with the leg of the intake; door; haunch
  const blade: V3[] = [[0.845, 0.812, 0.062], [0.925, 0.785, -0.33], [0.965, 0.79, -0.6], [0.985, 0.8, -0.89], [1.012, 0.7, -0.5], [0.945, 0.735, -0.32]];
  c.shell({ v: blade, t: [[0, 1, 5], [1, 4, 5], [1, 2, 4], [2, 3, 4]] }, 'body');
  draw(off(blade, 0.008), 1, 'body', true);
  const [inner, outer] = [BODY[14], BODY[15]].map(row); // the two sides of the step
  draw(off([outer[5], [0.97, 0.53, -0.4], outer[6]], 0.006), 1);
  draw(off([inner[5], [0.885, 0.53, -0.375], inner[6], outer[6]], 0.006), 1, 'trim');
  flank([[-0.25, 0.35], [0.05, 0.27], [0.9, 0.21], [0.83, 0.45], [0.865, 0.79]], 2); // the door
  flank([[0.72, 0.42], [0.3, 0.36], [-0.15, 0.33]], 3);
  draw(off(along(3, -0.24, -2), 0.002, 0.004), 1);
  // the seam of the bumper, from the arch to the haunch
  flank([[-1.68, 0.62], [-1.8, 0.77]], 2);

  // ---- cabin: windscreen far forward, buttresses down to the tail, the glass over the engine
  const roof: V3[][] = [
    [[0, 1.186, 0.47], [0.33, 1.178, 0.45], [0.57, 1.15, 0.41]],
    [[0, 1.236, 0.26], [0.335, 1.222, 0.255], [0.586, 1.1526, 0.23]], // round at the front: on one flat slope down to the glass the far edge of the roof came in pieces
    [[0, 1.232, 0.05], [0.34, 1.218, 0.05], [0.6, 1.155, 0.05]],
    [[0, 1.222, -0.3], [0.34, 1.205, -0.3], [0.585, 1.14, -0.3]],
    [[0, 1.185, -0.62], [0.32, 1.176, -0.62], [0.535, 1.118, -0.62]],
    [[0, 1.105, -1.1], [0.3, 1.1, -1.1], [0.51, 1.062, -1.1]],
    [[0, 1.038, -1.5], [0.3, 1.034, -1.5], [0.48, 1.012, -1.5]],
    [[0, 0.968, -1.95], [0.3, 0.966, -1.95], [0.45, 0.962, -1.95]],
  ];
  const cowl: V3[] = [[0, 0.8, 1.3], [0.25, 0.8, 1.275], [0.48, 0.805, 1.21], [0.67, 0.815, 1.12]];
  const belt: V3[] = [cowl[3], [0.79, 0.862, 0.32], [0.77, 0.94, -0.18], [0.71, 1, -0.62], [0.67, 1.012, -1.1], [0.64, 1.002, -1.5], [0.55, 0.965, -1.95]];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  const half: V3[] = [[0, 1.02, 0.9], [0.22, 1.018, 0.88], [0.43, 1.01, 0.83], [0.622, 0.985, 0.78]];
  const brow: V3[] = [roof[0][0], [0.2, 1.183, 0.462], [0.4, 1.172, 0.44], roof[0][2]];
  c.shell(joined([cowl, half, brow]), 'glass');
  const eave = roof.map((r) => r[2]);
  c.shell(joined([belt, [cowl[3], ...eave.slice(1)]]), 'body');
  c.shell({ v: [cowl[3], belt[1], eave[1], eave[0], half[3], [0.8, 0.845, 0.65]], t: [[0, 5, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4]] }, 'body');
  draw(off([...cowl, half[3], ...[...brow].reverse()], 0, 0.004), 1, 'glass');
  draw(off([[0.7, 0.835, 0.98], [0.59, 1.153, 0.36], ...eave.slice(1, 4), [0.565, 1.128, -0.48]], 0.006, 0.004), 1); // the rail over the window
  draw(off([[0.79, 0.86, 0.66], [0.62, 1.118, 0.28], [0.632, 1.118, 0.04], [0.61, 1.1, -0.3], [0.566, 1.085, -0.565], [0.755, 0.962, -0.27], [0.785, 0.9, 0.04], [0.797, 0.868, 0.35]], 0.012, 0.003), 1, 'glass', true);
  draw(off([[0.622, 1.095, -0.22], [0.755, 0.952, -0.2]], 0.012, 0.003), 2, 'glass');
  const lid = (p: P2[], rank: Rank, tone: Tone = 'glass', closed = false): void => lay(cabin, 1, p, rank, tone, closed);
  lid([[0, 0.33], [0.36, 0.31], [0.56, 0.27]], 3, 'body'); // the roof panel comes off
  lid([[0, -0.27], [0.36, -0.29], [0.57, -0.28]], 2, 'body');
  lid([[0, -0.62], [0.51, -0.64], [0.46, -1.3], [0.33, -1.5], [0, -1.52]], 1);
  lid([[0.37, -0.68], [0.33, -1.36], [0, -1.4]], 2);

  // ---- mirrors on their arms
  const glass: V3[] = [[0.895, 0.845, 0.62], [1.05, 0.855, 0.6], [1.075, 0.945, 0.6], [1.03, 0.975, 0.6], [0.895, 0.955, 0.62]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.97, 0.4), mix(y, 0.9, 0.4), 0.76]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw(cup, 2, 'body', true);
  draw([[0.8, 0.84, 0.72], [0.93, 0.875, 0.7]], 1, 'trim');

  // ---- tail: the edge, the face with lamps and vents, the dark lower part with the four pipes
  const tail = rows[rows.length - 1];
  const back = (x: number, y: number): V3 => [x, y, bend(-2.16, -0.2, x) - mix(0, 0.05, Math.min(1, (0.955 - y) / 0.3))];
  const lampRow: V3[] = [back(0, 0.78), back(0.4, 0.78), back(0.66, 0.775), back(0.86, 0.77), tail[4]];
  const vents: V3[] = [back(0, 0.65), back(0.4, 0.65), back(0.66, 0.65), back(0.9, 0.66), tail[5]];
  const hem: V3[] = [back(0, 0.57), back(0.4, 0.55), back(0.66, 0.54), back(0.9, 0.5), tail[6]];
  c.shell(joined([[...tail.slice(0, 4), tail[4]], lampRow, vents, hem]), 'body');
  c.shell(joined([[hem[3], tail[6]], [back(0.87, 0.27), tail[7]]]), 'body');
  draw(off(tail.slice(0, 5), 0, 0.003, -0.003), 1);
  draw(off([hem[0], hem[1], hem[2], hem[3], back(0.87, 0.27), tail[7], rows[rows.length - 2][7]], 0, 0, -0.005), 1);
  const face2 = joined([[...tail.slice(0, 4), tail[4]], lampRow, vents, hem]);
  /** on the face of the tail, as seen from behind */
  const rear = (p: P2[], by = 0.006): V3[] => p.map(([x, y]): V3 => {
    let z = Infinity; // the hindmost, the other way round from touch()
    const back2: Mesh = { v: face2.v.map(([a, b, q]): V3 => [a, b, -q]), t: face2.t }, v = touch(back2, 2, x, y);
    if (v) z = -v[2];
    return [x, y, (z === Infinity ? back(x, y)[2] : z) + 0.005 - by];
  });
  const outline: V3[] = [[0.953, 0.868, -1.79], ...rear([[0.875, 0.9], [0.384, 0.875], [0.415, 0.845], [0.375, 0.775], [0.86, 0.8]])];
  draw(outline, 1, 'body', true);
  // two hooks in each lamp
  const hook = (x: number): V3[] => rear([[x - 0.02, 0.89], [x + 0.045, 0.845], [x - 0.005, 0.79], [x - 0.215, 0.782], [x - 0.195, 0.812], [x - 0.03, 0.818], [x - 0.002, 0.845], [x - 0.055, 0.888]], 0.01);
  const hooks = [hook(0.835), hook(0.605)];
  const vent = rear([[0.885, 0.7], [0.47, 0.66], [0.42, 0.6], [0.55, 0.575], [0.895, 0.585]]);
  draw(vent, 1, 'trim', true);
  draw(rear([[0.88, 0.64], [0.45, 0.625]]), 3, 'trim');
  draw(rear([[0, 0.812], [0.345, 0.805], [0.25, 0.6], [0, 0.6]]), 1); // the hollow of the plate
  draw(rear([[0, 0.905], [0.2, 0.902]]), 2, 'trim');
  const belly: V3[][] = [
    hem.slice(0, 4),
    [[0, 0.46, -2.3], [0.4, 0.45, -2.285], [0.56, 0.43, -2.26], [0.87, 0.4, -2.09]],
    [[0, 0.255, -2.31], [0.3, 0.255, -2.3], [0.56, 0.3, -2.24], [0.85, 0.29, -2.07]],
    [[0, 0.15, -1.9], [0.3, 0.15, -1.9], [0.56, 0.15, -1.9], [0.85, 0.18, -1.85]],
  ];
  c.shell(joined(belly), 'trim');
  draw(off([[0, 0.46, -2.3], [0.45, 0.45, -2.285], [0.56, 0.3, -2.245], [0.85, 0.29, -2.075]], 0, 0, -0.005), 1, 'trim');
  const box: V3[] = [[0, 0.42, -2.31], [0.2, 0.42, -2.31], [0.32, 0.345, -2.305], [0.22, 0.26, -2.31], [0, 0.26, -2.315]];
  draw(box, 2, 'trim');
  for (const x of [0.061, 0.183]) c.plate(circle(x, 0.345, -2.32, 0.05, 12), 1, 'chrome');

  // ---- rear wing: low between its two feet, then up and out to the tips
  const wing: { x: number; le: P2; te: P2 }[] = [
    { x: 0, le: [-1.93, 1.005], te: [-2.13, 1.02] }, { x: 0.3, le: [-1.93, 1.01], te: [-2.12, 1.025] },
    { x: 0.5, le: [-1.88, 1.085], te: [-2.1, 1.105] }, { x: 0.9, le: [-1.8, 1.115], te: [-2.05, 1.14] },
  ];
  c.foil(wing, 1, 'chrome'); // dark on the real car: the brighter grey keeps it in sight from afar
  c.plate([[0.9, 1.115, -1.8], [0.945, 1.15, -1.76], [0.92, 1.175, -2.06], [0.9, 1.14, -2.05], [0.93, 1.06, -1.95]], 1, 'trim');
  c.plate([[0.3, 1.01, -1.96], [0.3, 1.02, -2.1], [0.34, 0.955, -2.12], [0.34, 0.965, -1.98]], 1, 'trim');

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.15;
  const flat = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  flat([0, FLOOR, 2.1], [0.62, FLOOR, 1.9], [0.62, FLOOR, -1.9], [0, FLOOR, -1.9]);
  flat([0.62, FLOOR, 1.9], [0.62, 0.4, 1.9], [0.62, 0.62, 1.6], [0.62, 0.78, -1.8], [0.62, FLOOR, -1.8]);
  for (const w of WHEELS) {
    const a = [0, 40, 75, 105, 140, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
    for (let i = 1; i < a.length; i++) flat([0.95, a[i - 1][1], a[i - 1][0]], [0.95, a[i][1], a[i][0]], [0.62, a[i][1], a[i][0]], [0.62, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[5]]) flat([0.62, 0.2, e[0]], [0.93, 0.2, e[0]], [0.95, e[1], e[0]], [0.62, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'corvette-c8-z06',
    wheel: { rim: 0.78, spokes: 10, grooves: 0, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [([[0.55, 1.96], [0.74, 1.76], [0.85, 1.56], [0.88, 1.64], [0.79, 1.8], [0.6, 1.975]] as P2[]).map(([x, z]) => touch(body, 1, x, z)!)],
      tail: hooks,
      reverse: [rear([[0.76, 0.888], [0.64, 0.88], [0.63, 0.85], [0.75, 0.85]], 0.01)],
      beam: [0.66, 1.9],
    },
  };
}
