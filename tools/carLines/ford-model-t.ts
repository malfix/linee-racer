import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import { circle, Panels } from './land-rover-defender-90';
import type { V3 } from './views';

/**
 * Ford Model T, the closed four-door body (Fordor) of 1923-1925, drawn by hand
 * on the measurements of the 3D model "Ford Model T v2 Downloadable" by Libau
 * Media (CC BY 4.0): flat panels, thin wings and running gear in the open air,
 * which the four views of fromModel.ts would close into one block. Scaled by
 * one factor to the published wheelbase of 100 inches the model is 3.40 m
 * long, 1.86 m high and 1.62 m wide over the wings; the width goes to the
 * published 1.68.
 *
 * Its shape was compared with a photograph of the first Fordor, taken by its
 * maker in September 1922, and one of an open Model T of 1924. From them: the
 * bonnet that widens towards the windscreen, six louvres near its rear end, the bar across the screen, twelve wooden spokes that touch at the
 * hub and are thin at the rim. The real car has one tail lamp, on the left:
 * the format gives both sides the same. Left out: lettering, inside, crank,
 * brake rods, number plate.
 *
 * x to the left, y from the ground, z forward, axles at ±1.27.
 */
type P = [number, number];
const F = 1.27, UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], LEFT: V3 = [1, 0, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];

/** the cabin from above, from the middle of the tail to the windscreen: x, z, and which way that point faces */
const PLAN: [number, number, number, number][] = [
  [0, -1.584, 0, -1], [0.34, -1.576, 0.1, -1], [0.555, -1.54, 0.5, -0.87], [0.632, -1.455, 0.87, -0.5], [0.656, -1.3, 1, -0.1],
  [0.67, -0.905, 1, 0], [0.67, -0.23, 1, 0], [0.525, 0.372, 0.97, 0.24], [0.478, 0.4, 0.4, 0.9], [0, 0.4, 0, 1],
];
const FRONT = 7; // where the flank ends
/** the cabin at a height, `out` metres outside its waist */
const ring = (y: number, out: number, from = 0, to = PLAN.length): V3[] =>
  PLAN.slice(from, to).map(([x, z, nx, nz]): V3 => [x === 0 ? 0 : x + nx * out, y, z + nz * out]);
/** how far inside the waist the flank is below it */
const TUCK: P[] = [[0.69, 0.055], [0.77, 0.026], [0.95, 0.008], [1.22, 0]];
const tuck = (y: number): number => {
  const i = TUCK.findIndex((p) => p[0] >= y);
  if (i < 0) return 0;
  if (i === 0) return TUCK[0][1];
  const [y0, a] = TUCK[i - 1], [y1, b] = TUCK[i];
  return a + ((b - a) * (y - y0)) / (y1 - y0);
};
/** half width of the flank at a place along the car, just outside it */
const flank = ([z, y]: P): V3 => {
  const i = Math.max(4, Math.min(FRONT, PLAN.findIndex((p) => p[1] >= z)));
  const a = PLAN[i - 1], b = PLAN[i], t = (z - a[1]) / (b[1] - a[1]);
  return [a[0] + (b[0] - a[0]) * t - tuck(y) + 0.007, y, z];
};

/** the top of the wings as seen from the side, front to back */
const WING: P[] = [[1.627, 0.735], [1.565, 0.81], [1.45, 0.885], [1.3, 0.93], [1.19, 0.932], [1.08, 0.91], [0.98, 0.872], [0.91, 0.825], [0.75, 0.645], [0.66, 0.54], [0.58, 0.48], [0.5, 0.445], [0.38, 0.432]];
const REAR: P[] = [[-0.8, 0.432], [-0.825, 0.59], [-0.872, 0.735], [-0.985, 0.875], [-1.11, 0.94], [-1.24, 0.965], [-1.35, 0.962], [-1.45, 0.935], [-1.61, 0.86], [-1.71, 0.725], [-1.752, 0.56]];
const OUT = 0.838, IN = 0.655, LIP = 0.028;

