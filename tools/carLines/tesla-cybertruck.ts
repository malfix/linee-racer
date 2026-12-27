import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import { Panels } from './land-rover-defender-90';
import type { V3 } from './views';

/**
 * Tesla Cybertruck AWD, the car on sale since the end of 2023, drawn by hand in
 * planes on the measurements of the 3D model "Cybertruck" by Onur (CC BY 4.0).
 *
 * The model (October 2022) is neither the show car of 2019 nor the one sold:
 * door handles, no mirrors, plain bumpers, a glass tail, and 18% too wide for
 * its wheelbase. From it come the scheme of the planes, the place of their
 * corners along the car and the share of the roof in the width. Corrected on
 * the published sizes (length, width without and with mirrors, height at the
 * medium setting of the air suspension, overhangs, track) and on photographs of
 * cars that were sold: the shoulder line that falls 23 cm from tail to nose,
 * the arches, bumpers, mirrors, the light bar that goes round the corners, the
 * headlamps in the slot under it, the covered bed. A side view scaled on the
 * wheelbase gives the heights: within about 4 cm, and across the car they are
 * judged by eye. Left out: lettering, badge, number plate, mud flaps, and the
 * wiper (it is on one side only).
 *
 * x to the left, y from the ground, z forward, axles at ±1.8175.
 */
type P = [number, number];

const NOSE = 2.38, DOOR = -0.907, TAIL = -2.9;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const up = (p: V3, by = 0.006): V3 => [p[0], p[1] + by, p[2]];

/** the shoulder: the sharp line from the light bar to the tail */
const shoulder = (z: number): V3 => [
  z > DOOR ? mix(0.955, 0.93, (z - DOOR) / (NOSE - DOOR)) : mix(0.94, 0.955, (z - TAIL) / (DOOR - TAIL)),
  mix(1.345, 1.112, (z - TAIL) / (NOSE - TAIL)), z];
const BEND = 0.58, SILL = 0.42;
/** the flank under it: nearly upright, turned in below the bend */
const flank = (z: number, y: number): V3 => {
  const [x, top] = shoulder(z), low = x - 0.012;
  return [y >= BEND ? mix(low, x, (y - BEND) / (top - BEND)) : mix(low - 0.045, low, (y - SILL) / (BEND - SILL)), y, z];
};
const F = shoulder(NOSE), C = shoulder(DOOR), T = shoulder(TAIL);
/** the edge of the roof: its peak, the bend over the rear door; and the middle of the car, a little lower than its edges behind (the far edge is then the outline, unbroken) */
const PEAK: V3 = [0.7, 1.765, 0.29], RAIL: V3 = [0.78, 1.655, -0.89];
const TOP: V3 = [0, 1.79, 0.29], BACK0: V3 = [0, 1.645, -0.89], TAIL0: V3 = [0, 1.333, TAIL];
/** the front edge of the bonnet: a bend, and the middle */
const KNEE: V3 = [0.61, 1.096, 2.6], TIP: V3 = [0, 1.086, 2.65];

/** a point of the side of the cabin, seen from the side: the planes that meet at the top of the rear door */
const cabin = (z: number, y: number, over = 0.005): V3 => {
  for (const [a, b, c] of [[F, PEAK, C], [PEAK, RAIL, C], [RAIL, C, T]]) {
    const d = (b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1]);
    const u = ((z - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (y - a[1])) / d, v = ((b[2] - a[2]) * (y - a[1]) - (z - a[2]) * (b[1] - a[1])) / d;
    if (u >= -0.01 && v >= -0.01 && u + v <= 1.01) return [a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]) + over, y, z];
  }
  throw new Error(`cybertruck: ${z} ${y} is not on the cabin`);
};

