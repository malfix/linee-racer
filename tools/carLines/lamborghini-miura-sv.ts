import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import { circle, joined, mix, touch } from './ferrari-f40';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Lamborghini Miura P400 SV (1971), drawn by hand: no 3D model with a clear
 * licence exists. From the published size (4390 x 1780 x 1055 mm, wheelbase
 * 2504, tyres 215/70 and 255/60 VR15) and from photographs of six cars: 40
 * points were marked in them (side, tail, three-quarters) and their places
 * solved together with the six cameras, the wheels giving the scale. Most
 * agree to 2-8 pixels in 1280, some 1-4 cm on the car. Left out: badges, name
 * on the tail, number plate, wipers, inside.
 *
 * What makes it the SV: no lashes round the lamps, a body wider over the rear
 * wheels, tail lamps in three pieces, the nose without the bar in its mouth.
 *
 * The body is a grid as in mclaren-f1.ts: across it six points from the middle
 * of the car to the sill, along it a row for each place in BODY.
 *
 * x to the left, y from the ground, z forward, axles at ±1.252.
 */
const AXLE = 1.252, LIP = 0.17;

/** `bow`: how much further from the end of the car the flank is than the middle; then height of the middle, and (x, y) of hood edge, crest, shoulder, widest point, sill */
type Place = [z: number, bow: number, c: number, kx: number, ky: number, sx: number, sy: number, tx: number, ty: number, rx: number, ry: number, sill: number];
const BODY: Place[] = [
  [2.262, 0.32, 0.43, 0.38, 0.43, 0.62, 0.42, 0.755, 0.405, 0.83, 0.375, 0.3],
  [2.2, 0.29, 0.485, 0.38, 0.485, 0.63, 0.475, 0.765, 0.45, 0.842, 0.39, 0.285],
  [2.09, 0.23, 0.537, 0.38, 0.537, 0.64, 0.53, 0.775, 0.505, 0.852, 0.42, 0.26],
  [1.9, 0.13, 0.598, 0.38, 0.6, 0.65, 0.602, 0.785, 0.57, 0.862, 0.45, 0.22],
  [1.73, 0.05, 0.642, 0.4, 0.647, 0.66, 0.66, 0.79, 0.62, 0.867, 0.47, 0.19],
  [1.515, 0, 0.688, 0.4, 0.695, 0.67, 0.722, 0.8, 0.675, 0.87, 0.49, LIP],
  [AXLE, 0, 0.718, 0.4, 0.724, 0.68, 0.752, 0.805, 0.705, 0.872, 0.51, LIP],
  [0.95, 0, 0.737, 0.42, 0.74, 0.69, 0.76, 0.81, 0.715, 0.87, 0.51, LIP],
  [0.57, 0, 0.745, 0.45, 0.745, 0.73, 0.756, 0.82, 0.715, 0.866, 0.51, LIP],
  [0.2, 0, 0.748, 0.5, 0.748, 0.785, 0.748, 0.83, 0.71, 0.864, 0.51, LIP],
  [-0.4, 0, 0.765, 0.55, 0.765, 0.81, 0.765, 0.84, 0.72, 0.866, 0.52, LIP],
  [-0.8, 0, 0.8, 0.55, 0.8, 0.79, 0.8, 0.84, 0.755, 0.876, 0.56, LIP],
  [-AXLE, 0, 0.82, 0.57, 0.82, 0.735, 0.82, 0.825, 0.775, 0.88, 0.58, LIP],
  [-1.545, 0, 0.8, 0.575, 0.8, 0.71, 0.795, 0.82, 0.752, 0.878, 0.57, 0.19],
  [-1.85, 0, 0.732, 0.565, 0.732, 0.7, 0.73, 0.805, 0.695, 0.866, 0.55, 0.25],
  [-2.05, -0.03, 0.682, 0.555, 0.682, 0.69, 0.68, 0.795, 0.652, 0.85, 0.54, 0.34],
  [-2.128, -0.06, 0.665, 0.55, 0.665, 0.68, 0.66, 0.78, 0.635, 0.835, 0.54, 0.4],
];
const WHEELS = [{ z: AXLE, y: 0.33, r: 0.365, top: 0.382 }, { z: -AXLE, y: 0.335, r: 0.385, top: 0.385 }];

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

