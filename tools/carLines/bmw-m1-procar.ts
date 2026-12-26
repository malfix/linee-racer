import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const shut = (p: P2[]): P2[] => [...p, p[0]];
const round = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
/** the strips between two rows of points */
const between = (a: V3[], b: V3[]): V3[][] => a.slice(1).map((p, i) => [a[i], p, b[i + 1], b[i]]);

/**
 * What the Procar has and the road car has not. Measured on photographs of a
 * Procar taken square from the side, the front and the rear, put to scale on
 * the wheelbase and on the lamps, which the two cars share.
 */

/** a curve through the points, two steps from each to the next */
const eased = (p: P2[]): P2[] => [p[0], ...p.slice(1).flatMap((b, i) => {
  const a = p[i], o = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 2)];
  return [[0, 1].map((j) => (9 * (a[j] + b[j]) - o[j] - c[j]) / 16) as P2, b];
})];

/** the opening of each arch: a circle round the axle, a hand wider than the slick */
const ARCH = [{ z: 1.28, y: 0.2925, r: 0.362 }, { z: -1.28, y: 0.311, r: 0.374 }];
/** where a point of the edge of an arch is: from the foot in front (0) to the foot behind (1), `x` out; the feet turn in, most of all those at the two ends of the car, where the tyre stands clear of the bodywork */
const lip = (a: (typeof ARCH)[number], t: number, x: number): V3 => {
  const from = -0.36, w = from + (Math.PI - 2 * from) * t, y = a.y + a.r * Math.sin(w);
  const low = Math.max(0, Math.min(1, (0.54 - y) / 0.36)), atEnd = Math.cos(w) * a.z > 0;
  return [x - low * (atEnd ? 0.09 : 0.03), y, a.z + a.r * Math.cos(w)];
};
/** where the wide arches leave the body (z, y), from the foot in front to the foot behind */
const FRONT_FOOT = eased([[1.66, 0.2], [1.655, 0.46], [1.585, 0.62], [1.44, 0.7], [1.25, 0.73], [1.06, 0.68], [0.93, 0.575], [0.835, 0.4], [0.79, 0.21]]);
const REAR_FOOT = eased([[-0.79, 0.21], [-0.845, 0.42], [-0.945, 0.61], [-1.09, 0.74], [-1.28, 0.795], [-1.46, 0.77], [-1.615, 0.665], [-1.695, 0.49], [-1.7, 0.24]]);
/** the crease where the side of a wide arch turns into the body */
const brow = (a: (typeof ARCH)[number], foot: P2[], x: number): V3[] => foot.map(([z, y], i) => {
  const e = lip(a, i / (foot.length - 1), x);
  return [e[0] - 0.008, y + (e[1] - y) * 0.15, z + (e[2] - z) * 0.15];
});
/** a wide arch: up from the body in a short slope, then boxed, flat to its edge */
const flare = (a: (typeof ARCH)[number], foot: P2[], x: number): V3[][] => {
  const crease = brow(a, foot, x);
  return [...between(foot.map(([z, y]): V3 => [0.86, y, z]), crease), ...between(crease, foot.map((_, i) => lip(a, i / (foot.length - 1), x)))];
};
const FRONT_X = 0.94, REAR_X = 0.95;

/** the deep apron, from the bumper to a chin that sticks out; round the corner as far as the arch */
const APRON_TOP: V3[] = [[0, 0.41, 2.27], [0.4, 0.41, 2.255], [0.7, 0.41, 2.205], [0.785, 0.42, 2.1], [0.85, 0.44, 1.86], [0.91, 0.46, 1.655]];
const APRON_LOW: V3[] = [[0, 0.135, 2.255], [0.4, 0.135, 2.24], [0.71, 0.135, 2.185], [0.79, 0.135, 2.08], [0.825, 0.135, 1.85], [0.848, 0.135, 1.62]];
const CHIN: V3[] = [[0, 0.115, 2.285], [0.4, 0.115, 2.27], [0.73, 0.115, 2.21], [0.805, 0.115, 2.09], [0.835, 0.115, 1.85], [0.852, 0.115, 1.62]];
const CHIN_LOW = CHIN.map(([x, y, z]): V3 => [x, y - 0.025, z]);
/** the skirt under the door */
const SKIRT: V3[] = [[0.885, 0.3, 0.95], [0.885, 0.3, -0.95], [0.885, 0.1, -0.95], [0.885, 0.1, 0.95]];

