import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import type { V3 } from './views';

/**
 * Land Rover Defender 90 Station Wagon of the 1990s, drawn by hand on the
 * measurements of the 3D model "Land Rover Defender 90 Lowpoly" by kekis69
 * (CC BY 4.0). A car of flat panels: a few planes placed by hand are truer to
 * it, and lighter, than the surface fromModel.ts would melt together.
 *
 * The model, scaled to the real wheelbase, was 4% narrow, 2% low and its
 * overhangs 5-8% short of the handbook: corrected here. Added from
 * photographs, because the model has neither: the spare wheel on the rear
 * door and the alpine windows in the edge of the roof. The spare is in the
 * middle of the tail, while the real one sits a hand's breadth to one side:
 * the format is symmetrical. Left out: lettering, number plate, inside,
 * exhaust, wipers.
 *
 * x to the left, y from the ground, z forward, axles at ±1.18.
 */
type P = [number, number];

/** along the car: the model's overhangs brought to the real length */
const Z = (z: number): number => (z > 1.18 ? 1.18 + (z - 1.18) * 1.05 : z < -1.18 ? -1.18 + (z + 1.18) * 1.082 : z);
const TAIL = Z(-1.82), NOSE = Z(1.675), SILL = 0.48;

/** the flank from the sill up: half width at a height */
const FLANK: P[] = [[0.835, 1.03], [0.8, 1.108], [0.765, 1.225], [0.692, 1.764], [0.678, 1.87]];
const side = (y: number): number => {
  if (y <= FLANK[0][1]) return FLANK[0][0];
  const i = FLANK.findIndex((p) => p[1] >= y), [x0, y0] = FLANK[i - 1], [x1, y1] = FLANK[i];
  return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
};
/** the upright windscreen: how far forward it is at a height */
const screen = (y: number): number => 0.54 - (y - 1.225) * (y > 1.764 ? 0.462 : 0.4453);

/** the arches as seen from the side: the edge of the opening, and the edge of the flare round it; back to front */
const ARCHES: { open: P[]; flare: P[] }[] = [
  {
    open: [[-1.596, 0.548], [-1.568, 0.666], [-1.48, 0.806], [-1.416, 0.848], [-1.35, 0.86], [-1.0, 0.858], [-0.92, 0.844], [-0.86, 0.798], [-0.764, 0.59], [-0.728, SILL]],
    flare: [[-1.648, 0.548], [-1.62, 0.694], [-1.564, 0.822], [-1.484, 0.922], [-1.43, 0.944], [-0.904, 0.944], [-0.846, 0.922], [-0.796, 0.834], [-0.704, 0.62], [-0.672, SILL]],
  },
  {
    open: [[0.716, SILL], [0.76, 0.58], [0.856, 0.8], [0.91, 0.85], [0.98, 0.864], [1.34, 0.866], [1.42, 0.85], [1.47, 0.806], [1.51, 0.738], [1.574, 0.568]],
    flare: [[0.666, SILL], [0.7, 0.6], [0.79, 0.822], [0.84, 0.924], [0.896, 0.948], [1.416, 0.948], [1.47, 0.924], [1.546, 0.828], [1.596, 0.714], [1.624, 0.568]],
  },
];

export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** flat pieces that share their corners, each facing the way it is told */
export class Panels {
  readonly v: V3[] = [];
  readonly t: [number, number, number][] = [];
  face(p: V3[], out: V3): this {
    const o = this.v.push(...p) - p.length;
    for (let i = 2; i < p.length; i++) {
      const n = cross(minus(p[i - 1], p[0]), minus(p[i], p[0])), k = n[0] * out[0] + n[1] * out[1] + n[2] * out[2];
      if (Math.hypot(...n) > 1e-9) this.t.push(k >= 0 ? [o, o + i - 1, o + i] : [o, o + i, o + i - 1]);
    }
    return this;
  }
  /** between two edges with as many points each */
  strip(a: V3[], b: V3[], out: V3): this {
    for (let i = 1; i < a.length; i++) this.face([a[i - 1], a[i], b[i], b[i - 1]], out);
    return this;
  }
}

