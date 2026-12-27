import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, zip, type P2 } from './build';
import type { CarDrawing } from './encode';
import { joined, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Tesla Model S Plaid (2021), drawn by hand: no 3D model with a clear licence
 * exists. From the published size (5021 x 1987 x 1431 mm, 2189 with the
 * mirrors, wheelbase 2960, front overhang 961, tyres 265/35 and 295/30 R21)
 * and from photographs: the cameras of five of them and some forty points of
 * the car were solved together, the wheels giving the scale; most points agree
 * within 2-4 cm, the corners of the tail within 5. Left out: badges, number
 * plate, inside, wipers, cameras, the mesh of the intake.
 *
 * The body is five surfaces that share their edges: the top (bonnet, wings,
 * belt, deck), the flank with the two arches, the nose, the tail, and the
 * cabin, one drop from the windscreen to the lip.
 *
 * x to the left, y from the ground, z forward, axles at ±1.48.
 */
const AXLE = 1.48, ARCH = 0.39, HUB = 0.352, END = 1.87;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** a line in space read at `z`: its points go from the front to the back */
const read = (p: V3[]) => (z: number): V3 => {
  const i = Math.max(1, Math.min(p.length - 1, p.findIndex((q) => q[2] <= z + 1e-9) < 0 ? p.length - 1 : p.findIndex((q) => q[2] <= z + 1e-9)));
  const a = p[i - 1], b = p[i], t = (a[2] - z) / (a[2] - b[2]);
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), z];
};

/** from the middle outwards: bonnet, its shut line, crest of the wing (the belt, beside the cabin), shoulder */
const TOP: V3[][] = [
  [[0, 0.632, 2.338], [0.25, 0.634, 2.312], [0.463, 0.626, 2.235], [0.7, 0.588, 2.115], [0.885, 0.648, END]],
  [[0, 0.735, 2.12], [0.27, 0.74, 2.09], [0.52, 0.72, 2.02], [0.72, 0.745, 1.93], [0.888, 0.748, 1.79]],
  [[0, 0.842, 1.72], [0.29, 0.848, 1.7], [0.6, 0.822, 1.62], [0.79, 0.835, 1.54], [0.925, 0.77, 1.46]],
  [[0, 0.898, 1.4], [0.31, 0.903, 1.37], [0.665, 0.885, 1.28], [0.81, 0.882, 1.22], [0.92, 0.8, 1.15]],
  [[0, 0.928, 1.18], [0.38, 0.936, 1.12], [0.74, 0.952, 0.94], [0.8, 0.932, 0.93], [0.915, 0.825, 0.92]],
  [[0, 0.93, 0.7], [0.38, 0.93, 0.7], [0.74, 0.935, 0.7], [0.81, 0.938, 0.7], [0.918, 0.835, 0.7]],
  [[0, 0.95, -0.3], [0.38, 0.95, -0.3], [0.74, 0.96, -0.3], [0.852, 0.975, -0.3], [0.922, 0.875, -0.3]],
  [[0, 1, -1], [0.38, 1, -1], [0.72, 1.02, -1], [0.86, 1.01, -1], [0.932, 0.915, -1]],
  [[0, 1.05, -1.5], [0.38, 1.05, -1.5], [0.7, 1.06, -1.5], [0.85, 1.03, -1.5], [0.945, 0.93, -1.5]],
  [[0, 1.07, -2.12], [0.36, 1.062, -2.08], [0.6, 1.04, -1.99], [0.8, 1, -1.92], [0.935, 0.89, -END]],
  [[0, 1.025, -2.42], [0.36, 1.015, -2.37], [0.625, 0.985, -2.24], [0.79, 0.948, -2.14], [0.925, 0.875, -2.0]],
];
const EDGE = read(TOP.map((r) => r[4]).filter((p) => Math.abs(p[2]) <= END));
/** the widest line of the flank, the waist under it, the sill */
const WIDE = read([[0.925, 0.6, END], [0.975, 0.66, AXLE], [0.952, 0.64, 1], [0.95, 0.66, 0.4], [0.955, 0.7, -0.3], [0.97, 0.74, -1], [0.992, 0.75, -AXLE], [0.968, 0.7, -END]]);
const WAIST = read([[0.95, 0.42, END], [0.972, 0.42, AXLE], [0.935, 0.42, 1], [0.925, 0.4, 0.4], [0.925, 0.42, -0.5], [0.945, 0.46, -1], [0.985, 0.46, -AXLE], [0.965, 0.46, -END]]);
const SILL = read([[0.945, 0.175, END], [0.94, 0.185, AXLE], [0.945, 0.19, 1], [0.94, 0.19, -1], [0.95, 0.2, -AXLE], [0.92, 0.235, -END]]);
const opening = (at: number): P2[] => [0, 14, 32, 52, 72, 90, 108, 128, 148, 166, 180].map((d): P2 => [at + ARCH * Math.cos((d * Math.PI) / 180), HUB + (ARCH - 0.004) * Math.sin((d * Math.PI) / 180)]);

