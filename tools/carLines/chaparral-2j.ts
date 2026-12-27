import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { HandMade, type P2, type Section } from './build';

/**
 * Chaparral 2J (1970), the Can-Am car with two fans in its tail, drawn by hand
 * with the 3D model "1970 Chaparral 2J" by andrew1234645 (CC BY 4.0) as a guide
 * to its parts: the body in panels, the fans, their hubs and lamps, the cockpit.
 *
 * The model is about 10% too wide for its length, with the nose too straight,
 * the tail too low and the fans too large. So the places and heights come from
 * photographs: one from the side, scaled by its two axles to the published
 * wheelbase (84 in; the 95 in of one source would make the car 4 m long), one
 * from straight behind, one from the front. The two overhangs that the
 * photograph gives are made 6% longer, to reach the published length. Trust it
 * to 3-5 cm.
 *
 * What makes it this car: a box, with the side of the tail flat and closed over
 * the rear wheels; the two fans; the front wings falling to the ground in one
 * curve; the bare aluminium middle, lower than what stands behind it.
 * Left out: numbers, badges, rivets, the engine under the cover.
 *
 * z: front axle 1.067, rear axle -1.067. y from the ground.
 */
const mixed = (a: number, b: number, t: number): number => a + (b - a) * t;
/** a value given at some places along the car, between them */
const at = (p: P2[], z: number): number => {
  const k = p.findIndex((q) => q[0] <= z + 1e-9), i = k < 0 ? p.length - 1 : Math.max(1, k), [a, b] = [p[i - 1], p[i]];
  return mixed(a[1], b[1], Math.min(1, Math.max(0, (a[0] - z) / (a[0] - b[0]))));
};
const ring = (x: number, y: number, r: number, n: number, ry = r): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)]);

/** a closed surface through sections all round, on one side of the car only */
function solid(c: HandMade, s: Section[], tone: 'second' | 'trim'): void {
  const n = s[0].p.length, t: V3[] = [];
  for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n);
    t.push([a, a + n, b], [b, a + n, b + n]);
  }
  const e = (s.length - 1) * n;
  for (let j = 1; j + 1 < n; j++) t.push([0, j, j + 1], [e, e + j + 1, e + j]);
  c.shell({ v: s.flatMap((q) => q.p.map(([x, y]): V3 => [x, y, q.z])), t }, tone, false);
}

const NOSE = 1.812, TAIL = -1.585, DOOR = 0.662, HOOD = -0.287, W = 0.985, SILL = 0.13;
/** the top of the front wings, seen from the side */
const TOP: P2[] = [[NOSE, 0.155], [1.635, 0.36], [1.5, 0.505], [1.4, 0.578], [1.3, 0.625], [1.16, 0.657], [1, 0.676], [0.85, 0.688], [DOOR, 0.695]];
const WIDE: P2[] = [[NOSE, 0.7], [1.635, 0.835], [1.5, 0.91], [1.4, 0.955], [1.3, 0.98], [1.16, W], [DOOR, W]];
/** the opening of the front wheel, front to back */
const ARCH: P2[] = [[1.39, SILL], [1.372, 0.27], [1.345, 0.37], [1.3, 0.455], [1.235, 0.525], [1.15, 0.567], [1.05, 0.58], [0.95, 0.567], [0.84, 0.52], [0.74, 0.44], [DOOR, 0.355]];

/** across the front wing, from under the car round the outside to the middle; `arch`: how high its side begins */
function wing(z: number, arch = SILL): Section {
  const top = at(TOP, z), w = at(WIDE, z), soft = Math.min(1, (top - 0.125) / 0.35);
  // the channel between the wings, that leads the air over the windscreen: from its front lip back
  const deep = Math.min(1, Math.max(0, (1.5 - z) / 0.06)), floor = deep > 0 ? mixed(top, at([[1.5, 0.5], [DOOR, 0.535]], z), deep) : top;
  const edge = at([[NOSE, 0.36], [1.5, 0.4], [DOOR, 0.5]], z), inner = arch > SILL ? 0.52 : w - 0.004;
  return { z, p: [
    [0, 0.125], [inner, 0.125], [inner, arch], [w - 0.002, arch], [w, Math.max(arch + 0.01, top - 0.1 * soft)], [w - 0.018 * soft, top - 0.04 * soft], [w - 0.085 * soft, top],
    [edge, top], [edge - 0.045 * deep, floor], [0, floor],
  ] };
}

