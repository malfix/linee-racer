import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * McLaren F1, the road car, drawn by hand: no 3D model with a clear licence
 * exists. From the published size (4287 x 1820 x 1140 mm, wheelbase 2718,
 * tyres 235/45 and 315/45 ZR17) and from photographs: 40 points of the car
 * were marked in seven of them (sides, nose, tail, three-quarters) and their
 * places solved together with the seven cameras, the wheels giving the scale.
 * They agree to about 5 pixels in 1280, some 2-3 cm on the car. The nose is
 * 1.04 m in front of the axle, the tail 0.57 m behind the other, as the
 * photographs say: McLaren's own table gives 0.97 and 0.60. Left out: badges,
 * number plate, wiper, inside, the smaller pane that opens in the door.
 *
 * The body is a grid as in ferrari-f40.ts: across it six points from the
 * middle of the car to the sill, along it a row for each place in BODY.
 *
 * x to the left, y from the ground, z forward, axles at ±1.359.
 */
const AXLE = 1.359, LIP = 0.12;

/** `bow`: how much further from the end of the car the flank is than the middle; then height of the middle, and (x, y) of hood edge, crest, shoulder, widest point, sill */
type Place = [z: number, bow: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, sill: number];
const BODY: Place[] = [
  [2.395, 0.45, 0.3, 0.38, 0.3, 0.67, 0.3, 0.8, 0.3, 0.865, 0.297, LIP],
  [2.32, 0.39, 0.36, 0.38, 0.37, 0.67, 0.405, 0.805, 0.46, 0.878, 0.39, LIP],
  [2.2, 0.3, 0.43, 0.38, 0.44, 0.67, 0.49, 0.81, 0.525, 0.885, 0.44, LIP],
  [2.05, 0.18, 0.5, 0.38, 0.505, 0.68, 0.54, 0.82, 0.56, 0.892, 0.46, LIP],
  [1.9, 0.08, 0.55, 0.38, 0.56, 0.68, 0.585, 0.83, 0.59, 0.9, 0.48, LIP],
  [1.76, 0, 0.59, 0.38, 0.605, 0.69, 0.64, 0.835, 0.625, 0.905, 0.5, LIP],
  [1.6, 0, 0.63, 0.38, 0.645, 0.7, 0.695, 0.84, 0.67, 0.908, 0.52, LIP],
  [1.42, 0, 0.66, 0.38, 0.67, 0.7, 0.722, 0.84, 0.7, 0.91, 0.54, LIP],
  [1.1, 0, 0.66, 0.38, 0.67, 0.69, 0.727, 0.835, 0.695, 0.905, 0.54, LIP],
  [0.873, 0, 0.66, 0.38, 0.67, 0.685, 0.716, 0.82, 0.67, 0.893, 0.54, LIP],
  [0.3, 0, 0.7, 0.38, 0.72, 0.685, 0.755, 0.805, 0.71, 0.882, 0.55, LIP],
  [-0.315, 0, 0.75, 0.38, 0.77, 0.685, 0.808, 0.8, 0.755, 0.882, 0.58, LIP],
  [-0.735, 0, 0.8, 0.38, 0.84, 0.62, 0.88, 0.805, 0.81, 0.893, 0.62, LIP],
  [-1.118, 0, 0.86, 0.45, 0.87, 0.64, 0.878, 0.825, 0.805, 0.905, 0.65, LIP],
  [-AXLE, 0, 0.875, 0.45, 0.88, 0.67, 0.868, 0.84, 0.8, 0.91, 0.66, LIP],
  [-1.6, 0, 0.872, 0.45, 0.875, 0.68, 0.855, 0.84, 0.785, 0.91, 0.65, 0.2],
  [-1.73, 0, 0.868, 0.45, 0.87, 0.68, 0.84, 0.83, 0.765, 0.905, 0.63, 0.23],
  [-1.892, -0.12, 0.862, 0.45, 0.862, 0.68, 0.825, 0.81, 0.74, 0.875, 0.6, 0.24],
];
const WHEELS = [{ z: AXLE, y: 0.32, r: 0.385, top: 0.333 }, { z: -AXLE, y: 0.35, r: 0.372, top: 0.366 }];