export function teslaModelSPlaid(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis (its other two coordinates in order), laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): V3[] => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
    return out;
  };
  const off = (p: V3[], x: number, y: number, z: number): V3[] => p.map((q): V3 => [q[0] && q[0] + x, q[1] + y, q[2] + z]);

  // ---- bonnet, wings, belt, deck
  const top = joined(TOP);
  c.shell(top, 'body');

  // ---- flank, its lower edge round the wheels
  const flankRow = (z: number, low?: number): V3[] => {
    const r = [EDGE(z), WIDE(z), WAIST(z), SILL(z)];
    if (low !== undefined) { r[3] = [low > r[2][1] ? WIDE(z)[0] : r[2][0], low, z]; for (const v of r.slice(1, 3)) v[1] = Math.max(v[1], low); }
    return r;
  };
  const F = opening(AXLE), R = opening(-AXLE);
  const rows = [
    ...F.map(([z, y]) => flankRow(z, y)),
    ...[1.09, 0.92, 0.7, 0.2, -0.3, -0.7, -1.09].map((z) => flankRow(z)),
    ...R.map(([z, y]) => flankRow(z, y)),
  ];
  const flank = joined(rows);
  c.shell(flank, 'body');
  const side = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): V3[] => lay(flank, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const front = rows.slice(0, F.length).map((r) => r[3]), back = rows.slice(-R.length).map((r) => r[3]);

  // ---- nose: from the lip of the bonnet and the lower edge of the lamps down to the chin
  const NOSE: V3[][] = [
    TOP[0],
    [[0, 0.55, 2.405], [0.27, 0.55, 2.378], [0.5, 0.54, 2.29], [0.74, 0.53, 2.12], [0.925, 0.55, END]],
    [[0, 0.41, 2.436], [0.27, 0.41, 2.41], [0.52, 0.405, 2.32], [0.79, 0.4, 2.13], [0.95, 0.4, END]],
    [[0, 0.305, 2.415], [0.27, 0.305, 2.39], [0.52, 0.3, 2.3], [0.8, 0.29, 2.12], [0.95, 0.28, END]],
    [[0, 0.195, 2.44], [0.27, 0.195, 2.415], [0.52, 0.195, 2.33], [0.81, 0.19, 2.12], [0.945, 0.175, END]],
  ];
  const nose = joined(NOSE);
  c.shell(nose, 'body');
  const ahead = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): V3[] => lay(nose, 2, p, rank, tone, closed);

  // ---- tail: lamps and bar, the lid, the bumper, the dark diffuser
  const TAIL: V3[][] = [
    TOP[TOP.length - 1],
    [[0, 0.88, -2.47], [0.36, 0.875, -2.42], [0.62, 0.87, -2.32], [0.8, 0.86, -2.19], [0.935, 0.835, -2]],
    [[0, 0.775, -2.505], [0.36, 0.77, -2.46], [0.63, 0.765, -2.36], [0.82, 0.76, -2.22], [0.955, 0.75, -1.98]],
    [[0, 0.6, -2.545], [0.36, 0.6, -2.5], [0.64, 0.61, -2.4], [0.84, 0.62, -2.24], [0.965, 0.63, -1.95]],
    [[0, 0.53, -2.578], [0.36, 0.53, -2.535], [0.66, 0.54, -2.425], [0.86, 0.55, -2.24], [0.968, 0.57, -1.93]],
    [[0, 0.39, -2.565], [0.36, 0.39, -2.52], [0.64, 0.375, -2.42], [0.85, 0.37, -2.2], [0.955, 0.38, -1.9]],
    [[0, 0.23, -2.5], [0.36, 0.225, -2.45], [0.58, 0.195, -2.33], [0.78, 0.2, -2.15], [0.92, 0.235, -END]],
  ];
  const tail = joined(TAIL);
  c.shell(tail, 'body');
  // the corner has every point of the tail: the outline from behind runs down it
  c.shell(zip(rows[rows.length - 1], TAIL.slice(1).map((q) => q[4])), 'body');
  c.shell(joined([[TOP[9][4], EDGE(-END), rows[rows.length - 1][0]], [TOP[10][4], TAIL[1][4], TAIL[1][4]]]), 'body');
  const behind = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): V3[] => {
    // seen from behind: the surface turned round
    const m: Mesh = { v: tail.v.map(([x, y, z]): V3 => [x, y, -z]), t: tail.t }, q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, 2, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push([v[0], v[1], -v[2]]); }
    });
    c.line(out, rank, tone);
    return out;
  };

  // arches down to the ends, sill between them
  draw(off(front, 0.005, 0, 0), 1);
  draw(off(back, 0.005, 0, 0), 1);
  draw(off([front[front.length - 1], ...rows.slice(F.length, -R.length).map((r) => r[3]), back[0]], 0.005, 0, 0), 1);
  draw([front[0], [0.945, 0.175, END], ...[...NOSE[4]].reverse().slice(1)].map(([x, y, z]): V3 => [x && x + 0.003, y, z + 0.003]), 1);
  draw([back[back.length - 1], ...[...TAIL[6]].reverse()].map(([x, y, z]): V3 => [x && x + 0.003, y, z - 0.004]), 1);

  // ---- face: no grille. The lip of the bonnet with the dark slot under it, lamps, the low mouth, a vent at each corner
  draw(off(TOP[0].slice(0, 3), 0, 0.004, 0.004), 1);
  ahead([[0.463, 0.622], [0.2, 0.606], [0.07, 0.598], [0, 0.55]], 1, 'trim');
  const lamp: V3[] = [[0.463, 0.632, 2.237], ...lay(top, 1, [[0.56, 2.135], [0.7, 1.98], [0.885, 1.775]], 3), [0.885, 0.662, 1.872], [0.7, 0.594, 2.12]];
  c.lines.pop();
  draw(lamp, 1, 'glass', true);
  ahead([[0, 0.3], [0.5, 0.297], [0.57, 0.225], [0, 0.222]], 1);
  ahead([[0.61, 0.375], [0.75, 0.39], [0.905, 0.425], [0.87, 0.26]], 1, 'trim');
  // the shut line of the bonnet
  lay(top, 1, [[0.632, 2.035], [0.665, 1.85], [0.725, 1.5], [0.762, 1.2], [0.77, 0.965]], 1);

  // ---- flank: doors, flush handles, the dark marker behind the wheel, the hollow at the foot of the doors
  const door = EDGE(0.92);
  draw([[0.805, 0.93, 0.8], [door[0] + 0.004, door[1], 0.88]], 2);
  side([[0.88, 0.825], [0.91, 0.6], [0.86, 0.26], [0.75, 0.215], [-0.2, 0.215], [-0.24, 0.27], [-0.29, 0.6], [-0.3, 0.873]], 2);
  side([[-0.2, 0.215], [-0.86, 0.225], [-0.99, 0.42], [-1.1, 0.7]], 2);
  side([[0.07, 0.848], [-0.14, 0.855], [-0.14, 0.83], [0.07, 0.823]], 1, 'trim', true);
  side([[-0.94, 0.9], [-1.15, 0.907], [-1.15, 0.882], [-0.94, 0.875]], 1, 'trim', true);
  side([[1.0, 0.74], [1.12, 0.725], [1.04, 0.675]], 2, 'trim', true);
  side([[0.55, 0.33], [0, 0.36], [-0.6, 0.42], [-1.02, 0.55]], 2);

  // the crest of the haunch, from the window to the lamp: without it the outline breaks off from behind and above
  draw(off([...[-1.2, -1.36, -1.52, -1.7, -END].map(EDGE), [0.932, 0.862, -1.97]], 0.006, 0.004, 0), 1);

  // ---- cabin: the glass from the windscreen over the roof to the lip, the windows with their dark frame
  const LOW = read([[0.8, 0.945, 0.7], [0.836, 0.962, 0.2], [0.85, 0.982, -0.3], [0.83, 1.02, -0.9], [0.77, 1.075, -1.3], [0.692, 1.16, -1.51]]);
  const HIGH = read([[0.798, 0.95, 0.7], [0.755, 1.14, 0.36], [0.718, 1.265, 0.05], [0.704, 1.325, -0.4], [0.7, 1.305, -0.9], [0.695, 1.235, -1.27], [0.69, 1.165, -1.51]]);
  const RAIL = read([[0.745, 0.957, 0.935], [0.7, 1.15, 0.52], [0.673, 1.254, 0.3], [0.652, 1.324, 0.1], [0.648, 1.356, -0.12], [0.648, 1.368, -0.4], [0.628, 1.345, -0.95], [0.59, 1.265, -1.4], [0.55, 1.15, -1.8], [0.5, 1.07, -2.06]]);
  const cabinSide = [0.7, 0.36, 0.05, -0.4, -0.9, -1.27, -1.51];
  c.shell(joined([[TOP[4][2], TOP[4][3], TOP[4][3], TOP[4][2]].map((p): V3 => p), ...cabinSide.map((z): V3[] => [read(TOP.map((r) => r[3]))(z), LOW(z), HIGH(z), RAIL(z)]), ...[-1.8, -2.06].map((z): V3[] => [read(TOP.map((r) => r[3]))(z), [mix(0.8, RAIL(z)[0], 0.33), mix(1.02, RAIL(z)[1], 0.4), z], [mix(0.8, RAIL(z)[0], 0.66), mix(1.02, RAIL(z)[1], 0.75), z], RAIL(z)])]), 'body');
  const bow = (z: number, y: number, by: number): V3[] => { const r = RAIL(z); return [[0, y, z + by], [r[0] * 0.55, mix(y, r[1], 0.22), z + by * 0.75], r]; };
  const cowl: V3[] = [[0, 0.935, 1.19], [0.41, 0.943, 1.125], RAIL(0.935)];
  const header = bow(0.1, 1.398, 0.11), hatch = bow(-0.95, 1.4, -0.03), sill = bow(-2.06, 1.082, -0.07);
  c.shell(joined([cowl, bow(0.52, 1.215, 0.13), bow(0.3, 1.33, 0.12), header]), 'glass');
  c.shell(joined([header, bow(-0.03, 1.421, 0.07), bow(-0.2, 1.43, 0.03), bow(-0.4, 1.431, 0), bow(-0.7, 1.422, -0.02), hatch, bow(-1.18, 1.363, -0.04), bow(-1.4, 1.31, -0.05), bow(-1.8, 1.195, -0.06), sill]), 'glass');
  draw(off(cowl, 0, 0.004, 0.004), 1, 'glass');
  draw(off(header, 0, 0.005, 0.002), 1, 'glass');
  draw(off(hatch, 0, 0.005, 0), 2, 'glass');
  draw(off(sill, 0, 0.005, 0), 1, 'glass');
  draw([0.935, 0.52, 0.3, 0.1, -0.12, -0.4, -0.7, -0.95, -1.4, -1.8, -2.06].map((z): V3 => { const r = RAIL(z); return [r[0] + 0.004, r[1] + 0.004, z]; }), 1);
  draw(off([...[0.7, 0.36, 0.05, -0.18, -0.4, -0.65, -0.9, -1.27, -1.51].map(HIGH), ...[-1.3, -0.9, -0.3, 0.2].map(LOW)], 0.007, 0.006, 0), 1, 'glass', true);
  draw(off([LOW(-0.3), HIGH(-0.42)], 0.006, 0, 0), 1, 'glass');
  draw(off([LOW(-1.02), HIGH(-1.1)], 0.006, 0, 0), 2, 'trim');

  // ---- mirrors
  const m0: V3[] = [[0.9, 0.965, 0.47], [1.075, 0.975, 0.43], [1.085, 1.045, 0.42], [1.05, 1.07, 0.425], [0.9, 1.055, 0.46]];
  const m1: V3[] = [[0.9, 0.965, 0.66], [1.03, 0.975, 0.58], [1.045, 1.03, 0.56], [1.01, 1.045, 0.57], [0.9, 1.035, 0.65]];
  c.shell(joined([[...m0, m0[0]], [...m1, m1[0]]]), 'body');
  c.plate(m1, 2, 'body', false);
  c.plate(m0, 1, 'body');
  draw([m0[1], m1[1], m1[2], m1[3], m1[4]], 2);
  draw([m1[1], m1[0], [0.81, 0.94, 0.66]], 1, 'trim');

  // ---- the small lip on the lid
  const lip: V3[] = [[0, 1.048, -2.445], [0.36, 1.036, -2.395], [0.63, 1, -2.255]];
  c.shell(joined([[[0, 1.045, -2.3], [0.36, 1.035, -2.25], [0.6, 1.01, -2.15]], lip, TOP[10].slice(0, 3)]), 'trim');
  draw(lip, 1);
  draw([lip[2], [0.6, 1.02, -2.13]], 1);

  // ---- lamps, the bar from one to the other, the shut line of the lid, the bumper
  const lens = behind([[0.41, 0.872], [0.44, 0.803], [0.62, 0.788], [0.84, 0.79], [0.93, 0.838], [0.9, 0.865], [0.79, 0.925], [0.6, 0.905]], 1, 'glass', true);
  // the lamp draws its own edge, in red: a line of the glass on it took the red away
  c.lines.pop();
  behind([[0.41, 0.86], [0, 0.868]], 1, 'trim');
  behind([[0.42, 0.825], [0, 0.832]], 1, 'trim');
  behind([[0.74, 0.918], [0.735, 0.788], [0.7, 0.66], [0.6, 0.62], [0, 0.605]], 1);
  behind([[0.968, 0.6], [0.86, 0.585], [0.7, 0.58]], 2);
  behind([[0.86, 0.548], [0.66, 0.538], [0, 0.528]], 2);
  // the dark piece under the bumper: no exhausts
  behind([[0.69, 0.205], [0.64, 0.365], [0, 0.388]], 1, 'trim');
  behind([[0.6, 0.245], [0.42, 0.25], [0.3, 0.3], [0, 0.305]], 1, 'trim');
  behind([[0.38, 0.415], [0.6, 0.405], [0.62, 0.43], [0.42, 0.437]], 2, 'glass', true);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.17, IN = 0.62;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2.38], [0.6, FLOOR, 2.2], [IN, FLOOR, -2.2], [0, FLOOR, -2.35]);
  face([0.92, 0.19, 1.09], [0.92, 0.19, -1.09], [IN, FLOOR, -1.09], [IN, FLOOR, 1.09]);
  face([IN, FLOOR, 2.1], [IN, 0.6, 2.1], [IN, 0.78, -2.1], [IN, FLOOR, -2.1]);
  for (const a of [front, back]) {
    for (let i = 2; i < a.length; i += 2) face([a[i - 2][0], a[i - 2][1], a[i - 2][2]], a[i], [IN, a[i][1], a[i][2]], [IN, a[i - 2][1], a[i - 2][2]]);
    for (const e of [a[0], a[a.length - 1]]) face([IN, 0.2, e[2]], [0.92, 0.2, e[2]], [0.92, e[1], e[2]], [IN, e[1], e[2]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'tesla-model-s-plaid',
    wheel: { rim: 0.76, spokes: 10, grooves: 0, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp],
      tail: [lens.slice(0, -1)],
      reverse: [],
      beam: [0.68, 2.05],
    },
  };
}