export function chaparral2J(): CarDrawing {
  const c = new HandMade();

  // ---- the white front: nose and wings, the channel to the cockpit between them
  const front = c.loft([wing(NOSE), wing(1.635), wing(1.5), wing(1.44), wing(1.391), ...ARCH.map(([z, y]) => wing(z, y))], 'body');
  const row = (z: number): Section => front.s.reduce((m, q) => (Math.abs(q.z - z) < Math.abs(m.z - z) ? q : m));
  const pts = (s: Section, a: number, b: number, dx = 0, dy = 0, dz = 0): V3[] => s.p.slice(a, b + 1).map(([x, y]): V3 => [x && x + dx, y + dy, s.z + dz]);
  // the wing from the nose to the door: its shoulder; the edge of the channel, that meets its front lip
  c.line(front.s.map((q): V3 => [q.p[5][0] + 0.006, q.p[5][1] + 0.006, q.z]), 1);
  c.line(front.s.filter((q) => q.z <= 1.5).map((q): V3 => [q.p[7][0], q.p[7][1] + 0.005, q.z]), 1);
  c.line(pts(row(1.5), 7, 9, 0, 0.006), 1);
  c.line(front.s.filter((q) => q.z < 1.46).map((q): V3 => [q.p[8][0], q.p[8][1] + 0.005, q.z]), 2);
  c.line(pts(row(NOSE), 0, 5, 0, 0, 0.004), 1).line(pts(row(NOSE), 5, 9, 0, 0, 0.004), 1);
  c.line(pts(front.s[front.s.length - 1], 3, 8, 0.004, 0.004), 1);
  c.line([[0.7, 0.125, NOSE], [0.838, 0.125, 1.635], [0.914, 0.125, 1.5], [0.962, 0.125, 1.393]], 1);
  c.line(ARCH.map(([z, y]): V3 => [at(WIDE, z) + 0.004, y, z]), 1);
  // the mouth, cut in the slope of the nose, with its two posts, and the shelf under it
  const m = (x: number, y: number): V3 => [x, y, mixed(NOSE, 1.635, (y - 0.155) / 0.205) + 0.007];
  c.line([m(0, 0.33), m(0.54, 0.33), m(0.545, 0.225), m(0, 0.225)], 1, 'trim');
  c.line([m(0.545, 0.225), m(0.59, 0.165)], 2).line([m(0.4, 0.33), m(0.4, 0.225)], 2, 'trim');

  // ---- the middle, bare aluminium: a box with the cockpit cut in it
  const box = (z: number, g: number, floor: number): Section => ({ z, p: [[0, SILL], [W - 0.004, SILL], [W - 0.004, 0.672], [g, 0.674], [g - 0.02, floor], [0, floor]] });
  c.loft([box(DOOR - 0.001, 0.5, 0.535), box(0.36, 0.5, 0.552), box(0.35, 0.5, 0.2), box(HOOD, 0.5, 0.2)], 'chrome');
  c.line([[W + 0.002, 0.676, DOOR], [W + 0.002, 0.676, HOOD]], 1, 'chrome');
  c.line([[0.5, 0.68, DOOR], [0.5, 0.68, HOOD]], 1, 'chrome').line([[0, 0.558, 0.355], [0.48, 0.558, 0.355], [0.5, 0.68, 0.355]], 2, 'chrome');
  c.line([[W + 0.002, SILL, HOOD], [W + 0.002, SILL, 0.76], [W + 0.002, 0.355, DOOR], [W + 0.002, 0.676, DOOR]], 1, 'chrome');
  c.shell({ v: [[W - 0.004, SILL, DOOR], [W - 0.004, SILL, 0.76], [W - 0.004, 0.355, DOOR]], t: [[0, 1, 2]] }, 'chrome');
  // the panel on its side
  c.line([[W + 0.003, 0.612, 0.37], [W + 0.003, 0.612, -0.182], [W + 0.003, 0.5, -0.182], [W + 0.003, 0.337, -0.082], [W + 0.003, 0.33, 0.37], [W + 0.003, 0.612, 0.37]], 2, 'chrome');

  // ---- windscreen: only its edge
  c.line([[0, 0.562, 0.58], [0.43, 0.562, 0.58], [0.475, 0.74, 0.33], [0, 0.74, 0.33]], 1, 'glass');
  // ---- mirrors on their stalks
  const dish = ring(0.95, 0.795, 0.045, 8).map(([x, y]): V3 => [x, y, 0.535]);
  c.plate(dish.slice(0, -1), 2, 'chrome').line([[0.93, 0.676, 0.6], [0.945, 0.752, 0.54]], 2, 'chrome');

  // ---- the white tail: flat sides over the rear wheels, a lid with a hump along its middle
  const tail = (z: number, foot: number, top: number, y: number): Section => ({ z, p: [[0, SILL], [W, SILL], [W + 0.002, 0.732], [W - 0.016, 0.76], [0.92, 0.771], [foot, 0.775], [top, y], [0, y + 0.008]] });
  const hump = c.loft([
    tail(HOOD, 0.44, 0.38, 0.805), tail(-0.4, 0.43, 0.33, 0.85), tail(-0.82, 0.4, 0.22, 0.928), tail(-1.48, 0.36, 0.17, 0.945), tail(TAIL, 0.35, 0.165, 0.945),
  ], 'body');
  const shift = (j: number, dx: number, dy: number): V3[] => hump.s.map((q): V3 => [q.p[j][0] + dx, q.p[j][1] + dy, q.z]);
  c.line(shift(3, 0.006, 0.006), 1);
  c.line(shift(6, 0, 0.005), 1).line(shift(5, 0.004, 0.004), 2);
  c.line(pts(hump.s[0], 1, 7, 0.004, 0.004, 0.004), 1);
  c.line([[W + 0.004, SILL, HOOD], [W + 0.004, SILL, TAIL]], 1);
  // the seam of the panel over the rear wheel; two air holes in the side of the hump
  c.line([[W + 0.005, 0.49, TAIL], [W + 0.005, 0.49, -0.53], [W + 0.005, 0.44, -0.47], [W + 0.005, 0.13, -0.385]], 2);
  for (const z of [-1.17, -1.32]) c.line(ring(0, 0, 1, 8).map(([u, v]): V3 => [mixed(0.38, 0.195, 0.5 + 0.2 * v) + 0.006, 0.857 + 0.034 * v, z + 0.042 * u]), 2, 'trim');
  // the two slots that breathe behind the seats
  c.line([[0.47, 0.7, HOOD + 0.012], [0.88, 0.7, HOOD + 0.012], [0.88, 0.75, HOOD + 0.012], [0.47, 0.75, HOOD + 0.012], [0.47, 0.7, HOOD + 0.012]], 2, 'trim');

  // ---- the lip across the end of the lid, with a clear blade on it
  c.strip([[0.355, 0.772, -1.47], [W - 0.01, 0.765, -1.47]], [[0.33, 0.862, -1.612], [W + 0.002, 0.862, -1.612]], 1, 'body', false);
  c.strip([[0.33, 0.862, -1.612], [W + 0.002, 0.862, -1.612]], [[0.35, 0.74, TAIL], [W + 0.002, 0.74, TAIL]], 1, 'body', false);
  c.line([[0.335, 0.8, -1.592], [0.33, 0.866, -1.614], [W + 0.002, 0.866, -1.614], [W + 0.004, 0.752, -1.589]], 1).line([[W + 0.002, 0.866, -1.612], [W, 0.768, -1.47]], 1);
  c.line([[0.24, 0.866, -1.618], [0.24, 0.985, -1.63], [0.965, 0.985, -1.63], [W + 0.002, 0.97, -1.63], [W + 0.002, 0.866, -1.618]], 1, 'glass');

  // ---- the back: a flat wall
  c.line([[0, SILL, TAIL - 0.006], [W, SILL, TAIL - 0.006], [W, 0.75, TAIL - 0.006]], 1);
  c.line([[0, 0.953, TAIL - 0.006], [0.165, 0.95, TAIL - 0.006], [0.345, 0.79, TAIL - 0.006]], 1);
  for (const x of [0.77, 0.86]) c.line([[x, SILL, TAIL - 0.008], [x, 0.6, TAIL - 0.008]], 3);
  // the two fans of 17 inches: a ring, the hub under its cone, the blades
  const X = 0.274, Y = 0.53;
  const drum = (z: number, r: number, n: number): Section => ({ z, p: ring(X, Y, r, n).slice(0, -1) });
  c.loft([drum(TAIL, 0.232, 20), drum(-1.655, 0.232, 20)], 'body', true, 'back');
  c.loft([drum(-1.655, 0.108, 12), drum(-1.76, 0.103, 12), drum(-1.83, 0.074, 12), drum(-1.871, 0.022, 12)], 'trim', true, 'back');
  const circle = (r: number, z: number, n: number): V3[] => ring(X, Y, r, n).map(([x, y]): V3 => [x, y, z]);
  c.line(circle(0.235, -1.661, 24), 1).line(circle(0.112, -1.664, 16), 1, 'trim').line(circle(0.105, -1.762, 16), 1, 'trim');
  for (let k = 0; k < 10; k++) {
    const a = ((k + 0.5) / 10) * 2 * Math.PI, b = a + 0.16;
    c.line([[X + 0.112 * Math.cos(a), Y + 0.112 * Math.sin(a), -1.661], [X + 0.215 * Math.cos(b), Y + 0.215 * Math.sin(b), -1.661]], 2);
  }
  // the cover of the belts from the small engine to both, and the black seal over them
  c.plate([[0, 0.66, -1.735], [0.07, 0.645, -1.735], [0.23, 0.6, -1.735], [0.23, 0.47, -1.735], [0.07, 0.505, -1.735], [0, 0.5, -1.735]], 2, 'trim', false);
  c.line([[0, 0.66, -1.74], [0.07, 0.645, -1.74], [0.19, 0.612, -1.74]], 2, 'trim').line([[0, 0.5, -1.74], [0.07, 0.505, -1.74], [0.19, 0.475, -1.74]], 2, 'trim');
  c.line([...Array.from({ length: 11 }, (_, i): V3 => { const a = ((-10 + 14 * i) * Math.PI) / 180; return [X + 0.262 * Math.cos(a), Y + 0.262 * Math.sin(a), TAIL - 0.008]; }), [0, 0.72, TAIL - 0.008]], 2, 'trim');
  for (const [x, y, ry] of [[0.575, 0.645, 0.055], [0.55, 0.39, 0.05]]) c.line(ring(x, y, 0.058, 12, ry).map(([u, v]): V3 => [u, v, TAIL - 0.008]), 2, 'trim');

  // ---- the skirts that close the car to the road, from the doors back
  c.strip([[W - 0.008, SILL, 0.7], [W - 0.008, SILL, TAIL], [0, SILL, TAIL]], [[W - 0.008, 0.034, 0.7], [W - 0.008, 0.034, TAIL], [0, 0.034, TAIL]], 1, 'trim', false);
  c.line([[W, SILL, 0.7], [W, 0.034, 0.7], [W, 0.034, TAIL - 0.004], [0, 0.034, TAIL - 0.004]], 1, 'trim').line([[W, 0.034, TAIL - 0.004], [W, SILL, TAIL - 0.004]], 1, 'trim');

  // ---- roll-over bar behind the seats
  const hoop = (d: number, z: number): V3[] => [[0, 1 - d, z], [0.2, 0.995 - d, z], [0.262 - d * 0.4, 0.968 - d * 0.9, z], [0.292 - d, 0.91, z], [0.305 - d, 0.8, z]];
  c.strip(hoop(0, -0.33), hoop(0.034, -0.33), 1, 'trim', false).strip(hoop(0, -0.33), hoop(0, -0.364), 1, 'trim', false);
  // (both edges of the tube, 6 mm clear of it: on it they come and go)
  for (const z of [-0.324, -0.37]) c.line(hoop(-0.006, z), 1, 'trim').line(hoop(0.04, z), 1, 'trim');
  c.line([[0, 0.985, -0.37], [0, 0.956, -0.78]], 2, 'trim');

  // ---- the driver, on the right as in the photographs: helmet, shoulders, arms, wheel
  const D = -0.24;
  solid(c, Array.from({ length: 6 }, (_, i): Section => {
    const a = (i / 5) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: -0.12 + 0.135 * Math.cos(a), p: ring(0, 0, q, 10).slice(0, -1).map(([x, y]): P2 => [D + x * 0.112, 0.862 + y * 0.122]) };
  }), 'second');
  c.line([[D - 0.1, 0.888, -0.07], [D - 0.052, 0.895, 0.006], [D + 0.052, 0.895, 0.006], [D + 0.1, 0.888, -0.07]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[D + w, 0.3], [D + w, top - 0.1], [D + w * 0.75, top - 0.03], [D + 0.05, top], [D - 0.05, top], [D - w * 0.75, top - 0.03], [D - w, top - 0.1], [D - w, 0.3]] });
  solid(c, [chest(0.02, 0.16, 0.68), chest(-0.1, 0.2, 0.745), chest(-0.22, 0.2, 0.745)], 'trim');
  c.line([[D - 0.2, 0.645, -0.1], [D - 0.15, 0.72, -0.1], [D - 0.05, 0.75, -0.1], [D + 0.05, 0.75, -0.1], [D + 0.15, 0.72, -0.1], [D + 0.2, 0.645, -0.1]], 2, 'trim', false);
  c.line(ring(D, 0, 0.15, 12).map(([x, h]): V3 => [x, 0.63 + h * 0.9, 0.23 + h * 0.4]), 2, 'trim', false);

  return {
    id: 'chaparral-2j',
    credit: {
      title: '1970 Chaparral 2J', author: 'andrew1234645',
      source: 'https://sketchfab.com/3d-models/1970-chaparral-2j-6a98c08d4b73488baf05eca19e93d3cf',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.66, spokes: 16, grooves: 0, twin: true },
    shells: c.shells, lines: c.lines,
    // it had no headlamps: the beam of the night races starts from the nose
    lamps: { head: [], tail: [ring(0.6, 0.515, 0.045, 12).slice(0, -1).map(([x, y]): V3 => [x, y, TAIL - 0.01])], reverse: [], beam: [0.3, 1.69] },
  };
}