export const circle = (x: number, y: number, z: number, r: number, n = 12): V3[] =>
  Array.from({ length: n }, (_, i): V3 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI), z]);
const LEFT: V3 = [1, 0, 0], RIGHT: V3 = [-1, 0, 0], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];

export function defender90(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line on the flank, the nose or the tail, given as seen from there */
  const flank = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([z, y]): V3 => [side(y) + 0.004, y, Z(z)]), rank, tone, closed);
  const nose = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([x, y]): V3 => [x, y, NOSE + 0.004]), rank, tone, closed);
  const tail = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([x, y]): V3 => [x, y, TAIL - 0.004]), rank, tone, closed);

  // ---- the body below the waist
  const b = new Panels();
  const W = FLANK[0][0], S = FLANK[0][1], IN = 0.55, RIM = 0.895;
  const at = (x: number, p: P[]): V3[] => p.map(([z, y]): V3 => [x, y, Z(z)]);
  const foot: P[] = [[-1.82, 0.62], ...ARCHES[0].flare, ...ARCHES[1].flare, [1.675, 0.6]];
  b.strip(at(W, foot), at(W, foot.map(([z]): P => [z, S])), LEFT);
  // the wells and the floor are dark like the chassis: in the body colour their edges read as stray lines by the wheels
  const u = new Panels();
  for (const { open, flare } of ARCHES) {
    b.strip(at(W, flare), at(RIM, open), LEFT);
    // the well: its roof and its two ends, facing the wheel
    const wheel: V3 = [0.7, 0.45, Z((open[0][0] + open[9][0]) / 2)];
    const o = at(RIM, open), i = at(IN, open);
    for (let k = 1; k < o.length; k++) u.face([o[k - 1], o[k], i[k], i[k - 1]], minus(wheel, o[k]));
  }
  const END = Z(-1.6); // short of the bumper, or its edge shows under it
  u.face([[IN, 0.44, END], [IN, 0.44, NOSE], [IN, 1, NOSE], [IN, 1, END]], LEFT);
  u.face([[0, 0.44, END], [IN, 0.44, END], [IN, 0.44, NOSE], [0, 0.44, NOSE]], DOWN);
  // shoulder, waist and the sides of the cabin
  const along = (i: number, to: number): V3[] => [[FLANK[i][0], FLANK[i][1], TAIL], [FLANK[i][0], FLANK[i][1], to]];
  b.strip(along(0, NOSE), along(1, NOSE), [1, 0.5, 0]);
  b.strip(along(1, 0.54), along(2, 0.54), LEFT);
  b.strip(along(2, 0.54), along(3, screen(1.764)), LEFT);
  // front wing, and the bonnet: a raised middle that narrows towards the nose
  const RIDGE: V3[] = [[0.61, 1.232, 0.54], [0.47, 1.186, Z(1.44)], [0.43, 1.158, Z(1.6)], [0.41, 1.114, NOSE]];
  const EDGE: V3[] = [[0.74, 1.114, 0.54], [0.53, 1.112, Z(1.44)], [0.48, 1.111, Z(1.6)], [0.45, 1.108, NOSE]];
  const middle = (p: V3[]): V3[] => p.map((q): V3 => [0, q[1], q[2]]);
  b.strip(middle(RIDGE), RIDGE, UP);
  b.strip(RIDGE, EDGE, [0.5, 1, 0]);
  b.strip(EDGE, EDGE.map((q): V3 => [0.8, 1.108, q[2]]), UP);
  // front, back, and the windscreen down to the bonnet
  b.face([[0, 0.6, NOSE], [W, 0.6, NOSE], [W, S, NOSE], [0.8, 1.108, NOSE], [0.45, 1.108, NOSE], [0.41, 1.114, NOSE], [0, 1.114, NOSE]], AHEAD);
  b.face([[0, 0.62, TAIL], [W, 0.62, TAIL], [W, S, TAIL], ...FLANK.slice(1, 4).map((p): V3 => [p[0], p[1], TAIL]), [0, 1.764, TAIL]], BACK);
  b.face([[0, 1.1, 0.54], [0.8, 1.108, 0.54], [0.765, 1.225, 0.54], [0.692, 1.764, 0.3], [0, 1.764, 0.3]], AHEAD);
  c.shell({ v: b.v, t: b.t }, 'body');
  c.shell({ v: u.v, t: u.t }, 'trim');

  // ---- the roof, white, with its long corners cut
  const r = new Panels(), BEND = -0.396;
  const R3: V3[] = [[0.692, 1.764, TAIL], [0.692, 1.764, BEND], [0.692, 1.764, 0.3]];
  const R4: V3[] = [[0.678, 1.87, TAIL], [0.678, 1.87, BEND], [0.66, 1.862, 0.236]];
  const R5: V3[] = [[0.587, 1.963, TAIL], [0.587, 1.963, BEND], [0.56, 1.892, 0.18]];
  r.strip(R3, R4, LEFT).strip(R4, R5, [1, 1, 0]).strip(R5, middle(R5), UP);
  r.face([R3[2], R4[2], R5[2], [0, 1.892, 0.18], [0, 1.764, 0.3]], AHEAD);
  r.face([R3[0], R4[0], R5[0], [0, 1.963, TAIL], [0, 1.764, TAIL]], BACK);
  c.shell({ v: r.v, t: r.t }, 'second');
  draw(R3, 1, 'second');
  draw(R4, 2, 'second');
  draw(R5, 1, 'second');
  // a little proud: from the chase camera the roof falls away along the view, and hid this edge by pieces
  draw([[0, 1.904, 0.18], [R5[2][0], 1.904, 0.18], R4[2], R3[2]], 1, 'second');
  draw([[0, 1.963, TAIL], R5[0], R4[0], R3[0]], 1, 'second');
  // the alpine windows
  const cant = (k: number, z: number): V3 => [0.678 - 0.091 * k + 0.003, 1.87 + 0.093 * k + 0.003, z];
  draw([cant(0.1, -1.54), cant(0.88, -1.5), cant(0.88, -0.52), cant(0.1, -0.48)], 1, 'glass', true);

  // ---- glass
  flank([[-1.672, 1.29], [-1.672, 1.694], [-1.63, 1.73], [-0.614, 1.73], [-0.572, 1.694], [-0.572, 1.29], [-0.614, 1.254], [-1.63, 1.254]], 1, 'glass', true);
  flank([[-1.122, 1.254], [-1.122, 1.73]], 2, 'glass');
  flank([[-0.326, 1.27], [-0.326, 1.7], [-0.306, 1.722], [0.214, 1.722], [0.248, 1.69], [0.4, 1.4], [0.42, 1.254], [-0.306, 1.254]], 1, 'glass', true);
  const pane = ([x, y]: P): V3 => [x, y, screen(y) + 0.006];
  draw(([[0, 1.812], [0.625, 1.812], [0.65, 1.79], [0.69, 1.44], [0.672, 1.42], [0, 1.42]] as P[]).map(pane), 1, 'glass');
  draw(([[0.045, 1.362], [0.665, 1.362], [0.665, 1.27], [0.045, 1.27]] as P[]).map(pane), 2, 'body', true); // the vent flaps under it

  // ---- the lines of the flank
  flank([[-1.82, 1.108], [1.675, 1.108]], 1);
  flank([[-1.82, 1.225], [BEND, 1.225]], 1);
  draw([[0.765, 1.225, 0.544], [0.692, 1.764, 0.304]], 1);
  flank([[BEND, 1.764], [BEND, 1.225], [BEND, 1.108], [BEND, 1.03], [BEND, SILL]], 1);
  flank([[0.262, 1.75], [0.48, 1.25], [0.48, 1.108], [0.48, 1.03], [0.48, SILL]], 1);
  flank([ARCHES[0].flare[9], ARCHES[1].flare[0]], 1);
  // the flares run on into the lower edge of the flank, behind the rear wheel and ahead of the front one
  for (const { open } of ARCHES) draw(at(RIM, open), 1);
  draw(at(W + 0.002, [[-1.82, 0.62], ...ARCHES[0].flare]), 1);
  draw(at(W + 0.002, [...ARCHES[1].flare, [1.675, 0.6]]), 1);
  // exposed hinges, handle, the intake on the wing
  for (const y of [0.67, 1.165]) flank([[0.42, y - 0.035], [0.42, y + 0.035], [0.53, y + 0.035], [0.53, y - 0.035]], 2, 'trim', true);
  flank([[-0.3, 0.96], [-0.3, 0.99], [-0.12, 0.99], [-0.12, 0.96]], 2, 'trim', true);
  flank([[0.594, 1.022], [0.714, 1.022], [0.682, 0.894], [0.594, 0.894]], 2, 'trim', true);

  // ---- bonnet
  draw(RIDGE.map((p): V3 => [p[0], p[1] + 0.003, p[2]]), 2);
  draw(EDGE.map((p): V3 => [p[0], p[1] + 0.003, p[2]]), 1);
  draw([[0, 1.236, 0.544], [0.61, 1.236, 0.544], [0.74, 1.118, 0.544], [0.8, 1.112, 0.544]], 1);

  // ---- the flat front: lamps in square panels on either side of the grille
  nose([[0, 1.108], [0.8, 1.108], [W, S], [W, 0.6]], 1);
  nose([[0, 1.024], [0.79, 1.024], [0.79, 0.69], [0, 0.69]], 1);
  nose([[0.42, 1.024], [0.42, 0.69]], 1);
  for (const y of [0.976, 0.928, 0.88, 0.832, 0.784, 0.736]) nose([[0, y], [0.42, y]], 2, 'trim');
  for (const y of [0.944, 0.818]) draw(circle(0.728, y, NOSE + 0.004, 0.03, 8), 2, 'chrome', true);

  // ---- bumpers: a beam at each end
  const beam = (x: number, y0: number, y1: number, z0: number, z1: number, bevel: number): void => {
    const p = new Panels(), out: V3 = z1 > z0 ? AHEAD : BACK;
    const lo: V3[] = [[0, y0, z1], [x - bevel, y0, z1], [x, y0, z1 + (z0 - z1) * 0.6], [x, y0, z0], [0, y0, z0]], hi = lo.map((q): V3 => [q[0], y1, q[2]]);
    p.face([lo[0], lo[1], hi[1], hi[0]], out).face([lo[1], lo[2], hi[2], hi[1]], [1, 0, out[2]]).face([lo[2], lo[3], hi[3], hi[2]], LEFT);
    p.face(hi, UP).face(lo, DOWN).face([lo[3], lo[4], hi[4], hi[3]], [0, 0, -out[2]]);
    c.shell({ v: p.v, t: p.t }, 'trim');
    draw(hi.slice(0, 4), 1, 'trim');
    draw(lo.slice(0, 4), 1, 'trim');
    draw([lo[1], hi[1]], 2, 'trim');
    draw([lo[2], hi[2]], 2, 'trim');
  };
  beam(0.868, 0.495, 0.614, NOSE, Z(1.77), 0.04);
  beam(0.868, 0.56, 0.68, TAIL, Z(-1.866), 0.01);

  // ---- the back: one door between two narrow windows
  tail([[0, 0.71], [0.407, 0.71], [0.407, 1.8], [0.35, 1.87], [0, 1.87]], 1);
  tail([[0, 1.816], [0.3, 1.816], [0.322, 1.795], [0.322, 1.33], [0, 1.33]], 1, 'glass');
  tail([[0.44, 1.7], [0.47, 1.732], [0.62, 1.732], [0.655, 1.69], [0.69, 1.35], [0.66, 1.312], [0.48, 1.312], [0.45, 1.35]], 1, 'glass', true);
  tail([[W, 0.68], [W, S], [0.8, 1.108], [0.765, 1.225], [0.692, 1.764]], 1);
  tail([[0.407, 1.225], [0.765, 1.225]], 2);

  // ---- the spare wheel on the door
  const HUB = 1.085, R = 0.367, OUT = -2.083, N = 10;
  const arc = (z: number, k: number): V3[] => Array.from({ length: N + 1 }, (_, i): V3 => [i % N ? k * Math.sin((i / N) * Math.PI) : 0, HUB + k * Math.cos((i / N) * Math.PI), z]);
  const w = new Panels(), rings = [arc(TAIL - 0.02, 0.33), arc(TAIL - 0.05, R), arc(OUT + 0.03, R), arc(OUT, 0.33), arc(OUT + 0.005, 0.215)];
  for (let k = 1; k < rings.length; k++) for (let i = 1; i <= N; i++) {
    const a = ((i - 0.5) / N) * Math.PI;
    w.face([rings[k - 1][i - 1], rings[k - 1][i], rings[k][i], rings[k][i - 1]], k > 2 ? BACK : [Math.sin(a), Math.cos(a), 0]);
  }
  w.face(rings[4], BACK);
  c.shell({ v: w.v, t: w.t }, 'trim');
  draw(arc(OUT, 0.33), 1, 'trim');
  draw(arc(OUT, 0.215), 1, 'chrome');
  draw(arc(OUT, 0.07), 2, 'chrome');
  for (const a of [0.3, 1.1, 1.9, 2.7]) draw([0.13, 0.175].map((k): V3 => [k * Math.sin(a), HUB + k * Math.cos(a), OUT]), 2, 'chrome');

  // ---- mirrors on their arms, mud flaps
  const m = new Panels();
  const plate = (z: number): V3[] => [[0.83, 1.2, z], [0.965, 1.2, z - 0.02], [0.965, 1.44, z - 0.02], [0.83, 1.44, z]];
  const [behind, front] = [plate(0.36), plate(0.42)];
  m.face(front, AHEAD).face(behind, BACK);
  ([[1, LEFT], [2, UP], [3, RIGHT], [0, DOWN]] as const).forEach(([i, out]) => m.face([behind[i], behind[(i + 1) % 4], front[(i + 1) % 4], front[i]], out));
  c.shell({ v: m.v, t: m.t }, 'trim');
  draw(behind, 1, 'trim', true);
  draw(front, 2, 'trim', true);
  draw([[0.8, 1.17, 0.44], [0.88, 1.2, 0.39]], 2, 'trim');
  const flap = (z: number, rank: Rank): void => { c.plate([[0.62, 0.55, Z(z)], [0.84, 0.55, Z(z)], [0.84, 0.25, Z(z)], [0.62, 0.25, Z(z)]], rank, 'trim'); };
  flap(-1.665, 2);
  flap(0.68, 3);

  const y = 0.877;
  return {
    id: 'land-rover-defender-90',
    credit: {
      title: 'Land Rover Defender 90 Lowpoly', author: 'kekis69',
      source: 'https://sketchfab.com/3d-models/land-rover-defender-90-lowpoly-88e5f30687ec4d508cebafa876e014d6',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.6, spokes: 0, grooves: 3 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [circle(0.575, y, NOSE + 0.006, 0.098)],
      tail: [circle(0.747, 1.045, TAIL - 0.006, 0.04, 8), circle(0.747, 0.78, TAIL - 0.006, 0.04, 8)],
      reverse: [circle(0.61, 0.78, TAIL - 0.006, 0.045, 8)],
      beam: [y, NOSE],
    },
  };
}
