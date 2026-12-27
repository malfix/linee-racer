import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Nissan GT-R (R35), the first one of December 2007, drawn by hand: no 3D
 * model with a clear origin exists. Published size (4655 x 1895 x 1370 mm,
 * wheelbase 2780, tyres 255/40 and 285/35 ZR20); the places of the parts come
 * from seven photographs of standing cars solved together, some forty points,
 * the wheels, the length and the height giving the scale: the same part agrees
 * within 1-3 cm, up to 5 at the front bumper. Left out: badges, number plate,
 * inside, wipers, the mesh of the grilles, the fuel flap (on the right only).
 *
 * The body is a grid like the one of the Agera RS: nine points across, from
 * the middle to the sill, and the rows of BODY along it. Nose and tail are
 * faces of their own, with a bend seen from above that a table gives.
 *
 * x to the left, y from the ground, z forward, axles at ±1.39.
 */
const WHEELS = [{ z: 1.377, y: 0.34, r: 0.401, top: 0.395 }, { z: -1.383, y: 0.34, r: 0.38, top: 0.392 }];

/** `z` in the middle, `bow` how much further back (forward, at the tail) it is at the flank; height in the middle; bonnet, its edge, crest of the wing, shoulder, four points down the flank */
interface Place { z: number; bow: number; c: number; p: P2[]; on?: 'arch' }
const BODY: Place[] = [
  { z: 2.255, bow: 0.46, c: 0.62, p: [[0.36, 0.62], [0.46, 0.62], [0.6, 0.615], [0.75, 0.605], [0.84, 0.56], [0.87, 0.46], [0.88, 0.35], [0.87, 0.25]] },
  { z: 2.13, bow: 0.352, c: 0.768, p: [[0.34, 0.765], [0.5, 0.755], [0.64, 0.735], [0.77, 0.7], [0.845, 0.64], [0.875, 0.52], [0.885, 0.34], [0.875, 0.255]] },
  { z: 2.13, bow: 0.352, c: 0.768, p: [[0.34, 0.765], [0.5, 0.755], [0.64, 0.735], [0.77, 0.7], [0.845, 0.64], [0.875, 0.52], [0.885, 0.34], [0.885, 0.34]], on: 'arch' },
  { z: 1.95, bow: 0.25, c: 0.848, p: [[0.34, 0.845], [0.54, 0.83], [0.7, 0.808], [0.815, 0.762], [0.88, 0.69], [0.91, 0.62], [0.912, 0.6], [0.912, 0.58]], on: 'arch' },
  { z: 1.74, bow: 0.13, c: 0.898, p: [[0.34, 0.895], [0.57, 0.875], [0.74, 0.857], [0.85, 0.805], [0.91, 0.74], [0.935, 0.7], [0.937, 0.69], [0.937, 0.68]], on: 'arch' },
  { z: 1.4, bow: 0.02, c: 0.937, p: [[0.36, 0.934], [0.61, 0.908], [0.78, 0.893], [0.88, 0.845], [0.93, 0.78], [0.945, 0.75], [0.945, 0.745], [0.945, 0.74]], on: 'arch' },
  { z: 1.15, bow: 0, c: 0.96, p: [[0.38, 0.957], [0.65, 0.928], [0.8, 0.915], [0.885, 0.87], [0.93, 0.79], [0.945, 0.7], [0.945, 0.68], [0.945, 0.66]], on: 'arch' },
  { z: 0.975, bow: 0, c: 0.97, p: [[0.4, 0.967], [0.68, 0.938], [0.81, 0.926], [0.885, 0.88], [0.925, 0.78], [0.938, 0.6], [0.93, 0.34], [0.93, 0.34]], on: 'arch' },
  { z: 0.975, bow: 0, c: 0.97, p: [[0.4, 0.967], [0.68, 0.938], [0.81, 0.926], [0.885, 0.88], [0.925, 0.78], [0.938, 0.6], [0.93, 0.34], [0.925, 0.148]] },
  { z: 0.62, bow: 0, c: 0.985, p: [[0.42, 0.98], [0.72, 0.95], [0.84, 0.945], [0.882, 0.89], [0.905, 0.75], [0.905, 0.52], [0.925, 0.32], [0.93, 0.146]] },
  { z: 0, bow: 0, c: 0.98, p: [[0.42, 0.975], [0.73, 0.955], [0.855, 0.962], [0.888, 0.9], [0.91, 0.75], [0.91, 0.52], [0.93, 0.32], [0.935, 0.145]] },
  { z: -0.6, bow: 0, c: 1, p: [[0.42, 0.995], [0.72, 0.985], [0.865, 0.99], [0.9, 0.92], [0.925, 0.77], [0.925, 0.55], [0.932, 0.34], [0.935, 0.145]] },
  { z: -1.002, bow: 0, c: 1.01, p: [[0.42, 1.005], [0.68, 0.998], [0.83, 0.99], [0.892, 0.935], [0.938, 0.8], [0.9475, 0.62], [0.9475, 0.34], [0.94, 0.145]] },
  { z: -1.002, bow: 0, c: 1.01, p: [[0.42, 1.005], [0.68, 0.998], [0.83, 0.99], [0.892, 0.935], [0.938, 0.8], [0.9475, 0.62], [0.9475, 0.34], [0.9475, 0.34]], on: 'arch' },
  { z: -1.17, bow: 0, c: 1.01, p: [[0.4, 1.005], [0.65, 1], [0.81, 0.988], [0.888, 0.93], [0.938, 0.82], [0.9475, 0.71], [0.9475, 0.69], [0.9475, 0.67]], on: 'arch' },
  { z: -1.39, bow: 0, c: 1.01, p: [[0.38, 1.006], [0.62, 1], [0.785, 0.98], [0.88, 0.92], [0.932, 0.82], [0.9475, 0.75], [0.9475, 0.745], [0.9475, 0.74]], on: 'arch' },
  { z: -1.6, bow: 0, c: 1.012, p: [[0.35, 1.01], [0.58, 1], [0.755, 0.972], [0.865, 0.91], [0.922, 0.81], [0.94, 0.72], [0.94, 0.69], [0.94, 0.67]], on: 'arch' },
  { z: -1.764, bow: 0, c: 1.005, p: [[0.32, 1.003], [0.55, 0.995], [0.735, 0.963], [0.845, 0.905], [0.905, 0.8], [0.922, 0.6], [0.905, 0.34], [0.905, 0.34]], on: 'arch' },
  { z: -1.764, bow: 0, c: 1.005, p: [[0.32, 1.003], [0.55, 0.995], [0.735, 0.963], [0.845, 0.905], [0.905, 0.8], [0.922, 0.6], [0.905, 0.34], [0.905, 0.34]] },
  { z: -1.89, bow: 0, c: 1, p: [[0.32, 0.997], [0.55, 0.986], [0.715, 0.952], [0.81, 0.9], [0.848, 0.79], [0.858, 0.62], [0.84, 0.44], [0.83, 0.35]] },
];
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const midway = (a: Place, b: Place, t: number): Place => ({ ...a, z: mix(a.z, b.z, t), bow: mix(a.bow, b.bow, t), c: mix(a.c, b.c, t), p: a.p.map(([x, y], j): P2 => [mix(x, b.p[j][0], t), mix(y, b.p[j][1], t)]) });
/** a value read between the points of a short table */
function table(t: P2[], y: number): number {
  let i = 1;
  while (i < t.length - 1 && y > t[i][0]) i++;
  const [a, b] = [t[i - 1], t[i]];
  return mix(a[1], b[1], Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))));
}
/** nose and tail from above: how far from the foremost (rearmost) line the body is at this distance from the middle */
const NOSE: P2[] = [[0, 0], [0.36, 0.01], [0.46, 0.028], [0.56, 0.075], [0.66, 0.135], [0.75, 0.21], [0.84, 0.36], [0.88, 0.46]];
const TAIL: P2[] = [[0, 0], [0.15, 0.012], [0.3, 0.055], [0.43, 0.105], [0.63, 0.19], [0.8, 0.29], [0.88, 0.4]];
const noseZ = (x: number, y: number): number => table([[0.14, 2.335], [0.25, 2.318], [0.35, 2.31], [0.45, 2.315], [0.55, 2.3], [0.62, 2.255], [0.69, 2.19], [0.77, 2.12]], y) - table(NOSE, x);
const tailZ = (x: number, y: number): number => table([[0.26, -2.23], [0.36, -2.295], [0.5, -2.295], [0.62, -2.275], [0.74, -2.235], [0.864, -2.17], [0.98, -2.11]], y) + table(TAIL, x);
/** height of the opening round a wheel */
function arch(z: number): number {
  const w = WHEELS[z > 0 ? 0 : 1], t = Math.min(1, Math.abs((z - w.z) / w.r));
  return w.y + w.top * Math.sqrt(1 - t * t);
}
function row({ z, bow, c, p, on }: Place): V3[] {
  const out = [[0, c] as P2, ...p].map(([x, y]): V3 => [x, y, z - (bow * table(NOSE, x)) / 0.46]);
  if (on) { // the lower edge is on the opening, nothing of the flank is under it
    const low = arch(out[8][2]);
    for (const v of out.slice(4)) v[1] = Math.max(v[1], low);
    out[8][1] = low;
  }
  return out;
}

