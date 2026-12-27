import type { HandMade } from './build';
import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const ring = (x: number, y: number, r: number, n = 12): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
/** an arch from front to rear over the axle at z: how wide on each side, how high its top */
const arch = (z: number, half: number, top: number, n = 14): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => [z + half * Math.cos((i / n) * Math.PI), 0.29 + (top - 0.29) * Math.sin((i / n) * Math.PI)]);
/** points no further apart than 2 cm: pinned this close a traced line cannot wander to the edges beside it */
const dense = (p: P2[]): P2[] => p.flatMap((b, i): P2[] => {
  const a = p[Math.max(0, i - 1)], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02));
  return i ? Array.from({ length: n }, (_, k): P2 => [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n]) : [b];
});
/** the arches and the sill, from the nose to the tail */
const RIM: P2[] = [[1.415, 0.2], ...arch(1.05, 0.352, 0.618), [0.68, 0.165], [-0.68, 0.165], ...arch(-1.05, 0.36, 0.612), [-1.44, 0.22]];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the round headlamp behind the faired cover, seen from the front */
const HEAD: P2[] = ring(0.53, 0.578, 0.062, 10);
const TAIL: P2[] = [[0.3, 0.55], [0.3, 0.458], [0.5, 0.466], [0.536, 0.482], [0.542, 0.512], [0.522, 0.536], [0.48, 0.544]];

/** a chromed bumper half: a flattened tube along points (distance from the middle, place along the car), its ends closed */
const bumper = (c: HandMade, path: P2[], y: number, high: number, deep: number): void => {
  const v: V3[] = [], t: [number, number, number][] = [], edge = (k: number): V3[] => path.map((_, i) => v[i * 5 + k]);
  path.forEach(([x, z], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), side = Math.sign(z);
    // outwards, across the path
    const nx = (-(b[1] - a[1]) / l) * side, nz = ((b[0] - a[0]) / l) * side;
    for (const [out, up] of [[0, high * 0.6], [-deep * 0.4, high], [-deep, 0], [-deep * 0.4, -high], [0, -high * 0.6]]) v.push([x + nx * out, y + up, z + nz * out]);
  });
  const n = path.length;
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < 5; k++) {
    const p = i * 5 + k, q = i * 5 + ((k + 1) % 5);
    t.push([p, q, p + 5], [q, q + 5, p + 5]);
  }
  for (const e of [0, (n - 1) * 5]) for (let k = 1; k < 4; k++) t.push([e, e + k, e + k + 1]);
  c.shell({ v, t }, 'chrome');
  const off = (p: V3[], up: number): V3[] => p.map(([x, h, z]) => [x, h + up, z]);
  const top = off(edge(1), 0.003), low = off(edge(3), -0.003);
  c.line([...top, ...edge(0).slice(-1), ...edge(4).slice(-1), ...[...low].reverse(), v[4], v[0], top[0]], 1, 'chrome');
};

/** a round lamp in its shell: the face at z, `long` metres deep */
const lamp = (c: HandMade, x: number, y: number, r: number, z: number, long: number): void => {
  c.loft([{ z, p: ring(x, y, r) }, { z: z - long, p: ring(x, y, r * 0.6) }], 'chrome', true).across(z, 1, 0, 11, true);
  c.line([...ring(x, y, r * 0.78, 10), ring(x, y, r * 0.78, 10)[0]].map(([a, b]): V3 => [a, b, z + 0.004]), 3, 'glass');
};

const extra = (c: HandMade): void => {
  bumper(c, [[0.3, 1.838], [0.425, 1.816], [0.532, 1.755], [0.634, 1.64], [0.71, 1.5], [0.75, 1.372]], 0.35, 0.03, 0.04);
  bumper(c, [[0.2, -1.972], [0.44, -1.96], [0.55, -1.935], [0.64, -1.87], [0.69, -1.76], [0.715, -1.64]], 0.35, 0.032, 0.045);
  lamp(c, 0.32, 0.526, 0.066, 1.765, 0.15);
  lamp(c, 0.4, 0.362, 0.056, 1.872, 0.09);
  // the mirror on the door
  c.loft([{ z: 0.44, p: ring(0.672, 0.79, 0.022, 8) }, { z: 0.365, p: ring(0.672, 0.79, 0.046, 8) }], 'chrome', true).across(0.365, 2, 0, 7, true);
  c.line([[0.668, 0.748, 0.39], [0.655, 0.715, 0.41]], 2, 'chrome');
};

/**
 * Alpine A110 Berlinette, the 1600 SC of 1973, from a model dressed as a rally
 * car (its livery and its aerial are not here). Its rear arches cover the top of
 * the tyres: they are raised as on photographs of a car of 1973. Bumpers, round
 * lamps and mirrors are made again by hand.
 */
