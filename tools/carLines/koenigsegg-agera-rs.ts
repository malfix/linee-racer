import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { joined, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Koenigsegg Agera RS, drawn by hand: no 3D model with a clear origin and
 * licence exists. From the published size (4293 x 2050 x 1120 mm, wheelbase
 * 2662, tyres 265/35 ZR19 and 345/30 ZR20) and from photographs: the cameras
 * of seven of them and some forty points of the car were solved together (the
 * wheels give the scale, the two halves of the car are the same). Most points
 * agree within 1-3 cm. That puts the nose 0.88 m ahead of the front axle and
 * the tail 0.75 m behind the rear one. Left out: badges, number plate, inside,
 * wiper, stripes, the scoop some cars carry on the roof, the mesh of the grilles.
 *
 * The body is a grid like the one of the LaFerrari: across it nine points from
 * the middle of the car to the sill, along it the rows of BODY; nose and tail
 * are bent, a row runs back (or forward) the more, the further out. The faces
 * of the nose and of the tail are pieces of their own.
 *
 * x to the left, y from the ground, z forward, axles at ±1.331.
 */
const AXLE = 1.331;
const WHEELS = [{ z: AXLE, y: 0.334, r: 0.35, top: 0.35 }, { z: -AXLE, y: 0.3575, r: 0.373, top: 0.37 }];

/** `z` in the middle, `bow` how much further back it is at the flank; height in the middle; bonnet, foot of the crest, crest, shoulder, four points down the flank */
interface Place { z: number; bow: number; c: number; p: P2[]; on?: 'arch' }
const BODY: Place[] = [
  { z: 2.08, bow: 0.32, c: 0.46, p: [[0.28, 0.46], [0.52, 0.467], [0.75, 0.487], [0.91, 0.5], [0.962, 0.46], [0.975, 0.38], [0.975, 0.28], [0.95, 0.13]] },
  { z: 1.95, bow: 0.28, c: 0.54, p: [[0.28, 0.532], [0.52, 0.525], [0.77, 0.575], [0.93, 0.555], [0.975, 0.5], [0.985, 0.42], [0.985, 0.3], [0.95, 0.13]] },
  { z: 1.95, bow: 0.28, c: 0.54, p: [[0.28, 0.532], [0.52, 0.525], [0.77, 0.575], [0.93, 0.555], [0.975, 0.5], [0.985, 0.42], [0.985, 0.36], [0.985, 0.33]], on: 'arch' },
  { z: 1.78, bow: 0.2, c: 0.612, p: [[0.28, 0.602], [0.52, 0.595], [0.79, 0.67], [0.94, 0.64], [0.985, 0.6], [1, 0.56], [1, 0.55], [1, 0.55]], on: 'arch' },
  { z: 1.6, bow: 0.12, c: 0.675, p: [[0.29, 0.665], [0.53, 0.655], [0.79, 0.735], [0.945, 0.7], [0.99, 0.665], [1.01, 0.65], [1.01, 0.64], [1.01, 0.64]], on: 'arch' },
  { z: 1.34, bow: 0.02, c: 0.725, p: [[0.3, 0.715], [0.55, 0.705], [0.79, 0.785], [0.94, 0.752], [0.995, 0.71], [1.015, 0.69], [1.015, 0.69], [1.015, 0.69]], on: 'arch' },
  { z: 1.1, bow: 0, c: 0.755, p: [[0.32, 0.75], [0.56, 0.735], [0.78, 0.785], [0.935, 0.74], [0.99, 0.69], [1.015, 0.62], [1.015, 0.6], [1.015, 0.6]], on: 'arch' },
  { z: 0.981, bow: 0, c: 0.765, p: [[0.33, 0.76], [0.58, 0.75], [0.77, 0.78], [0.925, 0.73], [0.985, 0.65], [1.01, 0.52], [1.01, 0.42], [1.01, 0.34]], on: 'arch' },
  { z: 0.981, bow: 0, c: 0.765, p: [[0.33, 0.76], [0.58, 0.75], [0.77, 0.78], [0.925, 0.73], [0.985, 0.65], [1.01, 0.52], [1, 0.34], [0.985, 0.135]] },
  { z: 0.6, bow: 0, c: 0.78, p: [[0.33, 0.78], [0.6, 0.77], [0.76, 0.777], [0.89, 0.72], [0.965, 0.63], [0.99, 0.5], [0.985, 0.34], [0.975, 0.14]] },
  { z: 0.2, bow: 0, c: 0.8, p: [[0.33, 0.8], [0.6, 0.79], [0.745, 0.79], [0.875, 0.735], [0.955, 0.65], [0.985, 0.5], [0.985, 0.34], [0.975, 0.145]] },
  { z: -0.35, bow: 0, c: 0.86, p: [[0.33, 0.86], [0.6, 0.86], [0.735, 0.855], [0.885, 0.79], [0.965, 0.69], [1, 0.53], [1, 0.34], [0.985, 0.15]] },
  { z: -0.7, bow: 0, c: 0.87, p: [[0.33, 0.87], [0.6, 0.873], [0.765, 0.885], [0.915, 0.81], [0.985, 0.7], [1.015, 0.55], [1.015, 0.36], [1, 0.155]] },
  { z: -0.958, bow: 0, c: 0.865, p: [[0.33, 0.865], [0.6, 0.868], [0.775, 0.902], [0.925, 0.825], [1, 0.71], [1.022, 0.57], [1.022, 0.4], [1.005, 0.16]] },
  { z: -0.958, bow: 0, c: 0.865, p: [[0.33, 0.865], [0.6, 0.868], [0.775, 0.902], [0.925, 0.825], [1, 0.71], [1.022, 0.57], [1.022, 0.45], [1.022, 0.36]], on: 'arch' },
  { z: -1.09, bow: 0, c: 0.86, p: [[0.33, 0.86], [0.59, 0.862], [0.78, 0.91], [0.93, 0.835], [1, 0.745], [1.022, 0.68], [1.022, 0.66], [1.022, 0.65]], on: 'arch' },
  { z: -1.331, bow: 0, c: 0.845, p: [[0.32, 0.845], [0.57, 0.85], [0.785, 0.91], [0.93, 0.835], [1, 0.77], [1.022, 0.74], [1.022, 0.735], [1.022, 0.73]], on: 'arch' },
  { z: -1.56, bow: 0, c: 0.81, p: [[0.31, 0.81], [0.55, 0.827], [0.785, 0.89], [0.92, 0.82], [0.99, 0.72], [1.015, 0.67], [1.015, 0.65], [1.015, 0.64]], on: 'arch' },
  { z: -1.76, bow: -0.056, c: 0.775, p: [[0.3, 0.775], [0.53, 0.803], [0.775, 0.872], [0.91, 0.805], [0.98, 0.69], [1.003, 0.6], [1.003, 0.45], [1.003, 0.36]], on: 'arch' },
  { z: -1.76, bow: -0.056, c: 0.775, p: [[0.3, 0.775], [0.53, 0.803], [0.775, 0.872], [0.91, 0.805], [0.98, 0.69], [1.003, 0.6], [1, 0.42], [0.975, 0.185]] },
  { z: -1.95, bow: -0.15, c: 0.74, p: [[0.3, 0.743], [0.5, 0.775], [0.755, 0.848], [0.895, 0.79], [0.955, 0.68], [0.978, 0.6], [0.975, 0.42], [0.95, 0.2]] },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const midway = (a: Place, b: Place): Place => ({ ...a, z: (a.z + b.z) / 2, bow: (a.bow + b.bow) / 2, c: (a.c + b.c) / 2, p: a.p.map(([x, y], j): P2 => [(x + b.p[j][0]) / 2, (y + b.p[j][1]) / 2]) });
/** how much of the bow of nose and tail there is at this distance from the middle */
const bent = (x: number): number => Math.min(1, x / 0.96) ** 2.6;
/** height of the opening round a wheel */
function arch(z: number): number {
  const w = WHEELS[z > 0 ? 0 : 1], t = Math.min(1, Math.abs((z - w.z) / w.r));
  return w.y + w.top * Math.sqrt(1 - t * t);
}
function row({ z, bow, c, p, on }: Place): V3[] {
  const out = [[0, c] as P2, ...p].map(([x, y], j): V3 => [x, y, z - bow * (j < 5 ? bent(x) : 1)]);
  if (on) { // the lower edge is on the opening, nothing of the flank is under it
    const low = arch(out[8][2]);
    for (const v of out.slice(4)) v[1] = Math.max(v[1], low);
    out[8][1] = low;
  }
  return out;
}
/** a value read between the points of a short table */
function table(t: P2[], y: number): number {
  let i = 1;
  while (i < t.length - 1 && y > t[i][0]) i++;
  const [a, b] = [t[i - 1], t[i]];
  return mix(a[1], b[1], Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))));
}
/** the faces of the nose and of the tail: where they are at a distance from the middle and a height */
const noseZ = (x: number, y: number): number => table([[0.13, 2.12], [0.3, 2.145], [0.46, 2.08]], y) - 0.32 * bent(x);
const tailZ = (x: number, y: number): number => table([[0.18, -2], [0.36, -2.075], [0.48, -2.055], [0.6, -2.005], [0.74, -1.95]], y) + 0.15 * bent(x);

