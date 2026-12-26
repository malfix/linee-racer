import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import { Panels } from './land-rover-defender-90';
import type { V3 } from './views';

/**
 * Volkswagen Golf GTI of 1976, three doors, drawn by hand: no 3D model.
 * Published by Volkswagen: 3.725 x 1.63 x 1.395 m, wheelbase 2.4 m; tyres
 * 175/70 R13. The car's data say 3.705, which the physics uses: not changed. The
 * rest was measured on photographs of Golfs of the first series, brought to
 * scale on the wheelbase: side (a five-door, for what the two have in common),
 * front, rear and three-quarter views, and one of the 1976 GTI.
 *
 * The car of the first years: short bumpers, small tail lamps, two round
 * headlamps. It had one door mirror: there are two here, because the format
 * is symmetrical. For the same reason no filler cap (right flank) and no
 * exhaust (one side of the tail). Left out: badges, lettering, number plates
 * (only the panel for the rear one), wipers, inside.
 *
 * x to the left, y from the ground, z forward, axles at ±1.2.
 */
type P = [number, number];

const LEFT: V3 = [1, 0, 0], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];

/** straight between the points of a table, sorted by its first column */
const read = (t: P[], v: number): number => {
  if (v <= t[0][0]) return t[0][1];
  const i = t.findIndex((p) => p[0] >= v);
  if (i < 0) return t[t.length - 1][1];
  const [a, x] = t[i - 1], [b, y] = t[i];
  return x + ((y - x) * (v - a)) / (b - a);
};

const SILL = 0.29, BELT = 0.745, WAIST = 0.93, RAIL = 1.335, TAIL = -1.72, NOSE = 1.795;
/** half width at a height, and how much of it is lost towards the two ends */
const FLANK: P[] = [[SILL, 0.782], [BELT, 0.813], [WAIST, 0.772], [RAIL, 0.6]];
const TAPER: P[] = [[TAIL, 0.046], [-1.62, 0.02], [-1.3, 0.003], [-0.8, 0], [1.1, 0], [1.5, 0.012], [1.7, 0.032], [NOSE, 0.062]];
const side = (y: number, z: number): number => read(FLANK, y) - read(TAPER, z);
/** the top of the wing, and the edges of the windscreen and of the tailgate seen from the side */
const WING: P[] = [[0.8, 0.944], [1.25, 0.893], [1.62, 0.819], [NOSE, 0.772]];
const screen = (y: number): number => 0.8 - ((y - 0.944) * 0.45) / 0.4;
const gate = (y: number): number => read([[0.36, -1.7], [0.6, TAIL], [0.861, TAIL], [1.1, -1.462], [1.345, -1.175]], y);

const HUB = 0.287, OPEN = 0.325, LIP = 0.383, N = 14;
/** an arch from its rear end to its front one; `low`: the height of the two ends */
const arch = (z: number, r: number, low: P): P[] => {
  const a = low.map((y) => Math.asin((y - HUB) / r)), from = Math.PI - a[0];
  return Array.from({ length: N + 1 }, (_, i): P => { const t = from + ((a[1] - from) * i) / N; return [z + r * Math.cos(t), HUB + r * Math.sin(t)]; });
};
const ARCHES: { z: number; low: P }[] = [{ z: -1.2, low: [0.35, SILL] }, { z: 1.2, low: [SILL, 0.35] }];