/** the arches from the side, back to front: where the cladding meets the steel, its fold, and the opening */
const ARCHES: { on: P[]; fold: P[]; open: P[] }[] = [
  {
    on: [[-2.45, 0.64], [-2.19, 1.08], [-1.475, 1.072], [-1.13, 0.6], [-1.13, SILL]],
    fold: [[-2.42, 0.64], [-2.168, 1.045], [-1.5, 1.037], [-1.175, 0.595], [-1.175, SILL]],
    open: [[-2.33, 0.64], [-2.115, 0.99], [-1.545, 0.985], [-1.27, 0.6], [-1.27, SILL]],
  },
  {
    on: [[1.235, SILL], [1.25, 0.6], [1.57, 1.052], [2.13, 1.045], [2.365, 0.66]],
    fold: [[1.28, SILL], [1.295, 0.595], [1.594, 1.018], [2.108, 1.012], [2.335, 0.66]],
    open: [[1.36, SILL], [1.37, 0.59], [1.632, 0.965], [2.06, 0.96], [2.27, 0.64]],
  },
];
const OUT = 1.022, WELL = 0.62;

const LEFT: V3 = [1, 0, 0], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];

export function teslaCybertruck(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  const on = (p: P[], rank: Rank): void => draw(p.map(([z, y]): V3 => { const q = flank(z, y); return [q[0] + 0.005, y, z]; }), rank);

  // ---- the steel: flank, cabin, bonnet, roof, tail
  const b = new Panels();
  const foot: P[] = [[TAIL + 0.03, 0.64], ...ARCHES[0].on, ...ARCHES[1].on, [NOSE, 0.68]];
  const waist = foot.map(([z, y]) => flank(z, Math.max(y, BEND)));
  b.strip(foot.map(([z, y]) => flank(z, y)), waist, LEFT);
  b.strip(waist, foot.map(([z], i) => shoulder(i ? z : TAIL)), LEFT);
  b.face([F, PEAK, C], LEFT).face([PEAK, RAIL, C], LEFT).face([RAIL, C, T], LEFT);
  b.face([TOP, PEAK, F], UP).face([TOP, F, KNEE], UP).face([TOP, KNEE, TIP], UP);
  b.strip([TOP, BACK0, TAIL0], [PEAK, RAIL, T], UP);
  // the nose under the light bar, a little further back at the foot
  const edge = [F, KNEE, TIP];
  const chin: V3[] = [flank(NOSE, 0.68), [0.6, 0.675, 2.585], [0, 0.67, 2.635]];
  b.strip(edge, chin, AHEAD);
  const heel: V3 = flank(TAIL + 0.03, 0.64);
  b.face([TAIL0, T, heel, [0, 0.64, TAIL + 0.03]], BACK);
  c.shell({ v: b.v, t: b.t }, 'body');

  // ---- the cladding round the wheels, the sills, the floor and the wells
  const u = new Panels();
  const wall = (x: number, p: P[]): V3[] => p.map(([z, y]): V3 => [x, y, z]);
  for (const { on: steel, fold, open } of ARCHES) {
    const root = steel.map(([z, y]) => flank(z, y)), o = wall(OUT, open), i = wall(WELL, open), mid: P = [(open[0][0] + open[4][0]) / 2, 0.4];
    for (let k = 1; k < root.length; k++) {
      const away: V3 = [0.5, (root[k][1] + root[k - 1][1]) / 2 - mid[1], (root[k][2] + root[k - 1][2]) / 2 - mid[0]];
      u.face([root[k - 1], root[k], [OUT, fold[k][1], fold[k][0]], [OUT, fold[k - 1][1], fold[k - 1][0]]], away);
      u.face([o[k - 1], o[k], i[k], i[k - 1]], [0, -away[1], -away[2]]);
    }
    u.strip(wall(OUT, fold), o, LEFT);
    draw(root.map((q): V3 => [q[0] + 0.006, q[1], q[2]]), 1); // the cut edge of the steel, as bright as the rest of it
    draw(wall(OUT + 0.004, fold), 1, 'trim');
    draw(wall(OUT + 0.004, open), 1, 'trim');
    for (const k of [1, 2, 3]) draw([[root[k][0] + 0.006, root[k][1], root[k][2]], [OUT + 0.004, fold[k][1], fold[k][0]], [OUT + 0.004, open[k][1], open[k][0]]], 1, 'trim');
  }
  const S = 0.945, LOW = 0.29, s0 = ARCHES[0].open[4][0], s1 = ARCHES[1].open[0][0];
  u.face([[S, LOW, s0], [S, LOW, s1], [S, SILL, s1], [S, SILL, s0]], LEFT);
  u.face([[S, SILL, s0], [S, SILL, s1], [0.88, SILL, s1], [0.88, SILL, s0]], UP);
  u.face([[0, LOW, s0], [S, LOW, s0], [S, LOW, s1], [0, LOW, s1]], DOWN);
  u.face([[WELL, 0.36, -2.8], [WELL, 0.36, 2.5], [WELL, 1.1, 2.5], [WELL, 1.1, -2.8]], LEFT);
  for (const [z, out] of [[s0, BACK], [s1, AHEAD]] as const) u.face([[WELL, LOW, z], [S, LOW, z], [S, SILL + 0.01, z], [WELL, SILL + 0.01, z]], out);
  u.face([[0, 0.36, -2.8], [WELL, 0.36, -2.8], [WELL, 0.36, 2.5], [0, 0.36, 2.5]], DOWN);
  c.shell({ v: u.v, t: u.t }, 'trim');
  draw([[S + 0.004, SILL, s0], [S + 0.004, SILL, s1]], 1);
  draw([[S + 0.004, SILL, s1], [S + 0.004, LOW, s1], [S + 0.004, LOW, s0], [S + 0.004, SILL, s0]], 1, 'trim');

  // ---- the lines of the steel
  const lift = (q: V3): V3 => [q[0] + 0.005, q[1] + 0.003, q[2]];
  draw([F, C, T].map(lift), 1);
  draw([F, PEAK, RAIL, T].map((q): V3 => [q[0] + 0.004, q[1] + 0.01, q[2]]), 1); // high enough not to be lost behind the roof from the other side
  draw([up(TOP, 0.012), up(PEAK, 0.012)], 1);
  draw([up(TAIL0), up(T)], 1);
  on([[TAIL + 0.03, 0.64], ARCHES[0].on[0]], 1);
  // the shut lines of the two doors
  const shut = (z0: number, z1: number): void => on([[z0, SILL], [mix(z0, z1, 0.24), BEND], [z1, shoulder(z1)[1]]], 1);
  shut(1.225, 1.225);
  shut(0.11, 0.095);
  shut(-0.93, DOOR);
  draw([cabin(1.225, 1.168), cabin(1.225, 1.225)], 2);
  draw([cabin(0.095, 1.217), cabin(0.095, 1.29)], 2);
  draw([C, RAIL].map(lift), 1);

  // ---- glass: one long window with a post in the middle, windscreen, roof
  draw(([[1.72, 1.212], [0.275, 1.692], [-0.82, 1.588], [-0.835, 1.338]] as P[]).map(([z, y]) => cabin(z, y)), 1, 'glass', true);
  draw([cabin(0.095, 1.29), cabin(0.03, 1.665)], 1, 'glass');
  draw([cabin(1.13, 1.243), cabin(1.13, 1.405)], 2, 'glass');
  const inset = (q: V3, by = 0.055): V3 => [q[0] - by, q[1] + 0.006, q[2]];
  // the foot of the windscreen: straight across, on the three planes of the bonnet
  const at = (q: V3, z: number): V3 => between(TOP, q, (z - TOP[2]) / (q[2] - TOP[2]));
  const base = [between(PEAK, F, 0.78), at(F, 1.925), at(KNEE, 1.945), at(TIP, 1.955)];
  draw([inset(PEAK), inset(base[0]), ...base.slice(1).map((q) => up(q))], 1, 'glass');
  draw([inset(RAIL), inset(PEAK)], 1, 'glass');
  draw([up(BACK0), inset(RAIL)], 1, 'glass');
  // the cover of the bed, a hand's breadth inside the edge, with its slats
  const deck = (t: number, x: number): V3 => { const m = between(BACK0, TAIL0, t), e = between(RAIL, T, t); return up(between(m, e, x / e[0])); };
  const rim = (t: number): number => mix(0.725, 0.885, t);
  draw([deck(0.14, 0), deck(0.14, rim(0.14)), deck(0.97, rim(0.97)), deck(0.97, 0)], 1); // of the steel round it: a dim line beside the bright edge would break it up from the side
  for (const t of [0.306, 0.472, 0.638, 0.804]) draw([deck(t, 0), deck(t, rim(t))], 3, 'trim');

  // ---- the nose: the light bar from corner to corner, and the headlamps in the slot under the steel
  const bar = (k: number, out = 0.006): V3[] => edge.map((q, i): V3 => { const p = between(q, chin[i], k); return [p[0] + (i ? 0 : out), p[1], p[2] + out]; });
  draw(bar(0), 1);
  draw(bar(0.13), 1);
  draw(bar(1), 1);
  draw([bar(0)[0], bar(1)[0]], 1);
  draw([bar(0.13)[1], bar(1)[1]], 2);
  // the bumper: its top edge, its face, its foot; the slot above it is dark
  const lip: V3[] = [[1.0, 0.64, 2.26], [0.985, 0.64, 2.4], [0.6, 0.625, 2.65], [0, 0.62, 2.6905]];
  const keel: V3[] = [[1.0, 0.36, 2.26], [0.965, 0.33, 2.36], [0.59, 0.345, 2.6], [0, 0.35, 2.64]];
  const back = (p: V3[], y: number): V3[] => p.map(([x, , z]): V3 => [x * 0.93, y, z - 0.07]);
  const f = new Panels();
  f.strip(lip, keel, [0.4, 0, 1]).strip(lip, back(lip, 0.625), UP).strip(back(lip, 0.625).slice(1), back(lip, 0.69).slice(1), AHEAD);
  f.strip(keel, keel.map(([x, y]): V3 => [Math.min(x, WELL), y, 2.2]), DOWN);
  f.face([lip[0], keel[0], [WELL, 0.36, 2.26], [WELL, 0.64, 2.26]], BACK);
  c.shell({ v: f.v, t: f.t }, 'trim');
  const proud = (p: V3[], z = 0.004): V3[] => p.map((q): V3 => [q[0] ? q[0] + 0.003 : 0, q[1], q[2] + z]);
  draw(proud(lip), 1, 'trim');
  draw(proud(keel), 1, 'trim');
  draw(proud([lip[0], keel[0]]), 1, 'trim');
  draw(proud([lip[1], keel[1]]), 2, 'trim');
  const face = (x: number, k: number): V3 => { const p = between(between(lip[3], keel[3], k), between(lip[2], keel[2], k), x / 0.6); return [x, p[1], p[2] + 0.006]; };
  draw([face(0, 0.36), face(0.56, 0.36), face(0.5, 0.8), face(0, 0.8)], 1, 'trim');
  draw([face(0, 0.58), face(0.53, 0.58)], 3, 'trim');

  // ---- the tail: a black band with the light bar over the gate, a stepped bumper
  const rear = (x: number, y: number): V3 => { const p = between(T, heel, (1.345 - y) / 0.705); return [x * p[0], y, p[2] - 0.006]; };
  draw([rear(1, 1.342), rear(1, 0.64)], 1);
  draw([rear(0, 1.215), rear(1, 1.215)], 1);
  draw([rear(0, 0.64), rear(1, 0.64)], 1);
  const g = new Panels(), DEEP = -2.84, STEP = 0.5;
  const top: V3[] = [[1.0, 0.61, -2.3], [0.99, 0.61, -2.86], [0.93, 0.61, -2.96], [0.42, 0.61, -2.985]];
  const low: V3[] = [[1.0, 0.32, -2.28], [0.98, 0.385, -2.72], [0.93, 0.43, -2.93], [0.42, 0.43, -2.965], [0, 0.43, -2.965]];
  const step: V3[] = [[0.42, STEP, -2.978], [0, STEP, -2.978]];
  g.strip(top, low.slice(0, 4), [0.4, 0, -1]).strip(step, low.slice(3), BACK);
  g.strip(top, top.map(([x, y], i): V3 => [Math.min(x, 0.86), y, i ? DEEP : -2.3]), UP);
  g.face([top[3], step[0], [0.42, STEP, DEEP], [0.42, 0.61, DEEP]], [-1, 0, 0]);
  g.face([...step, [0, STEP, DEEP], [0.42, STEP, DEEP]], UP);
  g.face([[0, STEP, DEEP], [0.86, STEP, DEEP], [0.86, 0.66, DEEP], [0, 0.66, DEEP]], BACK);
  g.strip(low, [[WELL, 0.36, -2.28], [WELL, 0.36, -2.4], [WELL, 0.36, -2.6], [0.42, 0.36, -2.7], [0, 0.36, -2.7]], DOWN);
  g.face([top[0], low[0], [WELL, 0.32, -2.28], [WELL, 0.61, -2.3]], AHEAD);
  c.shell({ v: g.v, t: g.t }, 'trim');
  draw(proud([...top, ...step], -0.004), 1, 'trim');
  draw(proud(low, -0.004), 1, 'trim');
  draw(proud([top[0], low[0]], -0.004), 1, 'trim');
  draw(proud([top[2], low[2]], -0.004), 2, 'trim');

  // ---- mirrors: wedges with the point ahead
  const m = new Panels(), glass: V3[] = [[1.02, 1.27, 0.93], [1.2, 1.3, 0.9], [1.206, 1.4, 0.9], [1.05, 1.435, 0.93]], point: V3 = [1.1, 1.3, 1.2];
  m.face(glass, BACK);
  ([[0, 1, DOWN], [1, 2, LEFT], [2, 3, UP], [3, 0, [-1, 0, 0]]] as [number, number, V3][]).forEach(([i, j, out]) => m.face([glass[i], glass[j], point], out));
  c.shell({ v: m.v, t: m.t }, 'trim');
  draw(glass, 1, 'trim', true);
  draw([glass[1], point, glass[3]], 1, 'trim');
  draw([point, glass[2]], 2, 'trim');
  draw([[0.955, 1.22, 1.02], [1.05, 1.28, 1.0]], 2, 'trim');

  const over = bar(0.02, 0.008).reverse(), under = bar(0.11, 0.008);
  return {
    id: 'tesla-cybertruck',
    credit: {
      title: 'Cybertruck', author: 'Onur',
      source: 'https://sketchfab.com/3d-models/cybertruck-558ea6c828e64a87ae25ade1531c4180',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.6, spokes: 14, grooves: 2, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      // lenses across the middle go from the centre outwards and back, so that their halves join
      head: [[...over, ...under], [[0.42, 0.63, 2.66], [0.86, 0.645, 2.48], [0.86, 0.672, 2.46], [0.42, 0.662, 2.64]]],
      tail: [[rear(0, 1.29), rear(0.985, 1.29), rear(0.985, 1.268), rear(0, 1.268)], [[0.68, 0.615, -2.885], [0.88, 0.615, -2.88], [0.88, 0.637, -2.88], [0.68, 0.637, -2.885]]],
      reverse: [[[0.48, 0.615, -2.885], [0.64, 0.615, -2.885], [0.64, 0.637, -2.885], [0.48, 0.637, -2.885]]],
      beam: [0.655, 2.62],
    },
  };
}