export function koenigseggAgeraRs(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (its other two coordinates in order), laid on surfaces */
  const laid = (m: Mesh[], axis: 0 | 1 | 2, p: P2[], closed = false): V3[] => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06)) : 1;
      for (let k = 1; k <= n; k++) {
        const hit = m.map((s) => touch(s, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n))).filter((v) => v !== null);
        if (hit.length) out.push(hit.reduce((u, v) => (v[axis] > u[axis] ? v : u)));
      }
    });
    return out;
  };
  const out = (p: V3[], by = 0.004): V3[] => p.map(([x, y, z]): V3 => [x + by, y, z]);
  const onNose = (p: P2[]): V3[] => p.map(([x, y]): V3 => [x, y, noseZ(x, y) + 0.006]);
  const onTail = (p: P2[], by = 0.006): V3[] => p.map(([x, y]): V3 => [x, y, tailZ(x, y) - by]);

  // ---- the body
  const PLACES = BODY.flatMap((b, i) => (b.on && BODY[i + 1]?.on ? [b, midway(b, BODY[i + 1])] : [b])); // round arches
  const rows = PLACES.map(row), body = joined(rows), tail = rows[rows.length - 1];
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body], 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  for (const s of [0, 1]) { // arches, each closed down to the sill
    const a = rows.filter((r, i) => PLACES[i].on && (s ? r[8][2] < 0 : r[8][2] > 0)).map((r) => r[8]);
    const down = rows.filter((r, i) => !PLACES[i].on && [a[0], a[a.length - 1]].some((e) => Math.abs(e[2] - r[8][2]) < 1e-6)).map((r) => r[8]);
    draw(out([down[0], ...a, down[1]]), 1);
  }

  // ---- nose: one face down to the splitter, with the wide mouth cut out of it
  const xs = [0, 0.28, 0.41, 0.52, 0.72, 0.88, 0.96];
  const low = [0.285, 0.275, 0.225, 0.14, 0.125, 0.125, 0.13];
  const level = (k: number): V3[] => xs.map((x, i): V3 => { const y = mix([0.46, 0.46, 0.463, 0.467, 0.483, 0.498, 0.46][i], low[i], k); return [x, y, noseZ(x, y)]; });
  c.shell(joined([level(0), level(0.35), level(0.7), level(1)]), 'body');
  draw(onNose(xs.map((x, i): P2 => [x, low[i]])), 1);
  draw(onNose([[0, 0.46], [0.28, 0.46], [0.53, 0.467]]), 1); // the shut line of the bonnet
  c.shell(joined([[[0, 0.3, 2.02], [0.41, 0.24, 2], [0.54, 0.15, 1.95]], [[0, 0.1, 2.02], [0.41, 0.1, 2], [0.54, 0.1, 1.95]]]), 'trim');
  // the two intakes under the lamps
  draw(onNose([[0.83, 0.22], [0.78, 0.32], [0.72, 0.36], [0.52, 0.36], [0.485, 0.325], [0.5, 0.285], [0.6, 0.255], [0.72, 0.232]]), 1, 'body', true);
  // splitter, with a fin before each wheel, and the blade that holds it in the middle
  const split: V3[] = [[0, 0.098, 2.205], [0.42, 0.098, 2.19], [0.52, 0.112, 2.165], [0.8, 0.112, 2.09], [0.95, 0.1, 1.99], [1.01, 0.095, 1.68]];
  c.shell(joined([split, split.map(([x, y, z], i): V3 => [x * 0.86, y + 0.01, z - (i < 5 ? 0.22 : 0)])]), 'trim');
  draw(split, 1, 'trim');
  c.plate([[1.01, 0.095, 1.68], [1.015, 0.21, 1.69], [0.99, 0.125, 1.85], [0.965, 0.1, 1.97]], 1, 'trim');
  draw([[0, 0.41, 2.115], [0, 0.32, 2.17], [0, 0.2, 2.185], [0, 0.1, 2.18]], 1, 'trim');
  // two small blades on each corner
  for (const [y, r] of [[0, 1], [-0.105, 2]] as [number, Rank][]) draw([[0.99, 0.45 + y, 1.7], [1, 0.385 + y, 1.78], [0.965, 0.325 + y, 1.88], [0.87, 0.295 + y, 1.985]], r, 'trim');

  // ---- cabin: windscreen and side windows make one visor round a roof that runs down into the tail
  const roof: V3[][] = [
    [[0, 1.03, 0.67], [0.2, 1.03, 0.625], [0.38, 1.026, 0.51], [0.545, 1.012, 0.335]],
    [[0, 1.087, 0.42], [0.2, 1.09, 0.4], [0.38, 1.066, 0.33], [0.553, 1.012, 0.2]],
    [[0, 1.11, 0.06], [0.22, 1.12, 0.06], [0.4, 1.085, 0.05], [0.565, 1.005, 0]],
    [[0, 1.095, -0.25], [0.24, 1.112, -0.25], [0.42, 1.076, -0.26], [0.576, 0.988, -0.314]],
    [[0, 1.055, -0.55], [0.24, 1.07, -0.55], [0.41, 1.035, -0.55], [0.56, 0.955, -0.55]],
    [[0, 0.98, -0.88], [0.22, 0.995, -0.88], [0.37, 0.965, -0.88], [0.52, 0.91, -0.88]],
    [[0, 0.885, -1.22], [0.19, 0.89, -1.22], [0.32, 0.875, -1.22], [0.45, 0.86, -1.22]],
    [[0, 0.79, -1.6], [0.14, 0.795, -1.6], [0.25, 0.8, -1.6], [0.36, 0.81, -1.6]],
  ];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  const cowl: V3[] = [[0, 0.735, 1.29], [0.25, 0.742, 1.21], [0.47, 0.752, 1.03], [0.65, 0.768, 0.78], [0.765, 0.785, 0.53]];
  const bow: V3[] = [[0, 0.897, 0.985], [0.23, 0.9, 0.925], [0.435, 0.9, 0.77], [0.575, 0.9, 0.59], [0.66, 0.9, 0.435]];
  const brow: V3[] = [roof[0][0], roof[0][1], roof[0][2], [0.475, 1.02, 0.42], roof[0][3]];
  c.shell(joined([cowl, bow, brow]), 'glass');
  const eave = roof.map((r) => r[3]);
  const belt: V3[] = [cowl[4], [0.75, 0.79, 0.36], [0.735, 0.808, 0.06], [0.71, 0.88, -0.3], [0.7, 0.885, -0.55], [0.68, 0.88, -0.88], [0.58, 0.855, -1.22], [0.43, 0.815, -1.6]];
  const side = joined([belt, [bow[4], ...belt.slice(1).map((b, i): V3 => { const m = between(b, eave[i + 1], 0.5); return [m[0] + 0.012, m[1], m[2]]; })], eave]);
  c.shell(side, 'body');
  const lift = (p: V3[]): V3[] => p.map(([x, y, z]): V3 => [x + 0.006, y + 0.004, z]);
  draw([...cowl.map(([x, y, z], i): V3 => [x, y + (i > 2 ? 0.014 : 0), z]), bow[4], ...[...brow].reverse()], 1, 'glass'); // its foot clear of the front wings
  // the side window behind the pillar: a drop with its round end at the back
  const window = laid([side], 0, [[0.795, 0.49], [0.803, 0.2], [0.82, -0.03], [0.855, -0.17], [0.91, -0.255], [0.97, -0.315]]);
  const pillar = [bow[4], eave[0]].map(([x, y, z]): V3 => [x + 0.004, y, z - 0.03]);
  draw([...window, ...lift(eave.slice(1, 4).reverse()), pillar[1], pillar[0], window[0]], 1, 'glass');
  // the roof goes on in one line down to the deck
  draw(lift(eave.slice(3)), 1);
  const lid = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body, cabin, side], 1, p, closed), rank, tone);
  // the glass over the engine, wider and wider, and the round-ended mouth behind it
  lid([[0, -0.4], [0.1, -0.41], [0.15, -0.52], [0.31, -1.2], [0.3, -1.28], [0.15, -1.24], [0, -1.23]], 1, 'glass');
  lid([[0.3, -1.28], [0.345, -1.38], [0.33, -1.49], [0.26, -1.545], [0, -1.55]], 1);
  lid([[0, -0.1], [0.095, -0.1], [0.105, -0.3], [0, -0.31]], 2, 'glass');
  lid([[0.62, -0.98], [0.74, -1.2], [0.8, -1.52], [0.73, -1.66], [0.665, -1.4]], 2, 'trim', true); // louvres of the deck

  // ---- bonnet and front wings
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body], 1, p, closed), rank, tone);
  const lamp: P2[] = [[0.53, 2], [0.62, 1.965], [0.7, 1.93], [0.78, 1.885], [0.85, 1.83], [0.895, 1.76], [0.92, 1.635], [0.83, 1.68], [0.76, 1.725], [0.69, 1.77], [0.6, 1.88]];
  top(lamp, 1, 'glass', true);
  top([[0.92, 1.635], [0.985, 1.55]], 1);
  top([[0, 1.49], [0.13, 1.49], [0.2, 1.59], [0.15, 1.61], [0, 1.6]], 1, 'trim');
  top([[0.74, 1.16], [0.86, 1.06], [0.9, 1.25], [0.83, 1.5]], 2, 'trim', true);
  top([[0.45, 1.13], [0.54, 1.46], [0.52, 1.75], [0.46, 1.98]], 2);

  // ---- flank: the intake with its round tip, the panel up to the wheel, door, vent behind the front wheel
  flank([[-0.95, 0.56], [-0.74, 0.56], [-0.44, 0.52], [-0.17, 0.47], [0.16, 0.39], [0.43, 0.305], [0.5, 0.275], [0.505, 0.245], [0.45, 0.222], [0.1, 0.215], [-0.4, 0.217], [-0.54, 0.235], [-0.64, 0.3], [-0.735, 0.45], [-0.95, 0.45]], 1);
  flank([[-0.735, 0.45], [-0.74, 0.56]], 1);
  flank([[-0.6, 0.535], [-0.56, 0.4], [-0.45, 0.255]], 2, 'trim');
  flank([[-0.44, 0.4], [-0.1, 0.37], [0.2, 0.3], [0.42, 0.255]], 2, 'trim');
  flank([[-0.09, 0.31], [0.1, 0.285], [0.5, 0.275], [0.66, 0.3], [0.755, 0.4], [0.78, 0.53], [0.76, 0.66]], 1);
  draw(laid([body], 0, [[0.66, 0.76], [0.7, 0.735], [0.72, 0.72]]).map(([x, y, z]): V3 => [x + 0.01, y + 0.004, z]), 1);
  draw(out([...laid([side], 0, [[0.97, -0.33], [0.91, -0.37], [0.885, -0.38]]), ...laid([body], 0, [[0.84, -0.385], [0.76, -0.375], [0.67, -0.33], [0.485, -0.22]])], 0.008), 1); // one cut from the window to the intake
  flank([[0.9, 0.17], [0.905, 0.4], [0.95, 0.56], [1.03, 0.65], [0.78, 0.66]], 1);
  // sill blade with the kick before the rear wheel
  const sill: V3[] = [[0.99, 0.105, 0.97], [1.005, 0.105, 0.3], [1.01, 0.105, -0.5], [1.02, 0.1, -1]];
  c.shell(joined([sill, sill.map(([x, , z]): V3 => [x - 0.03, 0.16, z])]), 'trim');
  draw([...sill, [1.02, 0.2, -0.93], [1.015, 0.185, -0.83], [1.01, 0.14, -0.68], [1, 0.14, -0.3], [0.99, 0.14, 0.97]], 1, 'trim');

  // ---- mirrors on their stalks
  const glass: V3[] = [[1, 0.845, 0.37], [1.13, 0.835, 0.36], [1.16, 0.875, 0.36], [1.11, 0.935, 0.365], [1.01, 0.93, 0.37]];
  // shallow and pointed, so that the rim is its outline from in front too
  const cup = glass.map(([x, y]): V3 => [mix(x, 1.07, 0.75), mix(y, 0.885, 0.75), 0.42]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw([[0.8, 0.77, 0.52], [0.95, 0.82, 0.46], [1.03, 0.85, 0.42]], 1, 'trim');

  // ---- tail: the face, the dark band across it with the grille, lamps with round ends
  const ts = [0, 0.3, 0.5, 0.755, 0.895];
  const foot = [0.21, 0.35, 0.36, 0.2, 0.19];
  const line = (y: number[]): V3[] => ts.map((x, i): V3 => [x, y[i], tailZ(x, y[i])]);
  c.shell(joined([tail.slice(0, 6), [...line(ts.map(() => 0.6)), tail[6]], [...line(ts.map(() => 0.42)), tail[7]], [...line(foot), tail[8]]]), 'body');
  draw(tail.slice(0, 5).map(([x, y, z]): V3 => [x, y + 0.004, z - 0.004]), 1);
  const corner = (j: number, y = tail[j][1]): V3 => [tail[j][0] + 0.004, y, tail[j][2] - 0.004];
  draw([...onTail([[0, 0.712], [0.44, 0.7], [0.56, 0.602], [0.8, 0.612], [0.9, 0.612]]), corner(6, 0.61), ...laid([body], 0, [[0.605, -1.72], [0.6, -1.65]])], 1);
  draw([...onTail([[0, 0.48], [0.53, 0.48], [0.88, 0.49]]), corner(7, 0.485), ...laid([body], 0, [[0.47, -1.73], [0.465, -1.68]])], 1);
  draw(onTail([[0, 0.685], [0.41, 0.68], [0.5, 0.6], [0.42, 0.508], [0, 0.508]]), 1, 'trim');
  const oval = (a: number, b: number, y: number, h: number, by: number): V3[] => onTail([[a + h, y - h], [a + h * 0.3, y - h * 0.7], [a, y], [a + h * 0.3, y + h * 0.7], [a + h, y + h], [b - h, y + h], [b - h * 0.3, y + h * 0.7], [b, y], [b - h * 0.3, y - h * 0.7], [b - h, y - h]], by);
  // the face is flatter up here than tailZ says: they stand clear of it
  draw(oval(0.515, 0.85, 0.708, 0.062, 0.022), 1, 'body', true);
  draw(oval(0.6, 0.84, 0.41, 0.022, 0.008), 2, 'trim', true);
  // the foot of the bumper goes up over the two channels of the diffuser
  draw([[0.975, 0.185, -1.706], corner(8), ...onTail([[0.88, 0.19], [0.64, 0.2], [0.59, 0.3], [0.52, 0.355], [0.26, 0.355], [0.18, 0.31], [0.12, 0.21], [0, 0.205]])], 1);
  c.shell(joined([[[0, 0.36, -1.98], [0.7, 0.36, -1.95]], [[0, 0.15, -1.6], [0.7, 0.15, -1.6]]]), 'trim');
  draw([[0.6, 0.15, -2], [0.625, 0.165, -2.03], [0.55, 0.315, -2.085], [0.2, 0.32, -2.085], [0.1, 0.14, -2.02]], 1, 'trim');
  for (const x of [0.3, 0.43]) draw([[x, 0.317, -2.085], [x + 0.01, 0.15, -2.02]], 2, 'trim');
  // the one exhaust, in the middle
  c.plate([[0, 0.392, -2.09], [0.165, 0.392, -2.09], [0.105, 0.24, -2.08], [0, 0.24, -2.08]], 1, 'chrome', false);
  draw([[0, 0.392, -2.094], [0.165, 0.392, -2.094], [0.105, 0.24, -2.084], [0, 0.24, -2.084]], 1, 'chrome');
  draw([[0, 0.366, -2.094], [0.125, 0.366, -2.094], [0.085, 0.26, -2.086], [0, 0.26, -2.086]], 2, 'chrome');

  // ---- the wing: low in the middle, on two uprights, with tall ends that reach under it
  c.foil([[0, 0.838, 0.93], [0.36, 0.838, 0.93], [0.52, 0.872, 0.955], [0.885, 0.88, 0.96]].map(([x, a, b]) => ({ x, le: [-1.72, a] as P2, te: [-1.99, b] as P2, thick: 0.03 })), 1, 'body');
  c.plate([[0.89, 1.005, -2], [0.895, 0.955, -1.86], [0.9, 0.935, -1.76], [0.9, 0.885, -1.77], [0.895, 0.83, -1.85], [0.88, 0.77, -1.94], [0.885, 0.88, -1.95]], 1, 'body');
  c.plate([[0.1, 0.875, -1.92], [0.1, 0.835, -1.8], [0.15, 0.755, -1.72], [0.15, 0.745, -1.86]], 1, 'body', false);
  draw([[0.1, 0.885, -1.925], [0.15, 0.765, -1.866]], 1); // of an upright only the rear edge: the rest is a speck under the wing

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.13;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2], [0.62, FLOOR, 1.9], [0.62, FLOOR, -1.7], [0, FLOOR, -1.7]);
  face([0.62, FLOOR, 1.9], [0.62, 0.42, 1.9], [0.62, 0.64, 1.6], [0.62, 0.74, -1.75], [0.62, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = [0, 40, 75, 105, 140, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
    for (let i = 1; i < a.length; i++) face([0.98, a[i - 1][1], a[i - 1][0]], [0.98, a[i][1], a[i][0]], [0.62, a[i][1], a[i][0]], [0.62, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[5]]) face([0.62, 0.18, e[0]], [0.94, 0.18, e[0]], [0.98, e[1], e[0]], [0.62, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'koenigsegg-agera-rs',
    wheel: { rim: 0.74, spokes: 5, grooves: 0, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [laid([body], 1, [[0.66, 1.93], [0.8, 1.85], [0.87, 1.76], [0.875, 1.69], [0.78, 1.75], [0.7, 1.8]])],
      tail: [oval(0.545, 0.82, 0.708, 0.036, 0.027)],
      reverse: [onTail([[0.62, 0.7], [0.75, 0.7], [0.75, 0.714], [0.62, 0.714]], 0.029)],
      beam: [0.56, 1.9],
    },
  };
}
