import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Porsche 918 Spyder, drawn by hand: no 3D model with a clear licence exists.
 * From the published size (4643 x 1940 x 1167 mm, wheelbase 2730, tyres 265/35
 * ZR20 and 325/30 ZR21) and from photographs: the cameras of eight of them and
 * some forty points of the car were solved together (the wheels give the scale,
 * the two halves of the car are the same). Most points agree within 1-3 cm.
 * The roof panels are on, as in all the photographs, and the rear wing is up,
 * where it is when the car goes fast: below it are seen the two tail lamps.
 * Left out: badges, lettering, number plate, inside, wiper, side markers.
 *
 * The body is a grid: across it nine points from the middle of the car to the
 * sill, along it the rows of BODY. Nose, tail, cabin, humps are their own pieces.
 *
 * x to the left, y from the ground, z forward, axles at ±1.365.
 */
const WHEELS = [{ z: 1.365, y: 0.347, r: 0.379, top: 0.408 }, { z: -1.365, y: 0.36, r: 0.408, top: 0.416 }];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** height of the opening round a wheel */
function arch(z: number): number {
  const w = WHEELS[z > 0 ? 0 : 1], t = Math.min(1, Math.abs((z - w.z) / w.r));
  return w.y + w.top * Math.sqrt(1 - t * t);
}

