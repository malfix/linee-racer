import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Lotus Elise S1 (1996), without its soft top, drawn by hand: no 3D model with
 * a clear licence exists. From the published size (3726 x 1701 x 1202 mm,
 * wheelbase 2300, tyres 185/55 R15 and 205/50 R16) and from photographs: 25
 * points of the car were marked in six of them (side, three noses, two tails)
 * and their places solved together with the six cameras, the wheels giving the
 * scale; they agree to 5-8 pixels in 960, some 2-3 cm on the car. Left out:
 * badges, number plate, aerial, wiper, dashboard. The hoop is drawn 1.15 m high:
 * the photographs give 1.13-1.15, and the published heights are two, 1148 and 1202 mm.
 *
 * The body is a grid as in ferrari-f40.ts: across it six points from the
 * middle of the car to the sill, along it a row for each place in BODY. Nose
 * and tail are so round in plan that the rows bend over the wheels too: a row
 * is placed by where it meets the flank.
 *
 * x to the left, y from the ground, z forward, axles at ±1.15.
 */
const AXLE = 1.15, SILL = 0.165;

/** `bow`: how much further from the end of the car the flank is than the middle; then height of the middle, and (x, y) of lid edge, crest, shoulder, widest point, sill */
type Place = [z: number, bow: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, sill: number];
const BODY: Place[] = [
  [1.93, 0.47, 0.44, 0.3, 0.44, 0.56, 0.445, 0.68, 0.44, 0.78, 0.4, SILL],
  [1.89, 0.44, 0.49, 0.3, 0.5, 0.57, 0.525, 0.69, 0.505, 0.795, 0.45, SILL],
  [1.8, 0.36, 0.55, 0.3, 0.56, 0.58, 0.605, 0.7, 0.58, 0.81, 0.5, SILL],
  [1.68, 0.24, 0.605, 0.3, 0.615, 0.6, 0.67, 0.72, 0.635, 0.825, 0.54, SILL],
  [1.55, 0.12, 0.65, 0.3, 0.655, 0.62, 0.715, 0.735, 0.675, 0.835, 0.56, SILL],
  [1.4, 0.03, 0.695, 0.3, 0.69, 0.63, 0.745, 0.745, 0.7, 0.842, 0.58, SILL],
  [1.15, 0, 0.75, 0.3, 0.735, 0.64, 0.765, 0.745, 0.72, 0.845, 0.6, SILL],
  [0.9, 0, 0.785, 0.3, 0.77, 0.645, 0.76, 0.735, 0.705, 0.81, 0.58, SILL],
  [0.581, 0, 0.785, 0.3, 0.78, 0.645, 0.745, 0.71, 0.7, 0.765, 0.57, SILL],
  // the cockpit
  [0.58, 0, 0.42, 0.56, 0.42, 0.645, 0.745, 0.71, 0.7, 0.765, 0.57, SILL],
  [0.1, 0, 0.42, 0.56, 0.42, 0.635, 0.79, 0.7, 0.745, 0.755, 0.59, SILL],
  [-0.379, 0, 0.42, 0.56, 0.42, 0.62, 0.825, 0.695, 0.775, 0.765, 0.61, SILL],
  // behind it the lid of the engine between two buttresses that run down from the hoop
  // (its first row stays low, inside the foot of the hoop, or its edge would show through)
  [-0.38, 0, 0.85, 0.45, 0.85, 0.47, 0.9, 0.69, 0.785, 0.765, 0.61, SILL],
  [-0.53, 0, 0.844, 0.45, 0.842, 0.507, 0.953, 0.696, 0.783, 0.779, 0.618, SILL],
  [-0.75, 0, 0.835, 0.45, 0.83, 0.51, 0.9, 0.705, 0.78, 0.8, 0.63, SILL],
  [-1.05, 0, 0.815, 0.45, 0.8, 0.54, 0.822, 0.73, 0.775, 0.84, 0.64, SILL],
  [-1.25, 0, 0.8, 0.46, 0.785, 0.58, 0.79, 0.74, 0.76, 0.85, 0.63, SILL],
  [-1.45, -0.08, 0.785, 0.46, 0.775, 0.61, 0.77, 0.74, 0.735, 0.845, 0.6, 0.19],
  [-1.65, -0.25, 0.785, 0.46, 0.775, 0.62, 0.755, 0.73, 0.705, 0.82, 0.57, 0.21],
  [-1.79, -0.42, 0.8, 0.46, 0.785, 0.62, 0.745, 0.715, 0.69, 0.785, 0.55, 0.23],
];
const WHEELS = [{ z: AXLE, y: 0.292, r: 0.355, top: 0.335 }, { z: -AXLE, y: 0.306, r: 0.337, top: 0.337 }];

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
/** the plan of the car: a parabola at the nose, squarer at the tail */
const back = (z: number, bow: number, x: number): number => z - bow * (x / 0.87) ** (bow > 0 ? 2 : 3);
/** where the row of `z` meets the flank, and the other way round */
const flankOf = (z: number): number => { const p = place(z); return back(z, p[1], p[9]); };
function rowAt(z: number): number {
  let a = BODY[BODY.length - 1][0], b = BODY[0][0];
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (flankOf(m) < z) a = m; else b = m; }
  return (a + b) / 2;
}