export function nissanGtrR35(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (its other two coordinates in order), laid on surfaces */
  const laid = (m: Mesh[], axis: 0 | 1 | 2, p: P2[], closed = false): V3[] => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.07)) : 1;
      for (let k = 1; k <= n; k++) {
        const hit = m.map((s) => touch(s, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n))).filter((v) => v !== null);
        if (hit.length) out.push(hit.reduce((u, v) => (v[axis] > u[axis] ? v : u)));
      }
    });
    return out;
  };
  const out = (p: V3[], by = 0.005): V3[] => p.map(([x, y, z]): V3 => [x + by, y, z]);
  /** points between the given ones, so that a line follows the bend of nose and tail */
  const dense = (p: P2[]): P2[] => p.flatMap((b, i): P2[] => {
    if (!i) return [b];
    const a = p[i - 1], n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / 0.1));
    return Array.from({ length: n }, (_, k): P2 => [mix(a[0], b[0], (k + 1) / n), mix(a[1], b[1], (k + 1) / n)]);
  });
  const onNose = (p: P2[], by = 0.008): V3[] => dense(p).map(([x, y]): V3 => [x, y, noseZ(x, y) + by]);
  const onTail = (p: P2[], by = 0.008): V3[] => dense(p).map(([x, y]): V3 => [x, y, tailZ(x, y) - by]);

  // ---- the body
  // rows between the rows make the arches round: near their feet, where they are steep, close to the foot
  const PLACES = BODY.flatMap((b, i) => (b.on && BODY[i + 1]?.on ? [b, midway(b, BODY[i + 1], !BODY[i - 1].on ? 0.25 : !BODY[i + 2].on ? 0.75 : 0.5)] : [b]));
  const rows = PLACES.map(row);
  // the corner of the tail: the end of the deck, and the crease down from it to the bumper
  const end: V3[] = ([[0, 0.98], [0.32, 0.977], [0.55, 0.962], [0.68, 0.934], [0.752, 0.895], [0.76, 0.78], [0.758, 0.62], [0.75, 0.45], [0.738, 0.36]] as P2[]).map(([x, y]): V3 => [x, y, tailZ(x, y)]);
  const body = joined([...rows, end]);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body], 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  const arches = [0, 1].map((s) => rows.filter((r, i) => PLACES[i].on && (s ? r[8][2] < 0 : r[8][2] > 0)).map((r) => r[8]));
  const at = (z: number): V3 => rows.find((r, i) => !PLACES[i].on && Math.abs(r[8][2] - z) < 0.02)![8];
  draw(out([at(1.778), ...arches[0], at(0.975)]), 1);
  draw(out([at(-1.002), ...arches[1]]), 1);

  // ---- nose: one face down to the splitter
  const front = rows[0], XS = [0, 0.36, 0.46, 0.6, 0.75];
  const level = (y: number, corner: V3): V3[] => [...XS.map((x): V3 => [x, y, noseZ(x, y)]), corner];
  const LOW = 0.225;
  c.shell(joined([level(LOW, front[8]), level(0.34, front[7]), level(0.45, front[6]), level(0.55, between(front[5], front[6], 0.5)), front.slice(0, 6)]), 'body'); // upwards, or it faces back
  // the dark frame of the grille and the mouth, one shape
  draw(onNose([[0, 0.69], [0.3, 0.687], [0.365, 0.672], [0.43, 0.605], [0.458, 0.54], [0.466, 0.42], [0.462, 0.305], [0.3, 0.282], [0, 0.27]], 0.014), 1);
  draw(onNose([[0, 0.552], [0.25, 0.556], [0.31, 0.578], [0.352, 0.65]], 0.014), 1, 'chrome');
  draw(onNose([[0, 0.445], [0.3, 0.45], [0.464, 0.465]], 0.014), 1, 'trim');
  draw(onNose([[0.31, 0.45], [0.345, 0.32], [0.46, 0.305]], 0.014), 2, 'trim');
  draw(onNose([[0.58, 0.345], [0.67, 0.385], [0.84, 0.4]]), 2);
  // splitter
  const split = (y0: number, y1: number, by: number): V3[] => [...[0, 0.3, 0.46, 0.6, 0.75, 0.84, 0.875].map((x, i): V3 => [x, mix(y0, y1, i / 6), noseZ(x, 0.2) + by]), [0.884, y1, 1.785]];
  const [lip, chin] = [split(LOW - 0.01, 0.255, 0.012), split(0.166, 0.146, 0.01)];
  c.shell(joined([chin.map(([x, y, z]): V3 => [x * 0.95, y, z - (x < 0.88 ? 0.25 : 0)]), chin, lip]), 'trim');
  draw(lip.map(([x, y, z]): V3 => [x + 0.002, y, z + 0.004]), 1);
  draw([...chin, lip[7]], 1, 'trim');

  // ---- cabin: a flat-topped roof, a windscreen, the rear glass that runs down to the deck
  const roof: V3[][] = [
    [[0, 1.325, 0.1], [0.34, 1.316, 0.06], [0.49, 1.294, 0], [0.6, 1.272, -0.04]],
    [[0, 1.37, -0.24], [0.36, 1.359, -0.25], [0.53, 1.318, -0.29], [0.68, 1.277, -0.33]],
    [[0, 1.35, -0.6], [0.35, 1.334, -0.61], [0.51, 1.292, -0.64], [0.712, 1.243, -0.645]],
    [[0, 1.285, -0.95], [0.34, 1.267, -0.95], [0.52, 1.222, -0.96], [0.72, 1.158, -0.975]],
    [[0, 1.21, -1.23], [0.32, 1.19, -1.23], [0.535, 1.13, -1.24], [0.71, 1.07, -1.24]],
    [[0, 1.115, -1.53], [0.32, 1.095, -1.52], [0.545, 1.034, -1.52], [0.67, 1.012, -1.5]],
    [[0, 1.025, -1.76], [0.3, 1.02, -1.73], [0.5, 1.004, -1.68], [0.62, 0.992, -1.66]],
  ];
  const belt: V3[] = [[0.79, 0.962, 0.34], [0.853, 0.975, -0.33], [0.865, 0.999, -0.605], [0.83, 1.008, -0.98], [0.79, 1.003, -1.24], [0.72, 0.997, -1.5], [0.64, 0.988, -1.66]];
  const cabin = joined(roof.map((r, i) => [...r, belt[i]]));
  c.shell(cabin, 'body');
  const cowl: V3[] = [[0, 0.99, 0.84], [0.3, 0.982, 0.815], [0.55, 0.968, 0.755], [0.735, 0.957, 0.67]];
  c.shell(joined([cowl, roof[0]]), 'glass');
  c.shell({ v: [cowl[3], roof[0][3], belt[0]], t: [[0, 2, 1]] }, 'body');
  const lift = (p: V3[], by = 0.006): V3[] => p.map(([x, y, z]): V3 => [x + by * 0.6, y + by, z]);
  draw([...lift(cowl), ...lift([...roof[0]].reverse())], 1, 'glass');
  // the edge of the roof, that goes on down beside the rear glass to the deck
  draw(lift(roof.slice(0, 7).map((r) => r[3]), 0.007), 1);
  const side = [cabin, { v: [cowl[3], roof[0][3], belt[0]], t: [[0, 2, 1]] } as Mesh];
  const pane = (p: P2[], rank: Rank, closed = false): void => draw(laid(side, 0, p.map(([z, y]): P2 => [y, z]), closed), rank, 'glass');
  pane([[0.56, 0.972], [0.33, 1.09], [0.03, 1.238], [-0.05, 1.262], [-0.33, 1.256], [-0.64, 1.222], [-0.82, 1.186], [-0.96, 1.148], [-1.035, 1.085], [-1.09, 1.022], [-1.06, 1.012], [-0.61, 1.004], [-0.33, 0.985], [0.33, 0.972]], 1, true);
  pane([[-0.605, 1.005], [-0.645, 1.222]], 1);
  const lid = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body, cabin], 1, p, closed), rank, tone);
  lid([[0, -0.7], [0.3, -0.69], [0.49, -0.655], [0.515, -0.75], [0.53, -1.2], [0.54, -1.5], [0.42, -1.6], [0.2, -1.665], [0, -1.68]], 1, 'glass');

  // ---- bonnet, lamps
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body], 1, p, closed), rank, tone);
  top([[0, 2.155], [0.36, 2.14], [0.46, 2.115], [0.525, 2.1], [0.6, 1.95], [0.67, 1.72], [0.7, 1.4], [0.715, 1], [0.735, 0.69]], 1);
  top([[0.435, 1.53], [0.315, 1.5], [0.36, 1.64]], 1, 'trim', true);
  const lampIn = laid([body], 1, [[0.795, 1.53], [0.75, 1.68], [0.68, 1.86], [0.6, 2.02], [0.54, 2.13]]);
  const lamp: V3[] = [...lampIn, [0.545, 0.665, 2.205], ...laid([body], 1, [[0.6, 2.13], [0.68, 2.08], [0.755, 2.0], [0.79, 1.85], [0.81, 1.7], [0.795, 1.53]])].map(([x, y, z]): V3 => [x, y + 0.005, z]);
  draw(lamp, 1, 'glass');

  // ---- flank: the vent behind the wheel with its blade, door, sill, side markers
  flank([[0.975, 0.262], [0.6, 0.235], [-0.42, 0.25], [-1.002, 0.26]], 1);
  draw(out([at(0.975), [0.935, 0.145, 0], at(-1.002)], 0.006), 1);
  flank([[0.592, 0.35], [0.892, 0.776], [0.652, 0.782], [0.652, 0.745], [0.845, 0.737]], 1);
  flank([[0.85, 0.735], [0.61, 0.4]], 2, 'trim');
  flank([[0.552, 0.94], [0.62, 0.887], [0.65, 0.81], [0.65, 0.7], [0.633, 0.55], [0.605, 0.41], [0.608, 0.34], [0.587, 0.24]], 1);
  flank([[-0.61, 0.985], [-0.667, 0.942], [-0.688, 0.9], [-0.677, 0.834], [-0.625, 0.695], [-0.551, 0.539], [-0.476, 0.383], [-0.411, 0.25]], 1);
  flank([[0.59, 0.335], [0.5, 0.315], [-0.44, 0.325], [-0.75, 0.345]], 2);
  flank([[-0.46, 0.885], [-0.67, 0.892], [-0.67, 0.852], [-0.46, 0.845]], 2, 'body', true);

  // ---- mirrors
  const glass: V3[] = [[0.89, 0.965, 0.2], [0.9, 1.07, 0.2], [0.97, 1.082, 0.21], [1.02, 1.055, 0.215], [1.02, 0.985, 0.21], [0.98, 0.957, 0.2]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.95, 0.35), mix(y, 1.01, 0.35), 0.37]);
  c.shell(joined([[...cup, cup[0]], [...glass, glass[0]]]), 'body');
  c.plate(glass, 1, 'body');
  c.shell({ v: cup, t: [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 5, 4]] }, 'body');
  draw([[0.93, 0.965, 0.33], [0.875, 0.885, 0.36], [0.89, 0.88, 0.27], [0.95, 0.962, 0.24]], 2);

  // ---- tail: the face, two round lamps a side, lid, recess of the number plate, exhausts by twos
  const ts = [0, 0.3, 0.5, 0.64];
  const line = (y: number, corner: V3): V3[] => [...ts.map((x): V3 => [x, y, tailZ(x, y)]), corner];
  c.shell(joined([end.slice(0, 5), line(0.85, between(end[4], end[5], 0.5)), line(0.74, end[5]), line(0.6, end[6]), line(0.47, end[7]), line(0.36, end[8])]), 'body');
  draw(end.slice(0, 5).map(([x, y, z]): V3 => [x, y + 0.005, z - 0.004]), 1);
  draw(end.slice(4).map(([x, y, z]): V3 => [x + 0.004, y, z - 0.006]), 1);
  const ring = (x: number, y: number, r: number, by = 0.012, n = 14): V3[] => { const m = tailZ(x, y); return circle(x, y, 0, r, n).map(([u, v]): V3 => [u, v, Math.min(m, tailZ(u, v)) - by]); };
  const [L, S] = [[0.631, 0.842, 0.094], [0.434, 0.818, 0.077]];
  draw(ring(L[0], L[1], L[2]), 1, 'body', true);
  draw(ring(S[0], S[1], S[2]), 1, 'body', true);
  draw(onTail([[0, 0.862], [0.2, 0.862], [0.355, 0.856]]), 1);
  draw(onTail([[0.505, 0.96], [0.475, 0.887]]), 1);
  draw(onTail([[0, 0.695], [0.3, 0.692], [0.27, 0.508], [0, 0.505]]), 1);
  // the reflector on the flank, and the shut line of the bumper from it to the wheel
  flank([[-1.9, 0.893], [-1.955, 0.726]], 2);
  // the lower edge of the paint, over the exhausts, and the dark panel under it
  draw([...onTail([[0, 0.425], [0.39, 0.42], [0.67, 0.41], [0.73, 0.362]]), [0.836, 0.356, -1.893], [0.91, 0.35, -1.764]], 1);
  draw(onTail([[0.39, 0.42], [0.43, 0.57], [0.7, 0.555], [0.73, 0.362]]), 2);
  const under: P2[] = [[0, 0.3], [0.4, 0.3], [0.47, 0.262], [0.74, 0.258]];
  c.shell(joined([[...onTail([[0, 0.42], [0.39, 0.42], [0.5, 0.415], [0.74, 0.36]], -0.004).filter((v) => [0, 0.39, 0.5, 0.74].some((x) => Math.abs(v[0] - x) < 1e-6)), [0.905, 0.345, -1.764]], [...under.map(([x, y]): V3 => [x, y, tailZ(x, 0.32) + 0.02]), [0.895, 0.18, -1.764]]]), 'trim');
  draw([...under.map(([x, y]): V3 => [x, y, tailZ(x, 0.32) + 0.012]), [0.9, 0.18, -1.764], [0.91, 0.35, -1.764]], 1, 'trim');
  for (const [x, y] of [[0.642, 0.345], [0.518, 0.342]]) {
    const z = tailZ(x, 0.36) - 0.02;
    c.plate(circle(x, y, z, 0.054, 10), 1, 'chrome');
  }

  // ---- the wing: a flat blade on two feet that reach forward, and a stem in the middle
  c.foil([[0, 1.076], [0.555, 1.07]].map(([x, y]) => ({ x, le: [-1.85, y] as P2, te: [-2.025, y + 0.006] as P2, thick: 0.022 })), 1, 'body');
  const foot: V3[] = [[0.555, 1.076, -2.025], [0.635, 1, -2], [0.675, 1.008, -1.76], [0.555, 1.072, -1.85]];
  c.plate(foot, 1, 'body');
  c.plate([[0.635, 1, -2], [0.36, 0.985, -2.03], [0.38, 0.985, -1.96], [0.655, 1, -1.86]], 1, 'body');
  draw([[0.018, 1.064, -1.99], [0.02, 1.01, -1.99], [0.04, 0.992, -1.99]], 2);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.15, IN = 0.58;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2.1], [IN, FLOOR, 2], [IN, FLOOR, -1.9], [0, FLOOR, -1.9]);
  face([IN, FLOOR, 2], [IN, 0.5, 2], [IN, 0.76, 1.7], [IN, 0.76, -1.8], [IN, FLOOR, -1.8]);
  for (const w of WHEELS) {
    const a = [0, 40, 75, 105, 140, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
    for (let i = 1; i < a.length; i++) face([0.88, a[i - 1][1], a[i - 1][0]], [0.88, a[i][1], a[i][0]], [IN, a[i][1], a[i][0]], [IN, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[5]]) face([IN, 0.16, e[0]], [0.88, 0.16, e[0]], [0.88, e[1], e[0]], [IN, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'nissan-gt-r-r35',
    wheel: { rim: 0.76, spokes: 7, grooves: 0, star: true, blades: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [laid([body], 1, [[0.6, 2.06], [0.7, 1.98], [0.75, 1.85], [0.77, 1.7], [0.7, 1.86]])],
      tail: [ring(L[0], L[1], 0.072, 0.016, 10), ring(S[0], S[1], 0.058, 0.016, 10)],
      reverse: [ring(S[0], S[1], 0.026, 0.02, 6)],
      beam: [0.66, 2.05],
    },
  };
}
