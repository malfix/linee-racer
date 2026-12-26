import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import { circle, dense, flipped, net, read, touch, type P } from './shelby-gt500-1967';
import type { V3 } from './views';

/**
 * Dodge Challenger SRT Hellcat Redeye of 2019, drawn by hand: no 3D model with
 * a clear licence exists. The narrow body, as the car's data says (275/40 ZR20
 * tyres all round, 1.923 m wide): the Widebody has wider tyres and flares on
 * the arches. Published size: 197.5 x 75.7 x 57.5 in, wheelbase 116.2 in. The
 * places along the car are read from a photograph taken from the side at a
 * distance, scaled on the wheelbase; widths and faces are judged on photographs
 * from the front, the back and three quarters. In them the nose is about
 * 0.98 m ahead of the axle and the tail 1.10 m behind.
 *
 * What makes it this car: four round lamps in a dark slot as wide as the nose
 * under a brow, the two nostrils of the bonnet, the waistline that kicks up
 * behind the door, a tail with two wide lamps in a dark panel, the black lip on
 * the boot. No lettering, no badges, no number plate.
 *
 * x to the left, y from the ground, z forward, axles at ±1.473.
 */
const F = 1.473, R = -1.473, SILL = 0.205;

/** along the car: half width at its widest, height and half width of the shoulder, height of the bonnet in the middle */
const BODY = [
  [2.15, 0.925, 0.8, 0.86, 0.878],
  [1.95, 0.95, 0.865, 0.865, 0.94],
  [1.7, 0.958, 0.9, 0.865, 0.972],
  [1.473, 0.9615, 0.92, 0.86, 0.987],
  [1.1, 0.958, 0.94, 0.845, 1],
  [0.7, 0.955, 0.957, 0.825, 0.99],
  [-0.6, 0.953, 0.975, 0.82, 0.99],
  [-0.85, 0.957, 1.012, 0.815, 0.99],
  [-1.1, 0.9615, 1.045, 0.81, 0.99],
  [-1.473, 0.9615, 1.052, 0.8, 0.99],
  [-1.9, 0.955, 1.045, 0.785, 0.99],
  [-2.2, 0.935, 1.03, 0.77, 0.99],
  [-2.32, 0.915, 1, 0.76, 0.99],
];
/** the crease along the flank: level as far as the end of the door, then up over the wheel */
const CREASE = [[2.15, 0.72], [1.95, 0.77], [1.5, 0.79], [-0.64, 0.79], [-0.85, 0.835], [-1.08, 0.895], [-1.4, 0.92], [-1.9, 0.905], [-2.32, 0.86]];
const flankX = (z: number, y: number): number => {
  const [w, sy, sx] = read(BODY, z), [c] = read(CREASE, z);
  if (y >= c) return w - (w - sx) * Math.min(1, (y - c) / (sy - c)) ** 1.7;
  return w - 0.012 * Math.min(1, (c - y) / 0.2) - 0.018 * Math.max(0, (0.5 - y) / 0.3) ** 2 * Math.min(1, (2.15 - z) / 0.2);
};

/** the wheel openings, from the front backwards, as (z, y) */
const arch = (c: number): P[] =>
  Array.from({ length: 15 }, (_, i): P => { const a = -0.36 + (i / 14) * (Math.PI + 0.72); return [c + 0.41 * Math.cos(a), i === 0 || i === 14 ? SILL : 0.364 + 0.362 * Math.sin(a)]; });
const FRONT = arch(F), REAR = arch(R);

/** a path as (x, y) with a point on every column it crosses */
const kinks = (p: P[]): P[] => p.flatMap((b, i): P[] => {
  if (!i) return [b];
  const a = p[i - 1], cut = COLS.filter((x) => (x - a[0]) * (x - b[0]) < -1e-9).map((x): P => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]);
  return [...(a[0] > b[0] ? cut.reverse() : cut), b];
});