/** middle, foot of the crease, valley, crest of the wing, shoulder, flank, top of the hollow, blade under it, sill; `z` where a point has none; `on`: the lower edge is the opening of a wheel. Behind the windscreen the first three are one: the cabin and the deck cover the middle */
interface Place { z: number; p: ([number, number] | V3)[]; on?: true }
const BODY: Place[] = [
  { z: 1.79, p: [[0, 0.385, 2.35], [0.35, 0.39, 2.265], [0.55, 0.4, 2.19], [0.77, 0.42, 2.075], [0.9, 0.43, 1.93], [0.935, 0.42, 1.82], [0.94, 0.34], [0.938, 0.26], [0.93, 0.16]] },
  { z: 1.755, p: [[0, 0.528, 2.2], [0.388, 0.566, 2.125], [0.542, 0.52, 2.11], [0.765, 0.555, 1.985], [0.9, 0.53, 1.87], [0.942, 0.5, 1.78], [0.945, 0.4], [0.94, 0.3], [0.932, 0.156]] },
  { z: 1.744, p: [[0, 0.595, 2.085], [0.4, 0.625, 2.02], [0.545, 0.595, 2.03], [0.77, 0.64, 1.89], [0.91, 0.61, 1.8], [0.948, 0.57], [0.95, 0.45], [0.945, 0.32], [0.935, 0.156]] },
  { z: 1.744, p: [[0, 0.595, 2.085], [0.4, 0.625, 2.02], [0.545, 0.595, 2.03], [0.77, 0.64, 1.89], [0.91, 0.61, 1.8], [0.948, 0.57], [0.95, 0.45], [0.95, 0.38], [0.95, 0.35]], on: true },
  { z: 1.71, p: [[0, 0.635, 1.97], [0.41, 0.66, 1.93], [0.555, 0.635, 1.93], [0.768, 0.68, 1.83], [0.915, 0.65, 1.74], [0.952, 0.61], [0.955, 0.56], [0.955, 0.52], [0.955, 0.5]], on: true },
  { z: 1.62, p: [[0, 0.68, 1.82], [0.42, 0.695, 1.8], [0.57, 0.675, 1.79], [0.765, 0.735, 1.71], [0.92, 0.7, 1.65], [0.957, 0.665], [0.96, 0.65], [0.96, 0.65], [0.96, 0.65]], on: true },
  { z: 1.5, p: [[0, 0.715, 1.62], [0.43, 0.727, 1.61], [0.58, 0.71, 1.59], [0.765, 0.79, 1.54], [0.925, 0.75, 1.51], [0.962, 0.735], [0.965, 0.72], [0.965, 0.72], [0.965, 0.72]], on: true },
  { z: 1.365, p: [[0, 0.742, 1.42], [0.44, 0.75, 1.41], [0.59, 0.733, 1.4], [0.765, 0.826], [0.925, 0.795], [0.965, 0.76], [0.967, 0.75], [0.967, 0.75], [0.967, 0.75]], on: true },
  { z: 1.2, p: [[0, 0.76], [0.45, 0.764], [0.6, 0.755], [0.765, 0.815], [0.92, 0.782], [0.965, 0.73], [0.967, 0.7], [0.967, 0.7], [0.967, 0.7]], on: true },
  { z: 1.07, p: [[0, 0.77], [0.47, 0.775], [0.61, 0.765], [0.765, 0.803], [0.912, 0.768], [0.955, 0.7], [0.958, 0.6], [0.958, 0.6], [0.958, 0.6]], on: true },
  { z: 0.986, p: [[0, 0.775], [0.49, 0.78], [0.63, 0.772], [0.765, 0.8], [0.905, 0.762], [0.948, 0.68], [0.95, 0.5], [0.95, 0.4], [0.95, 0.35]], on: true },
  { z: 0.986, p: [[0, 0.775], [0.49, 0.78], [0.63, 0.772], [0.765, 0.8], [0.905, 0.762], [0.948, 0.68], [0.95, 0.5], [0.945, 0.32], [0.945, 0.157]] },
  { z: 0.783, p: [[0.66, 0.785], [0.66, 0.785], [0.66, 0.785], [0.765, 0.8], [0.89, 0.765], [0.94, 0.65], [0.945, 0.4], [0.945, 0.284], [0.947, 0.157]] },
  { z: 0.62, p: [[0.68, 0.79], [0.68, 0.79], [0.68, 0.79], [0.768, 0.8], [0.885, 0.765], [0.93, 0.63], [0.93, 0.384], [0.915, 0.286], [0.949, 0.157]] },
  { z: 0.3, p: [[0.7, 0.795], [0.7, 0.795], [0.7, 0.795], [0.77, 0.801], [0.875, 0.765], [0.915, 0.6], [0.908, 0.408], [0.9, 0.297], [0.952, 0.156]] },
  { z: 0, p: [[0.7, 0.8], [0.7, 0.8], [0.7, 0.8], [0.775, 0.803], [0.862, 0.767], [0.89, 0.6], [0.875, 0.42], [0.9, 0.312], [0.955, 0.154]] },
  { z: -0.22, p: [[0.7, 0.8], [0.7, 0.8], [0.7, 0.8], [0.78, 0.806], [0.845, 0.77], [0.855, 0.6], [0.84, 0.425], [0.912, 0.34], [0.957, 0.152]] },
  { z: -0.46, p: [[0.7, 0.81], [0.7, 0.81], [0.7, 0.81], [0.785, 0.815], [0.81, 0.79, -0.5], [0.79, 0.62, -0.47], [0.79, 0.45, -0.38], [0.915, 0.34, -0.31], [0.957, 0.151, -0.31]] },
  { z: -0.46, p: [[0.7, 0.815], [0.7, 0.815], [0.7, 0.815], [0.79, 0.835], [0.87, 0.8, -0.505], [0.915, 0.62, -0.47], [0.925, 0.447, -0.38], [0.95, 0.342, -0.31], [0.957, 0.151, -0.31]] },
  { z: -0.75, p: [[0.66, 0.838], [0.66, 0.838], [0.66, 0.838], [0.8, 0.868], [0.912, 0.804], [0.962, 0.65], [0.966, 0.45], [0.964, 0.3], [0.96, 0.148]] },
  { z: -0.957, p: [[0.62, 0.858], [0.62, 0.858], [0.62, 0.858], [0.8, 0.896], [0.92, 0.832], [0.967, 0.69], [0.97, 0.5], [0.968, 0.35], [0.962, 0.143]] },
  { z: -0.957, p: [[0.62, 0.858], [0.62, 0.858], [0.62, 0.858], [0.8, 0.896], [0.92, 0.832], [0.967, 0.69], [0.97, 0.5], [0.97, 0.4], [0.97, 0.36]], on: true },
  { z: -1.05, p: [[0.605, 0.86], [0.605, 0.86], [0.605, 0.86], [0.8, 0.903], [0.92, 0.842], [0.97, 0.74], [0.973, 0.65], [0.973, 0.63], [0.973, 0.62]], on: true },
  { z: -1.18, p: [[0.59, 0.857], [0.59, 0.857], [0.59, 0.857], [0.8, 0.906], [0.92, 0.85], [0.971, 0.785], [0.974, 0.75], [0.974, 0.74], [0.974, 0.74]], on: true },
  { z: -1.365, p: [[0.57, 0.845], [0.57, 0.845], [0.57, 0.845], [0.8, 0.903], [0.918, 0.848], [0.971, 0.8], [0.974, 0.77], [0.974, 0.77], [0.974, 0.77]], on: true },
  { z: -1.53, p: [[0.555, 0.83], [0.555, 0.83], [0.555, 0.83], [0.797, 0.885], [0.913, 0.823], [0.968, 0.762], [0.972, 0.74], [0.972, 0.74], [0.972, 0.74]], on: true },
  { z: -1.67, p: [[0.545, 0.812], [0.545, 0.812], [0.545, 0.812], [0.79, 0.852], [0.903, 0.785], [0.962, 0.69], [0.966, 0.66], [0.966, 0.65], [0.966, 0.64]], on: true },
  { z: -1.773, p: [[0.535, 0.797], [0.535, 0.797], [0.535, 0.797], [0.78, 0.824], [0.888, 0.752], [0.952, 0.63], [0.96, 0.5], [0.96, 0.4], [0.96, 0.36]], on: true },
  { z: -1.773, p: [[0.535, 0.797], [0.535, 0.797], [0.535, 0.797], [0.78, 0.824], [0.888, 0.752], [0.952, 0.63], [0.96, 0.5], [0.955, 0.36], [0.945, 0.2]] },
];
function row({ z, p, on }: Place): V3[] {
  const out = p.map((v): V3 => [v[0], v[1], v[2] ?? z]);
  if (on) { // the lower edge is on the opening, nothing of the flank is under it
    for (const v of out.slice(4)) v[1] = Math.max(v[1], arch(v[2]));
    out[8][1] = arch(z);
  }
  return out;
}