export const A110_1973: Recipe = {
  id: 'alpine-a110-1973',
  credit: {
    title: 'Renault Alpine A110 lowPoly', author: 'DINmatin',
    source: 'https://sketchfab.com/3d-models/renault-alpine-a110-lowpoly-d39c04955c784d02acc09c159e0b6a82',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  strip: [{ of: /MatID(19|14|15|12|28|29|26)\//, lo: [-9, -9, -9], hi: [9, 9, 9] }],
  discard: /MatID(33|9|11|13|16|20|21|22|23|24|27)\//,
  widthOf: /MatID1\//,
  tyres: /MatID33/,
  split: [{ of: /^glas\//, lo: [0, 0.7, -1.5], hi: [0.55, 1.2, -0.7], as: 'backlight' }, { of: /^glas\//, lo: [0, 0.4, 1.2], hi: [1, 0.8, 1.9], as: 'cover' }],
  // the walls behind the wheels, wider than the tool makes them
  patch: [1.05, -1.05].map((z) => ({ as: 'wall', corners: [[0.5, 0.14, z - 0.42], [0.5, 0.14, z + 0.42], [0.5, 0.56, z + 0.3], [0.5, 0.56, z - 0.3]] as V3[] })),
  // the arches; and the roof, almost flat along the car, domed by up to 2 cm in the middle: seen from the side its outline broke
  shape: ([x, y, z]) => {
    if (y > 1) return [x, y + 0.02 * Math.max(0, Math.min(1, (y - 1.05) / 0.05)) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - ((z + 0.2) / 0.7) ** 4), z];
    const along = 1 - ((z + 1.05) / 0.42) ** 2;
    if (Math.abs(x) < 0.5 || along <= 0 || y < 0.2 || y > 0.8) return [x, y, z];
    return [x, y + 0.09 * along * Math.min(1, (0.8 - y) / 0.27), z];
  },
  shells: [],
  bodyTriangles: 300,
  fill: { side: 0.04, front: 0.12, rear: 0.06, top: 0.12 },
  tidy: 0.002,
  wheel: { rim: 0.64, spokes: 8, grooves: 0, star: true },
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.657], [0.23, 0.625], [0.44, 0.555], [0.505, 0.505], [0.52, 0.455], [0.503, 0.32], [0.478, 0.212], [0.44, 0.188], [0.29, 0.2], [0, 0.213]], rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'rear', of: /^backlight$/, rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.81, 0.758], [-0.61, 0.742], [-0.45, 0.744], [0, 0.75], [0.32, 0.756], [0.19, 0.88], [0.07, 0.985], [-0.01, 1.008], [-0.13, 1.016], [-0.29, 1.008], [-0.49, 0.98], [-0.58, 0.963], [-0.68, 0.916], [-0.77, 0.85], [-0.815, 0.794]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.4, 0.995], [-0.45, 0.744]], rank: 1, tone: 'glass' },
    // arches and sill
    { kind: 'trace', view: 'side', snap: 0.001, through: dense(RIM), rank: 1, rim: true, round: true, drawn: false },
    { kind: 'free', through: RIM.map(([z, y]): V3 => [y > 0.45 ? 0.75 : y > 0.25 ? 0.75 - (0.45 - y) * 0.2 : 0.655, y, z]), rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.47, 0.545], [-0.55, 0.51], [-0.61, 0.42], [-0.632, 0.32], [-0.63, 0.27]], rank: 2 },
    // door, the strip along it
    { kind: 'laid', view: 'side', through: [...dense([[0.47, 0.765], [0.53, 0.724], [0.566, 0.636], [0.578, 0.5], [0.57, 0.264]]), ...dense([[-0.29, 0.266], [-0.34, 0.31], [-0.4, 0.41], [-0.43, 0.5], [-0.434, 0.66], [-0.424, 0.742]])], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.68, 0.545], [-0.47, 0.545]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-0.3, 0.645], [-0.385, 0.645]], rank: 3, tone: 'chrome' },
    // bonnet with its rib and its two spears
    { kind: 'laid', view: 'top', through: [[0, 1.586], [0.19, 1.574], [0.35, 1.556], [0.38, 1.53], [0.44, 1.242], [0.49, 0.902], [0.508, 0.77], [0.47, 0.726], [0.29, 0.752], [0, 0.762]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.78], [0, 1.6], [0, 1.3], [0, 0.95]], rank: 2, mirror: false },
    { kind: 'laid', view: 'top', through: [[0.115, 1.645], [0.115, 1.48]], rank: 2, tone: 'chrome' },
    // nose: faired headlamp covers, grille, turn signals
    { kind: 'outline', view: 'front', of: /^cover$/, rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.46], [0.29, 0.452], [0.29, 0.288], [0, 0.284]], rank: 1, tone: 'trim' },
    ...[0.415, 0.372, 0.33].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.285, y]], rank: 3, tone: 'trim' })),
    { kind: 'laid', view: 'front', through: shut([[0.57, 0.434], [0.64, 0.43], [0.645, 0.394], [0.58, 0.394]]), rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.215], [0.3, 0.215], [0.52, 0.225], [0.66, 0.25]], rank: 2 },
    // tail: lid, edge, panel of the number plate, louvres
    { kind: 'laid', view: 'top', through: [[0, -1.428], [0.42, -1.428], [0.46, -1.446], ...dense([[0.47, -1.49], [0.4, -1.68], [0.33, -1.85]])], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.628], [0.33, 0.62], [0.45, 0.598], [0.585, 0.574], [0.6, 0.5], [0.59, 0.4]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.592], [0.165, 0.588], [0.168, 0.43], [0, 0.424]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0.36, 0.549], [0.36, 0.46]], rank: 3, tone: 'trim' },
    ...[0, 1, 2, 3].map((i): LineRule => ({ kind: 'laid', view: 'top', through: [[0.505 + i * 0.022, -1.43 - i * 0.02], [0.465 + i * 0.03, -1.6]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'rear', through: [[0, 0.27], [0.4, 0.27], [0.62, 0.28]], rank: 2 },
  ],
  extra,
  lamps: { head: [HEAD], tail: [TAIL], reverse: null },
};