function row(z: number, low: number): V3[] {
  const [, bow, c, kx, ky, sx, sy, tx, ty, rx, ry] = place(z);
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [rx - (low < ry ? 0.03 : 0), low]] as P2[]).map(([x, y], i): V3 => [x, y, back(z, bow, i === 5 ? rx : x)]);
}

export function lotusEliseS1(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** the points of a line given as seen along an axis, laid on a surface */
  const laid = (m: Mesh, axis: 0 | 1 | 2, p: P2[], closed = false): V3[] => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [];
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(m, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push(v); }
    });
    return out;
  };

  // ---- the body
  const ends = WHEELS.map((w) => [w.z + w.r, w.z - w.r]);
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => rowAt(p[0])))])].sort((a, b) => b - a);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const sill = place(z)[11], f = flankOf(z), i = ends.findIndex((e) => e.some((q) => Math.abs(q - f) < 1e-6));
    if (i < 0) return [row(z, edge(f, sill))];
    const pair = [row(z, sill), row(z, WHEELS[i].y)];
    return Math.abs(ends[i][0] - f) < 1e-6 ? pair : pair.reverse();
  });
  const body = joined(rows);
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid(body, 0, p.map(([z, y]): P2 => [y, z]), closed), rank, tone);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid(body, 1, p, closed), rank, tone);

  // the nose under its widest point
  const brow = rows[0].slice(0, 5);
  const level = (from: V3[], dx: number[], ys: number[], dz: number): V3[] => from.map(([x, , z], i): V3 => [x * dx[i], ys[i], z + dz]);
  const chin = level(brow, [1, 1, 1, 0.99, 0.98], [0.175, 0.175, 0.17, SILL, SILL], -0.05);
  const bumper = joined([brow, level(brow, [1, 1, 1, 1, 1], [0.3, 0.3, 0.3, 0.3, 0.3], 0.003), chin]);
  c.shell(bumper, 'body');

  // arches and sill
  const lip = (w: (typeof WHEELS)[number]): V3[] => arch(w).map(([z, y]): V3 => [place(rowAt(z))[9] + 0.003, y, z]);
  const [front, rear] = WHEELS.map(lip);
  const foot = (p: V3): V3 => [p[0] - 0.03, place(rowAt(p[2]))[11], p[2]];
  draw([...chin, foot(front[10]), ...front.slice(1, -1).reverse(), foot(front[0]), [0.735, SILL, 0.58], [0.725, SILL, 0.1], [0.735, SILL, -0.4], foot(rear[10]), ...rear.slice(1, -1).reverse(), foot(rear[0])], 1);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = SILL + 0.012, IN = 0.56;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, FLOOR, 1.85], [IN, FLOOR, 1.65], [IN, FLOOR, -1.6], [0, FLOOR, -1.6]);
  face([IN, FLOOR, 1.65], [IN, 0.4, 1.65], [IN, 0.6, 1.4], [IN, 0.68, -1.4], [IN, FLOOR, -1.6]);
  for (const a of [front, rear].map((q) => q.slice(1, -1))) {
    const n = a.length - 1;
    for (let i = 1; i <= n; i++) face(a[i - 1], a[i], [IN, a[i][1], a[i][2]], [IN, a[i - 1][1], a[i - 1][2]]);
    for (const e of [a[0], a[n]]) face([IN, 0.2, e[2]], [e[0] - 0.01, 0.2, e[2]], e, [IN, e[1], e[2]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: oval mouth with a round lamp at each end, lamps under their teardrop covers, indicators
  const nose = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(laid(bumper, 2, p, closed), rank, tone);
  nose([[0, 0.392], [0.22, 0.392], [0.285, 0.375], [0.31, 0.345], [0.285, 0.31], [0.22, 0.292], [0, 0.285]], 1);
  nose(circle(0.255, 0.345, 0, 0.04, 8).map((p): P2 => [p[0], p[1]]), 2, 'chrome', true);
  nose([[0.42, 0.2], [0.55, 0.235], [0.7, 0.225]], 2);
  top([[0.455, 1.6], [0.45, 1.68], [0.49, 1.74], [0.56, 1.73], [0.63, 1.67], [0.68, 1.58], [0.7, 1.51], [0.67, 1.47], [0.59, 1.49], [0.5, 1.55]], 1, 'glass', true);
  draw(circle(0.403, 0, 0, 0.042, 8).map((p) => touch(body, 2, p[0], 0.5 + p[1])!), 2, 'second', true);

  // ---- front lid: a shield with two outlets that open forwards
  top([[0.6, 0.72], [0.55, 1.1], [0.5, 1.4], [0.42, 1.53], [0.24, 1.59], [0, 1.605]], 1);
  top([[0.07, 1.04], [0.13, 1.52], [0.32, 1.485], [0.43, 1.42], [0.31, 0.92]], 1);

  // ---- windscreen: only its frame, one looks through it
  const cowl: V3[] = [[0, 0.805, 0.9], [0.25, 0.8, 0.86], [0.46, 0.785, 0.76], [0.6, 0.76, 0.65], [0.645, 0.745, 0.578]];
  const header: V3[] = [[0, 1.1, 0.27], [0.22, 1.093, 0.26], [0.36, 1.07, 0.23], [0.42, 1.045, 0.2], [0.45, 1.015, 0.175]];
  draw([...cowl, ...[...header].reverse()], 1, 'glass');
  const pillar: V3[] = [[0.455, 1.0, 0.13], [0.64, 0.75, 0.515]];
  c.strip([header[4], cowl[4]], pillar, 1, 'trim', false);
  draw([header[3], pillar[0], pillar[1]], 1, 'trim');

  // ---- cockpit: its edge, two seats, the hoop behind them
  draw([[0.645, 0.75, 0.57], [0.635, 0.795, 0.1], [0.625, 0.82, -0.18], [0.51, 0.985, -0.235]], 1);
  c.plate([[0.13, 0.5, -0.2], [0.15, 0.78, -0.3], [0.21, 0.92, -0.34], [0.33, 0.92, -0.34], [0.39, 0.78, -0.3], [0.41, 0.5, -0.2]], 2, 'trim');
  // from the side the hoop is round: up to its crown the front edge leans back, the rear one forwards
  const FRONT = [-0.235, -0.255, -0.285, -0.31, -0.32], REAR = [-0.54, -0.535, -0.51, -0.47, -0.46];
  const over = (z: number[], d: number): V3[] => ([[0.51, 0.985], [0.495, 1.05], [0.44, 1.115], [0.32, 1.143], [0, 1.153]] as P2[]).map(([x, y], i): V3 => [x - d * [1, 1, 0.8, 0.3, 0][i], y - d * [0, 0.2, 0.7, 1, 1][i], z[i]]);
  const [hoopF, hoopR] = [over(FRONT, 0), over(REAR, 0.008)], [inF, inR] = [over(FRONT, 0.055), over(REAR, 0.06)];
  c.strip(hoopF, hoopR, 1, 'body', false).strip(hoopF, inF, 1, 'body', false).strip(hoopR, inR, 1, 'body', false);
  draw(hoopF, 1); draw(inF, 2); draw(hoopR, 2); draw([hoopF[3], hoopR[3]], 1);
  c.plate([[0.625, 0.82, -0.18], hoopF[0], hoopR[0], [0.68, 0.79, -0.54]], 1, 'body', false);
  draw([[0.45, 0.855, -0.54], ...inR], 1);

  // ---- tail deck: the edges of the buttresses, engine lid with its vents
  const ridge = (from: number, to: number): V3[] => rows.map((r) => r[2]).filter((p) => p[2] <= from && p[2] >= to).map(([x, y, z]): V3 => [x, y + 0.004, z]);
  draw([hoopR[0], ...ridge(-0.55, -1.2)], 1);
  top([[0.45, -0.5], [0.45, -1.1], [0.39, -1.38], [0.25, -1.5], [0, -1.54]], 1);
  top([[0.06, -0.62], [0.33, -0.62], [0.35, -0.78], [0.06, -0.78]], 1, 'trim', true);
  top([[0.07, -0.9], [0.35, -0.9], [0.355, -0.96], [0.07, -0.96]], 2, 'trim', true);

  // ---- flank: door, the hollow that leads to the intake, the crease above the sill
  flank([[0.6, 0.72], [0.625, 0.55], [0.624, 0.339], [-0.335, 0.365], [-0.46, 0.6], [-0.44, 0.73], [-0.375, 0.79]], 1);
  flank([[0.38, 0.52], [0, 0.6], [-0.35, 0.685], [-0.53, 0.7], [-0.6, 0.69], [-0.63, 0.65], [-0.6, 0.605], [-0.52, 0.585]], 1);
  flank([[0.3, 0.44], [-0.05, 0.46], [-0.33, 0.52], [-0.52, 0.585], [-0.5, 0.64], [-0.53, 0.7]], 1);
  flank([[0.45, 0.24], [0.1, 0.3], [-0.6, 0.31]], 2);
  flank([[0.624, 0.339], [0.75, 0.335]], 2);

  // ---- tail: the lip, the face under it, two mesh openings and the pipes between them
  const LAST = rows[rows.length - 1].slice(0, 5);
  const back4 = joined([LAST,
    level(LAST, [1, 1, 1, 1, 1], [0.755, 0.745, 0.7, 0.64, 0.5], 0.035),
    level(LAST, [1, 1, 1.02, 1.03, 1], [0.5, 0.5, 0.49, 0.47, 0.44], 0.015),
    level(LAST, [1, 1, 1, 1, 1], [0.32, 0.32, 0.32, 0.32, 0.32], 0.04),
    level(LAST, [1, 1, 0.97, 0.95, 0.94], [0.235, 0.235, 0.2, 0.2, 0.21], 0.09)]);
  // seen from behind the nearest point is the lowest z: the mesh turned round
  const behind: Mesh = { v: back4.v.map(([x, y, z]): V3 => [x, y, -z]), t: back4.t };
  c.shell(back4, 'body');
  const onTail = (p: P2[], closed = false): V3[] => laid(behind, 2, p, closed).map(([x, y, z]): V3 => [x, y, -z]);
  const tail = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(onTail(p, closed), rank, tone);
  draw(LAST.map(([x, y, z]): V3 => [x, y + 0.003, z - 0.004]).slice(0, 4), 1);
  draw([...back4.v.slice(-5, -1).map(([x, y, z]): V3 => [x, y, z - 0.004]), foot(rear[0])], 1);
  tail(circle(0.452, 0.473, 0, 0.026, 8).map((p): P2 => [p[0], p[1]]), 2, 'second', true);
  tail([[0, 0.752], [0.44, 0.735], [0.6, 0.69]], 2);
  tail([[0.175, 0.5], [0.4, 0.5], [0.42, 0.47], [0.4, 0.425], [0.24, 0.415], [0.175, 0.44]], 1, 'trim', true);
  tail([[0, 0.52], [0.09, 0.52], [0.115, 0.49], [0.11, 0.42], [0, 0.415]], 1, 'trim');
  tail([[0, 0.6], [0.21, 0.6], [0.225, 0.62], [0.225, 0.715]], 2);
  draw(circle(0.044, 0.466, -1.81, 0.036, 10), 1, 'chrome', true);

  // ---- mirrors on their stalks
  const glass: V3[] = [[0.755, 0.765, 0.36], [0.885, 0.77, 0.35], [0.905, 0.835, 0.35], [0.77, 0.845, 0.36]];
  const cup = glass.map(([x, y]): V3 => [mix(x, 0.825, 0.4), mix(y, 0.8, 0.4), 0.47]);
  c.shell(joined([[...glass, glass[0]], [...cup, cup[0]]]), 'body');
  c.plate(glass, 1, 'body');
  c.plate(cup, 2, 'body');
  for (const i of [1, 2]) draw([glass[i], cup[i]], 2);
  draw([[0.655, 0.74, 0.5], [0.77, 0.79, 0.41]], 1);

  // on the slope of the cover: flattened, or it would be long from above
  const lamp = (x: number, y: number, r: number): V3[] => circle(x, 0, 0, r, 12).map((p) => touch(body, 2, p[0], y + p[1] * 0.72)!);
  const round = (x: number, y: number, r: number): V3[] => circle(x, y, 0, r, 10).map((p) => onTail([[p[0], p[1]]])[0]);
  return {
    id: 'lotus-elise-s1',
    wheel: { rim: 0.7, spokes: 5, grooves: 3, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp(0.575, 0.585, 0.068)],
      tail: [round(0.53, 0.63, 0.045), round(0.396, 0.64, 0.045)],
      reverse: [([[0.24, 0.475], [0.33, 0.475], [0.33, 0.445], [0.24, 0.445]] as P2[]).map((p) => onTail([p])[0])],
      beam: [0.585, 1.62],
    },
  };
}
