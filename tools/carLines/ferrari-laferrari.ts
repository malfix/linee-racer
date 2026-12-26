import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Ferrari LaFerrari, drawn by hand: no 3D model with a clear licence exists.
 * From the published size (4702 x 1992 x 1116 mm, wheelbase 2650, tyres 265/30
 * ZR19 and 345/30 ZR20) and from photographs: the cameras of six of them and
 * some fifty points of the car were solved together (the wheels give the
 * scale, the two halves of the car are the same), then the drawing was laid
 * over the photographs. Points seen in two or three of them agree within 1-3
 * cm, 5 where one was placed by eye. Left out: badges, number plate, inside,
 * wiper, side markers, the mesh of the grilles.
 *
 * The body is a grid like the one of the F40: across it nine points from the
 * middle of the car to the sill, along it the rows of BODY. The nose and the
 * tail are bent: a row there runs back (or forward) the more, the further out.
 * What is under the nose edge and under the tail edge are pieces of their own.
 *
 * x to the left, y from the ground, z forward, axles at ±1.325.
 */
const AXLE = 1.325;
const WHEELS = [{ z: AXLE, y: 0.321, r: 0.35, top: 0.348 }, { z: -AXLE, y: 0.357, r: 0.385, top: 0.38 }];

/** `z` in the middle, `bow` how much further back it is at the flank; middle, valley, foot of the crest, crest, shoulder, upper edge of the hollow, its bottom, the pod below it, the sill */
interface Place { z: number; bow: number; c: number; p: P2[]; on?: 'arch' }
const BODY: Place[] = [
  { z: 2.47, bow: 0.72, c: 0.375, p: [[0.28, 0.392], [0.58, 0.42], [0.76, 0.45], [0.925, 0.51], [0.936, 0.45], [0.94, 0.38], [0.935, 0.29], [0.907, 0.152]] },
  { z: 2.36, bow: 0.685, c: 0.435, p: [[0.28, 0.448], [0.58, 0.472], [0.77, 0.505], [0.935, 0.565], [0.943, 0.5], [0.945, 0.42], [0.942, 0.33], [0.907, 0.15]] },
  { z: 2.36, bow: 0.685, c: 0.435, p: [[0.28, 0.448], [0.58, 0.472], [0.77, 0.505], [0.935, 0.565], [0.943, 0.5], [0.945, 0.42], [0.945, 0.37], [0.945, 0.34]], on: 'arch' },
  { z: 2.12, bow: 0.55, c: 0.525, p: [[0.28, 0.54], [0.57, 0.565], [0.79, 0.65], [0.942, 0.635], [0.95, 0.6], [0.95, 0.58], [0.95, 0.57], [0.95, 0.56]], on: 'arch' },
  { z: 1.9, bow: 0.43, c: 0.575, p: [[0.28, 0.585], [0.57, 0.625], [0.815, 0.7], [0.945, 0.67], [0.953, 0.65], [0.953, 0.65], [0.953, 0.65], [0.953, 0.65]], on: 'arch' },
  { z: 1.6, bow: 0.24, c: 0.615, p: [[0.29, 0.622], [0.56, 0.652], [0.82, 0.73], [0.945, 0.695], [0.953, 0.67], [0.953, 0.67], [0.953, 0.67], [0.953, 0.67]], on: 'arch' },
  { z: 1.32, bow: 0.07, c: 0.65, p: [[0.3, 0.65], [0.57, 0.672], [0.82, 0.735], [0.94, 0.695], [0.95, 0.665], [0.95, 0.665], [0.95, 0.665], [0.95, 0.665]], on: 'arch' },
  { z: 1.1, bow: 0, c: 0.665, p: [[0.32, 0.665], [0.58, 0.685], [0.8, 0.73], [0.93, 0.685], [0.945, 0.63], [0.945, 0.6], [0.945, 0.6], [0.945, 0.6]], on: 'arch' },
  { z: 0.976, bow: 0, c: 0.68, p: [[0.33, 0.68], [0.6, 0.695], [0.77, 0.725], [0.92, 0.67], [0.935, 0.58], [0.938, 0.5], [0.938, 0.4], [0.938, 0.34]], on: 'arch' },
  { z: 0.976, bow: 0, c: 0.68, p: [[0.33, 0.68], [0.6, 0.695], [0.77, 0.725], [0.92, 0.67], [0.935, 0.58], [0.938, 0.545], [0.938, 0.5], [0.897, 0.13]] },
  { z: 0.8, bow: 0, c: 0.7, p: [[0.33, 0.7], [0.61, 0.72], [0.72, 0.72], [0.85, 0.68], [0.86, 0.62], [0.85, 0.55], [0.932, 0.5], [0.897, 0.13]] },
  { z: 0.58, bow: 0, c: 0.7, p: [[0.33, 0.7], [0.6, 0.74], [0.68, 0.755], [0.815, 0.695], [0.82, 0.63], [0.775, 0.47], [0.925, 0.355], [0.897, 0.13]] },
  { z: 0.3, bow: 0, c: 0.7, p: [[0.33, 0.7], [0.6, 0.77], [0.67, 0.795], [0.81, 0.69], [0.81, 0.64], [0.75, 0.46], [0.915, 0.315], [0.9, 0.132]] },
  { z: -0.16, bow: 0, c: 0.7, p: [[0.33, 0.7], [0.56, 0.84], [0.64, 0.86], [0.8, 0.7], [0.81, 0.61], [0.72, 0.5], [0.915, 0.36], [0.92, 0.135]] },
  { z: -0.45, bow: 0, c: 0.8, p: [[0.33, 0.85], [0.54, 0.89], [0.67, 0.87], [0.86, 0.72], [0.85, 0.49], [0.74, 0.45], [0.92, 0.395], [0.93, 0.136]] },
  { z: -0.69, bow: 0, c: 0.85, p: [[0.33, 0.87], [0.52, 0.895], [0.7, 0.895], [0.91, 0.76], [0.905, 0.43], [0.9, 0.42], [0.935, 0.41], [0.947, 0.138]] },
  { z: -0.942, bow: 0, c: 0.85, p: [[0.33, 0.87], [0.52, 0.885], [0.72, 0.918], [0.93, 0.81], [0.965, 0.65], [0.975, 0.52], [0.975, 0.44], [0.955, 0.14]] },
  { z: -0.942, bow: 0, c: 0.85, p: [[0.33, 0.87], [0.52, 0.885], [0.72, 0.918], [0.93, 0.81], [0.965, 0.65], [0.975, 0.52], [0.978, 0.44], [0.978, 0.4]], on: 'arch' },
  { z: -1.03, bow: 0, c: 0.85, p: [[0.3, 0.865], [0.51, 0.88], [0.72, 0.925], [0.93, 0.835], [0.975, 0.73], [0.985, 0.65], [0.985, 0.62], [0.985, 0.62]], on: 'arch' },
  { z: -1.16, bow: 0, c: 0.85, p: [[0.3, 0.862], [0.5, 0.875], [0.72, 0.928], [0.925, 0.845], [0.98, 0.76], [0.988, 0.72], [0.988, 0.71], [0.988, 0.7]], on: 'arch' },
  { z: -1.325, bow: 0, c: 0.85, p: [[0.27, 0.857], [0.5, 0.868], [0.725, 0.926], [0.92, 0.85], [0.98, 0.78], [0.988, 0.75], [0.988, 0.74], [0.988, 0.735]], on: 'arch' },
  { z: -1.5, bow: 0, c: 0.85, p: [[0.25, 0.85], [0.5, 0.858], [0.73, 0.912], [0.915, 0.838], [0.975, 0.75], [0.985, 0.72], [0.985, 0.7], [0.985, 0.69]], on: 'arch' },
  { z: -1.63, bow: 0, c: 0.845, p: [[0.25, 0.843], [0.52, 0.845], [0.735, 0.893], [0.91, 0.815], [0.97, 0.71], [0.98, 0.65], [0.98, 0.62], [0.98, 0.58]], on: 'arch' },
  { z: -1.845, bow: -0.137, c: 0.84, p: [[0.27, 0.834], [0.55, 0.825], [0.745, 0.873], [0.9, 0.79], [0.965, 0.66], [0.975, 0.52], [0.975, 0.44], [0.975, 0.37]], on: 'arch' },
  { z: -1.845, bow: -0.137, c: 0.84, p: [[0.27, 0.834], [0.55, 0.825], [0.745, 0.873], [0.9, 0.79], [0.965, 0.66], [0.975, 0.52], [0.975, 0.44], [0.955, 0.19]] },
  { z: -2.115, bow: -0.32, c: 0.826, p: [[0.3, 0.815], [0.62, 0.778], [0.76, 0.835], [0.87, 0.785], [0.94, 0.66], [0.955, 0.52], [0.955, 0.4], [0.94, 0.196]] },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const REACH = 0.95;
/** height of the opening round a wheel */
function arch(z: number): number {
  const w = WHEELS[z > 0 ? 0 : 1], t = Math.min(1, Math.abs((z - w.z) / w.r));
  return w.y + w.top * Math.sqrt(1 - t * t);
}
function row({ z, bow, c, p, on }: Place): V3[] {
  const out = [[0, c] as P2, ...p].map(([x, y], j): V3 => [x, y, z - bow * (j < 4 ? x / REACH : 1) ** 1.75]);
  if (on) { // the lower edge is on the opening, nothing of the flank is under it
    const low = arch(out[8][2]);
    for (const v of out.slice(4)) v[1] = Math.max(v[1], low);
    out[8][1] = low;
  }
  return out;
}

export function ferrariLaFerrari(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (its other two coordinates in order), laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
  };
  const out = (p: V3[], by = 0.004): V3[] => p.map(([x, y, z]): V3 => [x + by, y, z]);

  // ---- the body
  const rows = BODY.map(row), body = joined(rows);
  c.shell(body, 'body');
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  /** the point `j` of the rows between two places */
  const along = (j: number, from: number, to: number): V3[] => rows.filter((r) => r[j][2] <= from && r[j][2] >= to).map((r) => r[j]);

  for (const s of [0, 1]) { // arches, each closed down to the sill
    const a = rows.filter((r, i) => BODY[i].on && (s ? r[8][2] < 0 : r[8][2] > 0)).map((r) => r[8]);
    const down = rows.filter((r, i) => !BODY[i].on && [a[0], a[a.length - 1]].some((e) => Math.abs(e[2] - r[8][2]) < 1e-6)).map((r) => r[8]);
    draw(out([down[0], ...a, down[1]]), 1);
  }

  // ---- nose: its edge, the lip under it, the cheeks, the hollow with the pillar
  const edge = rows[0];
  const lipUnder: V3[] = [[0, 0.337, 2.42], [0.28, 0.342, 2.31], [0.587, 0.352, 2.117]];
  c.shell(joined([edge.slice(0, 3), lipUnder]), 'body');
  const cheek: V3[][] = [[edge[2], edge[3], edge[4]], [lipUnder[2], [0.77, 0.36, 1.985], edge[6]], [[0.63, 0.25, 2.045], [0.79, 0.27, 1.95], edge[7]], [[0.667, 0.14, 1.97], [0.79, 0.146, 1.87], edge[8]]];
  c.shell(joined(cheek), 'body');
  draw([edge[0], edge[1], edge[2], edge[3], edge[4]].map(([x, y, z]): V3 => [x, y, z + 0.004]), 1);
  draw([[0.052, 0.337, 2.424], ...lipUnder.slice(1), cheek[2][0], cheek[3][0]].map(([x, y, z]): V3 => [x, y, z + 0.004]), 1);
  const back: V3[] = [[0, 0.33, 2.25], [0.28, 0.33, 2.18], [0.6, 0.34, 2.0]], floor: V3[] = [[0, 0.15, 2.25], [0.28, 0.15, 2.18], [0.66, 0.14, 1.93]];
  c.shell(joined([lipUnder, back, floor]), 'trim');
  // the red blade across the bottom, and the dark splitter that goes on to the arches
  const blade: V3[] = [[0, 0.188, 2.465], [0.2, 0.185, 2.435], [0.4, 0.176, 2.33], [0.54, 0.168, 2.215], [0.607, 0.161, 2.147]];
  const under = blade.map(([x, y, z], i): V3 => [x, y - [0.045, 0.043, 0.035, 0.022, 0.004][i], z + 0.015 * (1 - i / 4)]);
  c.shell(joined([blade.map(([x, y, z], i): V3 => [x, y - 0.005, z - 0.14 * (1 - i / 5)]), blade, under]), 'body');
  draw(blade, 1);
  draw(under, 1);
  const split: V3[] = [[0.607, 0.135, 2.16], [0.75, 0.138, 2.02], [0.87, 0.146, 1.84], [0.93, 0.156, 1.665]];
  c.shell(joined([split, split.map(([x, y, z]): V3 => [x - 0.06, y - 0.005, z - 0.03]), [[0.6, 0.13, 1.9], [0.65, 0.13, 1.85], [0.75, 0.13, 1.75], [0.8, 0.13, 1.665]]]), 'trim');
  draw(split, 1, 'trim');
  draw([cheek[3][0], cheek[3][1], edge[8], rows[1][8]], 1);
  const pillar: V3[][] = [[[0, 0.345, 2.445], [0.052, 0.337, 2.424]], [[0, 0.28, 2.44], [0.024, 0.28, 2.41]], [[0, 0.188, 2.455], [0.022, 0.187, 2.43]]];
  c.shell(joined(pillar), 'body');
  draw(pillar.map((p) => p[1]), 1);
  // the vanes in the hollow
  draw([[0.41, 0.335, 2.16], [0.4, 0.17, 2.16]], 2, 'trim');
  draw([[0.48, 0.34, 2.12], [0.52, 0.165, 2.1]], 2, 'trim');

  // ---- bonnet: the V from the badge to the windscreen, the outlet across it, the shut line
  top([[0.045, 2.42], [0.15, 2.11], [0.3, 1.13]], 1);
  top([[0, 2.16], [0.128, 2.15], [0.15, 2.09], [0, 2.095]], 1);
  top([[0, 1.88], [0.18, 1.89]], 1);
  top([[0.45, 1.12], [0.5, 1.32], [0.51, 1.5], [0.3, 2.13], [0.16, 2.27], [0, 2.3]], 2);
  // headlamps: a wide foot by the nose, a thin finger up the wing
  const lamp: P2[] = [[0.612, 2.03], [0.612, 2.07], [0.755, 1.93], [0.8, 1.8], [0.858, 1.55], [0.83, 1.545], [0.77, 1.72], [0.715, 1.84]];
  top(lamp, 1, 'glass', true);

  // ---- flank: the hollow with the pod below, the intake, seams, door
  const pod = along(7, 0.99, -0.7);
  draw(out(pod), 1);
  draw(out([[0.938, 0.545, 0.976], [0.86, 0.62, 0.86], [0.812, 0.69, 0.55], [0.81, 0.7, 0.2], [0.806, 0.67, -0.02], ...along(5, -0.1, -0.7)]), 1);
  draw(out([rows[13][5], rows[13][6], rows[13][7]]), 1); // the front edge of the hole
  draw([[0.88, 0.6, 0.88], [0.862, 0.5, 0.835], [0.86, 0.37, 0.7]], 1, 'trim');
  flank([[-0.7, 0.42], [-0.942, 0.49]], 1);
  draw(out([rows[9][8], ...along(8, 0.9, -0.95).slice(0, 7)]), 1);
  flank([[-0.045, 0.135], [-0.05, 0.32]], 2);
  flank([[-0.17, 0.63], [-0.14, 0.72], [-0.215, 0.85]], 2);
  flank([[-1.612, 0.62], [-1.794, 0.66]], 1); // the bumper seam, from the arch to the lamp
  // the crest of the haunch, from the door to the lamp, and the dark channel beside the cabin
  draw([[0.79, 0.735, -0.3], [0.845, 0.8, -0.6], [0.86, 0.86, -0.942], [0.85, 0.885, -1.3], [0.83, 0.87, -1.6], [0.8, 0.838, -1.88]], 2);
  top([[0.73, -1], [0.61, -0.97], [0.45, -1.45], [0.35, -1.8], [0.5, -1.45], [0.64, -1.18]], 2, 'trim', true);

  // ---- cabin: a drop that ends in the tail
  const roof: V3[][] = [
    [[0, 1.062, 0.43], [0.3, 1.042, 0.42], [0.49, 0.975, 0.44]],
    [[0, 1.108, 0.12], [0.31, 1.088, 0.12], [0.525, 1.015, 0.12]],
    [[0, 1.116, -0.19], [0.31, 1.094, -0.19], [0.505, 1.013, -0.19]],
    [[0, 1.103, -0.59], [0.29, 1.076, -0.59], [0.415, 1, -0.59]],
    [[0, 1.075, -0.82], [0.27, 1.048, -0.82], [0.375, 0.975, -0.82]],
    [[0, 0.99, -1.2], [0.215, 0.965, -1.2], [0.285, 0.922, -1.2]],
    [[0, 0.915, -1.47], [0.165, 0.895, -1.47], [0.21, 0.872, -1.47]],
    [[0, 0.848, -1.77], [0.1, 0.843, -1.77], [0.125, 0.838, -1.77]],
  ];
  const cowl: V3[] = [[0, 0.692, 1.215], [0.17, 0.697, 1.19], [0.35, 0.708, 1.105], [0.52, 0.718, 0.97], [0.65, 0.727, 0.823]];
  const belt: V3[] = [cowl[4], [0.665, 0.775, 0.5], [0.655, 0.815, 0.12], [0.61, 0.87, -0.2], [0.56, 0.905, -0.59], [0.52, 0.9, -0.82], [0.44, 0.868, -1.2], [0.36, 0.855, -1.47], [0.25, 0.842, -1.77]];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  const bow: V3[] = [[0, 0.905, 0.84], [0.16, 0.904, 0.825], [0.315, 0.9, 0.78], [0.46, 0.885, 0.72], [0.575, 0.86, 0.66]];
  const brow: V3[] = [roof[0][0], [0.155, 1.056, 0.427], roof[0][1], [0.41, 1.012, 0.425], roof[0][2]];
  c.shell(joined([cowl, bow, brow]), 'glass');
  const eave = [cowl[4], ...roof.map((r) => r[2])];
  c.shell(joined([belt, [between(cowl[4], belt[1], 0.5), ...eave.slice(1)]]), 'body');
  draw([...cowl, bow[4], ...[...brow].reverse()], 1, 'glass');
  draw(eave.slice(1, 4), 1);
  // the window, on the slope between belt (k = 0) and eave (k = 1)
  const slope = (i: number, k: number): V3 => { const p = between(belt[i], eave[i], k); return [p[0] + 0.004, p[1] + 0.002, p[2]]; };
  draw([between(belt[0], belt[1], 0.25), between(bow[4], [0.665, 0.8, 0.5], 0.3), slope(1, 0.9), slope(2, 0.9), slope(3, 0.92), slope(3, 0.08), slope(2, 0.06), slope(1, 0.04)], 1, 'glass', true);
  const lid = (p: P2[], rank: Rank, tone: Tone = 'glass', closed = false): void => lay(cabin, 1, p, rank, tone, closed);
  // the doors take a piece of the roof with them
  lid([[0.47, 0.4], [0.24, 0.3], [0.21, 0.1], [0.22, -0.2], [0.3, -0.33], [0.485, -0.25]], 1, 'body');
  // the glass over the engine, its louvres, and the dark edge outside them
  draw(eave.slice(3).map(([x, y, z]): V3 => [x, y + 0.004, z]), 1);
  lid([[0, -0.74], [0.27, -0.76], [0.285, -0.82], [0.13, -1.68], [0, -1.73]], 1);
  lid([[0.335, -0.84], [0.205, -1.44]], 2);

  // ---- mirrors on their stalks
  const glass: V3[] = [[0.885, 0.893, 0.7], [1.04, 0.898, 0.655], [1.035, 0.95, 0.655], [0.915, 0.972, 0.69]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.97, 0.45), mix(y, 0.92, 0.4), 0.79]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw(cup, 2, 'body', true);
  draw([[0.66, 0.762, 0.68], [0.93, 0.888, 0.7]], 1, 'trim');

  // ---- tail: the edge, the band under it, the dark panel, the corners with the lamps
  const tail = rows[rows.length - 1];
  const band: V3[] = [[0, 0.742, -2.08], [0.3, 0.732, -2.045], [0.642, 0.69, -1.953]];
  const mesh: V3[] = [[0, 0.56, -2.095], [0.3, 0.56, -2.07], [0.702, 0.559, -1.974]];
  const belly: V3[] = [[0, 0.47, -2.13], [0.4, 0.465, -2.105], [0.781, 0.43, -1.968]];
  const low: V3[] = [[0, 0.41, -2.125], [0.5, 0.435, -2.105], [0.6, 0.42, -2.06]];
  c.shell(joined([tail.slice(0, 3), band]), 'body');
  c.shell(joined([band, mesh, belly, low]), 'trim');
  const corner: V3[] = [[0.642, 0.76, -1.95], [0.642, 0.69, -1.953], [0.665, 0.63, -1.965], [0.702, 0.559, -1.974], [0.781, 0.43, -1.968], [0.805, 0.24, -1.925]];
  c.shell(joined([tail.slice(3), corner]), 'body');
  draw([...tail.slice(0, 3), corner[0]].map(([x, y, z]): V3 => [x, y + 0.003, z - 0.003]), 1);
  draw(band.map(([x, y, z]): V3 => [x, y, z - 0.004]), 1);
  draw(mesh.map(([x, y, z]): V3 => [x, y, z - 0.004]), 1, 'trim');
  draw([...corner.slice(1), [0.62, 0.218, -2]].map(([x, y, z]): V3 => [x, y, z - 0.004]), 1);
  draw([rows[rows.length - 2][8], tail[8], corner[5]], 1);
  const ring = (r: number, by: number): V3[] => circle(0.758, 0.724, 0, r, 14).map(([x, y]): V3 => [x, y, -1.955 + (x - 0.66) * 0.42 - by]);
  c.plate(ring(0.1, 0.008), 1, 'body');
  draw(ring(0.045, 0.012), 2, 'body', true);
  draw([[0.944, 0.66, -1.797], [0.842, 0.665, -1.868]], 1); // the bumper seam, round the corner
  // the red pillar in the middle, down to the rain light
  const post: V3[][] = [[[0, 0.75, -2.1], [0.066, 0.735, -2.09]], [[0, 0.55, -2.195], [0.056, 0.55, -2.17]], [[0, 0.44, -2.17], [0.042, 0.44, -2.15]], [[0, 0.235, -2.19], [0.042, 0.235, -2.17]]];
  c.shell(joined(post), 'body');
  draw([...post.map((p) => p[1]), post[3][0]], 1);
  // exhausts, the two channels of the diffuser with their fences
  c.plate([[0.7, 0.42, -1.97], [0.8, 0.4, -1.95], [0.805, 0.24, -1.93], [0.6, 0.22, -1.99], [0.57, 0.42, -2.02]], 2, 'trim', false);
  for (const [x, z] of [[0.747, -2], [0.638, -2.026]]) {
    const p = circle(x, 0.342, z, 0.052, 10);
    c.plate(p, 1, 'chrome');
  }
  const fence: V3[] = [[0.602, 0.219, -2.03], [0.53, 0.42, -2.11], [0.5, 0.439, -2.118], [0.235, 0.412, -2.128], [0.205, 0.39, -2.125], [0.177, 0.165, -2.06]];
  draw(fence, 1, 'trim');
  c.shell(joined([[[0.6, 0.23, -2.02], [0.5, 0.434, -2.1], [0.22, 0.408, -2.115], [0, 0.41, -2.12]], [[0.6, 0.15, -1.6], [0.5, 0.15, -1.6], [0.22, 0.15, -1.6], [0, 0.15, -1.6]]]), 'trim');
  draw([[0.555, 0.275, -2.04], [0.2, 0.262, -2.06]], 2, 'trim');

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.14;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2.2], [0.6, FLOOR, 1.95], [0.6, FLOOR, -1.7], [0, FLOOR, -1.7]);
  face([0.6, FLOOR, 1.95], [0.6, 0.4, 1.95], [0.6, 0.62, 1.6], [0.6, 0.7, -1.75], [0.6, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = [0, 40, 75, 105, 140, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
    for (let i = 1; i < a.length; i++) face([0.93, a[i - 1][1], a[i - 1][0]], [0.93, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[5]]) face([0.6, 0.18, e[0]], [0.91, 0.18, e[0]], [0.93, e[1], e[0]], [0.6, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'ferrari-laferrari',
    wheel: { rim: 0.74, spokes: 5, grooves: 0, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [([[0.625, 2.035], [0.755, 1.92], [0.79, 1.82], [0.73, 1.84]] as P2[]).map(([x, z]) => touch(body, 1, x, z)!)],
      tail: [ring(0.072, 0.012)],
      reverse: [circle(0.758, 0.724, 0, 0.03, 8).map(([x, y]): V3 => [x, y, -1.965 + (x - 0.66) * 0.42])],
      beam: [0.7, 1.95],
    },
  };
}
