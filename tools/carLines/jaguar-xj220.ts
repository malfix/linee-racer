import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Jaguar XJ220, the road car of 1992, drawn by hand: the 3D model at hand was
 * made for a commercial game, so nothing of it is used. From the published
 * size (4930 x 2009 x 1150 mm, wheelbase 2640, tyres 255/45 ZR17 and 345/35
 * ZR18) and from photographs: the cameras of seven of them and some fifty
 * points of the car were solved together, the wheels giving the scale. Doors
 * and tail agree within 2-5 cm; the nose, seen by two of them only, within
 * 5-8. Left out: badges, lettering, number plate, inside, wipers, the filler
 * cap, which is on one side only.
 *
 * The body is a grid like the one of the Agera RS: across it nine points from
 * the middle of the car to the sill, along it the rows of BODY; nose and tail
 * are bent, a row runs back (or forward) the more, the further out.
 *
 * x to the left, y from the ground, z forward, axles at ±1.32.
 */
const AXLE = 1.32;
const WHEELS = [{ z: AXLE, y: 0.325, r: 0.362, top: 0.362 }, { z: -AXLE, y: 0.342, r: 0.382, top: 0.377 }];

/** `z` in the middle, `bow` how much further back it is at the flank; height in the middle; bonnet, foot of the crest, crest, shoulder, the rubbing strip, two points down the flank, sill */
/** (the two rows at an end of an opening share their points, or the step between them shows as a line) */
interface Place { z: number; bow: number; c: number; p: P2[]; on?: 'arch' }
const BODY: Place[] = [
  { z: 2.37, bow: 0.43, c: 0.46, p: [[0.3, 0.46], [0.52, 0.458], [0.7, 0.455], [0.83, 0.45], [0.875, 0.435], [0.885, 0.36], [0.88, 0.25], [0.86, 0.12]] },
  { z: 2.18, bow: 0.36, c: 0.52, p: [[0.3, 0.52], [0.52, 0.525], [0.72, 0.532], [0.86, 0.505], [0.925, 0.455], [0.94, 0.37], [0.93, 0.25], [0.9, 0.12]] },
  { z: 1.86, bow: 0.19, c: 0.592, p: [[0.3, 0.595], [0.52, 0.612], [0.73, 0.64], [0.885, 0.59], [0.96, 0.488], [0.97, 0.38], [0.96, 0.25], [0.925, 0.12]] },
  { z: 1.86, bow: 0.19, c: 0.592, p: [[0.3, 0.595], [0.52, 0.612], [0.73, 0.64], [0.885, 0.59], [0.96, 0.488], [0.97, 0.38], [0.968, 0.35], [0.966, 0.325]], on: 'arch' },
  { z: 1.62, bow: 0.06, c: 0.665, p: [[0.3, 0.672], [0.52, 0.697], [0.73, 0.735], [0.89, 0.69], [0.965, 0.61], [0.975, 0.57], [0.975, 0.56], [0.975, 0.55]], on: 'arch' },
  { z: 1.32, bow: 0, c: 0.745, p: [[0.3, 0.755], [0.53, 0.775], [0.74, 0.803], [0.9, 0.762], [0.965, 0.71], [0.98, 0.69], [0.98, 0.688], [0.98, 0.687]], on: 'arch' },
  { z: 1.08, bow: 0, c: 0.79, p: [[0.31, 0.795], [0.55, 0.8], [0.75, 0.815], [0.91, 0.772], [0.965, 0.69], [0.98, 0.62], [0.98, 0.6], [0.98, 0.595]], on: 'arch' },
  { z: 0.958, bow: 0, c: 0.8, p: [[0.33, 0.8], [0.58, 0.8], [0.755, 0.813], [0.915, 0.77], [0.967, 0.66], [0.98, 0.523], [0.968, 0.4], [0.96, 0.325]], on: 'arch' },
  { z: 0.958, bow: 0, c: 0.8, p: [[0.33, 0.8], [0.58, 0.8], [0.755, 0.813], [0.915, 0.77], [0.967, 0.66], [0.98, 0.523], [0.955, 0.27], [0.905, 0.12]] },
  { z: 0.4, bow: 0, c: 0.8, p: [[0.33, 0.8], [0.62, 0.8], [0.79, 0.82], [0.92, 0.775], [0.97, 0.68], [0.988, 0.545], [0.955, 0.275], [0.925, 0.124]] },
  { z: -0.2, bow: 0, c: 0.82, p: [[0.33, 0.82], [0.62, 0.82], [0.82, 0.853], [0.93, 0.79], [0.978, 0.7], [0.995, 0.568], [0.965, 0.29], [0.95, 0.13]] },
  { z: -0.62, bow: 0, c: 0.86, p: [[0.33, 0.86], [0.56, 0.87], [0.76, 0.9], [0.92, 0.82], [0.982, 0.71], [1, 0.582], [0.985, 0.33], [0.97, 0.135]] },
  { z: -0.938, bow: 0, c: 0.88, p: [[0.33, 0.88], [0.56, 0.905], [0.74, 0.912], [0.915, 0.835], [0.985, 0.72], [1.003, 0.59], [1, 0.4], [0.99, 0.14]] },
  { z: -0.938, bow: 0, c: 0.88, p: [[0.33, 0.88], [0.56, 0.905], [0.74, 0.912], [0.915, 0.835], [0.985, 0.72], [1.003, 0.59], [1, 0.4], [0.998, 0.342]], on: 'arch' },
  { z: -1.1, bow: 0, c: 0.89, p: [[0.33, 0.9], [0.56, 0.92], [0.74, 0.915], [0.91, 0.84], [0.985, 0.74], [1.003, 0.67], [1.003, 0.66], [1.003, 0.65]], on: 'arch' },
  { z: -1.32, bow: 0, c: 0.915, p: [[0.33, 0.918], [0.56, 0.922], [0.74, 0.91], [0.905, 0.84], [0.98, 0.76], [1.003, 0.725], [1.003, 0.722], [1.003, 0.719]], on: 'arch' },
  { z: -1.52, bow: 0, c: 0.915, p: [[0.33, 0.918], [0.56, 0.915], [0.74, 0.9], [0.9, 0.838], [0.975, 0.74], [1, 0.67], [1, 0.66], [1, 0.65]], on: 'arch' },
  { z: -1.702, bow: 0, c: 0.89, p: [[0.33, 0.893], [0.56, 0.892], [0.74, 0.88], [0.895, 0.833], [0.965, 0.73], [0.99, 0.605], [0.98, 0.42], [0.967, 0.342]], on: 'arch' },
  { z: -1.702, bow: 0, c: 0.89, p: [[0.33, 0.893], [0.56, 0.892], [0.74, 0.88], [0.895, 0.833], [0.965, 0.73], [0.99, 0.605], [0.98, 0.42], [0.94, 0.175]] },
  { z: -1.95, bow: -0.06, c: 0.85, p: [[0.33, 0.852], [0.56, 0.85], [0.73, 0.848], [0.882, 0.832], [0.945, 0.73], [0.965, 0.61], [0.955, 0.43], [0.915, 0.205]] },
  { z: -2.38, bow: -0.09, c: 0.765, p: [[0.33, 0.765], [0.5, 0.765], [0.72, 0.798], [0.856, 0.84], [0.9, 0.73], [0.915, 0.615], [0.9, 0.47], [0.845, 0.36]] },
];

