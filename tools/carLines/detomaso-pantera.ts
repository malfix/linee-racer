import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * De Tomaso Pantera, the first series of 1971-72 (narrow body, chromed
 * quarter bumpers, no wing), drawn by hand: no 3D model with a clear licence
 * exists. From the published size (4267 x 1830 x 1100 mm, wheelbase 2515,
 * tyres 185/70 and 215/70 on 15 inch rims) and from five photographs: about
 * thirty points marked on each and solved together with the places of the
 * cameras, the axles giving the scale; half of them fit within 3-4 pixels in
 * 1280, 1-3 cm on the car. The ends came out some 5 cm shorter than the
 * published length at each side: they are drawn between the two. The flank
 * between the marked points is judged by eye. Left out: badges, number plate,
 * wipers, inside, the mesh of the grilles.
 *
 * The body is a grid: across it six points from the middle of the car to the
 * sill, along it one row of them for each place in BODY; round the wheels its
 * lower edge is the arch. The cabin stands on it; behind it the engine cover:
 * two buttresses that run down to the tail and the deck between them.
 *
 * x to the left, y from the ground, z forward, axles at ±1.2575.
 */
const AXLE = 1.2575, TAIL = -2.005;

/** `bow`: how much further back the flank is than the middle; then height of the middle, and (x, y) of bonnet cut, crest of the wing, shoulder, widest point; the sill */
type Place = [z: number, bow: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, sill: number];
const BODY: Place[] = [
  [2.17, 0.17, 0.47, 0.372, 0.473, 0.6, 0.473, 0.69, 0.465, 0.725, 0.44, 0.3],
  [2.02, 0.12, 0.535, 0.38, 0.54, 0.61, 0.55, 0.695, 0.53, 0.75, 0.45, 0.27],
  [1.82, 0.05, 0.595, 0.39, 0.602, 0.625, 0.625, 0.72, 0.595, 0.785, 0.46, 0.25],
  [1.6, 0, 0.645, 0.4, 0.652, 0.64, 0.69, 0.75, 0.655, 0.82, 0.47, 0.24],
  [AXLE, 0, 0.7, 0.415, 0.707, 0.665, 0.745, 0.775, 0.71, 0.86, 0.485, 0.24],
  [0.9, 0, 0.75, 0.43, 0.75, 0.68, 0.767, 0.78, 0.735, 0.865, 0.485, 0.24],
  [0.65, 0, 0.765, 0.435, 0.76, 0.713, 0.766, 0.79, 0.73, 0.866, 0.485, 0.24],
  [0.2, 0, 0.765, 0.435, 0.76, 0.748, 0.757, 0.805, 0.725, 0.868, 0.485, 0.24],
  [-0.44, 0, 0.765, 0.435, 0.76, 0.768, 0.756, 0.822, 0.725, 0.874, 0.49, 0.24],
  [-0.68, 0, 0.765, 0.5, 0.79, 0.722, 0.855, 0.815, 0.765, 0.882, 0.5, 0.24],
  [-0.917, 0, 0.8, 0.5, 0.84, 0.664, 0.93, 0.805, 0.795, 0.89, 0.52, 0.24],
  [-AXLE, 0, 0.8, 0.5, 0.82, 0.68, 0.885, 0.812, 0.785, 0.896, 0.54, 0.24],
  [-1.65, 0, 0.77, 0.5, 0.79, 0.7, 0.828, 0.795, 0.74, 0.865, 0.56, 0.36],
  [TAIL + 0.01, 0, 0.75, 0.5, 0.76, 0.717, 0.777, 0.745, 0.75, 0.778, 0.6, 0.59],
];
const WHEELS = [{ z: AXLE, y: 0.315, r: 0.355, top: 0.36 }, { z: -AXLE, y: 0.32, r: 0.395, top: 0.375 }];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [170, 150, 130, 110, 90, 70, 50, 30, 10].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number, sill: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return sill;
}
/** the flank leans in from its widest point down to the sill */
const under = (r: Place, y: number): number => r[9] - 0.085 * Math.max(0, (r[10] - y) / 0.24) ** 1.5;

/** the nose falls back to its lower edge */
function row(z: number, low: number): V3[] {
  const r = place(z), [, bow, c, kx, ky, sx, sy, tx, ty, rx, ry] = r;
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [under(r, low), low]] as P2[]).map(([x, y], j): V3 => [x, y, z - bow * (x / 0.7) ** 2.5 - (j === 5 ? 0.75 * bow : 0)]);
}

