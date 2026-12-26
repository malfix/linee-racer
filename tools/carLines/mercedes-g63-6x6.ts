import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, resized, taller } from './build';
import type { CarDrawing } from './encode';
import { circle, minus, Panels } from './land-rover-defender-90';
import type { V3 } from './views';

/**
 * Mercedes-Benz G 63 AMG 6x6 (2013), drawn by hand: no 3D model with a usable
 * licence was found. Length, width, height, the three axles (3.12 m, then
 * 1.10 m) and the tyres are the published ones; every other measure was read
 * off press photographs (a side view with the axles as its scale, the front,
 * the tail), so it is good to a few centimetres.
 *
 * The front overhang is 0.87 m, as in the photographs, where the flares are
 * round the wheels: the maker's table says 0.82. The photographs gave a car
 * 2.21 m high: the maker says 2.28, and what is over the axles is drawn 4% taller.
 * Left out: badges, number plates, wipers, exhausts, the light bars of the
 * visor, the tyre pressure lines over the rear axles, the emblem in the ring of
 * the grille. The flares are black on most cars: here they take the paint,
 * because drawn as dark as the tyres they vanished among them from afar.
 *
 * x to the left, y from the ground, z forward; axles at 1.835, -1.285, -2.385
 * (z = 0 is half way to the middle of the rear pair, where the physics has its
 * only rear axle).
 */
type P = [number, number];

const LEFT: V3 = [1, 0, 0], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
const NOSE = 2.47, TAIL = -3.04, FRONT = 2.705, END = -3.17;
/** half widths: the flank, the flares */
const W = 0.85, FLARE = 1.055;
/** the crease under the windows, the roof gutter, the edge of the load bed */
const CREASE = 1.405, GUTTER = 2.03, RAIL = 1.595;
const AXLES = [1.835, -1.285, -2.385];

/** the flank above the crease leans in */
const side = (y: number): number => (y <= CREASE ? W : W - ((y - CREASE) * 0.065) / (GUTTER - CREASE));
/** the flat windscreen, how far forward at a height; the back of the cab */
const screen = (y: number): number => 1.2 - ((y - 1.42) * 0.27) / 0.58;
const back = (y: number): number => (y <= RAIL ? -1.3 : -1.3 + ((y - RAIL) * 0.26) / (GUTTER - RAIL));

/** the flares from the side, front to back: where they leave the flank, and the edge over the wheels */
const FLARES: { top: P[]; open: P[] }[] = [
  {
    top: [[2.45, 0.6], [2.3, 0.9], [2.16, 1.1], [2.05, 1.145], [1.57, 1.15], [1.48, 1.1], [1.21, 0.62]],
    open: [[2.33, 0.6], [2.2, 0.86], [2.1, 1.01], [2.02, 1.05], [1.62, 1.055], [1.53, 1.01], [1.29, 0.6]],
  },
  {
    // one flare over both rear wheels, lower between them
    top: [[-0.61, 0.6], [-0.9, 1.12], [-0.99, 1.18], [-1.515, 1.18], [-1.6, 1.15], [-2.06, 1.15], [-2.14, 1.18], [-2.61, 1.18], [-2.69, 1.13], [-2.86, 0.8]],
    open: [[-0.79, 0.6], [-1.01, 1.02], [-1.1, 1.08], [-1.5, 1.08], [-1.58, 1.035], [-2.08, 1.035], [-2.16, 1.08], [-2.55, 1.08], [-2.62, 1.03], [-2.8, 0.78]],
  },
];