export function golfGti(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** points on the flank, with the ones where it bends between them */
  const on = (p: P[], out = 0): V3[] => p.flatMap(([z, y], i): V3[] => {
    const here: V3 = [side(y, z) + out, y, z];
    if (!i) return [here];
    const [a, b] = p[i - 1], within = (k: number): boolean => k > 1e-6 && k < 1 - 1e-6;
    const bends = [...TAPER.map((t) => (t[0] - a) / (z - a)), ...FLANK.map((t) => (t[0] - b) / (y - b))].filter(within).sort((q, w) => q - w);
    return [...bends.map((k): V3 => { const h = b + (y - b) * k, l = a + (z - a) * k; return [side(h, l) + out, h, l]; }), here];
  });
  const flank = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(on(closed ? [...p, p[0]] : p, 0.004), rank, tone);

  // ---- the flank, cut by the two arches, and the cabin above it
  const b = new Panels();
  const foot: P[] = [[TAIL, 0.36], [-1.62, 0.35], ...arch(-1.2, OPEN, ARCHES[0].low), [-0.8, SILL], ...arch(1.2, OPEN, ARCHES[1].low), [1.7, 0.35], [NOSE, 0.36]];
  const at = (y: number, z: number): V3 => [side(y, z), y, z];
  b.strip(foot.map(([z, y]) => at(y, z)), foot.map(([z]) => at(BELT, z)), LEFT);
  const ZW = [0.8, -0.8, -1.3, -1.62], ZR = [screen(RAIL), -0.6, -0.95, gate(RAIL)];
  const waist = ZW.map((z) => at(WAIST, z)), rail = ZR.map((z): V3 => [read(FLANK, RAIL), RAIL, z]);
  b.strip(ZW.map((z) => at(BELT, z)), waist, LEFT).strip(waist, rail, LEFT);
  const corner = at(0.861, TAIL);
  b.face([at(BELT, -1.62), at(BELT, TAIL), corner, waist[3]], LEFT);

  // ---- roof
  const crown = [0.052, 0.058, 0.044, 0.024], ZC = [0.42, -0.45, -0.95, -1.215];
  const edge = rail.map((p, i): V3 => [0.553, RAIL + [0.022, 0.034, 0.028, 0.01][i], p[2]]);
  const ridge = crown.map((h, i): V3 => [0, RAIL + h + 0.002, ZC[i]]);
  b.strip(rail, edge, [1, 1, 0]).strip(edge, ridge, UP);

  // ---- wings and bonnet
  const ZB = WING.map((w) => w[0]);
  const top = WING.map(([z, y]): V3 => [side(BELT, z) - 0.05, y, z]);
  const shut = WING.map(([z, y], i): V3 => [0.665, y + [0.014, 0.017, 0.013, 0.004][i], i === 3 ? z + 0.012 : z]);
  const hood = WING.map(([z, y], i): V3 => [0, y + [0.022, 0.029, 0.021, 0.008][i], z + [0.08, 0.05, 0.03, 0.035][i]]);
  b.strip(ZB.map((z) => at(BELT - (z > 1.7 ? 0.012 : 0), z)), top, LEFT).strip(top, shut, UP).strip(shut, hood, UP);

  // ---- windscreen
  const low: V3[] = [[0, 0.966, 0.88], [0.4, 0.962, 0.86], [0.7, 0.948, 0.8]], high: V3[] = [ridge[0], [0.33, 1.38, 0.405], edge[0]];
  b.strip(low, high, [0, 1, 1]).face([low[2], waist[0], rail[0], edge[0]], [1, 0, 1]);

  // ---- nose and tail: slightly curved across
  const bow: P[] = [[0, 0.035], [0.4, 0.03], [0.665, 0.012], [0.751, 0]];
  const nose = (y: number): V3[] => bow.map(([x, z]): V3 => [x, y, NOSE + z - (y < 0.45 ? 0.03 : 0)]);
  b.strip([hood[3], [0.4, 0.78, NOSE + 0.03], shut[3], top[3]], nose(0.56), AHEAD).strip(nose(0.56), nose(0.34), AHEAD);
  const back = (y: number): V3[] => [[0, y, gate(y) - 0.032], [0.45, y, gate(y) - 0.026], [side(y, gate(y)), y, gate(y)]];
  const lid: V3[] = [ridge[3], [0.33, 1.354, -1.205], edge[3]];
  b.strip(lid, back(0.861), [0, 1, -1]).face([edge[3], rail[3], waist[3], corner], [1, 0, -1]).strip(back(0.861), back(0.54), BACK).strip(back(0.54), back(0.36), BACK);
  c.shell({ v: b.v, t: b.t }, 'body');

  // ---- the wells and the floor, dark
  const u = new Panels(), IN = 0.52;
  for (const { z, low: ends } of ARCHES) {
    const o = arch(z, OPEN, ends);
    for (let i = 1; i < o.length; i++) {
      const [p, q] = [o[i - 1], o[i]];
      u.face([at(p[1], p[0]), at(q[1], q[0]), [IN, q[1], q[0]], [IN, p[1], p[0]]], [0, HUB - p[1], z - p[0]]);
    }
  }
  u.face([[IN, 0.35, -1.66], [IN, 0.35, 1.74], [IN, 0.7, 1.74], [IN, 0.7, -1.66]], LEFT).face([[0, 0.35, -1.66], [IN, 0.35, -1.66], [IN, 0.35, 1.74], [0, 0.35, 1.74]], DOWN);
  c.shell({ v: u.v, t: u.t }, 'trim');

  // ---- the lines of the flank
  const [RA, FA] = ARCHES.map(({ z, low: ends }) => ({ open: arch(z, OPEN, ends), lip: arch(z, LIP, ends) }));
  for (const a of [RA, FA]) { flank(a.open, 1, 'trim'); flank(a.lip, 1); }
  flank([RA.lip[N], FA.lip[0]], 1);
  flank([[TAIL, BELT], [1.7, BELT], [NOSE, BELT - 0.012]], 1); // the black moulding
  flank([[RA.lip[N][0] - 0.03, 0.395], [FA.lip[0][0] + 0.03, 0.395]], 2, 'trim'); // the band over the sill
  flank([[0.752, 0.94], [0.752, SILL]], 1);
  flank([[-0.41, RAIL], [-0.41, SILL]], 1);
  flank([[-0.34, 0.825], [-0.34, 0.85], [-0.2, 0.85], [-0.2, 0.825]], 2, 'trim', true);
  flank([[-0.355, 0.94], [-0.35, 1.32], [0.29, 1.32], [0.65, 0.985], [0.665, 0.94]], 1, 'glass', true);
  flank([[0.36, 0.94], [0.31, 1.29]], 2, 'glass');
  flank([[-0.47, 0.94], [-0.465, 1.32], [-0.9, 1.32], [-0.965, 1.275], [-1.135, 1.03], [-1.13, 0.97], [-1.08, 0.94]], 1, 'glass', true);

  // ---- roof, pillars and the edge of the tailgate: one line from the scuttle to the bumper
  const lift = ([x, y, z]: V3): V3 => [x ? x + 0.002 : 0, y + 0.003, z];
  draw([waist[0], ...rail, waist[3], corner, at(0.54, gate(0.54))].map(lift), 1);
  draw([ridge[0], high[1], edge[0], rail[0]].map(lift), 1);
  draw([ridge[3], lid[1], edge[3], rail[3]].map(lift), 1);
  draw(edge.map(lift), 2);

  // ---- glass at the two ends
  /** a point between two edges, `k` of the way from the first to the second */
  const between = (a: V3[], d: V3[], x: number, k: number, z: number): V3 => {
    const row = (r: V3[], i: 1 | 2): number => read(r.map((p): P => [p[0], p[i]]), x);
    return [x, row(a, 1) + (row(d, 1) - row(a, 1)) * k + 0.004, row(a, 2) + (row(d, 2) - row(a, 2)) * k + z];
  };
  const pane = (p: P[]): V3[] => p.map(([x, k]) => between(low, high, x, k, 0.005));
  draw(pane([[0, 0.05], [0.4, 0.05], [0.63, 0.06], [0.648, 0.1], [0.53, 0.9], [0.5, 0.945], [0.33, 0.95], [0, 0.95]]), 1, 'glass');
  // the rear window, and the black painted round it: the mark of the GTI
  const rear = (p: P[]): V3[] => p.map(([x, k]) => between(back(0.861), lid, x, k, -0.005));
  draw(rear([[0, 0.17], [0.545, 0.17], [0.585, 0.23], [0.45, 0.85], [0.41, 0.89], [0, 0.89]]), 1, 'glass');
  draw(rear([[0, 0.085], [0.6, 0.085], [0.672, 0.14], [0.52, 0.93], [0.49, 0.96], [0, 0.96]]), 1, 'trim');

  // ---- bonnet
  draw(shut.map(lift), 1);
  draw([[0, 0.974, 0.885], [0.4, 0.968, 0.865], [0.7, 0.953, 0.805], lift(waist[0])], 1);
  // the two folds that part from the scuttle
  const fold = (x: number, i: number, k: number): V3 => {
    const on = (j: number): V3 => { const q = x / 0.665; return [x, hood[j][1] + (shut[j][1] - hood[j][1]) * q, hood[j][2] + (shut[j][2] - hood[j][2]) * q]; };
    const [p, q] = [on(i), on(i + 1)];
    return [x, p[1] + (q[1] - p[1]) * k + 0.008, p[2] + (q[2] - p[2]) * k];
  };
  draw([fold(0.3, 0, 0.08), fold(0.39, 0, 0.98), fold(0.4, 1, 0.3)], 2);

  // ---- the front: grille and lamps in one frame
  const F = (x: number, y: number): V3 => [x, y, NOSE + read(bow, x) + 0.005];
  draw([hood[3], [0.4, 0.78, NOSE + 0.03] as V3, shut[3], top[3], at(BELT - 0.012, NOSE)].map(([x, y, z]): V3 => [x, y + 0.004, z + 0.008]), 1);
  draw([F(0, 0.754), F(0.4, 0.754), F(0.665, 0.754), F(0.725, 0.754), F(0.725, 0.582), F(0.665, 0.582), F(0.4, 0.582), F(0, 0.582)], 1);
  for (const y of [0.73, 0.7, 0.67, 0.64, 0.61]) { const x = 0.6 - Math.sqrt(0.105 ** 2 - (y - 0.67) ** 2); draw([F(0, y), F(0.4, y), F(x, y)], 2, 'trim'); }
  draw([at(BELT - 0.012, NOSE), at(0.55, NOSE)], 2);

  // ---- the tail
  const T = (x: number, y: number): V3 => [x, y, read(back(y).map((p): P => [p[0], p[2]]), x) - 0.005];
  draw([T(0, 0.861), T(0.45, 0.861), T(0.76, 0.861)], 2);
  draw([T(0, 0.545), T(0.45, 0.545), T(0.75, 0.545)], 1);
  draw([T(0, 0.8), T(0.03, 0.8), T(0.03, 0.775), T(0, 0.775)], 3, 'chrome'); // the lock
  draw([T(0, 0.7), T(0.27, 0.7), T(0.27, 0.575), T(0, 0.575)], 2, 'trim');

  // ---- bumpers, wrapped round the corners up to the arches
  const beam = (plan: P[], y0: number, y1: number, out: V3): void => {
    const p = new Panels(), row = (y: number, d = 0): V3[] => plan.map(([x, z]): V3 => [Math.max(0, x - (x > 0.5 ? d : 0)), y, z - out[2] * d]);
    const lo = row(y0), hi = row(y1);
    for (let i = 1; i < plan.length; i++) p.face([lo[i - 1], lo[i], hi[i], hi[i - 1]], i < plan.length - 1 ? [0.3, 0, out[2]] : LEFT);
    p.strip(hi, row(y1, 0.07), UP).strip(lo, row(y0, 0.07), DOWN);
    c.shell({ v: p.v, t: p.t }, 'trim');
    draw(hi, 1, 'trim');
    draw(lo, 1, 'trim');
    draw([hi[hi.length - 1], lo[lo.length - 1]], 2, 'trim');
  };
  beam([[0, 1.9], [0.45, 1.894], [0.74, 1.868], [0.802, 1.82], [0.814, 1.565]], 0.455, 0.55, AHEAD);
  beam([[0, -1.825], [0.45, -1.82], [0.735, -1.795], [0.8, -1.745], [0.814, -1.565]], 0.42, 0.52, BACK);
  draw([[0.56, 0.522, 1.89], [0.72, 0.522, 1.876], [0.72, 0.478, 1.876], [0.56, 0.478, 1.89]], 2, 'chrome', true);
  // the chin spoiler
  const chin: V3[] = [[0, 0.225, 1.835], [0.42, 0.227, 1.825], [0.66, 0.24, 1.77], [0.75, 0.3, 1.57]], under = chin.map(([x, , z]): V3 => [x * 1.02, 0.345, z + (x < 0.6 ? -0.014 : x < 0.7 ? 0.014 : -0.04)]);
  c.strip(under, chin, 1, 'trim', false);
  draw(chin, 1, 'trim');
  draw(under, 2, 'trim');

  // ---- door mirrors
  const m = new Panels(), mirror = (z: number, k: number): V3[] => ([[0.775, 0.955], [0.885, 0.955], [0.885, 1.045], [0.79, 1.045]] as P[]).map(([x, y]): V3 => [x, 1 + (y - 1) * k, z]);
  const glass = mirror(0.45, 1), shell = mirror(0.51, 0.7);
  m.face(glass, BACK).face(shell, AHEAD);
  ([[0, DOWN], [1, LEFT], [2, UP]] as const).forEach(([i, out]) => m.face([glass[i], glass[i + 1], shell[i + 1], shell[i]], out));
  c.shell({ v: m.v, t: m.t }, 'trim');
  draw(glass, 2, 'trim', true);

  const lamp = Array.from({ length: 14 }, (_, i): V3 => { const a = (i / 14) * 2 * Math.PI; return [0.6 + 0.092 * Math.cos(a), 0.67 + 0.092 * Math.sin(a), 1.822]; });
  return {
    id: 'vw-golf-gti-mk1',
    wheel: { rim: 0.62, spokes: 0, grooves: 3 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp],
      tail: [[T(0.575, 0.715), T(0.765, 0.715), T(0.755, 0.575), T(0.575, 0.575)]],
      reverse: [[T(0.505, 0.715), T(0.565, 0.715), T(0.565, 0.575), T(0.505, 0.575)]],
      beam: [0.67, 1.83],
    },
  };
}