function place(z: number): Place {
  const i = Math.max(1, BODY.findIndex((p) => p[0] <= z + 1e-9)), a = BODY[i - 1], b = BODY[i], t = (a[0] - z) / (a[0] - b[0]);
  return a.map((v, k) => mix(v, b[k], t)) as Place;
}
/** the opening round a wheel, back to front */
const arch = (w: (typeof WHEELS)[number]): P2[] =>
  [-14, 8, 28, 50, 70, 90, 110, 130, 152, 172, 194].reverse().map((d): P2 => [w.z + w.r * Math.cos((Math.max(0, Math.min(180, d)) * Math.PI) / 180), w.y + w.top * Math.sin((d * Math.PI) / 180)]);
/** height of the lower edge of the flank */
function edge(z: number, sill: number): number {
  for (const w of WHEELS) {
    const p = arch(w);
    for (let i = 1; i < p.length; i++) if (z >= p[i - 1][0] - 1e-9 && z <= p[i][0] + 1e-9 && p[i][0] > p[i - 1][0]) return mix(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]));
  }
  return sill;
}
/** the plan of the car is round at the nose, squarer at the tail */
const back = (z: number, bow: number, x: number): number => z - bow * (x / 0.87) ** (bow > 0 ? 2 : 4);

function row(z: number, low: number): V3[] {
  const [, bow, c, kx, ky, sx, sy, tx, ty, rx, ry] = place(z);
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [rx - (low < ry ? (z < -1.72 ? 0.09 : 0.03) : 0), low]] as P2[]).map(([x, y], i): V3 => [x, y, back(z, bow, i === 5 ? rx : x)]);
}