export function mercedesG636x6(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  const at = (x: number, p: P[]): V3[] => p.map(([z, y]): V3 => [x, y, z]);
  const flank = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([z, y]): V3 => [side(y) + 0.005, y, z]), rank, tone, closed);
  const facing = (z: number, p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([x, y]): V3 => [x, y, z]), rank, tone, closed);

  // ---- the body: flanks between the flares and the crease, wings, cab
  const b = new Panels();
  const [front, rear] = FLARES;
  /** upper edge of the flank: the crease, and forward of the cab the edge of the wing */
  const brow = (z: number): number => (z <= 1.2 ? CREASE : CREASE - ((z - 1.2) * 0.125) / 1.27);
  const foot: P[] = [[NOSE, 0.6], ...front.top, [1.2, 0.62], ...rear.top, [TAIL, 0.8]];
  b.strip(at(W, foot), foot.map(([z]): V3 => [W, brow(z), z]), LEFT);
  const LOWER: V3[] = [[W, CREASE, back(CREASE)], [W, CREASE, 1.2]], UPPER: V3[] = [[side(GUTTER), GUTTER, back(GUTTER)], [side(GUTTER), GUTTER, screen(GUTTER)]];
  const HIP: V3 = [side(RAIL), RAIL, back(RAIL)];
  b.face([LOWER[0], LOWER[1], UPPER[1], UPPER[0], HIP], LEFT);
  // the bonnet: a middle raised above the wings, rounded off at the nose
  const WING: V3[] = [[W, CREASE, 1.2], [W, brow(NOSE), NOSE]];
  const BONNET: V3[] = [[0.66, 1.465, 1.2], [0.63, 1.385, 2.3], [0.62, 1.3, NOSE]];
  const middle = (p: V3[], lift = 0.015): V3[] => p.map((q): V3 => [0, q[1] + lift, q[2]]);
  b.strip(middle(BONNET), BONNET, UP);
  b.strip(BONNET, [WING[0], [W, brow(2.3), 2.3], WING[1]], UP);
  b.face([[0, 0.6, NOSE], [W, 0.6, NOSE], WING[1], BONNET[2], [0, 1.315, NOSE]], AHEAD);
  b.face([[0, 1.42, 1.2], [W, CREASE, 1.2], UPPER[1], [0, GUTTER, screen(GUTTER)]], AHEAD);
  // the roof
  const CANT: V3[] = [[0.72, 2.115, -1.02], [0.72, 2.115, 0.9]];
  b.strip(UPPER, CANT, [1, 1, 0]).strip(CANT, middle(CANT, 0.05), UP);
  b.face([UPPER[1], CANT[1], [0, 2.165, 0.9], [0, GUTTER, 0.93]], AHEAD);
  b.face([UPPER[0], CANT[0], [0, 2.165, -1.02], [0, GUTTER, back(GUTTER)]], BACK);
  // the back of the cab, down into the bed
  b.face([UPPER[0], HIP, [0, RAIL, HIP[2]], [0, GUTTER, UPPER[0][2]]], BACK);
  // the load bed: its sides lean in above the crease and have a thickness
  const EDGE: V3[] = [[W, CREASE, back(0)], [W, CREASE, TAIL]], TOP: V3[] = [[0.8, RAIL, HIP[2]], [0.8, RAIL, TAIL + 0.06]], INNER: V3[] = [[0.71, RAIL, HIP[2]], [0.71, RAIL, TAIL + 0.14]];
  b.strip(EDGE, TOP, LEFT).strip(TOP, INNER, UP);
  b.face([TOP[1], INNER[1], [0, RAIL, TAIL + 0.14], [0, RAIL, TAIL + 0.06]], UP);
  b.face([EDGE[1], TOP[1], [0, RAIL, TAIL + 0.06], [0, CREASE, TAIL]], BACK);
  b.face([[0, 0.8, TAIL], [W, 0.8, TAIL], [W, CREASE, TAIL], [0, CREASE, TAIL]], BACK);
  c.shell({ v: b.v, t: b.t }, 'body');

  // ---- the flares; and the dark parts: inside of the bed, wells, floor, axles
  const g = new Panels(), u = new Panels(), FLOOR = 1.2;
  const low = (p: V3): V3 => [p[0], FLOOR, p[2]];
  u.face([INNER[0], INNER[1], low(INNER[1]), low(INNER[0])], [-1, 0, 0]);
  u.face([INNER[1], [0, RAIL, INNER[1][2]], [0, FLOOR, INNER[1][2]], low(INNER[1])], AHEAD);
  u.face([low(INNER[0]), low(INNER[1]), [0, FLOOR, INNER[1][2]], [0, FLOOR, INNER[0][2]]], UP);
  u.face([[0, RAIL, HIP[2]], INNER[0], low(INNER[0]), [0, FLOOR, HIP[2]]], BACK);
  const IN = 0.5;
  for (const { top, open } of FLARES) {
    // the outer face stands a little inside the line on the flank, seen from the side
    const lip = top.map(([z, y], i): P => [z + (open[i][0] - z) * 0.18, y + (open[i][1] - y) * 0.18]);
    g.strip(at(W, top), at(FLARE - 0.03, lip), UP);
    g.strip(at(FLARE - 0.03, lip), at(FLARE, open), LEFT);
    const o = at(FLARE, open), i = at(IN, open), hub: V3 = [0.75, 0.6, (open[0][0] + open[open.length - 1][0]) / 2];
    for (let k = 1; k < o.length; k++) u.face([o[k - 1], o[k], i[k], i[k - 1]], minus(hub, o[k]));
    // the tail end of the rear flare is open to the eye: its edge goes back in to the flank
    const end = top[top.length - 1], bare: V3[] = end[0] < TAIL + 0.3 ? [[W + 0.003, end[1], end[0]]] : [];
    draw([...at(FLARE - 0.028, lip), ...bare], 1);
    draw(at(FLARE + 0.002, open), 1);
  }
  u.face([[IN, 0.6, NOSE], [IN, 0.6, TAIL], [IN, 1.15, TAIL], [IN, 1.15, NOSE]], LEFT);
  u.face([[0, 0.6, NOSE], [IN, 0.6, NOSE], [IN, 0.6, TAIL], [0, 0.6, TAIL]], DOWN);
  u.face([[IN, 0.6, 1.25], [W, 0.6, 1.25], [W, 0.6, -0.65], [IN, 0.6, -0.65]], DOWN);
  // portal axles: the beam runs above the middle of the wheels
  for (const z of AXLES) {
    const r = 0.075, y = 0.56, x = 0.72;
    const q: P[] = [[z + r, y - r], [z + r, y + r], [z - r, y + r], [z - r, y - r]];
    q.forEach((a, k) => { const e = q[(k + 1) % 4]; u.face([[0, a[1], a[0]], [x, a[1], a[0]], [x, e[1], e[0]], [0, e[1], e[0]]], [0, (a[1] + e[1]) / 2 - y, (a[0] + e[0]) / 2 - z]); });
  }
  c.shell({ v: g.v, t: g.t }, 'body');
  c.shell({ v: u.v, t: u.t }, 'trim');
  draw([[0, RAIL + 0.004, INNER[1][2]], [0.71, RAIL + 0.004, INNER[1][2]], [0.71, RAIL + 0.004, HIP[2]]], 1);

  // ---- edges of the cab and of the bed
  const lifted = (p: V3[]): V3[] => p.map((q): V3 => [q[0] + 0.003, q[1] + 0.003, q[2]]);
  draw(lifted([...UPPER].reverse()), 1);
  draw(lifted([UPPER[0], HIP, LOWER[0]]), 1);
  draw([[0, 2.17, -1.022], [0.72, 2.12, -1.022], UPPER[0]], 1);
  draw(lifted([WING[1], WING[0]]), 1);
  flank([[1.2, CREASE], [TAIL, CREASE]], 2);
  draw([[0, RAIL + 0.003, TAIL + 0.058], [0.8, RAIL + 0.003, TAIL + 0.058], [0.803, RAIL + 0.003, HIP[2]]], 1);
  draw([[W + 0.003, 0.8, TAIL - 0.003], [W + 0.003, CREASE, TAIL - 0.003], [0.8, RAIL, TAIL + 0.055]], 1);
  facing(TAIL - 0.004, [[0, CREASE], [W, CREASE]], 2);
  // the rubbing strip, all along
  flank([[2.3, 1.225], [TAIL, 1.225]], 1, 'trim');

  // ---- windscreen, its pillars, the visor over it
  const pane = ([x, y]: P): V3 => [x, y, screen(y) + 0.008];
  draw(([[0, 1.475], [0.74, 1.475], [0.775, 1.51], [0.735, 1.97], [0, 1.97]] as P[]).map(pane), 1, 'glass');
  draw([[W + 0.003, CREASE, 1.205], [side(GUTTER) + 0.003, GUTTER, screen(GUTTER) + 0.005]], 1);
  const v = new Panels();
  const VISOR: V3[] = [[0.79, 1.99, 1.07], [0.79, 2.05, 1.07], [0.75, 2.175, 0.72], [0.79, 2.03, 0.72]];
  v.face(VISOR, LEFT).strip([VISOR[0], VISOR[1], VISOR[2]], [0, 1, 2].map((i): V3 => [0, VISOR[i][1] + (i === 2 ? 0.01 : 0.02), VISOR[i][2] + (i === 2 ? 0 : 0.03)]), [0, 0.5, 1]);
  v.face([VISOR[0], VISOR[3], [0, 2.03, 0.72], [0, 2.01, 1.1]], DOWN).face([VISOR[2], VISOR[3], [0, 2.03, 0.72], [0, 2.185, 0.72]], BACK);
  c.shell({ v: v.v, t: v.t }, 'trim');
  draw([[0, 2.01, 1.102], ...VISOR.slice(0, 1)], 1, 'trim');
  draw([[0, 2.07, 1.102], VISOR[1], VISOR[2], [0, 2.188, 0.72]], 1, 'trim');

  // ---- side windows and doors
  flank([[0.88, 1.95], [0.27, 1.95], [0.25, 1.93], [0.25, 1.5], [0.28, 1.475], [1.06, 1.475], [1.08, 1.51]], 1, 'glass', true);
  flank([[0.1, 1.95], [-0.56, 1.95], [-0.585, 1.925], [-0.6, 1.5], [-0.57, 1.475], [0.11, 1.475], [0.135, 1.5], [0.125, 1.925]], 1, 'glass', true);
  flank([[-0.72, 1.95], [-0.93, 1.95], [-0.96, 1.92], [-1.07, 1.53], [-1.05, 1.48], [-0.78, 1.48], [-0.75, 1.51], [-0.7, 1.92]], 1, 'glass', true);
  flank([[1.18, CREASE], [1.18, 0.76], [0.22, 0.76]], 1);
  flank([[0.19, GUTTER], [0.19, CREASE], [0.22, 0.76]], 1);
  flank([[-0.64, GUTTER], [-0.665, CREASE], [-0.675, 1.2], [-0.42, 0.76], [0.16, 0.76]], 1);
  for (const z of [0.36, -0.52]) flank([[z, 1.26], [z - 0.17, 1.26]], 2, 'trim');
  // running board
  const s = new Panels(), BOARD: P[] = [[1.2, 0.6], [-0.6, 0.6]];
  const lowIn = at(W, BOARD), lowOut = at(0.99, [[1.14, 0.6], [-0.46, 0.6]]), top = lowOut.map((p): V3 => [p[0], 0.67, p[2]]), topIn = lowIn.map((p): V3 => [p[0], 0.7, p[2]]);
  s.strip(lowIn, lowOut, DOWN).strip(lowOut, top, LEFT).strip(top, topIn, UP);
  for (const [k, out] of [[0, AHEAD], [1, BACK]] as const) s.face([lowIn[k], lowOut[k], top[k], topIn[k]], out);
  c.shell({ v: s.v, t: s.t }, 'chrome');
  draw([topIn[0], ...top, topIn[1]], 1, 'chrome');
  draw(lowOut, 1, 'chrome');

  // ---- bonnet
  draw(BONNET.map((p): V3 => [p[0], p[1] + 0.004, p[2]]), 1);
  draw([[0, 1.484, 1.21], [0.66, 1.469, 1.21], [W, CREASE + 0.004, 1.21]], 1);
  draw([[0, 1.404, 2.3], [0.63, 1.389, 2.3]], 2);
  flank([[1.64, 1.345], [1.4, 1.365], [1.37, 1.27], [1.64, 1.25]], 1, 'trim', true); // the vent
  // indicators standing on the wings
  const lamp: V3[] = [[0.64, 1.36, 2.36], [0.76, 1.345, 2.36], [0.75, 1.41, 2.32], [0.65, 1.42, 2.32]];
  c.plate(lamp, 1, 'chrome');

  // ---- the face: round lamps on either side of a wide grille with bars
  facing(NOSE + 0.004, [[0, 1.318], [0.62, 1.303], [W, brow(NOSE)], [W, 0.95]], 1);
  facing(NOSE + 0.006, [[0, 1.27], [0.42, 1.27], [0.42, 1.03], [0, 1.03]], 1, 'chrome');
  for (const y of [1.225, 1.12, 1.075]) facing(NOSE + 0.006, [[0, y], [0.4, y]], 2, 'trim');
  facing(NOSE + 0.02, [[0.1, 1.185], [0.4, 1.185]], 1, 'chrome');
  facing(NOSE + 0.02, [[0.1, 1.145], [0.4, 1.145]], 1, 'chrome');
  draw(Array.from({ length: 9 }, (_, i): V3 => [i % 8 ? 0.095 * Math.sin((i / 8) * Math.PI) : 0, 1.165 + 0.095 * Math.cos((i / 8) * Math.PI), NOSE + 0.02]), 1, 'chrome'); // the ring in the grille, empty
  facing(NOSE + 0.006, [[0.51, 1.015], [0.74, 1.015]], 1, 'chrome'); // daytime lights

  // ---- bumpers, in the body colour
  const bumper = (p: P[], y0: number, y1: number, out: V3): [V3[], V3[]] => {
    const m = new Panels(), lo = p.map(([x, z]): V3 => [x, y0, z]), hi = p.map(([x, z]): V3 => [x, y1, z]), last = p[p.length - 1];
    for (let i = 1; i < p.length; i++) m.face([lo[i - 1], lo[i], hi[i], hi[i - 1]], [p[i][0] === p[i - 1][0] ? 1 : 0.6, 0, out[2]]);
    m.face([...hi, [0, y1, last[1]]], UP).face([...lo, [0, y0, last[1]]], DOWN);
    c.shell({ v: m.v, t: m.t }, 'body');
    draw(hi, 1);
    draw(lo, 1);
    return [lo, hi];
  };
  const [lo, hi] = bumper([[0, FRONT], [0.52, FRONT], [0.82, 2.6], [0.87, 2.5], [0.87, 2.4]], 0.61, 0.95, AHEAD);
  draw([lo[2], hi[2]], 2);
  facing(FRONT + 0.004, [[0, 0.875], [0.38, 0.875], [0.38, 0.72], [0, 0.72]], 1, 'trim');
  facing(FRONT + 0.004, [[0.455, 0.94], [0.455, 0.72]], 2, 'chrome');
  const on = (x: number, y: number): V3 => [x, y, FRONT - ((x - 0.52) * 0.105) / 0.3 + 0.006];
  draw([on(0.54, 0.875), on(0.8, 0.875), on(0.8, 0.72), on(0.75, 0.67), on(0.58, 0.67), on(0.54, 0.71)], 1, 'trim', true);
  bumper([[0, END], [0.78, END], [0.87, -3.1], [0.87, -2.82]], 0.735, 0.925, BACK);
  // the plate under it
  c.plate([[0, 0.735, END + 0.05], [0.52, 0.735, END + 0.05], [0.44, 0.6, END + 0.12], [0, 0.6, END + 0.12]], 2, 'chrome', false);
  draw([[0.52, 0.735, END + 0.045], [0.44, 0.6, END + 0.115], [0, 0.6, END + 0.115]], 1, 'chrome');

  // ---- the back: the tailgate, the window of the cab
  draw([[0.56, 0.93, TAIL - 0.005], [0.56, CREASE, TAIL - 0.005], [0.56, RAIL, TAIL + 0.054]], 1);
  facing(TAIL - 0.005, [[0, 1.34], [0.08, 1.34], [0.08, 1.24], [0, 1.24]], 2, 'trim');
  const wall = ([x, y]: P): V3 => [x, y, back(y) - 0.008];
  draw(([[0, 1.99], [0.5, 1.99], [0.53, 1.96], [0.55, 1.78], [0.52, 1.75], [0, 1.75]] as P[]).map(wall), 1, 'glass');

  // ---- the polished roll bars: a hoop behind the cab, and a long stay to the end of the bed
  const tube = (p: V3[], r = 0.038): void => {
    const m = new Panels(), N = 6;
    const rings = p.map((q, i): V3[] => {
      const d = minus(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)]), n = Math.hypot(...d);
      const [dx, dy, dz] = i === 0 && q[0] === 0 ? [1, 0, 0] : d.map((k) => k / n);
      // two directions square to the tube
      const h = Math.hypot(dx, dy) || 1, a: V3 = h < 0.05 ? [1, 0, 0] : [dy / h, -dx / h, 0], e: V3 = [dy * a[2] - dz * a[1], dz * a[0] - dx * a[2], dx * a[1] - dy * a[0]];
      return Array.from({ length: N }, (_, k): V3 => { const t = (k / N) * 2 * Math.PI, f = r * Math.cos(t), g = r * Math.sin(t); return [q[0] === 0 ? 0 : q[0] + a[0] * f + e[0] * g, q[1] + a[1] * f + e[1] * g, q[2] + a[2] * f + e[2] * g]; });
    });
    for (let i = 1; i < p.length; i++) for (let k = 0; k < N; k++) {
      const j = (k + 1) % N, f = [rings[i - 1][k], rings[i - 1][j], rings[i][j], rings[i][k]];
      const mid = [0, 1, 2].map((n) => (f[0][n] + f[1][n] + f[2][n] + f[3][n]) / 4 - (p[i - 1][n] + p[i][n]) / 2) as V3;
      m.face(f, mid);
    }
    c.shell({ v: m.v, t: m.t }, 'chrome');
  };
  tube([[0, 2.172, -1.0], [0.64, 2.165, -1.0], [0.75, 2.1, -1.06], [0.835, 1.45, -1.48]]);
  tube([[0.75, 2.1, -1.06], [0.8, 1.9, -2.3], [0.84, 1.48, -2.47]]);
  // the light along the top of the tubes
  draw([[0, 2.212, -1.0], [0.65, 2.204, -1.0], [0.775, 2.125, -1.07], [0.876, 1.45, -1.485]], 1, 'chrome');
  draw([[0.77, 2.135, -1.08], [0.825, 1.935, -2.325], [0.878, 1.48, -2.5]], 1, 'chrome');

  // ---- mirrors
  const m = new Panels();
  const [behind, before] = [0.94, 1.1].map((z): V3[] => [[0.88, 1.46, z], [1.05, 1.47, z], [1.04, 1.6, z], [0.9, 1.6, z]]);
  m.face(before, AHEAD).face(behind, BACK);
  ([[0, DOWN], [1, LEFT], [2, UP], [3, [-1, 0, 0]]] as [number, V3][]).forEach(([i, out]) => m.face([behind[i], behind[(i + 1) % 4], before[(i + 1) % 4], before[i]], out));
  c.shell({ v: m.v, t: m.t }, 'body');
  draw(behind, 1, 'body', true);

  const eye = 1.165;
  return resized({
    id: 'mercedes-g63-6x6',
    wheel: { rim: 0.54, spokes: 0, grooves: 1 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [circle(0.62, eye, NOSE + 0.008, 0.095)],
      tail: [[[0.63, 0.945, TAIL - 0.007], [0.845, 0.945, TAIL - 0.007], [0.845, 1.08, TAIL - 0.007], [0.63, 1.08, TAIL - 0.007]]],
      reverse: [[[0.51, 0.945, TAIL - 0.007], [0.62, 0.945, TAIL - 0.007], [0.62, 1.08, TAIL - 0.007], [0.51, 1.08, TAIL - 0.007]]],
      beam: [eye, NOSE],
    },
  }, taller(0.47, (2.28 - 0.47) / (2.212 - 0.47)));
}