/** how far the nose and the tail fall back towards the corners */
const COLS = [0, 0.3, 0.6, 0.79, 0.872, 0.905];
const NOSE = [0, 0.008, 0.045, 0.1, 0.155, 0.2], TAIL = [0, 0.006, 0.03, 0.068, 0.115, 0.155];

export function challengerRedeye(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** the point of a surface: from the side at (z, y), from above at (x, z), from the front or the back at (x, y) */
  const laid = (m: Mesh, axis: 0 | 1 | 2, sign: 1 | -1, u: number, v: number): V3 => {
    const at = touch(m, axis, sign, u, v);
    if (at === null && axis === 0) return [flankX(u, v) + 0.004, v, u]; // under the belt of the cabin
    if (at === null) throw new Error(`nothing at ${u}, ${v} along ${axis}`);
    const k = at + 0.004 * sign;
    return axis === 0 ? [k, v, u] : axis === 1 ? [u, k, v] : [u, v, k];
  };
  const on = (m: Mesh, axis: 0 | 1 | 2, sign: 1 | -1, p: P[], rank: Rank, tone: Tone = 'body'): void => draw(dense(p).map(([u, v]) => laid(m, axis, sign, u, v)), rank, tone);
  const onSide = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(dense(p).map(([z, y]): V3 => [flankX(z, y) + 0.004, y, z]), rank, tone, closed);

  // ---- the flank, from the shoulder down to the sill and the arches
  const edge: P[] = [[2.15, 0.2], [2.02, 0.2], ...FRONT, [0.7, SILL], [-0.6, SILL], [-0.85, SILL], ...REAR, [-2.05, 0.215], [-2.2, 0.235], [-2.32, 0.255]];
  edge.sort((a, b) => b[0] - a[0]);
  const flank = net(edge.map(([z, y]): V3[] => {
    const [, sy, sx] = read(BODY, z), [k] = read(CREASE, z), mid = Math.max(0.5, y + 0.01);
    return [[sx, sy, z], ...[(sy + k) / 2, Math.max(k, y + 0.03), mid, y].map((h): V3 => [flankX(z, h), h, z])];
  }));
  c.shell(flank, 'body');
  /** half width of the flank's first (0) or last (-5) row at a height: the nose and the tail join it there without a step */
  const endX = (from: 0 | -5, y: number): number => {
    const row = flank.v.slice(from).slice(0, 5), i = Math.max(1, row.findIndex((q) => q[1] <= y + 1e-9)), [a, b] = [row[i - 1], row[i]];
    return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (a[1] - y) / (a[1] - b[1])));
  };

  // ---- bonnet, from the brow over the lamps to the screen
  const nose = (y: number, z: number): V3[] => COLS.map((x, i): V3 => [x, y, z - NOSE[i]]);
  const brow = nose(0.79, 2.4);
  brow.forEach((p, i) => { p[1] -= [0, 0, 0.004, 0.01, 0.018, 0.03][i]; });
  const bonnet = net([
    brow,
    ...[2.15, 1.95, 1.7, 1.473, 1.1, 0.7].map((z, i): V3[] => {
      const [w, sy, sx, my] = read(BODY, z), up = (k: number): number => sy + (my - sy) * k;
      return [[0, up(0.93), z], [0.3, up(1), z], [0.6, up(0.85), z], [0.79, up(0.38), z], [sx, sy, z], [i ? sx + 0.002 : w, i ? sy - 0.002 : 0.74, z]];
    }),
  ]);
  c.shell(bonnet, 'body');

  // ---- cabin, pillars and boot in one surface, from the middle down to the shoulder
  const roof = net([
    [[0, 0.995, 1], [0.42, 0.99, 0.965], [0.7, 0.975, 0.83], [0.825, 0.957, 0.7]],
    [[0, 1.38, 0.24], [0.4, 1.37, 0.21], [0.585, 1.325, 0.1], [0.825, 0.965, 0.25]],
    [[0, 1.438, -0.38], [0.42, 1.422, -0.38], [0.612, 1.362, -0.38], [0.822, 0.972, -0.4]],
    [[0, 1.424, -0.93], [0.43, 1.405, -0.93], [0.61, 1.345, -0.9], [0.815, 1.018, -0.88]],
    [[0, 1.345, -1.22], [0.47, 1.322, -1.21], [0.635, 1.262, -1.19], [0.81, 1.046, -1.15]],
    [[0, 1.105, -1.69], [0.56, 1.09, -1.65], [0.72, 1.07, -1.6], [0.8, 1.052, -1.5]],
    [[0, 1.062, -2], [0.55, 1.058, -2], [0.71, 1.052, -2], [0.782, 1.042, -2]],
    [[0, 1.03, -2.38], [0.55, 1.027, -2.36], [0.7, 1.02, -2.335], [0.76, 1, -2.32]],
  ]);
  c.shell(roof, 'body');

  // ---- the nose: a dark slot between the brow and the bumper, the lamps inside it
  // (it comes back to the surface at the corner: a wall there would draw its own edge beside the slot's)
  const back = (row: V3[]): V3[] => row.map(([x, y, z], i): V3 => [x, y, z - (i < 4 ? 0.055 : i < 5 ? 0.005 : 0)]);
  const under = brow.map(([x, y, z]): V3 => [x, y - 0.02, z]);
  const slot = net([back(under), back(nose(0.58, 2.42))]);
  const face = net([nose(0.575, 2.44), nose(0.545, 2.452), nose(0.44, 2.448), nose(0.3, 2.415), nose(0.18, 2.4)]);
  c.shell(flipped(net([brow, under, back(under)])), 'body');
  c.shell(flipped(slot), 'trim');
  c.shell(flipped(net([back(nose(0.58, 2.42)), nose(0.575, 2.44)])), 'body');
  c.shell(flipped(face), 'body');
  // the corner, round from the nose to the flank
  const corner = [[0.76, 0.8, 2.2], [0.735, 0.77, 2.2], [0.575, 0.575, 2.24], [0.545, 0.545, 2.252], [0.44, 0.44, 2.248], [0.3, 0.3, 2.215], [0.18, 0.2, 2.2]].map(([y0, y1, z]): V3[] => [[0.905, y0, z], [(0.905 + endX(0, y1)) / 2 + 0.006, (y0 + y1) / 2, z - 0.025], [endX(0, y1), y1, 2.15]]);
  c.shell(flipped(net(corner)), 'body');

  // ---- the tail
  // never outside the flank nor ahead of its end, where the shoulder rolls in: the corner would fold over
  const rear = (y: number, z: number): V3[] => COLS.map((x, i): V3 => [y > 0.86 ? Math.min(x, endX(-5, y) - 0.004 * (6 - i)) : x, y, Math.min(z + TAIL[i], -2.32 - 0.004 * (6 - i))]);
  const tailRows: P[] = [[0.99, -2.395], [0.95, -2.43], [0.87, -2.468], [0.7, -2.55], [0.66, -2.568], [0.54, -2.57], [0.42, -2.535], [0.26, -2.49]];
  const tail = net(tailRows.map(([y, z]) => [...rear(y, z), [endX(-5, Math.max(y, 0.255)), Math.max(y, 0.255), -2.32]]));
  c.shell(tail, 'body');

  // ---- under the car: dark wells round the wheels, the floor and the black sills
  const IN = 0.6;
  for (const a of [FRONT, REAR]) c.shell(net(a.slice(1, 14).map(([z, y]): V3[] => [[flankX(z, y) - 0.012, y, z], [IN, y, z]])), 'trim');
  c.shell(net([2.2, -2.3].map((z): V3[] => [[IN, 0.8, z], [IN, 0.2, z], [0, 0.2, z]])), 'trim');
  c.shell(net([1.03, -1.03].map((z): V3[] => [[0.915, SILL, z], [0.905, 0.15, z]])), 'trim');

  // ---- lines of the nose
  draw([...brow, corner[0][1], [flankX(2.15, 0.8), 0.8, 2.15]], 1);
  const front = net([brow, nose(0.57, 2.436)]);
  draw(kinks([[0, 0.768], [0.6, 0.764], [0.79, 0.757], [0.885, 0.735], [0.9, 0.7], [0.885, 0.62], [0.84, 0.578], [0.57, 0.578], [0.5, 0.592], [0, 0.6]]).map(([x, y]) => laid(front, 2, 1, x, y)), 1);
  const ring = (x: number, r: number, n = 14): V3[] => circle(x, 0.672, touch(slot, 2, 1, x, 0.672)! + 0.03, r, n);
  for (const x of [0.79, 0.61]) draw(ring(x, 0.076), 1, 'chrome', true);
  on(face, 2, 1, [[0, 0.375], [0.62, 0.37], [0.635, 0.35], [0.56, 0.255], [0.5, 0.235], [0, 0.225]], 1);
  on(face, 2, 1, [[0.68, 0.37], [0.79, 0.37], [0.8, 0.31], [0.75, 0.285], [0.7, 0.3], [0.68, 0.37]], 2);
  draw([...nose(0.55, 2.455), corner[3][1], [flankX(2.15, 0.545) + 0.003, 0.545, 2.15]], 2);
  // the splitter, black, back to the wheel
  const lip = (out: number, y: number): V3[] => [...COLS.map((x, i): V3 => [x, y, 2.4 + out - NOSE[i]]), [0.94 + out / 2, y + 0.01, 2.08], [0.945 + out / 2, y + 0.02, 1.92]];
  c.shell(flipped(net([lip(-0.03, 0.2), lip(0.02, 0.165), lip(0.02, 0.14), lip(-0.1, 0.14)])), 'trim');
  draw(lip(0.02, 0.165), 1, 'trim');
  draw(lip(-0.03, 0.2), 2, 'trim');

  // ---- bonnet: its cut, the two nostrils and the ridge that leaves each
  on(bonnet, 1, 1, [[0, 2.265], [0.45, 2.255], [0.74, 2.2], [0.8, 2.13], [0.8, 1.6], [0.765, 0.92]], 1);
  const S = 0.355, at = (x: number, z: number, up: number): V3 => [x, touch(bonnet, 1, 1, x, z)! + up, z];
  // each nostril is a flat oval, its rear edge raised into a lip
  const oval = [0, 0.09, 0.25, 0.5, 0.75, 0.91, 1].map((t) => [S - 0.178 * Math.cos(t * Math.PI), Math.sin(t * Math.PI) ** 0.7]);
  const hood = oval.map(([x, k]) => at(x, 1.925 - 0.1 * k, 0.004 + 0.03 * k)), mouth = oval.map(([x, k]) => at(x, 1.925 + 0.06 * k, 0.004));
  c.shell(net([hood, oval.map(([x, k]) => at(x, 1.925 - 0.32 * k, 0.002))]), 'body');
  c.shell(net([mouth, hood]), 'trim');
  draw([...hood, ...mouth.slice(1, -1).reverse()], 1, 'body', true);
  on(bonnet, 1, 1, [[0.52, 1.68], [0.6, 1.08]], 2);

  // ---- glass
  draw(([[0, 1, 0.975], [0.42, 0.995, 0.94], [0.69, 0.98, 0.81], [0.57, 1.31, 0.135], [0.4, 1.355, 0.25], [0, 1.367, 0.28]] as V3[]).map(([x, y, z]): V3 => [x, y + 0.01, z + 0.01]), 1, 'glass');
  on(roof, 0, 1, [[0.6, 0.98], [-0.6, 0.985], [-0.85, 1.035], [-1.04, 1.092], [-0.99, 1.15], [-0.8, 1.29], [-0.68, 1.325], [-0.5, 1.338], [-0.2, 1.332], [0.02, 1.3], [0.2, 1.23], [0.42, 1.1], [0.6, 0.98]], 1, 'glass');
  on(roof, 0, 1, [[-0.605, 0.985], [-0.525, 1.335]], 2, 'glass');
  on(roof, 1, 1, [[0, -1.18], [0.46, -1.17], [0.53, -1.2], [0.655, -1.57], [0.62, -1.62], [0, -1.665]], 1, 'glass');

  // ---- roof and boot
  on(roof, 0, 1, [[0.1, 1.32], [-0.38, 1.355], [-0.9, 1.34], [-1.19, 1.26], [-1.6, 1.073]], 1);
  on(roof, 1, 1, [[0.68, -1.7], [0.7, -2.1]], 2);

  // ---- the black lip on the boot
  const spoil: V3[][] = [
    [[0, 1.056, -2.1], [0.6, 1.05, -2.1], [0.77, 1.036, -2.11], [0.8, 1.02, -2.15]],
    [[0, 1.085, -2.36], [0.6, 1.083, -2.335], [0.79, 1.073, -2.29], [0.825, 1.02, -2.26]],
    [[0, 1.09, -2.435], [0.6, 1.088, -2.405], [0.8, 1.078, -2.35], [0.845, 1.015, -2.3]],
    [[0, 1.025, -2.425], [0.6, 1.023, -2.395], [0.8, 1.015, -2.34], [0.845, 1.005, -2.295]],
  ];
  c.shell(net(spoil), 'trim');
  draw([...spoil[2], ...[...spoil[3]].reverse()], 1);
  draw(spoil[0], 2);

  // ---- lines of the tail: the dark panel, the lamps, the black valance and the pipes
  /** (on the kinks of the tail too, so that no line dips under it) */
  const pane = (p: P[], by = 0.002): V3[] => kinks(p).map(([x, y]): V3 => { const q = laid(tail, 2, -1, x, y); return [q[0], q[1], q[2] - by]; });
  draw(pane([[0, 0.942], [0.3, 0.942], [0.6, 0.94], [0.79, 0.93], [0.86, 0.9], [0.895, 0.83], [0.885, 0.75], [0.85, 0.715], [0.6, 0.7], [0.3, 0.697], [0, 0.697]]), 1);
  draw(pane([[0.2, 0.735], [0.185, 0.9]]), 3);
  draw([...pane([[0, 0.61], [0.3, 0.61], [0.6, 0.61], [0.79, 0.61], [0.9, 0.61]]), [flankX(-2.32, 0.62) + 0.006, 0.62, -2.32]], 2);
  draw(pane([[0, 0.53], [0.21, 0.53], [0.26, 0.405]]), 3);
  draw([...pane([[0, 0.405], [0.3, 0.405], [0.6, 0.41], [0.79, 0.425], [0.9, 0.44]]), [flankX(-2.32, 0.43) + 0.006, 0.43, -2.32], [flankX(-1.96, 0.325) + 0.004, 0.325, -1.96]], 1, 'trim');
  draw([...rear(0.26, -2.494), [flankX(-2.31, 0.255) + 0.004, 0.255, -2.31], [flankX(-1.92, 0.21) + 0.004, 0.21, -1.92]], 1, 'trim');
  const pipe = (z: number): V3[] => ([[0.46, 0.275], [0.485, 0.295], [0.68, 0.295], [0.705, 0.275], [0.68, 0.225], [0.485, 0.225]] as P[]).map(([x, y]): V3 => [x, y, z + (x > 0.6 ? 0.03 : 0)]);
  c.shell(flipped(net([pipe(-2.2), pipe(-2.498)].map((p) => [...p, p[0]]))), 'trim');
  draw(pipe(-2.5), 1, 'chrome', true);

  // ---- the shoulder and the flank
  draw(BODY.map(([z, , sy, sx]): V3 => [sx + 0.003, sy + 0.003, z]), 1);
  onSide([[1.02, 0.79], [-0.64, 0.79], [-0.85, 0.835], [-1.08, 0.895], [-1.4, 0.92], [-1.9, 0.905], [-2.3, 0.865]], 1);
  for (const a of [FRONT, REAR]) draw(a.map(([z, y]): V3 => [flankX(z, y) + 0.004, y, z]), 1);
  draw([FRONT[14], REAR[0]].map(([z, y]): V3 => [flankX(z, y) + 0.004, y, z]), 1);
  draw([[0.91, 0.15, 1.03], [0.91, 0.15, -1.03]], 2, 'trim');
  onSide([[0.68, 0.95], [0.77, 0.86], [0.79, 0.76], [0.775, 0.45], [0.73, SILL]], 2);
  onSide([[-0.605, 0.97], [-0.637, 0.79], [-0.612, 0.47], [-0.54, SILL]], 2);
  onSide([[-0.4, 0.868], [-0.54, 0.868]], 3, 'chrome');
  // where the bumpers meet the wings
  onSide([[2.15, 0.79], [2.13, 0.66], [2.08, 0.56], [2, 0.5], [1.875, 0.492]], 2);
  onSide([[-2.3, 0.98], [-2.3, 0.7], [-2.24, 0.59], [-2.1, 0.565], [-1.85, 0.56]], 2);
  onSide([[2.12, 0.41], [1.95, 0.41], [1.95, 0.435], [2.12, 0.435]], 3, 'second', true);
  onSide([[-2.02, 0.5], [-2.2, 0.51], [-2.2, 0.535], [-2.02, 0.525]], 3, 'second', true);
  draw(circle(-1.56, 0.975, 0, 0.068, 12).map(([z, y]) => laid(flank, 0, 1, z, y)), 2, 'trim', true);

  // ---- the mirrors
  const cup = (z: number, k: number): V3[] => ([[0.93, 1.02], [0.95, 1.075], [1.05, 1.08], [1.08, 1.04], [1.06, 0.98], [0.95, 0.975]] as P[]).map(([x, y]): V3 => [1.005 + (x - 1.005) * k, 1.028 + (y - 1.028) * k, z]);
  const [wide, small] = [cup(0.3, 1), cup(0.42, 0.65)];
  c.shell(net([[...small, small[0]], [...wide, wide[0]]]), 'body');
  c.shell({ v: [...wide, ...small], t: [1, 2, 3, 4].flatMap((i): Mesh['t'] => [[0, i + 1, i], [6, i + 6, i + 7]]) }, 'body');
  draw(cup(0.298, 1.05), 1, 'body', true);
  draw([wide[2], small[2], small[3], wide[3]], 3);
  draw([[0.955, 0.98, 0.33], [0.86, 0.93, 0.45]], 2);

  const lens = (a: number, b: number): V3[] => pane([[a + 0.02, 0.755], [a, 0.775], [a, 0.855], [a + 0.02, 0.875], [b - 0.02, 0.872], [b, 0.85], [b, 0.778], [b - 0.02, 0.758], [a + 0.02, 0.755]], 0.004).slice(0, -1);
  return {
    id: 'dodge-challenger-redeye',
    wheel: { rim: 0.72, spokes: 5, grooves: 2, star: true },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [ring(0.79, 0.056, 12), ring(0.61, 0.056, 12)],
      tail: [lens(0.225, 0.535), lens(0.545, 0.85)],
      reverse: [pane([[0.27, 0.8], [0.27, 0.83], [0.5, 0.83], [0.5, 0.8]], 0.006)],
      beam: [0.672, 2.33],
    },
  };
}