/** bonnet and radiator: half a section from the foot to the ridge */
const hood = (z: number, w: number, foot: number, k: number): V3[] => [[w, foot, z], [w, 1.075 + k, z], [w * 0.88, 1.108 + k, z], [w * 0.46, 1.16 + k, z], [0, 1.184 + k, z]];

export function fordModelT(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  const side = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(flank), rank, tone, closed);
  const add = (p: Panels, tone: Tone): void => c.shell({ v: p.v, t: p.t }, tone);

  // ---- the cabin: rows of panels, a gutter, and a roof slightly domed
  const b = new Panels();
  const wall = (y0: number, o0: number, y1: number, o1: number): void => {
    const lo = ring(y0, o0), hi = ring(y1, o1);
    for (let i = 1; i < lo.length; i++) b.face([lo[i - 1], lo[i], hi[i], hi[i - 1]], [PLAN[i - 1][2] + PLAN[i][2], 0, PLAN[i - 1][3] + PLAN[i][3]]);
  };
  for (let i = 1; i < TUCK.length; i++) wall(TUCK[i - 1][0], -TUCK[i - 1][1], TUCK[i][0], -TUCK[i][1]);
  wall(1.22, 0, 1.8, 0);
  wall(1.8, 0.014, 1.845, 0.014);
  const eave = ring(1.845, 0.014), dome = ring(1.862, -0.1).map(([x, y, z]): V3 => [x, y, z]);
  b.strip(eave, dome, UP);
  // the dome: each point of the ring to the ridge in the middle of the roof
  const ridge = dome.map(([, , z]): V3 => [0, 1.874, Math.max(-1.2, Math.min(0.05, z))]);
  b.strip(dome, ridge, UP);
  b.face(ring(0.69, -0.055), DOWN);
  add(b, 'body');
  draw(ring(1.845, 0.018), 1);
  draw(ring(1.8, 0.018), 1);
  draw(ring(1.22, 0.01), 1);
  draw(ring(0.69, -0.043, 0, FRONT + 1), 1);
  // the front pillar and the corner of the tail
  draw([...TUCK.map(([y, t]): V3 => ring(y, 0.006 - t, 7, 8)[0]), ring(1.8, 0.006, 7, 8)[0]], 1);
  draw([...TUCK.map(([y, t]): V3 => ring(y, 0.006 - t, 3, 4)[0]), ring(1.8, 0.006, 3, 4)[0]], 2);

  // ---- glass and doors
  side([[-0.965, 1.76], [-0.965, 1.268], [-1.29, 1.268], [-1.37, 1.29], [-1.42, 1.35], [-1.43, 1.44], [-1.43, 1.76], [-1.3, 1.76]], 1, 'glass', true);
  side([[-0.29, 1.755], [-0.29, 1.27], [-0.875, 1.27], [-0.875, 1.755]], 1, 'glass', true);
  side([[0.325, 1.755], [0.325, 1.27], [-0.2, 1.27], [-0.2, 1.755]], 1, 'glass', true);
  const screen = (p: P[], rank: Rank): void => draw(p.map(([x, y]): V3 => [x, y, 0.408]), rank, 'glass');
  screen([[0, 1.765], [0.44, 1.765], [0.44, 1.262], [0, 1.262]], 1);
  screen([[0, 1.54], [0.44, 1.54]], 2);
  draw(([[0, 1.74], [0.255, 1.74], [0.288, 1.71], [0.288, 1.43], [0.255, 1.4], [0, 1.4]] as P[]).map(([x, y]): V3 => [x, y, -1.592 + x * 0.02]), 1, 'glass');
  side([[-0.245, 1.785], [-0.245, 1.22], [-0.245, 0.95], [-0.245, 0.77], [-0.245, 0.69]], 1);
  side([[-0.92, 1.785], [-0.92, 1.22], [-0.92, 0.95], [-0.91, 0.87], [-0.83, 0.77], [-0.78, 0.69]], 1);
  for (const z of [-0.36, -0.215]) side([[z, 1.17], [z + 0.09, 1.17]], 2, 'chrome');

  // ---- the visor over the windscreen
  c.plate([[0, 1.812, 0.415], [0.47, 1.812, 0.415], [0.47, 1.748, 0.545], [0, 1.748, 0.545]], 1, 'body', false);
  draw([[0, 1.812, 0.418], [0.47, 1.812, 0.418], [0.47, 1.748, 0.547], [0, 1.748, 0.547]], 1);

  // ---- cowl, bonnet, radiator
  const h = new Panels();
  const cowl: V3[][] = [
    [[0.468, 0.68, 0.4], [0.468, 1.185, 0.4], [0.45, 1.228, 0.4], [0.2, 1.248, 0.4], [0, 1.25, 0.4]],
    [[0.375, 0.68, 0.49], [0.372, 1.115, 0.49], [0.345, 1.16, 0.49], [0.17, 1.208, 0.49], [0, 1.223, 0.49]],
    hood(0.585, 0.29, 0.66, 0.014), hood(1.225, 0.245, 0.62, 0),
  ];
  const facing: V3[] = [LEFT, [1, 0.6, 0], [0.4, 1, 0], UP];
  for (let i = 1; i < cowl.length; i++) for (let j = 1; j < 5; j++) h.face([cowl[i - 1][j - 1], cowl[i - 1][j], cowl[i][j], cowl[i][j - 1]], i < 3 ? [facing[j - 1][0], facing[j - 1][1], 0.7] : facing[j - 1]);
  // the shell of the radiator, a little proud of the bonnet, with its foot lower
  const back = hood(1.225, 0.254, 0.52, 0.008), nose = hood(1.302, 0.254, 0.52, 0.008);
  for (let j = 1; j < 5; j++) h.face([back[j - 1], back[j], nose[j], nose[j - 1]], facing[j - 1]);
  h.face([[0, 0.52, 1.302], ...nose], AHEAD);
  h.face([[0, 0.52, 1.225], ...back], BACK);
  add(h, 'body');
  const lifted = (p: V3[], z = 0): V3[] => p.map(([x, y, w]): V3 => [x === 0 ? 0 : x + 0.006, y + 0.005, w + z]);
  draw(lifted(cowl[0].slice(1)), 1);
  draw(lifted(cowl[2]), 1);
  draw([[0, 0.52, 1.308], ...lifted(nose, 0.006)], 1);
  draw(lifted(back), 1);
  draw([[0.251, 1.08, 1.225], [0.296, 1.094, 0.585], [0.378, 1.12, 0.49], [0.474, 1.19, 0.406]], 1);
  draw([[0, 1.19, 1.225], [0, 1.203, 0.585]], 2);
  draw([[0.262, 0.7, 1.0], [0.298, 0.7, 0.585], [0.384, 0.7, 0.49], [0.476, 0.7, 0.4]], 1);
  for (let k = 0; k < 6; k++) { const z = 0.645 + k * 0.044, x = 0.293 - k * 0.0031; draw([[x, 0.93, z], [x, 1.03, z + 0.012]], 2); }
  // the core: a dark sheet, its frame and a few of its fins
  draw([[0, 1.075, 1.308], [0.12, 1.068, 1.308], [0.215, 1.045, 1.308], [0.215, 0.575, 1.308], [0, 0.575, 1.308]], 1, 'chrome');
  for (const x of [0.043, 0.086, 0.129, 0.172]) draw([[x, 1.06, 1.308], [x, 0.575, 1.308]], 3, 'trim');
  // the filler cap
  c.loft([1.29, 1.235].map((z) => ({ z, p: [[0, 1.18], [0.03, 1.18], [0.03, 1.235], [0, 1.25]] as P[] })), 'chrome');
  draw([[0.03, 1.19, 1.292], [0.03, 1.235, 1.292], [0, 1.252, 1.292]], 1, 'chrome');

  // ---- wings, running board, and the apron between it and the body
  const w = new Panels();
  const at = (x: number, p: P[], d = 0): V3[] => p.map(([z, y]): V3 => [x, y + d, z]);
  for (const p of [WING, REAR]) {
    w.strip(at(OUT, p), at(IN, p), UP);
    w.strip(at(OUT, p), at(OUT, p, -LIP), LEFT);
    draw(at(OUT + 0.004, p, 0.004), 1);
    draw(at(OUT + 0.004, p, -LIP), 1);
    draw(at(IN, p, 0.006), 2);
  }
  // the ends of the wings
  draw([[OUT, 0.739, 1.629], [IN, 0.739, 1.629]], 1);
  draw([[OUT, 0.712, 1.63], [IN, 0.712, 1.63]], 1);
  w.face([[IN, 0.735, 1.627], [OUT, 0.735, 1.627], [OUT, 0.707, 1.627], [IN, 0.707, 1.627]], AHEAD);
  for (const y of [0.56, 0.534]) draw([[OUT, y, -1.756], [IN, y, -1.756]], 1);
  w.face([[IN, 0.56, -1.752], [OUT, 0.56, -1.752], [OUT, 0.532, -1.752], [IN, 0.532, -1.752]], BACK);
  const board = (y: number): V3[] => [[OUT, y, 0.38], [OUT, y, -0.8]];
  w.strip(board(0.432), [[IN, 0.432, 0.38], [IN, 0.432, -0.8]], UP);
  w.strip(board(0.432), board(0.404), LEFT);
  draw([[OUT + 0.004, 0.436, 0.38], [OUT + 0.004, 0.436, -0.8]], 1);
  draw([[OUT + 0.004, 0.404, 0.38], [OUT + 0.004, 0.404, -0.8]], 1);
  const apron = (z: number, p: P[]): V3[] => p.map(([x, y]): V3 => [x, y, z]);
  const A = [
    apron(-0.88, [[IN, 0.43], [0.69, 0.55], [0.6, 0.685]]), apron(-0.23, [[IN, 0.43], [0.69, 0.55], [0.6, 0.685]]),
    apron(0.4, [[IN, 0.43], [0.6, 0.55], [0.455, 0.685]]), apron(0.58, [[IN, 0.48], [0.58, 0.57], [0.32, 0.69]]), apron(0.75, [[IN, 0.645], [0.5, 0.62], [0.27, 0.66]]),
  ];
  for (let i = 1; i < A.length; i++) w.strip(A[i - 1], A[i], [1, 0.7, 0]);
  draw([A[0], A[1], A[2], A[3]].map((q): V3 => [q[1][0] + 0.012, q[1][1] + 0.008, q[1][2]]), 2);
  draw([[0.662, 0.439, 0.38], [0.662, 0.439, -0.8]], 2);
  // the front wing slopes in to the frame
  const slope: V3[] = [[0.385, 0.47, 0.66], [0.385, 0.48, 0.75], [0.385, 0.54, 0.91], [0.385, 0.58, 0.98], [0.385, 0.63, 1.08], [0.385, 0.65, 1.19], [0.385, 0.66, 1.3], [0.55, 0.8, 1.45], [0.6, 0.79, 1.565]];
  const inner = at(IN, [WING[9], WING[8], WING[7], WING[6], WING[5], WING[4], WING[3], WING[2], WING[1]]);
  w.strip(inner, slope, UP);
  draw([slope[6], slope[7], slope[8], [IN, 0.735, 1.627]], 1);
  add(w, 'body');

  // ---- what is under it: frame, axles, transverse springs
  const u = new Panels();
  const box = (x: number, y0: number, y1: number, z0: number, z1: number): void => {
    u.face([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], LEFT)
      .face([[0, y0, z0], [x, y0, z0], [x, y0, z1], [0, y0, z1]], DOWN)
      .face([[0, y0, z1], [x, y0, z1], [x, y1, z1], [0, y1, z1]], AHEAD)
      .face([[0, y0, z0], [x, y0, z0], [x, y1, z0], [0, y1, z0]], BACK);
  };
  box(0.385, 0.47, 0.66, -1.36, 1.215);
  box(0.64, 0.345, 0.385, F - 0.02, F + 0.02);
  box(0.64, 0.345, 0.4, -F - 0.03, -F + 0.03);
  add(u, 'trim');
  for (const y of [0.345, 0.385]) draw([[0, y, F + 0.025], [0.64, y, F + 0.025]], 1);
  for (const y of [0.345, 0.4]) draw([[0.08, y, -F - 0.034], [0.64, y, -F - 0.034]], 1);
  const spring = (top: number, z: number): void => { for (const d of [0, 0.045]) draw(([[0, top], [0.2, top - 0.02], [0.38, top - 0.075], [0.5, top - 0.14]] as P[]).map(([x, y]): V3 => [x, y - d * (1 - x / 0.6), z]), 2); };
  spring(0.51, F + 0.01);
  spring(0.64, -F - 0.1);
  c.dome([0, 0.373, -F - 0.02], [0.1, 0.1, 0.1], 'trim', 4, 5);
  draw(Array.from({ length: 9 }, (_, i): V3 => [0.1 * Math.sin((i / 8) * Math.PI), 0.373 - 0.1 * Math.cos((i / 8) * Math.PI), -F - 0.06]), 1);

  // ---- lamps: drums on a post, and the round one on the rear wing
  const lens = circle(0.334, 0.84, 1.36, 0.118, 16);
  const drum = (r: number, z: number): V3[] => circle(0.334, 0.84, z, r, 16);
  const l = new Panels(), rings = [lens, drum(0.108, 1.3), drum(0.05, 1.255)];
  l.face(rings[0], AHEAD).face(rings[2], BACK);
  for (let i = 1; i < 3; i++) for (let k = 0; k < 16; k++) {
    const m = (k + 1) % 16;
    l.face([rings[i - 1][k], rings[i - 1][m], rings[i][m], rings[i][k]], [rings[0][k][0] - 0.334, rings[0][k][1] - 0.84, -0.02]);
  }
  add(l, 'body');
  draw(drum(0.112, 1.3), 1, 'body', true);
  draw([[0.31, 0.6, 1.24], [0.328, 0.725, 1.3]], 2);
  const tail = circle(0.746, 0.63, -1.768, 0.046, 12);
  const t = new Panels();
  t.face(tail, BACK);
  const plug = circle(0.746, 0.63, -1.745, 0.046, 12);
  for (let k = 0; k < 12; k++) { const m = (k + 1) % 12; t.face([tail[k], tail[m], plug[m], plug[k]], [tail[k][0] - 0.746, tail[k][1] - 0.63, 0]); }
  add(t, 'body');

  return {
    id: 'ford-model-t',
    credit: {
      title: 'Ford Model T v2 Downloadable', author: 'Libau Media',
      source: 'https://sketchfab.com/3d-models/ford-model-t-v2-downloadable-028ff3c03a284216801eb05623c5b2a3',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    // twelve wooden spokes: side by side at the hub, thin at the rim
    wheel: { rim: 0.79, spokes: 12, grooves: 0, star: true },
    shells: c.shells, lines: c.lines,
    lamps: { head: [lens.map(([x, y, z]): V3 => [x, y, z + 0.004])], tail: [tail.map(([x, y, z]): V3 => [x, y, z - 0.004])], reverse: [], beam: [0.84, 1.37] },
  };
}