const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const midway = (a: Place, b: Place): Place => ({ ...a, z: (a.z + b.z) / 2, bow: (a.bow + b.bow) / 2, c: (a.c + b.c) / 2, p: a.p.map(([x, y], j): P2 => [(x + b.p[j][0]) / 2, (y + b.p[j][1]) / 2]) });
/** how much of the bow of nose and tail there is at this distance from the middle */
const bent = (x: number): number => Math.min(1, x / 0.92) ** 2.4;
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
const noseZ = (x: number, y: number): number => table([[0.11, 2.435], [0.25, 2.425], [0.33, 2.43], [0.41, 2.4], [0.46, 2.37]], y) - 0.43 * bent(x);
const tailZ = (x: number, y: number): number => table([[0.3, -2.36], [0.44, -2.41], [0.7, -2.41], [0.765, -2.38]], y) + 0.09 * bent(x);

export function jaguarXj220(): CarDrawing {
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
  const out = (p: V3[], by = 0.005): V3[] => p.map(([x, y, z]): V3 => [x + by, y, z]);
  const lift = (p: V3[], by = 0.006): V3[] => p.map(([x, y, z]): V3 => [x + by, y + by, z]);
  const onNose = (p: P2[], by = 0.008): V3[] => p.map(([x, y]): V3 => [x, y, noseZ(x, y) + by]);
  const onTail = (p: P2[], by = 0.008): V3[] => p.map(([x, y]): V3 => [x, y, tailZ(x, y) - by]);

  // ---- the body
  const PLACES = BODY.flatMap((b, i) => (b.on && BODY[i + 1]?.on ? [b, midway(b, BODY[i + 1])] : [b])); // round arches
  const rows = PLACES.map(row), body = joined(rows), nose = rows[0], tail = rows[rows.length - 1];
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid([body], 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(lift(laid([body], 1, p, closed), 0.004), rank, tone);
  // the lower edge from the nose to the tail, over both wheels
  draw(out(rows.map((r) => r[8])), 1);

  // ---- nose: one face, bent like the bonnet, with the slot of the grille and the wide mouth under it
  const xs = [0, 0.3, 0.52, 0.7, 0.83];
  const levels = [xs.map(() => 0.33), xs.map(() => 0.24), [0.11, 0.11, 0.11, 0.11, 0.115]];
  // its upper and outer edges are those of the bonnet and of the flank: with the corner open the road shows through the car
  c.shell(joined([nose.slice(0, 6), ...levels.map((y, l): V3[] => [...xs.map((x, i): V3 => [x, y[i], noseZ(x, y[i])]), nose[6 + l]])].reverse()), 'body');
  draw(onNose([[0, 0.462], [0.3, 0.462], [0.52, 0.462], [0.7, 0.47]]), 1); // the shut line of the bonnet
  draw(onNose([[0, 0.402], [0.3, 0.402], [0.52, 0.397], [0.6, 0.385], [0.64, 0.358], [0.61, 0.328], [0.52, 0.31], [0.3, 0.3], [0, 0.298]], 0.012), 1);
  for (const y of [0.367, 0.333]) draw(onNose([[0, y], [0.3, y], [0.52, y], [0.6, y]], 0.012), 2, 'trim');
  // the mouth: a lip that turns up at its ends
  draw([...onNose([[0, 0.24], [0.3, 0.24], [0.52, 0.24], [0.67, 0.234], [0.735, 0.175], [0.72, 0.115]], 0.014)], 1);
  const lip: V3[] = [[0, 0.112, 2.445], [0.3, 0.112, 2.425], [0.52, 0.112, 2.345], [0.72, 0.112, 2.215], [0.83, 0.115, 2.11], nose[8]];
  c.shell(joined([lip, lip.map(([x, y, z]): V3 => [x * 0.92, y + 0.01, z - 0.25])]), 'trim');
  draw(lip, 1);
  draw(onNose([[0.7, 0.372], [0.83, 0.378], [0.835, 0.34], [0.71, 0.332]]), 1, 'chrome', true);

  // ---- bonnet: the closed covers of the lamps, the seams, the two steps ahead of the windscreen
  // (all of it on the bonnet: a point past its front edge has nothing to lie on, and the outline would stay open)
  const cover: P2[] = [[0.675, 2.135], [0.637, 2.05], [0.622, 1.94], [0.638, 1.83], [0.685, 1.75], [0.755, 1.715], [0.825, 1.735], [0.872, 1.795], [0.88, 1.86], [0.855, 1.93], [0.8, 2.01], [0.738, 2.085]];
  top(cover, 1, 'body', true);
  top([[0.73, 1.73], [0.715, 1.35], [0.69, 1.05]], 1);
  top([[0.55, 1.05], [0.5, 1.21], [0.38, 1.31], [0.2, 1.36], [0, 1.37]], 1);
  top([[0.47, 1.1], [0.38, 1.2], [0.2, 1.255], [0, 1.265]], 2, 'trim');

  // ---- cabin: a drop of glass that runs from the bonnet to the deck
  const roof: V3[][] = [
    [[0, 1.085, 0.4], [0.17, 1.082, 0.37], [0.32, 1.072, 0.29], [0.45, 1.045, 0.16]],
    [[0, 1.14, 0.08], [0.19, 1.135, 0.08], [0.36, 1.116, 0.06], [0.52, 1.073, 0]],
    [[0, 1.15, -0.22], [0.2, 1.145, -0.22], [0.39, 1.126, -0.22], [0.56, 1.078, -0.22]],
    [[0, 1.14, -0.45], [0.2, 1.135, -0.45], [0.39, 1.117, -0.45], [0.572, 1.066, -0.45]],
    [[0, 1.105, -0.72], [0.2, 1.1, -0.72], [0.4, 1.082, -0.72], [0.575, 1.03, -0.72]],
    [[0, 1.058, -1], [0.2, 1.054, -1], [0.41, 1.036, -1], [0.572, 0.99, -1]],
    [[0, 0.995, -1.32], [0.2, 0.992, -1.32], [0.4, 0.976, -1.32], [0.56, 0.945, -1.32]],
    [[0, 0.935, -1.6], [0.2, 0.932, -1.58], [0.4, 0.922, -1.54], [0.555, 0.915, -1.46]],
  ];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  const cowl: V3[] = [[0, 0.82, 1.13], [0.2, 0.82, 1.1], [0.42, 0.815, 1.02], [0.6, 0.808, 0.9], [0.7, 0.812, 0.77]];
  const mid = cowl.map((p, i): V3 => { const m = between(p, i < 4 ? roof[0][i] : [0.475, 1.05, 0.12], 0.5); return [m[0] + (i > 2 ? 0.015 : 0), m[1] + 0.028, m[2]]; });
  const screen = joined([cowl, mid, [...roof[0].slice(0, 4), [0.475, 1.052, 0.12]]]);
  c.shell(screen, 'glass');
  const eave = roof.map((r) => r[3]);
  const belt: V3[] = [cowl[4], [0.79, 0.826, 0.4], [0.82, 0.846, 0], [0.815, 0.865, -0.3], [0.77, 0.885, -0.5], [0.73, 0.91, -0.74], [0.7, 0.915, -1], [0.66, 0.918, -1.32], [0.6, 0.905, -1.5]];
  const above: V3[] = [[0.475, 1.05, 0.12], eave[1], ...eave.slice(1)];
  const side = joined([belt, belt.map((b, i): V3 => { const m = between(b, above[i], 0.5); return [m[0] + 0.018, m[1] + 0.006, m[2]]; }), above]);
  c.shell(side, 'body');
  const seen = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(out(laid([side, body], 0, p.map(([z, y]): P2 => [y, z]), closed), 0.003), rank, tone);
  // windscreen, and the black roof between the two sheets of glass
  draw(lift([...cowl, mid[4], [0.475, 1.052, 0.12], ...roof[0].slice(0, 4).reverse()]), 1, 'glass');
  draw(lift([[0.475, 1.052, 0.12], ...eave.slice(1, 4)]), 1);
  draw(lift(roof[3]), 2);
  // door window, the dark slot behind the pillar, the rear quarter window: one drop cut in three
  seen([[0.72, 0.822], [0.4, 0.846], [0, 0.866], [-0.25, 0.88], [-0.17, 1.045], [0, 1.045], [0.13, 1.025], [0.45, 0.925], [0.72, 0.822]], 1, 'glass');
  seen([[-0.37, 1.035], [-0.41, 0.95], [-0.46, 0.895], [-0.6, 0.91], [-0.72, 0.94], [-0.8, 0.975], [-0.72, 1.005], [-0.56, 1.032]], 1, 'glass', true);
  seen([[-0.24, 1.03], [-0.35, 0.9]], 2, 'glass');
  // the rear glass down to its black slats, and the lid of the engine behind them
  const lid = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(lift(laid([body, cabin, side], 1, p, closed)), rank, tone);
  lid([[0.5, -0.47], [0.535, -0.8], [0.54, -1.1], [0.5, -1.24], [0.35, -1.3], [0, -1.33]], 1, 'glass');
  lid([[0.54, -1.1], [0.575, -1.28], [0.54, -1.42], [0.4, -1.5], [0.2, -1.54], [0, -1.555]], 1, 'glass');
  lid([[0.565, -1.24], [0.5, -1.35], [0.36, -1.41], [0, -1.445]], 2, 'trim');
  lid([[0.535, -1.44], [0.55, -1.7], [0.56, -2.02]], 1);

  // ---- flank: strip, door, the scoop with its round mouth ahead of the rear wheel
  const strip = (from: number, to: number): void => { // the strip is a row of the grid: point 6
    const p = rows.map((r) => r[6]).filter((v) => v[2] <= from + 1e-6 && v[2] >= to - 1e-6);
    draw(out(p.filter((v, i) => !i || v[2] !== p[i - 1][2])), 1);
  };
  flank([[1.92, 0.432], [1.8, 0.458], [1.675, 0.486]], 1);
  strip(0.958, -0.938);
  flank([[-1.71, 0.605], [-1.95, 0.61], [-2.19, 0.614]], 1);
  flank([[0.868, 0.75], [0.885, 0.66], [0.88, 0.45], [0.85, 0.3], [0.78, 0.255], [0.45, 0.262], [0.15, 0.285], [-0.08, 0.345], [-0.2, 0.46], [-0.26, 0.6], [-0.275, 0.72], [-0.27, 0.86]], 1);
  flank([[0.15, 0.285], [0.02, 0.262], [-0.25, 0.27], [-0.5, 0.29], [-0.61, 0.32], [-0.665, 0.375], [-0.665, 0.425], [-0.61, 0.465], [-0.5, 0.468], [-0.3, 0.43], [-0.16, 0.415]], 1);
  flank([[-0.5, 0.468], [-0.455, 0.39], [-0.47, 0.32], [-0.5, 0.29]], 1, 'trim');
  draw(out(laid([body], 0, circle(-0.325, 0.728, 0, 0.036, 8).map(([z, y]): P2 => [y, z]), true)), 2, 'trim'); // the handle

  // ---- mirrors
  const glass: V3[] = [[0.87, 0.84, 0.79], [1.02, 0.845, 0.77], [1.05, 0.885, 0.77], [1.015, 0.93, 0.775], [0.885, 0.92, 0.79]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.965, 0.6), mix(y, 0.88, 0.6), 0.9]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw([[0.8, 0.82, 0.82], [0.89, 0.86, 0.82]], 1);

  // ---- tail: the face, and across it the black band of slats with the lamps behind
  const ts = [0, 0.33, 0.5, 0.72, 0.856];
  const level = (y: number[]): V3[] => ts.map((x, i): V3 => [x, y[i], tailZ(x, y[i])]);
  c.shell(joined([tail.slice(0, 6), [...level(ts.map(() => 0.63)), tail[6]], [...level(ts.map(() => 0.44)), tail[7]], [...level(ts.map(() => 0.34)), tail[8]]]), 'body');
  // the edge of the face runs down from the ends of the wing, both to the flank and to the panel in the middle
  draw([...tail.slice(0, 5), ...tail.slice(5)].map(([x, y, z]): V3 => [x + 0.004, y + 0.004, z - 0.005]), 1);
  draw(onTail([[0, 0.692], [0.5, 0.692], [0.72, 0.688], [0.79, 0.665], [0.815, 0.6], [0.815, 0.515], [0.5, 0.505], [0, 0.505]]), 1);
  // the slats go on over the lamps, but there they would hide the red from far away
  for (const y of [0.655, 0.6, 0.545]) draw(onTail([[0, y], [0.5, y], [0.535, y]], 0.012), 1, 'trim');
  for (const y of [0.674, 0.628, 0.573, 0.523]) draw(onTail([[0, y], [0.5, y], [0.535, y]], 0.012), 3, 'trim');
  // the bumper: a blade on each side, lower in the middle, on two pods that hold the exhausts
  const bar = (y: number, by: number): V3[] => [[0, y - 0.02], [0.27, y - 0.02], [0.31, y], [0.6, y], [0.8, y + 0.005]].map(([x, h]): V3 => [x, h, tailZ(x, 0.47) - by]);
  c.shell(joined([bar(0.488, 0.01), bar(0.485, 0.075), bar(0.435, 0.07), bar(0.425, 0)]), 'trim');
  draw([...bar(0.488, 0.075), ...bar(0.435, 0.07).reverse()], 1, 'trim');
  const pipe = circle(0.73, 0.35, tailZ(0.73, 0.34) - 0.03, 0.048, 10);
  c.shell(joined([[...pipe, pipe[0]], [...pipe, pipe[0]].map(([x, y, z]): V3 => [x, y, z + 0.2])]), 'trim');
  c.plate(pipe, 1, 'chrome');
  // the fins of the two venturi
  c.plate([[0.56, 0.43, -2.4], [0.545, 0.17, -2.33], [0.55, 0.14, -1.85], [0.57, 0.3, -1.75]], 1, 'trim', false);
  draw([[0.62, 0.43, -2.4], [0.6, 0.26, -2.37], [0.545, 0.16, -2.34], [0.5, 0.18, -2.35], [0.45, 0.43, -2.43]], 1, 'trim');

  // ---- the wing: it grows out of the flanks and crosses the car over a gap, on two posts
  const over = [
    { x: 0, le: [-2.02, 0.918], te: [-2.49, 0.893] }, { x: 0.45, le: [-2.0, 0.916], te: [-2.475, 0.893] },
    { x: 0.7, le: [-1.94, 0.9], te: [-2.43, 0.885] }, { x: 0.875, le: [-1.83, 0.866], te: [-2.345, 0.86] },
  ].map(({ x, le, te }) => ({ x, le: le as P2, te: te as P2, thick: 0.03 }));
  c.foil(over, 1, 'body');
  draw(over.map(({ x, te }): V3 => [x, te[1] - 0.034, te[0] + 0.012]), 1); // its trailing edge is a hand deep
  draw([[0.875, 0.86, -2.345], tail[4]], 1);
  c.plate([[0.42, 0.9, -2.4], [0.42, 0.775, -2.37], [0.42, 0.83, -2.05], [0.42, 0.9, -2.1]], 1, 'body', false);
  draw([[0.42, 0.862, -2.45], [0.42, 0.772, -2.39]], 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.125;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2.1], [0.6, FLOOR, 1.9], [0.6, FLOOR, -1.7], [0, FLOOR, -1.7]);
  face([0, FLOOR, -1.7], [0.6, FLOOR, -1.7], [0.6, 0.42, -2.36], [0, 0.42, -2.36]);
  face([0.6, FLOOR, 1.9], [0.6, 0.45, 1.9], [0.6, 0.66, 1.6], [0.6, 0.74, -1.75], [0.6, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = [0, 40, 75, 105, 140, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
    for (let i = 1; i < a.length; i++) face([0.95, a[i - 1][1], a[i - 1][0]], [0.95, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[5]]) face([0.6, 0.18, e[0]], [0.9, 0.18, e[0]], [0.95, e[1], e[0]], [0.6, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  const lens = (a: number, b: number, lo: number, hi: number): V3[] => onTail([[a, lo], [b, lo], [b, hi], [a, hi]], 0.014);
  return {
    id: 'jaguar-xj220',
    wheel: { rim: 0.68, spokes: 8, grooves: 0, star: true, blades: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lift(laid([body], 1, [[0.7, 2], [0.695, 1.92], [0.72, 1.85], [0.77, 1.825], [0.815, 1.85], [0.82, 1.905], [0.785, 1.965], [0.74, 2.01]]))],
      tail: [lens(0.56, 0.79, 0.527, 0.604), lens(0.665, 0.79, 0.604, 0.672)],
      reverse: [lens(0.565, 0.65, 0.615, 0.668)],
      beam: [0.55, 1.95],
    },
  };
}