export function detomasoPantera(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
  };

  // ---- the body
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].sort((a, b) => b - a);
  const rows = zs.flatMap((z): V3[][] => {
    const sill = place(z)[11], e = edge(z, sill);
    const first = WHEELS.some((w) => Math.abs(arch(w)[8][0] - z) < 1e-6), last = WHEELS.some((w) => Math.abs(arch(w)[0][0] - z) < 1e-6);
    return first ? [row(z, sill), row(z, e)] : last ? [row(z, e), row(z, sill)] : [row(z, e)];
  });
  const body = joined(rows);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);

  // the nose under its sharp edge: it falls back to a narrow chin
  const brow = rows[0].slice(0, 5);
  const jaw: V3[] = [[0, 0.275, 2.09], [0.36, 0.275, 2.075], [0.52, 0.28, 2.015], [0.6, 0.285, 1.96], rows[0][5]];
  const chin: V3[] = [[0, 0.18, 2.02], [0.36, 0.18, 2.005], [0.49, 0.18, 1.96], [0.5, 0.185, 1.85], [0.55, 0.2, 1.7]];
  const front = joined([chin, jaw, brow]);
  c.shell(front, 'body');
  draw(brow.slice(0, 2), 1);
  draw(chin.slice(0, 4), 1);
  // its corner, up to the lamp: the edge of the nose from the side
  const corner = ([[0.505, 0.23], [0.52, 0.28], [0.505, 0.33], [0.485, 0.38], [0.46, 0.436]] as P2[]).map(([x, y]) => touch(front, 2, x, y)).filter((p) => p !== null);
  draw([chin[2], ...corner].map(([x, y, z]): V3 => [x + 0.004, y, z + 0.008]), 1);
  // the edge of the flank from the chin to the front wheel
  draw([...jaw.slice(2, 4), ...rows.filter((r) => r[5][2] > 1.6 && r[5][1] < 0.31).map((r) => r[5])].map(([x, y, z]): V3 => [x + 0.003, y, z + 0.003]), 1);

  // arches and sill
  for (const w of WHEELS) {
    const a = arch(w), foot = (z: number): P2 => [z, place(z)[11]];
    // down to the sill at both ends, where the opening is cut straight
    draw([foot(a[0][0]), ...a, foot(a[8][0])].map(([z, y]): V3 => { const r = place(z); return [Math.max(under(r, y), y > r[10] ? r[9] : 0) + 0.004, y, z]; }), 1);
  }
  const sill = [0.888, 0.65, -0.44, -0.868].map((z): V3 => [under(place(z), 0.24) + 0.004, 0.24, z]);
  draw(sill, 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.2;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 1.9], [0.6, FLOOR, 1.9], [0.6, FLOOR, -1.6], [0, FLOOR, -1.6]);
  face([0.6, FLOOR, 1.8], [0.6, 0.55, 1.75], [0.6, 0.66, 1.3], [0.6, 0.7, -1.6], [0.6, FLOOR, -1.6]);
  face(...sill.slice(0, 1), sill[3], [0.7, FLOOR, -0.868], [0.7, FLOOR, 0.888]);
  for (const w of WHEELS) {
    const a = arch(w);
    for (let i = 1; i < a.length; i++) face([0.83, a[i - 1][1], a[i - 1][0]], [0.83, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: grille, the quarter bumpers with the lamps under them, bonnet, lids of the pop-up lamps
  const lip = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(front, 2, p, rank, tone, closed);
  lip([[0, 0.425], [0.37, 0.425], [0.335, 0.3], [0, 0.3]], 1, 'chrome');
  lip([[0, 0.345], [0.345, 0.345]], 1, 'chrome');
  lip([[0, 0.255], [0.4, 0.255], [0.4, 0.2], [0, 0.2]], 2);
  const bar: V3[] = [[0.365, 0.478, 2.175], [0.55, 0.478, 2.125], [0.7, 0.476, 2.04], [0.785, 0.474, 1.86]];
  const low = bar.map(([x, y, z], i): V3 => [x, y - [0.038, 0.042, 0.042, 0.022][i], z]);
  c.strip(bar, low, 1, 'chrome');
  c.strip(bar, bar.map(([x, y, z], i): V3 => [x - [0, 0.02, 0.05, 0.04][i], y + 0.022, z - 0.05]), 2, 'chrome', false);
  const lamp: V3[] = [[0.475, 0.434, 2.152], [0.65, 0.434, 2.084], [0.645, 0.375, 2.068], [0.49, 0.375, 2.13]];
  c.plate(lamp, 1, 'chrome');
  top([[0, 2.135], [0.372, 2.125], [0.39, 1.75], [0.415, AXLE], [0.435, 0.86]], 1);
  top([[0.42, 2.055], [0.648, 1.985], [0.66, 1.75], [0.437, 1.79]], 1, 'body', true);
  flank([[1.69, 0.5], [1.78, 0.495], [1.78, 0.455], [1.69, 0.46]], 2, 'chrome', true);

  // ---- cabin
  const roof: V3[][] = [
    [[0, 1.075, 0.27], [0.33, 1.066, 0.25], [0.508, 1.042, 0.198]],
    [[0, 1.1, -0.1], [0.36, 1.09, -0.1], [0.545, 1.043, -0.1]],
    [[0, 1.098, -0.5], [0.37, 1.087, -0.5], [0.565, 1.028, -0.5]],
    [[0, 1.085, -0.76], [0.37, 1.077, -0.76], [0.566, 1.014, -0.76]],
  ];
  const cowl: V3[] = [[0, 0.768, 0.9], [0.43, 0.768, 0.82], [0.713, 0.766, 0.65]];
  const cabin = joined(roof);
  c.shell(cabin, 'body');
  c.shell(joined([cowl, roof[0]]), 'glass');
  const eave = [roof[0][2], ...roof.map((r) => r[2]), [0.566, 1.014, -0.76] as V3];
  const belt: V3[] = [cowl[2], [0.735, 0.76, 0.35], [0.754, 0.757, 0], [0.768, 0.756, -0.44], [0.703, 0.88, -0.76], [0.664, 0.93, -0.917]];
  const side = joined(eave.map((p, i): V3[] => [p, belt[i]]));
  c.shell(side, 'body');
  const off = (p: V3): V3 => [p[0] + 0.005, p[1] + 0.003, p[2]];
  draw([...cowl, roof[0][2]].map(off).map((p, i): V3 => (i ? p : [0, p[1], p[2]])), 1, 'chrome');
  draw(roof[0], 1, 'chrome');
  // the windows: one chromed frame for the door's glass, one for the quarter behind it, half of it louvres
  const glass = (p: P2[], rank: Rank, tone: Tone, closed = false): void => lay(side, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  glass([[0.6, 0.775], [0.2, 1.02], [-0.1, 1.025], [-0.47, 1.012], [-0.41, 0.775]], 1, 'chrome', true);
  glass([[-0.51, 1.01], [-0.725, 0.998], [-0.78, 0.93], [-0.455, 0.778]], 1, 'chrome', true);
  glass([[0.39, 0.775], [0.27, 0.965]], 2, 'chrome');
  glass([[-0.7, 0.995], [-0.5, 0.8]], 1, 'chrome');
  for (const t of [0.3, 0.55, 0.8]) glass([[mix(-0.5, -0.7, t), mix(0.8, 0.995, t)], [mix(-0.5, -0.78, t), mix(0.8, 0.93, t) + 0.005]], 2, 'chrome');

  // ---- the engine cover: outer face from the cut up to the ridge, inner face down to the deck
  const cut: V3[] = [[0.535, 1.045, -0.775], [0.664, 0.93, -0.917], [0.68, 0.885, -AXLE], [0.7, 0.828, -1.65], [0.717, 0.777, TAIL + 0.01]];
  const ridge: V3[] = [[0.5, 1.055, -0.775], [0.5, 1.04, -0.92], [0.54, 0.955, -AXLE], [0.585, 0.868, -1.65], [0.63, 0.797, -1.99]];
  const foot: V3[] = [[0.455, 0.895, -0.8], [0.455, 0.893, -0.92], [0.5, 0.865, -AXLE], [0.56, 0.83, -1.65], [0.63, 0.797, -1.99]];
  const deck = foot.map(([, y, z], i): V3 => [0, y + [0, 0.004, 0.01, 0.012, 0.012][i], z]);
  const cover = joined(cut.map((p, i): V3[] => [p, ridge[i], foot[i], deck[i]]));
  c.shell(cover, 'body');
  draw([[0, 1.088, -0.775], [0.37, 1.08, -0.775], ...cut].map((p, i): V3 => (i ? off(p as V3) : p as V3)), 1);
  // roof lip over the upright glass
  const brim: V3[] = [[0, 1.066, -0.9], [0.36, 1.06, -0.9], [0.5, 1.042, -0.9]];
  c.shell(joined([[roof[3][0], roof[3][1], ridge[0]], brim]), 'body');
  const pane: V3[] = [[0, 1.05, -0.84], [0.44, 1.035, -0.84], [0.455, 0.897, -0.84], [0, 0.9, -0.84]];
  c.plate(pane, 1, 'glass', false);
  draw([pane[1], pane[2], pane[3]], 1, 'glass');
  draw([...brim, ...ridge.slice(2)].map((p, i): V3 => (i ? [p[0], p[1] + 0.004, p[2]] : p)), 1);
  draw(foot.slice(1).map(([x, y, z]): V3 => [x - 0.004, y + 0.004, z]), 2);
  draw([deck[1], deck[4]].map(([x, y, z]): V3 => [x, y + 0.004, z]), 2);

  // ---- flank: door, handle, rear side lamp
  flank([[0.63, 0.757], [0.66, 0.6], [0.67, 0.29], [-0.265, 0.29], [-0.34, 0.5], [-0.42, 0.75]], 1);
  flank([[-0.27, 0.685], [-0.345, 0.685], [-0.345, 0.64], [-0.27, 0.64]], 2, 'chrome', true);
  flank([[-1.65, 0.61], [-1.75, 0.608], [-1.75, 0.565], [-1.65, 0.567]], 2, 'chrome', true);

  // ---- tail: the wide panel, chrome quarter bumpers, the mesh between the pipes
  const rim: V3[] = [[0, 0.809, TAIL], [0.63, 0.797, TAIL + 0.003], [0.717, 0.777, TAIL + 0.01]];
  const skirt: V3[] = [[0, 0.59, TAIL + 0.005], [0.6, 0.59, TAIL + 0.005], [0.778, 0.6, TAIL + 0.01]];
  const hem: V3[] = [[0, 0.4, -1.87], [0.55, 0.4, -1.86], [0.797, 0.42, -1.74]];
  c.shell(joined([deck.slice(4).concat([ridge[4], cut[4]]), rim, skirt, hem]), 'body');
  draw([rim[0], rim[1], rim[2], skirt[2], hem[2], hem[1], hem[0]].map(([x, y, z], i): V3 => [i > 1 && i < 5 ? x + 0.006 : x, y, z - 0.005]), 1);
  draw([[0, 0.78, TAIL - 0.006], [0.7, 0.757, TAIL - 0.004]], 2);
  draw([hem[2], [0.803, 0.365, -1.655]].map(([x, y, z]): V3 => [x + 0.006, y, z]), 1);
  draw([[0.14, 0.57, -2.0], [0.33, 0.4, -1.88]], 2, 'trim');
  const guard: V3[] = [[0.175, 0.592, -2.03], [0.74, 0.605, -2.02], [0.79, 0.61, -1.95]];
  c.strip(guard, guard.map(([x, y, z]): V3 => [x, y - 0.034, z]), 1, 'chrome');
  const BACK = TAIL - 0.01;
  const lens: V3[] = [[0.42, 0.728, BACK], [0.735, 0.725, BACK + 0.004], [0.742, 0.622, BACK + 0.004], [0.42, 0.62, BACK]];
  const cell = (a: number, b: number): V3[] => [lens[0], lens[1], lens[2], lens[3]].map((_, i): V3 => { const t = i === 1 || i === 2 ? b : a, u = i < 2 ? 0 : 1; return [mix(mix(lens[0][0], lens[1][0], t), mix(lens[3][0], lens[2][0], t), u), mix(mix(lens[0][1], lens[1][1], t), mix(lens[3][1], lens[2][1], t), u), mix(lens[0][2], lens[1][2], t)]; });
  // the frame is drawn round the clear part alone: round the whole of it, it took the red away from the lamp
  draw(cell(0, 0.23), 1, 'chrome', true);
  // two pairs of pipes
  for (const x of [0.4, 0.5]) {
    const mouth = circle(x, 0.44, -2.055, 0.04, 10), root = circle(x, 0.4, -1.8, 0.04, 10);
    c.shell(joined([[...mouth, mouth[0]], [...root, root[0]]]), 'trim');
    draw(mouth, 1, 'chrome', true);
    draw([mouth[x < 0.45 ? 5 : 0], root[x < 0.45 ? 5 : 0]], 2, 'chrome');
  }

  // ---- mirrors
  const mirror: V3[] = [[0.765, 0.81, 0.42], [0.875, 0.81, 0.4], [0.88, 0.88, 0.4], [0.77, 0.885, 0.42]];
  const cup = mirror.map(([x, y]): V3 => [mix(x, 0.825, 0.35), mix(y, 0.845, 0.35), 0.49]);
  c.shell(joined([[...mirror, mirror[0]], [...cup, cup[0]]]), 'chrome');
  c.plate(mirror, 1, 'chrome');
  draw(cup, 2, 'chrome', true);
  draw([[0.745, 0.765, 0.5], [0.81, 0.815, 0.44]], 2, 'chrome');

  return {
    id: 'detomaso-pantera',
    wheel: { rim: 0.63, spokes: 10, grooves: 3 },
    shells: c.shells, lines: c.lines,
    lamps: {
      // the pop-up lamps are shut: the light is in the lamps under the bumper
      head: [lamp.map(([x, y, z]): V3 => [mix(x, 0.565, 0.1), mix(y, 0.4, 0.1), z + 0.004])],
      tail: [cell(0.27, 1)],
      reverse: [cell(0.03, 0.22)],
      beam: [0.45, 2.1],
    },
  };
}