/** how far out the flank is at a height below its widest point: it goes in by 35 mm down to the sill */
const flat = (z: number, y: number): number => { const p = place(z); return p[9] - 0.035 * Math.max(0, (p[10] - y) / (p[10] - p[11])); };

function row(z: number, low: number): V3[] {
  const [, bow, c, kx, ky, sx, sy, tx, ty, rx, ry] = place(z);
  // at the tail the lower corner lies further in than the lamps
  return ([[0, c], [kx, ky], [sx, sy], [tx, ty], [rx, Math.max(ry, low)], [flat(z, low) - (z === -2.05 ? 0.012 : 0), low]] as P2[]).map(([x, y], i): V3 => [x, y, back(z, bow, i === 5 ? rx : x) + (i === 5 && z < -2 ? 0.09 : 0)]);
}

export function miuraSV(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line given as seen along an axis, laid on a surface; `from` -1: seen from behind */
  const lay = (m: Mesh, axis: 0 | 1 | 2, p: P2[], rank: Rank, tone: Tone = 'body', closed = false, from = 1, step = 0.04): void => {
    const q = closed ? [...p, p[0]] : p, out: V3[] = [], seen: Mesh = from > 0 ? m : { v: m.v.map(([x, y, z]): V3 => [x, y, -z]), t: m.t };
    q.forEach((b, i) => {
      const a = q[Math.max(0, i - 1)], n = i ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)) : 1;
      for (let k = 1; k <= n; k++) { const v = touch(seen, axis, mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); if (v) out.push([v[0], v[1], v[2] * from]); }
    });
    c.line(out, rank, tone);
  };

  // ---- the body
  const ends = WHEELS.map((w) => [w.z + w.r, w.z - w.r]);
  const zs = [...new Set([...BODY.map((p) => p[0]), ...WHEELS.flatMap((w) => arch(w).map((p) => p[0]))])].sort((a, b) => b - a);
  // at both ends of an arch the edge steps from the sill to the opening: two rows in the same place
  const rows = zs.flatMap((z): V3[][] => {
    const sill = place(z)[11], y = WHEELS.find((w) => Math.abs(w.z - z) < 0.5)?.y ?? 0;
    if (ends.some((e) => Math.abs(e[0] - z) < 1e-6)) return [row(z, sill), row(z, y)];
    if (ends.some((e) => Math.abs(e[1] - z) < 1e-6)) return [row(z, y), row(z, sill)];
    return [row(z, edge(z, sill))];
  });
  const body = joined(rows);
  // between those two rows the surface has no area, and its outline would stand up as a spike beside the arch
  body.t = body.t.filter((t) => { const at = t.map((i) => rows[Math.floor(i / 6)][0][2]); return Math.max(...at) - Math.min(...at) > 1e-6; });
  c.shell(body, 'body');
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  const top = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(body, 1, p, rank, tone, closed);

  // arches; the sill below the door is a piece of its own, with a duct for the brakes at its end
  for (const w of WHEELS) {
    const f = w.z + w.r, b = w.z - w.r;
    draw(([[b, place(b)[11]], [b, w.y], ...arch(w).slice(1, -1), [f, w.y], [f, place(f)[11]]] as P2[]).map(([z, y]): V3 => [flat(z, y) + 0.003, y, z]), 1);
  }
  draw([[0.837, LIP, AXLE - 0.365], [0.831, LIP, 0.2], [0.834, LIP, -AXLE + 0.385]], 1);
  flank([[0.885, 0.325], [-0.865, 0.325]], 1);
  flank([[-0.36, 0.325], [-0.44, 0.2], [-0.865, 0.21]], 2);

  // ---- floor and wheel wells: dark
  const dark: Mesh = { v: [], t: [] }, FLOOR = LIP + 0.01, IN = 0.56;
  const face = (...p: V3[]): void => { const o = dark.v.push(...p) - p.length; for (let i = 2; i < p.length; i++) dark.t.push([o, o + i - 1, o + i]); };
  face([0, 0.23, 2.15], [IN, 0.22, 2.0], [IN, FLOOR, 1.5], [IN, FLOOR, -1.7], [0, FLOOR, -1.7]);
  face([IN, FLOOR, 1.75], [IN, 0.5, 1.75], [IN, 0.68, 1.2], [IN, 0.7, -1.7], [IN, FLOOR, -1.7]);
  for (const w of WHEELS) {
    const a = arch(w).slice(1, -1), n = a.length - 1;
    for (let i = 1; i <= n; i++) face([0.85, a[i - 1][1], a[i - 1][0]], [0.85, a[i][1], a[i][0]], [IN, a[i][1], a[i][0]], [IN, a[i - 1][1], a[i - 1][0]]);
    for (const e of [a[0], a[n]]) face([IN, 0.22, e[0]], [0.83, 0.22, e[0]], [0.85, e[1], e[0]], [IN, e[1], e[0]]);
  }
  c.shell(dark, 'trim');

  // ---- nose: a thin mouth all across, the indicators at its ends, a slot in the chin
  /** the lower edge of the flank at one of the places of BODY, a little outside of it */
  const hem = (z: number): V3 => { const p = rows.find((q) => Math.abs(q[0][2] - z) < 1e-6)![5]; return [p[0] + 0.004, p[1] - 0.004, p[2]]; };
  const brow = rows[0].slice(0, 5), chin = [...brow.slice(0, 4).map(([x, , z], i): V3 => [x * [1, 1, 0.99, 0.97][i], [0.265, 0.265, 0.27, 0.28][i], z - [0.07, 0.07, 0.06, 0.035][i]]), hem(2.262)];
  const bumper = joined([brow, chin]);
  c.shell(bumper, 'body');
  draw(brow.map(([x, y, z]): V3 => [x, y - 0.002, z + 0.003]), 1);
  draw([...chin, ...[2.2, 2.09, 1.9, 1.73].map(hem), [0.835, 0.182, AXLE + 0.365]], 1);
  const front = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(bumper, 2, p, rank, tone, closed);
  front([[0.8, 0.378], [0.785, 0.342], [0.7, 0.318], [0, 0.318]], 1);
  front([[0.45, 0.4], [0.475, 0.332], [0.7, 0.332], [0.73, 0.362], [0.7, 0.378], [0.45, 0.383]], 2, 'chrome');
  front([[0, 0.365], [0.44, 0.365]], 2, 'trim');
  front([[0, 0.294], [0.42, 0.294]], 3);

  // ---- front lid: the two black grilles, the crease between them, the lamps lying in their black hollows
  const grille: P2[] = [[0.03, 1.525], [0.412, 1.525], [0.425, 1.73], [0.03, 1.75]];
  top(grille, 1, 'trim', true);
  for (const x of [0.125, 0.22, 0.317]) top([[x, 1.53], [x + 0.003, 1.74]], 2, 'trim');
  top([[0, 1.95], [0, 0.83]], 2);
  const hollow: P2[] = Array.from({ length: 16 }, (_, i): P2 => {
    const a = (i / 16) * 2 * Math.PI, s = Math.sin(a);
    return [0.664 + 0.113 * Math.cos(a) * (s > 0 ? 1 : 1 - 0.18 * s * s), 1.835 + (s > 0 ? 0.2 : 0.22) * s];
  });
  top(hollow, 1, 'trim', true);

  // ---- cabin: windscreen, roof, sails down to the hips
  const roof: V3[][] = [
    [[0, 1.043, 0.02], [0.32, 1.03, -0.015], [0.565, 1.0, -0.1]],
    [[0, 1.055, -0.4], [0.33, 1.038, -0.4], [0.59, 1.0, -0.42]],
    [[0, 1.04, -0.8], [0.34, 1.024, -0.8], [0.595, 0.99, -0.82]],
    [[0, 0.945, -1.2], [0.34, 0.94, -1.2], [0.585, 0.905, -1.2]],
    [[0, 0.83, -1.56], [0.34, 0.828, -1.56], [0.575, 0.81, -1.56]],
  ];
  const cowl: V3[] = [[0, 0.75, 0.83], [0.35, 0.753, 0.77], [0.6, 0.757, 0.62], [0.745, 0.757, 0.42], [0.785, 0.755, 0.28]];
  const header = [roof[0][0], roof[0][1], [0.45, 1.02, -0.045] as V3, [0.53, 1.008, -0.075] as V3, roof[0][2]];
  const cabin = joined(roof), screen = joined([cowl, header]);
  c.shell(cabin, 'body');
  c.shell(screen, 'glass');
  const eave = roof.map((r) => r[2]);
  const belt: V3[] = [cowl[4], [0.81, 0.765, -0.42], [0.79, 0.795, -0.82], [0.735, 0.818, -1.2], [0.7, 0.79, -1.56]];
  const side = joined(eave.map((p, i): V3[] => [p, belt[i]]));
  c.shell(side, 'body');
  draw([...cowl, header[4]], 1, 'glass');
  draw(header, 1);
  /** on the side of the cabin, as seen from the side: (z, y) */
  const wall = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(side, 0, p.map(([z, y]): P2 => [y, z]), rank, tone, closed);
  wall([[0.215, 0.778], [-0.12, 0.98], [-0.58, 0.975], [-0.47, 0.785]], 1, 'glass', true);
  // the slats behind the door
  const slat = (y: number): number => -0.6 + (0.975 - y) * 0.55;
  wall([[-0.665, 0.975], [-0.555, 0.785]], 1, 'trim');
  for (let k = 0; k < 6; k++) { const y = 0.965 - k * 0.034; wall([[slat(y), y], [slat(y) - 0.07, y - 0.004]], k % 2 ? 2 : 1, 'trim'); }
  // the edge of the roof runs down along the slats of the engine cover
  draw(eave, 1);

  // ---- the black cover over the engine: six slats across, each standing on the one behind
  for (let k = 0; k < 6; k++) {
    const at = (x: number, z: number): V3 => [x, touch(cabin, 1, x, z)![1], z];
    const z = -0.855 - k * 0.122, xs = [0, 0.3, 0.45, 0.572], bend = [0, 0.012, 0.028, 0.045];
    const a = xs.map((x, i): V3 => { const p = at(x, z + bend[i] * 0.6); return [x, p[1] + 0.006, p[2]]; });
    const b = xs.map((x, i): V3 => { const p = at(x, z - 0.09 + bend[i] * 0.6); return [x, p[1] + 0.02, p[2]]; });
    c.shell(joined([a, b]), 'trim');
    draw([...b, a[3]], 1, 'trim');
    draw(a, 2, 'trim');
  }

  // ---- flank: door, the line where the tail lifts off, the edge of the shoulder
  flank([[0.4, 0.755], [0.51, 0.737], [0.568, 0.695], [0.587, 0.61], [0.575, 0.325]], 1);
  flank([[-0.535, 0.755], [-0.37, 0.325]], 1);
  flank([[-0.77, 0.79], [-0.79, 0.6], [-0.8, 0.325]], 2);
  wall([[-0.72, 0.98], [-0.765, 0.8]], 2);
  // the crest of the front wing and of the hip
  top([[0.664, 1.63], [0.67, 1.5], [0.68, AXLE], [0.69, 0.95], [0.73, 0.57], [0.78, 0.3]], 2);
  draw([...belt.slice(1).map(([x, y, z]): V3 => [x + 0.004, y + 0.006, z]), [0.7, 0.735, -1.85], [0.69, 0.685, -2.05], [0.685, 0.666, -2.11]], 2);

  // ---- tail: the lid ends in a lip; under it lamps, mesh panel, pipes
  draw([[0.575, 0.812, -1.565], [0.565, 0.739, -1.85], [0.555, 0.69, -2.045]], 1);
  draw([[0.555, 0.69, -2.045], [0, 0.69, -2.048]], 2);
  const TOP = rows[rows.length - 1];
  /** the side of the tail panel runs down the edge of the flank */
  const edgeAt = (t: number): V3 => { const a = TOP[4], b = TOP[5]; return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
  const level = (xs: number[], y: number[], z: number): V3[] => xs.map((x, i): V3 => [x, y[i], back(z, -0.06, x)]);
  const LOW = [...level([0, 0.55, 0.68, 0.755], [0.255, 0.26, 0.285, 0.33], -2.03), TOP[5]];
  const stern = joined([TOP.slice(0, 5), [...level([0, 0.55, 0.69, 0.79], [0.5, 0.5, 0.5, 0.5], -2.1), edgeAt(0.28)], [...level([0, 0.55, 0.68, 0.77], [0.34, 0.345, 0.36, 0.39], -2.08), edgeAt(0.75)], LOW]);
  c.shell(stern, 'body');
  const tail = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => lay(stern, 2, p, rank, tone, closed, -1);
  draw(TOP.slice(0, 5).map(([x, y, z]): V3 => [x, y + 0.004, z - 0.004]), 1);
  draw([TOP[4], ...[...LOW].reverse()].map(([x, y, z]): V3 => [x + 0.002, y, z - 0.004]), 1);
  draw([-2.128, -2.05, -1.85].map(hem).concat([[0.844, 0.2, -AXLE - 0.385]]), 1);
  tail([[0, 0.484], [0.8, 0.484], [0.795, 0.44], [0.755, 0.39], [0.68, 0.365], [0, 0.358]], 1, 'trim', false);
  // one frame round the three pieces of each lamp
  tail([[0.398, 0.624], [0.788, 0.616], [0.788, 0.507], [0.398, 0.502]], 1, 'chrome', true);
  // the honeycomb behind it
  tail([[0, 0.42], [0.07, 0.42], [0.1, 0.45], [0.17, 0.45], [0.2, 0.42], [0.27, 0.42], [0.3, 0.45], [0.37, 0.45], [0.4, 0.42], [0.47, 0.42], [0.5, 0.45], [0.7, 0.45]], 2, 'trim');
  tail([[0.1, 0.45], [0.07, 0.42], [0.1, 0.39], [0.17, 0.39], [0.2, 0.42], [0.27, 0.42], [0.3, 0.39], [0.37, 0.39], [0.4, 0.42]], 3, 'trim');
  for (const [r, z] of [[0.05, -2.075], [0.036, -2.078]]) draw(circle(0.46, 0.262, z, r, 10), r > 0.04 ? 1 : 3, 'chrome', true);
  c.shell(joined([circle(0.46, 0.262, -2.075, 0.05, 6), circle(0.46, 0.262, -1.95, 0.05, 6)]), 'trim');

  // ---- the small round mirrors
  const glass = circle(0.84, 0.845, 0.17, 0.045, 8);
  c.shell({ v: glass, t: glass.slice(2).map((_, i): [number, number, number] => [0, i + 1, i + 2]) }, 'chrome');
  draw(glass, 2, 'chrome', true);
  draw([[0.83, 0.8, 0.17], [0.815, 0.735, 0.2]], 3, 'chrome');

  /** a lens in the tail, between two places across it */
  const lens = (a: number, b: number): V3[] => ([[a, 0.612], [b, 0.605], [b, 0.518], [a, 0.514]] as P2[]).map(([x, y]) => { const v = touch({ v: stern.v.map(([p, q, r]): V3 => [p, q, -r]), t: stern.t }, 2, x, y)!; return [v[0], v[1], -v[2]]; });
  // the lamp lies back in its hollow, a little steeper than the lid around it
  const lamp = circle(0.661, 1.875, 0, 0.09, 14).map(([x, z]): V3 => { const p = touch(body, 1, x, z)!; return [x, p[1] + (1.965 - z) * 0.12, z]; });
  return {
    id: 'lamborghini-miura-sv',
    wheel: { rim: 0.62, spokes: 10, grooves: 3, twin: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lamp],
      tail: [lens(0.52, 0.645), lens(0.65, 0.775)],
      reverse: [lens(0.41, 0.515)],
      beam: [0.57, 1.93],
    },
  };
}