/** the rear wing: a blade between two uprights that lean out from the shoulders of the tail and stand up as end plates */
const LEAD: V3[] = [[0, 1.08, -1.935], [0.75, 1.08, -1.935]], TRAIL: V3[] = [[0, 1.135, -2.205], [0.75, 1.135, -2.205]];
const UNDER: V3[] = TRAIL.map(([x, y, z]) => [x, y - 0.035, z + 0.004]);
const PLATE: V3[] = [[0.75, 0.965, -1.785], [0.75, 1.17, -1.915], [0.75, 1.178, -2.195], [0.75, 1.15, -2.225], [0.75, 1.07, -2.13], [0.75, 0.965, -2.015]];
const STEM: V3[] = [[0.655, 0.875, -1.7], PLATE[0], PLATE[5], [0.668, 0.845, -1.935]];
const WING: V3[][] = [[LEAD[0], LEAD[1], TRAIL[1], TRAIL[0]], [TRAIL[0], TRAIL[1], UNDER[1], UNDER[0]], [UNDER[0], UNDER[1], LEAD[1], LEAD[0]], PLATE, STEM];

/** a door mirror: a block on a flat arm */
const FACE: V3[] = [[0.825, 0.888, 0.7], [0.94, 0.884, 0.67], [0.935, 0.8, 0.67], [0.825, 0.796, 0.7]];
const GLASS: V3[] = FACE.map(([x, y, z]) => [x, y, z - 0.055]);
const MIRROR: V3[][] = [[...FACE].reverse(), GLASS, ...[0, 1, 2, 3].map((i) => [FACE[i], FACE[(i + 1) % 4], GLASS[(i + 1) % 4], GLASS[i]]),
  [[0.825, 0.83, 0.69], FACE[3], [0.76, 0.775, 0.7], [0.76, 0.81, 0.69]]];

/** a flat bed for the slats: the glass under them is hollow, and leaves creases across them */
const DECK = between([[0, 1.104, -0.7], [0.3, 1.094, -0.7], [0.6, 1.074, -0.7]], [[0, 0.974, -1.29], [0.3, 0.974, -1.29], [0.6, 0.972, -1.29]]);
/** the slats over the engine, and the gills along the shoulder of the tail */
const SLATS = [-0.772, -0.898, -1.024, -1.148, -1.27];
const GILLS = [0, 1, 2, 3, 4, 5].map((i): [P2, P2] => { const z = -0.94 - i * 0.109; return [[z, 0.877 + (z + 0.94) * 0.045], [z, 0.944 + (z + 0.94) * 0.075]]; });

/**
 * BMW M1 Procar: the body of the road M1 modelled by PapaX007, with the parts
 * of the racing car added from photographs. The exhaust, which comes out
 * beside the middle, is not drawn: a line model is the same left and right.
 */
