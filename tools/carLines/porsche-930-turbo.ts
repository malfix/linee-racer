import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
/** an arch from front to rear over the axle at z, so many metres wide on each side: pinned this close the line cannot step between the rings of the flare */
const arch = (z: number, half: number, n = 24): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => [z + half * Math.cos((i / n) * Math.PI), 0.318 + 0.366 * Math.sin((i / n) * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];
const shut3 = (p: V3[]): V3[] => [...p, p[0]];

/** the headlamp, seen from the front: distance from the middle, height */
const HEAD: P2 = [0.619, 0.652];
/** round the corner of the tail, just clear of it: distance from the middle, place along the car. The band of the lamps, the bumper */
const TAIL_AT: P2[] = [[0, -2.072], [0.355, -2.063], [0.476, -2.046], [0.571, -2.016], [0.625, -1.975], [0.666, -1.922], [0.693, -1.858], [0.71, -1.8]];
const BUMPER_AT: P2[] = [[0.445, -2.155], [0.515, -2.144], [0.626, -2.092], [0.69, -2.038], [0.727, -1.961], [0.736, -1.878]];
const round3 = (p: P2[], y: number): V3[] => p.map(([x, z]) => [x, y, z]);
/** the lens of the tail lamp, as far as it faces backwards */
const TAIL: P2[] = [[0.65, 0.578], [0.46, 0.578], [0.46, 0.512], [0.66, 0.512]];

/**
 * Porsche 911 Turbo 3.0 (930) of 1975, from the model by Lionsharp Studios. Its
 * flares are too wide for the rest of the body: fitted at 1.85 m, which gives
 * the cabin and the track of the real car, and then brought in to 1.775.
 */
export const P930: Recipe = {
  id: 'porsche-930-turbo',
  credit: {
    title: 'FREE 1975 Porsche 911 (930) Turbo', author: 'Lionsharp Studios',
    source: 'https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // the floor under the car, the aerial, the exhaust that sticks out on one side only
  strip: [{ of: /material_0$|^Cylinder\.006_20|^Cylinder\.009_24|^Cube\.0(03|09|10)_/, lo: [-9, -9, -9], hi: [9, 9, 9] }],
  size: { width: 1.85 },
  shape: ([x, y, z]) => {
    const a = Math.abs(x), mirror = y > 0.78 && z > 0.2 && z < 0.6;
    return [a > 0.79 && !mirror ? Math.sign(x) * (0.79 + (a - 0.79) * 0.722) : x, y, z];
  },
  // redrawn below with flat faces: as few triangles they would lose their edges
  split: [{ of: /./, lo: [0.77, 0.78, 0.28], hi: [1.1, 0.96, 0.48], as: 'gone' },
    { of: /./, lo: [0.72, 0.848, 0.28], hi: [0.8, 0.96, 0.52], as: 'gone' },
    { of: /930_plastics$/, lo: [0, 0.79, -2.3], hi: [0.62, 1, -1.6], as: 'gone' },
    { of: /paint$/, lo: [0, 0.79, -2.3], hi: [0.5, 1, -1.6], as: 'gone' },
    // the buffers, a fog lamp on one side only, the fog lamps at the front, the washers
    { of: /930_plastics$/, lo: [0.26, 0.26, -2.3], hi: [0.5, 0.51, -2.0], as: 'gone' },
    { of: /930_(lights|chromes)$/, lo: [0, 0.2, -2.3], hi: [0.7, 0.36, -2.0], as: 'gone' },
    { of: /930_lights(_refraction)?$/, lo: [0.36, 0.2, 1.9], hi: [0.56, 0.33, 2.1], as: 'gone' },
    { of: /930_/, lo: [0.58, 0.497, 1.84], hi: [0.68, 0.56, 1.96], as: 'gone' }],
  // the lid under the wing
  patch: [{ as: 'lid', corners: [[0, 0.885, -1.56], [0.5, 0.865, -1.56], [0.5, 0.745, -1.87], [0, 0.755, -1.87]] }],
  // the bodywork stays; the coat over the paint is the same surface twice
  discard: /930_(rim|tire|stickers|wunderbaum)$|\/(plate|coat)$|^(Cylinder\.0|Plane\.0(07|02|01|03|13|10|11)_|Cube\.004_23|Cube_27|Cube\.0(07_18|06_50)|Circle\.0(20_46|27_44))|^gone$/,
  widthOf: /\/paint$/,
  tyres: /930_tire$/,
  shells: [],
  bodyTriangles: 300,
  tidy: 0.005,
  fill: 0.05,
  wheel: { rim: 0.62, spokes: 5, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 0.892], [0.272, 0.886], [0.462, 0.876], [0.598, 0.864], [0.632, 0.866], [0.64, 0.884], [0.536, 1.164], [0.506, 1.202], [0.452, 1.222], [0.29, 1.246], [0, 1.26]], rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'top', of: /^Circle\.018_14\/glass$/, rank: 1, tone: 'glass', tol: 0.008 },
    { kind: 'laid', view: 'side', through: [[0.326, 0.858], [0.174, 1.024], [0.03, 1.174], [-0.106, 1.19], [-0.346, 1.178], [-0.666, 1.136], [-0.886, 1.072], [-1.066, 0.992], [-1.154, 0.932], [-1.142, 0.892], [-1.066, 0.87], [-0.866, 0.858], [-0.566, 0.854], [0.326, 0.858]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.654, 1.136], [-0.558, 0.858]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.036, 1.178], [0.07, 0.858]], rank: 3, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.001, through: [[1.514, 0.138], [1.508, 0.24], ...arch(1.133, 0.362), [0.752, 0.24], [0.736, 0.15], [0.4, 0.154], [0, 0.158], [-0.4, 0.162], [-0.736, 0.166], [-0.748, 0.24], ...arch(-1.134, 0.374), [-1.526, 0.242]], rank: 1, rim: true, round: true, tol: 0.006 },
    // the black guard ahead of the rear wheel, and the strip along the sill
    { kind: 'laid', view: 'side', through: [[-0.842, 0.598], [-0.776, 0.592], [-0.716, 0.552], [-0.626, 0.436], [-0.546, 0.348], [-0.472, 0.294]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-0.73, 0.292], [0.762, 0.28]], rank: 2 },
    // door
    { kind: 'trace', view: 'side', through: [[0.434, 0.852], [0.534, 0.836], [0.598, 0.784], [0.618, 0.634], [0.606, 0.294]], rank: 2 },
    { kind: 'trace', view: 'side', through: [[-0.566, 0.85], [-0.506, 0.594], [-0.426, 0.394], [-0.346, 0.31], [-0.206, 0.3]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.51, 0.738], [-0.33, 0.736]], rank: 3, tone: 'chrome' },
    // bonnet
    { kind: 'trace', view: 'top', through: [[0.4, 1.88], [0.494, 1.284], [0.586, 0.664], [0.331, 0.716], [0, 0.74]], rank: 1 },
    // nose: the edge of the body over the bumper, the bumper with its black strip, the black spoiler
    { kind: 'laid', view: 'front', through: [[0, 0.496], [0.4, 0.496], [0.644, 0.494], [0.748, 0.492]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.466], [0.331, 0.466], [0.644, 0.466], [0.765, 0.466]], rank: 1, tone: 'trim' },
    { kind: 'free', through: [[0, 0.43, 2.062], [0.4, 0.43, 2.013], [0.54, 0.43, 1.987], [0.64, 0.43, 1.932], [0.728, 0.43, 1.855]], rank: 2, tone: 'trim' },
    { kind: 'free', through: [[0, 0.37, 2.038], [0.33, 0.37, 2.026], [0.42, 0.37, 2.016], [0.52, 0.37, 1.987], [0.636, 0.37, 1.914], [0.728, 0.37, 1.84]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0.55, 0.43], [0.55, 0.37]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.338], [0.331, 0.338], [0.644, 0.338], [0.759, 0.338]], rank: 1 },
    { kind: 'free', through: [[0, 0.144, 1.925], [0.35, 0.144, 1.91], [0.49, 0.144, 1.888], [0.6, 0.144, 1.858], [0.67, 0.144, 1.815], [0.73, 0.144, 1.68], [0.79, 0.144, 1.54]], rank: 1 },
    // the bellows at the ends of both bumpers
    { kind: 'laid', view: 'side', through: shut([[1.554, 0.482], [1.666, 0.482], [1.702, 0.336], [1.586, 0.336]]), rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: shut([[-1.914, 0.48], [-1.79, 0.48], [-1.79, 0.336], [-1.914, 0.336]]), rank: 1, tone: 'trim' },
    // tail: lid, the band of the lamps from side to side, bumper with its two buffers
    { kind: 'laid', view: 'rear', through: [[0.452, 0.764], [0.44, 0.674], [0.436, 0.594]], rank: 2 },
    { kind: 'free', through: [...round3(TAIL_AT, 0.59), [0.735, 0.5, -1.79], ...round3(TAIL_AT.slice(2), 0.5).reverse(), [0.355, 0.506, -2.1], [0, 0.506, -2.125]], rank: 1 },
    { kind: 'free', through: [[0.444, 0.59, -2.052], [0.444, 0.5, -2.052]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.79, 0.492], [-1.494, 0.49]], rank: 2 },
    ...[0.465, 0.345].map((y): LineRule => ({ kind: 'free', through: round3(BUMPER_AT, y), rank: 1 })),
    { kind: 'free', through: round3(BUMPER_AT, 0.4), rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0, 0.254], [0.331, 0.254], [0.623, 0.254]], rank: 1 },
  ],
  lamps: { head: [round(...HEAD, 0.088, 12)], tail: [TAIL], reverse: null },
  extra: (c) => {
    // the wing, a tray with a raised rubber lip: the same five corners (z, y) at four distances from the middle
    const at = [0, 0.42, 0.49, 0.56];
    const [front, tray, lip, under, foot]: P2[][] = [
      [[-1.5, 0.905], [-1.5, 0.9], [-1.66, 0.845], [-1.8, 0.842]],
      [[-2.03, 0.912], [-2.02, 0.91], [-1.99, 0.888], [-1.98, 0.872]],
      [[-2.116, 0.945], [-2.11, 0.943], [-2.1, 0.938], [-2.04, 0.912]],
      [[-2.09, 0.885], [-2.085, 0.883], [-2.07, 0.875], [-2.02, 0.86]],
      [[-1.86, 0.765], [-1.86, 0.765], [-1.84, 0.8], [-1.86, 0.815]],
    ];
    const along = (p: P2[], n = 4): V3[] => p.slice(0, n).map(([z, y], i) => [at[i], y, z]);
    const v = [front, tray, lip, under, foot].flatMap((p) => along(p));
    const t: [number, number, number][] = [];
    for (let e = 0; e < 5; e++) for (let i = 0; i < 3; i++) {
      const a = e * 4 + i, b = ((e + 1) % 5) * 4 + i;
      t.push([a, a + 1, b], [b, a + 1, b + 1]);
    }
    t.push([3, 7, 11], [3, 11, 15], [3, 15, 19]);
    c.shell({ v, t }, 'body');
    c.line([...along(lip).map(([x, y, z]): V3 => [x, y + 0.004, z - 0.004]), along(front)[3], along(front)[2], along(front)[1]], 1, 'trim');
    c.line([...along(under).map(([x, y, z]): V3 => [x, y - 0.002, z - 0.005]), along(foot)[3], along(front)[3]], 1, 'trim');
    // the tip, between the lip and the underside: without it the outline is open there from behind
    c.line([along(lip)[3], along(under)[3]].map(([x, y, z]): V3 => [x + 0.004, y, z]), 1, 'trim');
    c.line([along(front)[1], along(tray)[1], along(tray)[0]], 1, 'trim');
    for (const z of [-1.58, -1.7, -1.82]) c.line([[0, 0.91, z], [0.36, 0.907, z]], 2, 'trim');
    // the two buffers of the rear bumper
    const buffer = (x: number, y: number): P2[] => [[0.335 + x, 0.3 + y], [0.425 - x, 0.3 + y], [0.44 - x, 0.488 - y], [0.335 + x, 0.488 - y]];
    c.loft([{ z: -2.0, p: buffer(0, 0) }, { z: -2.17, p: buffer(0, 0) }, { z: -2.228, p: buffer(0.008, 0.03) }], 'body', true).across(-2.17, 1, 0, 3, true);
    // the headlamps: the chrome ring, flat and leaning back; the glass bulges a little, and hides the corner of the surface behind it
    const lamp = (r: number, z: number, n: number): V3[] => round(...HEAD, r, n).map(([x, y]) => [x, y, z - 0.31 * (y - HEAD[1])]);
    c.line(shut3(lamp(0.106, 1.756, 16)), 1, 'chrome');
    const rim = lamp(0.088, 1.752, 12), glass = lamp(0.078, 1.761, 12);
    c.shell({ v: [...rim, ...glass], t: rim.flatMap((_, k): [number, number, number][] => {
      const n = (k + 1) % 12;
      return [[k, n, 12 + k], [n, 12 + n, 12 + k], ...(k > 1 ? [[12, 11 + k, 12 + k] as [number, number, number]] : [])];
    }) }, 'chrome');
    // the mirrors
    c.loft([{ z: 0.46, p: [[0.825, 0.85], [0.895, 0.85], [0.895, 0.915], [0.825, 0.92]] }, { z: 0.39, p: [[0.81, 0.833], [0.922, 0.833], [0.922, 0.93], [0.81, 0.936]] }], 'body', true).across(0.39, 2, 0, 3, true);
    c.line([[0.815, 0.85, 0.42], [0.75, 0.835, 0.45]], 2);
  },
};