export function porsche918(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** points given as seen along an axis (their other two coordinates in order), put on a surface; `behind`: the one seen from the rear */
  const on = (m: Mesh, axis: 0 | 1 | 2, p: P2[], closed = false, behind = false): V3[] => {
    const s: Mesh = behind ? { v: m.v.map(([x, y, z]): V3 => [x, y, -z]), t: m.t } : m, q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(s, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(behind ? [v[0], v[1], -v[2]] : v); }
    });
    return out;
  };
  const out = (p: V3[], by = 0.007): V3[] => p.map(([x, y, z]): V3 => [x + by, y, z]);
  const up = (p: V3[], by = 0.007): V3[] => p.map(([x, y, z]): V3 => [x, y + by, z]);

  // ---- the body
  const rows = BODY.map(row), body = joined(rows);
  c.shell(body, 'body');
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(on(body, 1, p, closed), rank, tone);
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(on(body, 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  /** the point `j` of the rows between two places */
  const along = (j: number, from: number, to: number): V3[] => rows.filter((r) => r[j][2] <= from + 1e-6 && r[j][2] >= to - 1e-6).map((r) => r[j]);

  // the arches, each closed down to the sill; the sill between them
  const ends = rows.filter((_, i) => !BODY[i].on).map((r) => r[8]);
  for (const s of [1, -1]) {
    const a = rows.filter((r, i) => BODY[i].on && r[8][2] * s > 0).map((r) => r[8]);
    const foot = (e: V3): V3 => ends.find((q) => Math.abs(q[2] - e[2]) < 1e-6)!;
    draw(out([foot(a[0]), ...a, foot(a[a.length - 1])]), 1);
  }
  draw(out(along(8, 0.986, -0.957).filter((p) => p[1] < 0.2), 0.01), 1);

  // ---- nose: bumper, the two big intakes at its corners, the lip that rises in the middle
  const edge = rows[0].slice(0, 7);
  const lip: V3[] = [[0, 0.268, 2.325], [0.3, 0.255, 2.28], [0.42, 0.18, 2.255], [0.7, 0.168, 2.11], [0.86, 0.165, 1.95], [0.92, 0.158, 1.85], [0.93, 0.158, 1.795]];
  const front = joined([edge, lip]);
  c.shell(front, 'body');
  const seen = (p: P2[], closed = false): V3[] => on(front, 2, p, closed);
  draw(seen([[0.36, 0.375], [0.55, 0.385], [0.765, 0.405], [0.77, 0.33], [0.745, 0.25], [0.7, 0.218], [0.53, 0.225], [0.36, 0.375]]), 1);
  draw(seen([[0.46, 0.295], [0.755, 0.295]]), 2, 'trim');
  draw(seen([[0.36, 0.375], [0.27, 0.345], [0, 0.34]]), 2);
  draw(lip.map(([x, y, z]): V3 => [x, y, z + 0.006]), 1);
  // the blade under it, dark: they meet where the lip dips
  const blade: V3[] = [[0, 0.19, 2.375], [0.2, 0.186, 2.34], [0.42, 0.156, 2.265], [0.7, 0.144, 2.12], [0.87, 0.142, 1.95], [0.93, 0.142, 1.76]];
  c.shell(joined([blade.map(([x, y, z]): V3 => [x * 0.9, y + 0.01, z - 0.2]), blade]), 'trim');
  draw(blade, 1, 'trim');

  // ---- bonnet: its front edge between the lamps, the two creases that open from it to the windscreen
  draw(up([[0.542, 0.582, 2.045], [0.388, 0.568, 2.115], [0.28, 0.552, 2.15], [0.14, 0.541, 2.182], [0, 0.537, 2.192]]), 1);
  top([[0.39, 2.105], [0.41, 1.9], [0.435, 1.5], [0.49, 1]], 1);
  // lamps: a round eye that narrows forward, with four lights in it
  const eye: P2[] = [[0.545, 2.12], [0.635, 2.095], [0.735, 2.01], [0.79, 1.925], [0.81, 1.84], [0.795, 1.775], [0.745, 1.745], [0.685, 1.77], [0.62, 1.85], [0.565, 1.96], [0.54, 2.05]];
  top(eye, 1, 'body', true);
  const light = (x: number, z: number, r = 0.024): V3[] => on(body, 1, circle(x, z, 0, r, 6).map(([a, b]): P2 => [a, b]));
  const four = [light(0.74, 1.815), light(0.665, 1.865), light(0.765, 1.895), light(0.685, 1.94)];
  for (const l of four) draw(l, 1, 'glass', true);
  top([[0.565, 1.98], [0.65, 2], [0.77, 1.955]], 2, 'glass');
  // the seam from the lamp to the arch, and on behind it to the door
  flank([[1.9, 0.592], [1.77, 0.592], [1.69, 0.59]], 2);
  flank([[1.02, 0.59], [0.81, 0.59]], 2);

  // ---- flank: outlet behind the front wheel, door, the hollow, the edge of the big intake
  flank([[1.09, 0.735], [0.98, 0.66], [0.9, 0.655], [0.86, 0.725]], 1, 'body', true);
  flank([[0.71, 0.77], [0.785, 0.7], [0.82, 0.56], [0.81, 0.4], [0.783, 0.29]], 1);
  draw(out([rows[12][7], ...along(6, 0.62, -0.22), [0.8, 0.45, -0.36]]), 1);
  draw(up(out(along(7, 0.783, -0.3), 0.014)), 1);
  draw(out([[0.858, 0.43, -0.2], [0.858, 0.58, -0.32], [0.842, 0.7, -0.37], [0.822, 0.8, -0.35]]), 1);
  const lead = rows[18];
  draw(out([lead[7], lead[6], lead[5], lead[4], lead[3], [0.745, 0.815, -0.5]]), 1);
  // the seams of the rear wing: one down from the cabin to the arch, one from the arch to the tail lamp
  flank([[-0.79, 0.835], [-0.965, 0.65], [-1.07, 0.632]], 2);
  draw([[0.96, 0.69, -1.6], [0.91, 0.745, -1.74], [0.856, 0.752, -1.825]], 2);

  // ---- cabin
  const cowl: V3[] = [[0, 0.785, 1.0], [0.27, 0.785, 0.96], [0.49, 0.787, 0.9], [0.62, 0.79, 0.83], [0.69, 0.8, 0.74]];
  const brow: V3[] = [[0, 1.13, 0.33], [0.17, 1.127, 0.335], [0.32, 1.118, 0.34], [0.43, 1.1, 0.36], [0.495, 1.075, 0.38]];
  const roof: V3[][] = [brow,
    [[0, 1.162, 0.12], [0.17, 1.16, 0.12], [0.33, 1.148, 0.12], [0.47, 1.12, 0.12], [0.57, 1.075, 0.12]],
    [[0, 1.167, -0.08], [0.17, 1.165, -0.08], [0.33, 1.152, -0.08], [0.48, 1.122, -0.08], [0.585, 1.075, -0.08]],
    [[0, 1.157, -0.24], [0.17, 1.156, -0.24], [0.33, 1.146, -0.24], [0.48, 1.115, -0.24], [0.58, 1.062, -0.24]],
    [[0, 1.13, -0.36], [0.17, 1.132, -0.37], [0.33, 1.13, -0.36], [0.475, 1.1, -0.36], [0.565, 1.045, -0.36]],
  ];
  c.shell(joined(roof), 'body');
  const screen = joined([cowl, cowl.map((p, i) => { const q = between(p, brow[i], 0.5); return [q[0], q[1] + 0.012, q[2] + 0.012] as V3; }), brow]);
  c.shell(screen, 'glass');
  draw([...cowl, between(cowl[4], brow[4], 0.5), ...[...brow].reverse()], 1, 'glass');
  const eave: V3[] = [between(cowl[4], brow[4], 0.03), brow[4], ...roof.slice(1).map((r) => r[4])];
  const belt: V3[] = [[0.7, 0.8, 0.72], [0.76, 0.805, 0.45], [0.775, 0.805, 0.12], [0.78, 0.808, -0.08], [0.782, 0.812, -0.24], [0.77, 0.82, -0.52]];
  c.shell(joined([eave, belt]), 'body');
  const pane = (i: number, k: number): V3 => { const p = between(belt[i], eave[i], k); return [p[0] + 0.004, p[1] + 0.003, p[2]]; };
  draw([[0.712, 0.82, 0.62], pane(1, 0.93), pane(2, 0.95), pane(3, 0.95), pane(4, 0.93), pane(5, 0.9), pane(5, 0.07), pane(3, 0.07), pane(1, 0.07)], 1, 'glass', true);
  draw(up(eave.slice(1)), 1);
  // the rear edge of the roof panels, and the joint between them
  const back = roof[4];
  draw(up([[0.14, 1.131, -0.37], back[2], back[3], back[4], between(back[4], belt[5], 0.5), belt[5]]), 1);
  draw(up(roof.map((r) => r[0])), 2, 'body', false);

  // ---- the two humps behind the seats: the opening of each, the sides that run down to the tail, the window between
  const mouth: V3[] = [[0.115, 0.945, -0.71], [0.15, 1.035, -0.62], [0.215, 1.083, -0.585], [0.305, 1.095, -0.575], [0.395, 1.085, -0.59], [0.45, 1.05, -0.63], [0.475, 1.0, -0.68]];
  const start: V3[] = [[0.115, 0.96, -0.64], [0.137, 1.11, -0.4], [0.2, 1.132, -0.37], back[2], [0.42, 1.115, -0.36], back[3], back[4]];
  c.shell(joined([start, mouth]), 'body');
  c.shell({ v: mouth.map(([x, y, z]): V3 => [x, y, z + 0.03]), t: [1, 2, 3, 4, 5].map((i): [number, number, number] => [0, i, i + 1]) }, 'trim'); // nothing is seen through them
  c.shell({ v: [[0, 1.1, -0.37], [0.137, 1.1, -0.37], [0.115, 0.92, -0.7], [0, 0.915, -0.7]], t: [[0, 1, 2], [0, 2, 3]] }, 'trim');
  draw(mouth, 1);
  draw([start[1], [0.128, 1.02, -0.53], mouth[0], [0.05, 0.925, -0.735], [0, 0.922, -0.74]], 1);
  const rearGlass: V3[] = [[0, 1.115, -0.39], [0.135, 1.105, -0.4], [0.065, 0.965, -0.61], [0, 0.96, -0.62]];
  c.plate(rearGlass, 1, 'glass', false);
  draw(rearGlass, 1, 'glass');
  const side: V3[][] = [
    [back[4], between(back[4], belt[5], 0.5), belt[5]],
    [mouth[6], [0.585, 0.93, -0.71], [0.71, 0.845, -0.75]],
    [[0.465, 0.97, -0.97], [0.545, 0.915, -0.97], [0.625, 0.862, -0.97]],
    [[0.43, 0.888, -1.36], [0.495, 0.868, -1.36], [0.57, 0.848, -1.36]],
    [[0.365, 0.808, -1.76], [0.45, 0.806, -1.76], [0.535, 0.8, -1.76]],
  ];
  const sail = joined(side);
  c.shell(sail, 'body');
  draw(out(on(sail, 0, circle(0.96, -0.55, 0, 0.056, 8).map(([y, z]): P2 => [y, z]), true)), 2); // the round flap: fuel on one side, plug on the other
  draw(up(side.slice(1).map((r) => r[0])), 1);
  draw(up(side.slice(1).map((r) => r[2])), 2);
  // the deck between them, sunk: the two pipes look out of it, a ribbed lid lies in the middle
  const deck: V3[][] = [
    [[0, 0.92, -0.74], [0.115, 0.935, -0.72], [0.3, 0.93, -0.66], [0.47, 0.98, -0.69]],
    [[0, 0.91, -0.97], [0.115, 0.91, -0.97], [0.3, 0.9, -0.97], [0.463, 0.945, -0.97]],
    [[0, 0.828, -1.47], [0.1, 0.826, -1.47], [0.25, 0.828, -1.47], [0.415, 0.858, -1.45]],
    [[0, 0.79, -1.78], [0.1, 0.79, -1.78], [0.25, 0.79, -1.78], [0.36, 0.8, -1.77]],
  ];
  const floor = joined(deck);
  c.shell(floor, 'trim');
  c.plate([[0.12, 0.94, -0.95], [0.092, 0.838, -1.47], [0, 0.838, -1.48], [0, 0.94, -0.955]], 1, 'chrome', false);
  draw([[0, 0.942, -0.955], [0.12, 0.942, -0.95], [0.092, 0.84, -1.47], [0, 0.84, -1.48]], 1, 'chrome');
  for (const k of [0.3, 0.65]) draw([[0.12 * k, 0.942, -0.97], [0.092 * k, 0.84, -1.46]], 2, 'chrome');
  const pipe = (r: number, by: number): V3[] => circle(0.31, 0.973, 0, r, 12).map(([x, y]): V3 => [x, y, -0.94 - by - (0.973 - y) * 0.45]);
  c.shell(joined([[...pipe(0.055, -0.16), pipe(0.055, -0.16)[0]], [...pipe(0.058, 0), pipe(0.058, 0)[0]]]), 'chrome');
  c.plate(pipe(0.058, 0), 1, 'chrome');
  draw(pipe(0.042, 0.003), 2, 'chrome', true);
  draw(on(floor, 1, [[0.385, -0.93], [0.36, -1.17], [0.26, -1.17], [0.235, -0.93]]), 2, 'trim');

  // ---- tail: the lamps under the edge of the wings, the bumper, its two outlets, the diffuser
  const last = rows[rows.length - 1];
  const tail = joined([
    [[0, 0.79, -1.78], [0.25, 0.79, -1.78], [0.4, 0.795, -1.77], [0.6, 0.803, last[3][2]], last[3], last[4], [0.952, 0.63, -1.773]],
    [[0, 0.775, -2.03], [0.25, 0.77, -2.01], [0.44, 0.765, -1.985], [0.62, 0.77, -1.94], [0.76, 0.768, -1.88], [0.856, 0.745, -1.828], [0.952, 0.63, -1.773]],
    [[0, 0.7, -2.14], [0.25, 0.69, -2.12], [0.47, 0.665, -2.06], [0.63, 0.645, -1.985], [0.77, 0.64, -1.91], [0.855, 0.648, -1.835], [0.955, 0.58, -1.773]],
    [[0, 0.595, -2.245], [0.25, 0.595, -2.22], [0.5, 0.6, -2.115], [0.65, 0.61, -2.03], [0.78, 0.618, -1.945], [0.865, 0.62, -1.85], [0.957, 0.54, -1.773]],
    [[0, 0.5, -2.225], [0.25, 0.5, -2.2], [0.5, 0.5, -2.12], [0.65, 0.49, -2.045], [0.79, 0.49, -1.95], [0.885, 0.49, -1.86], [0.96, 0.47, -1.773]],
    [[0, 0.36, -2.15], [0.25, 0.36, -2.14], [0.5, 0.355, -2.1], [0.65, 0.355, -2.04], [0.79, 0.35, -1.95], [0.895, 0.35, -1.86], [0.955, 0.36, -1.773]],
    [[0, 0.34, -2.12], [0.25, 0.34, -2.12], [0.51, 0.332, -2.09], [0.585, 0.215, -2.075], [0.76, 0.205, -1.955], [0.88, 0.2, -1.85], [0.945, 0.2, -1.773]],
  ]);
  c.shell(tail, 'body');
  const rear = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(on(tail, 2, p, closed, true), rank, tone);
  const lens: P2[] = [[0.853, 0.745], [0.845, 0.67], [0.68, 0.652], [0.53, 0.657], [0.47, 0.69], [0.42, 0.76], [0.6, 0.766], [0.76, 0.766]];
  // (the lamp draws its own edge, in red: a line of the car on it took the red away)
  rear([[0.815, 0.735], [0.81, 0.69], [0.66, 0.677], [0.55, 0.684], [0.505, 0.73]], 2, 'second');
  rear([[0.87, 0.632], [0.7, 0.612], [0.5, 0.605], [0.38, 0.612]], 1);
  rear([[0.868, 0.615], [0.7, 0.598], [0.55, 0.592], [0.5, 0.578], [0.53, 0.51], [0.6, 0.45], [0.67, 0.43], [0.77, 0.45], [0.84, 0.51]], 1, 'body', true);
  rear([[0.31, 0.44], [0.25, 0.545], [0.2, 0.565], [0, 0.565]], 2);
  // the lower edge: down at the corners, up over the diffuser
  rear([[0.945, 0.202], [0.88, 0.202], [0.76, 0.207], [0.585, 0.218], [0.57, 0.29], [0.535, 0.325], [0.48, 0.337], [0, 0.342]], 1);
  c.shell(joined([[[0, 0.345, -2.11], [0.5, 0.335, -2.07], [0.56, 0.22, -2.05]], [[0, 0.16, -1.7], [0.5, 0.16, -1.7], [0.56, 0.16, -1.7]]]), 'trim');
  draw([[0, 0.255, -2.1], [0.3, 0.255, -2.1], [0.51, 0.255, -2.08]], 2, 'trim');

  // ---- the wing, raised on two struts, and the flap of the body it leaves
  const wing = { front: [[0, 0.955, -1.93], [0.3, 0.95, -1.92], [0.6, 0.922, -1.88], [0.79, 0.884, -1.89], [0.849, 0.867, -1.95]] as V3[], rear: [[0, 0.985, -2.17], [0.3, 0.977, -2.15], [0.6, 0.94, -2.08], [0.79, 0.884, -1.99], [0.849, 0.863, -1.96]] as V3[] };
  c.strip(wing.front, wing.rear, 1, 'body', false);
  draw([...wing.front, ...[...wing.rear].reverse()], 1);
  const under: V3[] = wing.rear.map(([x, y, z], i): V3 => [x, y - [0.03, 0.03, 0.022, 0.01, 0][i], z + 0.02]);
  c.shell(joined([wing.front, under, wing.rear]), 'body');
  c.plate([[0.335, 0.945, -2.1], [0.335, 0.94, -2.0], [0.345, 0.76, -1.88], [0.345, 0.75, -1.97]], 1, 'trim');
  draw(on(tail, 1, [[0.36, -1.79], [0.33, -1.985], [0, -2.02]]), 1);

  // ---- mirrors on their stalks
  const glass: V3[] = [[0.87, 0.81, 0.53], [0.985, 0.818, 0.52], [1.012, 0.85, 0.52], [0.99, 0.885, 0.52], [0.88, 0.888, 0.53]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.94, 0.45), mix(y, 0.852, 0.4), 0.65]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  draw([[0.79, 0.795, 0.7], [0.89, 0.84, 0.62]], 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = 0.145;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 2.25], [0.6, FLOOR, 2], [0.6, FLOOR, -1.75], [0, FLOOR, -1.75]);
  face([0.6, FLOOR, 2], [0.6, 0.4, 2], [0.6, 0.66, 1.6], [0.6, 0.72, -1.75], [0.6, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = [0, 55, 125, 180].map((d): P2 => [w.z + w.r * Math.cos((d * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
    for (let i = 1; i < a.length; i++) face([0.93, a[i - 1][1], a[i - 1][0]], [0.93, a[i][1], a[i][0]], [0.6, a[i][1], a[i][0]], [0.6, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[3]]) face([0.6, 0.18, e[0]], [0.91, 0.18, e[0]], [0.93, e[1], e[0]], [0.6, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  return {
    id: 'porsche-918',
    wheel: { rim: 0.77, spokes: 20, grooves: 0, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: four,
      tail: [on(tail, 2, lens, false, true)],
      reverse: [[[0, 0.325, -2.165], [0.12, 0.325, -2.16], [0.12, 0.345, -2.16], [0, 0.345, -2.165]]],
      beam: [0.71, 1.9],
    },
  };
}