export const M1_PROCAR: Recipe = {
  id: 'bmw-m1-procar',
  credit: {
    title: 'BMW M1', author: 'PapaX007',
    source: 'https://sketchfab.com/3d-models/bmw-m1-a65d9f1c5fb64e289c8a0dfebd79ebc7',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // the road car's: the racing one is longer by its wing and wider by its arches
  size: { length: 4.36, width: 1.824, height: 1.14 },
  split: [{ of: /./, lo: [0.4, 0, -2.3], hi: [0.85, 0.36, -1.86], as: 'exhaust' }, { of: /\/(matSchwarz|Chrome|Silver|Gummi)$/, lo: [0, 0.795, 0.7], hi: [0.72, 0.92, 1.1], as: 'wipers' }],
  // wheels, badges, wipers, mirrors (drawn again)
  discard: /\/(material|Gummi|Reifenflanke|Laufflaeche|BMW_Kappe|Logo)$|^Object_(4|26|27|36|41|43|45|48)\/|^(exhaust|wipers)$/,
  widthOf: /\/Lack$/,
  tyres: /Reifenflanke|Laufflaeche/,
  patch: [
    ...[...flare(ARCH[0], FRONT_FOOT, FRONT_X), ...flare(ARCH[1], REAR_FOOT, REAR_X)].map((corners) => ({ as: 'flares', corners })),
    ...between(APRON_TOP, APRON_LOW).map((corners) => ({ as: 'apron', corners })),
    ...[...between(APRON_LOW, CHIN), ...between(CHIN, CHIN_LOW)].map((corners) => ({ as: 'chin', corners })),
    ...DECK.map((corners) => ({ as: 'deck', corners })),
    { as: 'skirt', corners: SKIRT },
    ...WING.map((corners) => ({ as: 'wing', corners })),
    ...MIRROR.map((corners) => ({ as: 'mirrors', corners })),
  ],
  // the road car's narrower arches opened a little further than the wide ones, which hide their edge
  shape: ([x, y, z]) => {
    for (const a of ARCH) {
      const d = Math.hypot(z - a.z, y - a.y), r = a.r + 0.022;
      if (Math.abs(x) < 0.5 || y < a.y - 0.1 || d > r || d < 0.01 || Math.abs(d - a.r) < 1e-4) continue; // the edge of a wide arch stays
      if (y > a.y) return [x, a.y + ((y - a.y) * r) / d, a.z + ((z - a.z) * r) / d];
      return [x, y, a.z + Math.sign(z - a.z) * Math.sqrt(r ** 2 - (y - a.y) ** 2)]; // under the axle only along the car: never into the road
    }
    return [x, y, z];
  },
  // the arches keep the points they are given: melted into the body they lose their edges; so does the chin
  shells: [{ of: /^flares$/, tone: 'body', triangles: 140, weld: 0.001 }, { of: /^chin$/, tone: 'body', triangles: 24, weld: 0.001 }, { of: /^mirrors$/, tone: 'body', triangles: 28, weld: 0.001 }, { of: /^wing$/, tone: 'body', triangles: 60, weld: 0.001 }],
  bodyTriangles: 325,
  fill: { side: 0.04, front: 0.1, rear: 0.05, top: 0.04 },
  // the mesh wheel, with fewer spokes than the real one
  wheel: { rim: 0.68, spokes: 14, grooves: 0, twin: true },
  lines: [
    // glass: the windscreen, and the side windows as one, with the kink at the rear pillar
    { kind: 'outline', view: 'front', of: /\/Glas$/, rank: 1, tone: 'glass', tol: 0.012 },
    { kind: 'laid', view: 'side', through: shut([[-0.768, 0.876], [-0.768, 0.942], [-0.528, 1.048], [-0.318, 1.08], [0.302, 1.08], [0.752, 0.778], [-0.208, 0.772], [-0.488, 0.786], [-0.648, 0.828]]), rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.314, 1.075], [-0.254, 0.772]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.202, 1.07], [0.392, 0.782]], rank: 3, tone: 'glass' },
    // the wide arches: their edge, and where they leave the body
    ...ARCH.map((a): LineRule => ({ kind: 'free', through: Array.from({ length: 17 }, (_, k) => lip(a, k / 16, (a.z > 0 ? FRONT_X : REAR_X) + 0.003)), rank: 1 })),
    { kind: 'free', through: brow(ARCH[0], FRONT_FOOT, FRONT_X + 0.006).slice(2), rank: 1 },
    { kind: 'free', through: brow(ARCH[1], REAR_FOOT, REAR_X + 0.006), rank: 1 },
    // the groove all round at half height, the shoulder of the tail, the foot of the door, the skirt
    { kind: 'laid', view: 'side', through: [[2.2, 0.53], [2.05, 0.53], [1.8, 0.532], [1.62, 0.534]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[0.89, 0.536], [-0.9, 0.536]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-1.76, 0.55], [-1.93, 0.55]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.776, 0.876], [-1.3, 0.852], [-1.93, 0.822]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.9, 0.228], [-0.9, 0.228]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.93, 0.103], [-0.93, 0.103]], rank: 1, tone: 'trim' },
    // door, handle, filler cap, gills
    { kind: 'laid', view: 'side', through: [[0.792, 0.762], [0.852, 0.632], [0.86, 0.512], [0.842, 0.352], [0.81, 0.228]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.254, 0.772], [-0.244, 0.592], [-0.208, 0.432], [-0.092, 0.228]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.174, 0.688], [0.008, 0.688], [0.008, 0.645], [-0.174, 0.645]]), rank: 3, tone: 'trim' },
    { kind: 'laid', view: 'side', through: shut(round(-0.508, 0.708, 0.035, 8)), rank: 3, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [GILLS[5][0], GILLS[5][1], GILLS[0][1], GILLS[0][0]], rank: 2, tone: 'trim', filled: true },
    ...GILLS.slice(1, 5).map((g): LineRule => ({ kind: 'laid', view: 'side', through: g, rank: 3, tone: 'trim', filled: true })),
    // nose: edge of the bonnet, lifted over the two kidneys; the band of the lamps
    { kind: 'laid', view: 'front', through: [[0, 0.552], [0.115, 0.552], [0.155, 0.532], [0.4, 0.53], [0.7, 0.53], [0.78, 0.53]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.01, 0.395], [0.01, 0.513], [0.02, 0.523], [0.092, 0.523], [0.105, 0.51], [0.103, 0.397], [0.092, 0.385], [0.02, 0.385]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.057, 0.397], [0.057, 0.51]], rank: 3, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.137, 0.408], [0.14, 0.51], [0.7, 0.51], [0.695, 0.408]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.145, 0.46], [0.46, 0.46]], rank: 2, tone: 'trim', filled: true },
    // apron: the big intake, the two round ducts of the brakes, the chin
    { kind: 'laid', view: 'front', through: [[0, 0.345], [0.39, 0.345], [0.375, 0.185], [0, 0.185]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.265], [0.38, 0.265]], rank: 3, tone: 'trim' },
    { kind: 'laid', view: 'front', through: shut(round(0.485, 0.262, 0.05, 10)), rank: 1, tone: 'trim' },
    { kind: 'free', through: CHIN.map(([x, y, z]) => [x && x + 0.003, y + 0.003, z + 0.004]), rank: 1 },
    { kind: 'free', through: CHIN_LOW.map(([x, y, z]) => [x && x + 0.003, y, z + 0.004]), rank: 1 },
    // bonnet: the two ribs, the lids of the lamps, the vents between them
    { kind: 'laid', view: 'top', through: [[0.19, 2.14], [0.27, 1.592], [0.355, 0.98]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: shut([[0.44, 2.136], [0.69, 2.146], [0.715, 1.94], [0.447, 1.97]]), rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.83], [0.235, 1.82], [0.275, 1.56], [0, 1.56]], rank: 2, tone: 'trim', filled: true },
    // roof and tail: the buttresses, the slats between them, the end of the deck
    { kind: 'laid', view: 'top', through: [[0, -0.684], [0.61, -0.684]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.61, -0.684], [0.625, -1.0], [0.655, -1.4], [0.69, -1.86]], rank: 1 },
    ...SLATS.map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [0.3, z], [0.59, z]], rank: 1, filled: true })),
    { kind: 'laid', view: 'rear', through: [[0, 0.856], [0.4, 0.856], [0.655, 0.866]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.776], [0.36, 0.776], [0.7, 0.772], [0.755, 0.576], [0.36, 0.576], [0, 0.576]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.512], [0.4, 0.512], [0.77, 0.512], [0.755, 0.436], [0.4, 0.436], [0, 0.436]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0, 0.396], [0.45, 0.396], [0.485, 0.28], [0.74, 0.28]], rank: 1, filled: true },
    // wing
    { kind: 'free', through: [LEAD[0], LEAD[1]], rank: 1 },
    { kind: 'free', through: [TRAIL[0], TRAIL[1]], rank: 1 },
    { kind: 'free', through: [UNDER[0], UNDER[1]], rank: 1 },
    { kind: 'free', through: [...PLATE, PLATE[0]].map(([x, y, z]) => [x + 0.003, y, z]), rank: 1 },
    { kind: 'free', through: [PLATE[0], STEM[0], STEM[3], PLATE[5]].map(([x, y, z]) => [x + 0.003, y + 0.003, z]), rank: 1 },
  ],
  lamps: {
    head: [[[0.47, 0.422], [0.603, 0.422], [0.605, 0.498], [0.47, 0.498]]],
    tail: [[[0.355, 0.602], [0.53, 0.602], [0.715, 0.602], [0.7, 0.68], [0.68, 0.75], [0.52, 0.75], [0.345, 0.75]]],
    reverse: null,
  },
};