export function mclarenF1(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, laid on a surface */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    c.line(out, rank, tone);
  };

  // ---- the body
  const ends = WHEELS.map((w) => [w.z + w.r, w.z - w.r]);
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].sort((a, b) => b - a);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const sill = place(z)[11];
    if (ends.some((e) => Math.abs(e[0] - z) < 1e-6)) return [row(z, sill), row(z, WHEELS.find((w) => Math.abs(w.z - z) < 0.5)!.y)];
    if (ends.some((e) => Math.abs(e[1] - z) < 1e-6)) return [row(z, WHEELS.find((w) => Math.abs(w.z - z) < 0.5)!.y), row(z, sill)];
    return [row(z, edge(z, sill))];
  });
  const body = joined(rows);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);

  // the nose under its shut line: it hangs lower at the corners than in the middle
  const brow = rows[0].slice(0, 5), chin = brow.map(([x, , z], i): V3 => [x * [1, 1, 0.99, 0.97, 0.955][i], [0.165, 0.145, 0.08, 0.085, 0.1][i], z - 0.03]);
  const bumper = joined([brow, chin]);
  c.shell(bumper, 'body');
  draw(brow.map(([x, y, z]): V3 => [x, y, z + 0.004]), 1);
  draw([...chin, [0.86, LIP, 1.9], [0.878, LIP, AXLE + 0.385]], 1);

  // arches and sill
  for (const w of WHEELS) {
    const a = arch(w).map(([z, y]): V3 => [place(z)[9] + 0.003, y, z]);
    draw([[a[0][0] - (w.z < 0 ? 0.09 : 0.03), place(a[0][2])[11], a[0][2]], ...a.slice(1, -1), [a[10][0] - 0.03, place(a[10][2])[11], a[10][2]]], 1);
  }
  draw([[0.868, LIP, 0.974], [0.855, LIP, 0.3], [0.855, LIP, -0.315], [0.87, LIP, -0.987]], 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = LIP + 0.012, IN = 0.58;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR + 0.03, 2.2], [IN, FLOOR, 2.05], [IN, FLOOR, -1.75], [0, FLOOR, -1.75]);
  face([IN, FLOOR, 2.05], [IN, 0.4, 2.05], [IN, 0.6, 1.6], [IN, 0.7, -1.75], [IN, FLOOR, -1.75]);
  for (const w of WHEELS) {
    const a = arch(w).slice(1, -1), n = a.length - 1;
    for (let i = 1; i <= n; i++) face([0.88, a[i - 1][1], a[i - 1][0]], [0.88, a[i][1], a[i][0]], [IN, a[i][1], a[i][0]], [IN, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[n]]) face([IN, 0.2, e[0]], [0.87, 0.2, e[0]], [0.88, e[1], e[0]], [IN, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: mouths and round vents under the line, indicators, lamps under their covers, front lid with its outlet
  const front = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(bumper, 2, p, rank, tone, closed);
  front([[0.43, 0.275], [0.76, 0.28], [0.81, 0.25], [0.79, 0.19], [0.72, 0.17], [0.47, 0.18], [0.41, 0.22]], 1, 'body', true);
  front(circle(0.345, 0.228, 0, 0.036, 8).map((p): P2 => [p[0], p[1]]), 1, 'body', true);
  lay(body, 2, [[0.41, 0.375], [0.66, 0.385], [0.68, 0.365], [0.66, 0.345], [0.41, 0.338]], 2, 'body', true);
  const cover: P2[] = [[0.485, 1.83], [0.62, 1.79], [0.75, 1.765], [0.85, 1.765], [0.845, 1.87], [0.79, 1.985], [0.62, 2.07], [0.43, 2.13]];
  top(cover, 1, 'glass', true);
  top([[0.485, 1.83], [0.51, 1.68], [0.6, 1.62], [0.74, 1.62], [0.83, 1.7]], 2);
  top([[0.35, 1.46], [0.325, 1.9], [0.27, 2.13], [0.2, 2.19], [0, 2.2]], 1);
  top([[0, 1.5], [0.125, 1.5], [0.075, 1.86]], 1);

  // ---- cabin: windscreen, roof with the spine down its middle, side windows
  const roof: V3[][] = [
    [[0, 1.085, 0.48], [0.2, 1.082, 0.49], [0.4, 1.055, 0.51]],
    [[0, 1.105, 0.15], [0.2, 1.102, 0.15], [0.47, 1.055, 0.15]],
    [[0, 1.12, -0.2], [0.195, 1.107, -0.2], [0.465, 1.05, -0.2]],
    [[0, 1.06, -0.5], [0.2, 1.045, -0.5], [0.5, 0.985, -0.5]],
    [[0, 1.01, -0.735], [0.2, 0.995, -0.735], [0.535, 0.93, -0.735]],
    [[0, 0.935, -1.118], [0.205, 0.92, -1.118], [0.545, 0.89, -1.118]],
    [[0, 0.895, -1.45], [0.21, 0.885, -1.45], [0.5, 0.87, -1.45]],
  ];
  const cowl: V3[] = [[0, 0.672, 1.48], [0.35, 0.67, 1.45], [0.56, 0.705, 1.25], [0.665, 0.728, 1.04]];
  const header: V3[] = [roof[0][0], roof[0][1], [0.31, 1.071, 0.5], roof[0][2]];
  const cabin = joined(roof), screen = joined([cowl, header]);
  c.shell(cabin, 'body');
  c.shell(screen, 'glass');
  const eave = [roof[0][2], ...roof.map((r) => r[2])];
  const belt: V3[] = [cowl[3], [0.685, 0.714, 0.873], [0.685, 0.765, 0.15], [0.685, 0.798, -0.2], [0.665, 0.84, -0.5], [0.6, 0.885, -0.735], [0.56, 0.882, -1.118], [0.52, 0.87, -1.45]];
  const side = joined(eave.map((p, i): V3[] => [p, belt[i]]));
  c.shell(side, 'body');
  draw([...cowl, roof[0][2]], 1, 'glass');
  draw(header, 1);
  /** a window, given as seen from the side: (z, y) */
  const pane = (p: P2[], closed = true): void => lay(side, 0, p.map(([z, y]): P2 => [y, z]), 1, 'glass', closed);
  pane([[0.86, 0.735], [0.56, 0.955], [0.37, 1.02], [0.15, 1.04], [-0.12, 1.03], [-0.315, 0.83], [0.2, 0.775]]);
  pane([[-0.2, 1.015], [-0.47, 0.965], [-0.7, 0.905], [-0.66, 0.89], [-0.38, 0.84]]);
  // the smaller pane that opens
  lay(side, 0, ([[0.52, 0.775], [0.4, 0.86], [0.22, 0.905], [-0.23, 0.92]] as P2[]).map(([z, y]): P2 => [y, z]), 2, 'glass');
  const lid = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(cabin, 1, p, rank, tone, closed);
  // the doors take a piece of the roof with them
  lid([[0.46, -0.16], [0.235, -0.16], [0.235, 0.47]], 1);
  // the panes over the engine, either side of the spine, and its slots
  lid([[0.23, -0.24], [0.4, -0.26], [0.45, -0.5], [0.515, -1.1], [0.235, -1.2]], 1, 'glass', true);
  for (const z of [-0.36, -0.66, -0.96]) lid([[0.17, z], [0.175, z - 0.17]], 2);
  // the intake on the roof: a low hood that opens forwards and runs down into the spine
  const lip: V3[] = [[0, 1.14, 0.27], [0.13, 1.136, 0.26], [0.165, 1.104, 0.24]], tailOf: V3[] = [[0, 1.122, -0.2], [0.15, 1.115, -0.2], [0.19, 1.106, -0.2]];
  c.shell(joined([lip, tailOf]), 'body');
  c.plate([[0, 1.137, 0.268], [0.13, 1.133, 0.258], [0.165, 1.104, 0.238], [0, 1.1, 0.268]], 1, 'trim', false);
  draw([...lip, [0.15, 1.092, 0.4], [0, 1.093, 0.4]], 1);
  draw([lip[2], tailOf[2], [0.205, 1.05, -0.5], [0.21, 1.0, -0.735], [0.215, 0.925, -1.118], [0.215, 0.888, -1.45]], 1);

  // ---- deck: engine lid, outlet in its middle, slots beside it
  top([[0.5, -1.22], [0.45, -1.4], [0.43, -1.88]], 1);
  top([[0, -1.52], [0.18, -1.52], [0.195, -1.72], [0, -1.72]], 1);
  for (const z of [-1.57, -1.62, -1.67]) top([[0, z], [0.18, z]], 3);
  for (const x of [0.285, 0.35]) top([[x, -1.36], [x + 0.01, -1.6]], 2);
  // the filler cap behind the window
  top(circle(0.63, -0.86, 0, 0.042, 8).map((p): P2 => [p[0], p[1]]), 2, 'trim', true);

  // ---- flank: door, the vent behind the front wheel split by its blade, creases
  flank([[0.98, 0.67], [0.849, 0.494], [0.66, 0.37], [0.33, 0.225], [0.266, 0.215], [-0.108, 0.49], [-0.343, 0.715], [-0.355, 0.765], [-0.31, 0.79]], 1);
  flank([[0.849, 0.494], [0.23, 0.61], [-0.33, 0.705]], 1);
  flank([[0.849, 0.494], [0.53, 0.485], [0.61, 0.415]], 1);
  flank([[0.69, 0.385], [-0.108, 0.5], [-0.545, 0.565]], 1);
  flank([[0.6, 0.345], [0.37, 0.36], [0.32, 0.235]], 1);
  flank([[0.23, 0.225], [-0.63, 0.378], [-0.95, 0.47]], 2);
  flank([[-0.345, 0.69], [-0.52, 0.724], [-0.82, 0.742], [-1.11, 0.66]], 1);

  // ---- tail: one piece, with the dark mesh across it, slots, the exhausts in the middle
  const TOP = rows[rows.length - 1];
  const level = (xs: number[], ys: number[], z: number): V3[] => xs.map((x, i): V3 => [x, ys[i], back(z, -0.12, x)]);
  const LOW: V3[] = [[0, 0.25, -1.8], [0.43, 0.25, -1.797], [0.66, 0.24, -1.79], [0.75, 0.24, -1.783], [0.785, 0.24, -1.775]];
  const back4 = joined([TOP.slice(0, 5), level([0, 0.45, 0.69, 0.82, 0.88], [0.58, 0.58, 0.58, 0.57, 0.54], -1.9), level([0, 0.45, 0.69, 0.8, 0.85], [0.36, 0.36, 0.36, 0.36, 0.36], -1.872), LOW]);
  // seen from behind the nearest point is the lowest z: the mesh turned round
  const behind: Mesh = { v: back4.v.map(([x, y, z]): V3 => [x, y, -z]), t: back4.t };
  c.shell(back4, 'body');
  const tail = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => {
    const o = new HandMade(), q = closed ? [...p, p[0]] : p;
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(behind, 2, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) o.lines.push({ rank, tone, mirror: true, points: [[v[0], v[1], -v[2]]] }); }
    });
    c.line(o.lines.map((l) => l.points[0]), rank, tone);
  };
  // the edge of the tail, and the shut line that runs from it down to the arch
  draw(TOP.slice(0, 4).map(([x, y, z]): V3 => [x, y + 0.003, z - 0.004]), 1);
  flank([[-1.6, 0.69], [-1.72, 0.735], [-1.79, 0.75]], 1);
  draw([[0.815, 0.23, -1.731], ...[...LOW].reverse().slice(0, 3).map(([x, y, z]): V3 => [x, y, z - 0.004]), [0.44, 0.25, -1.812], [0, 0.25, -1.804]], 1);
  tail([[0, 0.825], [0.6, 0.812], [0.69, 0.78], [0.715, 0.725], [0.69, 0.665], [0.6, 0.64], [0, 0.635]], 1, 'trim');
  for (const y of [0.78, 0.735, 0.69]) tail([[0, y], [0.38, y]], y === 0.735 ? 2 : 3, 'trim');
  for (const y of [0.575, 0.522]) {
    tail([[0.04, y + 0.014], [0.315, y + 0.014], [0.315, y - 0.014], [0.04, y - 0.014]], 2, 'body', true);
    tail([[0.4, y + 0.014], [0.69, y + 0.014], [0.69, y - 0.014], [0.4, y - 0.014]], 2, 'body', true);
  }
  tail([[0, 0.468], [0.4, 0.468], [0.425, 0.44], [0.43, 0.255]], 1);
  for (const x of [0.128, 0.226]) { const p = circle(x, 0.385, -1.925, 0.045, 10); draw(p, 1, 'chrome', true); }

  // ---- mirrors on their stalks
  const glass: V3[] = [[0.845, 0.775, 0.82], [0.985, 0.78, 0.8], [1.0, 0.87, 0.8], [0.86, 0.88, 0.82]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.92, 0.4), mix(y, 0.825, 0.4), 0.95]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  c.plate(cup, 2, 'body');
  for (const i of [1, 2]) draw([glass[i], cup[i]], 2);
  draw([[0.77, 0.7, 0.93], [0.87, 0.785, 0.87]], 1);

  // on the slope of the cover, not upright behind it: flattened, or they would be long from above
  const lamp = (x: number, y: number, r: number): V3[] => circle(x, 0, 0, r, 10).map((p) => touch(body, 2, p[0], y + p[1] * 0.7)!);
  return {
    id: 'mclaren-f1',
    wheel: { rim: 0.67, spokes: 5, grooves: 3, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp(0.725, 0.553, 0.062), lamp(0.59, 0.54, 0.054)],
      tail: [circle(0.627, 0.727, -1.905, 0.06, 10), circle(0.48, 0.727, -1.915, 0.06, 10)],
      reverse: [([[0.6, 0.589], [0.69, 0.589], [0.69, 0.561], [0.6, 0.561]] as P2[]).map(([x, y]): V3 => [x, y, -1.87])],
      beam: [0.55, 1.95],
    },
  };
}
