import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const shut = (p: P2[]): P2[] => [...p, p[0]];
const round = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
/** the strips between two rows of points */
const between = (a: V3[], b: V3[]): V3[][] => a.slice(1).map((p, i) => [a[i], p, b[i + 1], b[i]]);

/** a door mirror: a block on a flat arm */
const FACE: V3[] = [[0.825, 0.888, 0.7], [0.94, 0.884, 0.67], [0.935, 0.796, 0.67], [0.825, 0.796, 0.7]];
const GLASS: V3[] = FACE.map(([x, y, z]) => [x, y, z - 0.055]);
const MIRROR: V3[][] = [[...FACE].reverse(), GLASS, ...[0, 1, 2, 3].map((i) => [FACE[i], FACE[(i + 1) % 4], GLASS[(i + 1) % 4], GLASS[i]]),
  [[0.825, 0.83, 0.69], FACE[3], [0.76, 0.775, 0.7], [0.76, 0.81, 0.69]]];

/** a flat bed for the slats: the glass under them is hollow, and leaves creases across them */
const DECK = between([[0, 1.104, -0.7], [0.3, 1.094, -0.7], [0.6, 1.074, -0.7]], [[0, 0.974, -1.29], [0.3, 0.974, -1.29], [0.6, 0.972, -1.29]]);
/** the slats over the engine, and the gills along the shoulder of the tail */
const SLATS = [-0.772, -0.898, -1.024, -1.148, -1.27];
const GILLS = [0, 1, 2, 3, 4, 5, 6].map((i): [P2, P2] => { const z = -0.945 - i * 0.123; return [[z, 0.877 + (z + 0.94) * 0.045], [z, 0.944 + (z + 0.94) * 0.075]]; });

/**
 * BMW M1, the road car (1978-1981), from the model by PapaX007: narrow arches,
 * black strip all round at half height, no wing. The Procar (bmw-m1-procar.ts)
 * starts from the same model. The exhausts, which come out on the left only,
 * are not drawn: a line model is the same left and right.
 */
export const M1: Recipe = {
  id: 'bmw-m1',
  credit: {
    title: 'BMW M1', author: 'PapaX007',
    source: 'https://sketchfab.com/3d-models/bmw-m1-a65d9f1c5fb64e289c8a0dfebd79ebc7',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  split: [{ of: /./, lo: [0.4, 0, -2.3], hi: [0.85, 0.36, -1.86], as: 'exhaust' }, { of: /\/(matSchwarz|Chrome|Silver|Gummi)$/, lo: [0, 0.795, 0.7], hi: [0.72, 0.92, 1.1], as: 'wipers' }],
  // wheels, badges, wipers, mirrors (drawn again)
  discard: /\/(material|Gummi|Reifenflanke|Laufflaeche|BMW_Kappe|Logo)$|^Object_(4|26|27|36|41|43|45|48)\/|^(exhaust|wipers)$/,
  widthOf: /\/Lack$/,
  tyres: /Reifenflanke|Laufflaeche/,
  patch: [...DECK.map((corners) => ({ as: 'deck', corners })), ...MIRROR.map((corners) => ({ as: 'mirrors', corners }))],
  // the flat roof domed by 1.2 cm: its outline broke, seen from behind
  shape: ([x, y, z]) => [x, y + 0.012 * Math.max(0, Math.min(1, (y - 1.08) / 0.03)) * Math.max(0, 1 - (x / 0.62) ** 2) * Math.max(0, 1 - ((z + 0.15) / 0.55) ** 2), z],
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 28, weld: 0.001 }],
  bodyTriangles: 380,
  fill: { side: 0.04, front: 0.1, rear: 0.05, top: 0.04 },
  over: 0.01,
  tidy: 0.004,
  // the flat Campagnolo wheel: a disc with rings of slots, no spokes
  wheel: { rim: 0.7, spokes: 0, grooves: 0 },
  lines: [
    // glass: the windscreen, and the side windows as one, with the kink at the rear pillar
    { kind: 'laid', view: 'front', through: [[0, 1.1], [0.35, 1.095], [0.545, 1.08], [0.585, 1.06], [0.735, 0.798], [0.4, 0.808], [0, 0.814]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.768, 0.876], [-0.768, 0.942], [-0.528, 1.048], [-0.318, 1.08], [0.302, 1.08], [0.752, 0.778], [-0.208, 0.772], [-0.488, 0.786], [-0.648, 0.828]]), rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.314, 1.075], [-0.254, 0.772]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.202, 1.07], [0.392, 0.782]], rank: 3, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.005, through: [[1.668, 0.18], [1.648, 0.24], [1.636, 0.37], [1.61, 0.45], [1.568, 0.534], [1.505, 0.592], [1.432, 0.63], [1.36, 0.654], [1.28, 0.664], [1.2, 0.654], [1.132, 0.63], [1.06, 0.592], [1.002, 0.534], [0.96, 0.462], [0.936, 0.39], [0.924, 0.23], [0.924, 0.134], [-0.876, 0.134], [-0.888, 0.19], [-0.928, 0.37], [-0.96, 0.462], [-1.008, 0.534], [-1.07, 0.592], [-1.138, 0.624], [-1.21, 0.647], [-1.282, 0.654], [-1.36, 0.645], [-1.438, 0.62], [-1.505, 0.58], [-1.558, 0.522], [-1.6, 0.45], [-1.624, 0.37], [-1.676, 0.24]], rank: 1, rim: true, clear: 0.03, round: true, tol: 0.003 },
    // the black strip all round at half height, the shoulder of the tail, the foot of the door
    { kind: 'laid', view: 'side', through: [[2.24, 0.534], [2.05, 0.534], [1.8, 0.536], [1.58, 0.538]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[1, 0.538], [-1, 0.538]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.56, 0.538], [-1.8, 0.538], [-1.93, 0.538]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.776, 0.876], [-1.3, 0.852], [-1.93, 0.822]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.92, 0.228], [-0.86, 0.228]], rank: 2, tone: 'trim' },
    // door, handle, filler cap, gills
    { kind: 'laid', view: 'side', through: [[0.792, 0.762], [0.852, 0.632], [0.86, 0.512], [0.842, 0.352], [0.81, 0.228]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.254, 0.772], [-0.244, 0.592], [-0.208, 0.432], [-0.092, 0.228]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.174, 0.688], [0.008, 0.688], [0.008, 0.645], [-0.174, 0.645]]), rank: 3, tone: 'trim' },
    { kind: 'laid', view: 'side', through: shut(round(-0.508, 0.708, 0.035, 8)), rank: 3, tone: 'trim' },
    { kind: 'laid', view: 'side', through: shut([GILLS[6][0], GILLS[6][1], GILLS[0][1], GILLS[0][0]]), rank: 2, tone: 'trim', filled: true },
    ...GILLS.slice(1, 6).map((g): LineRule => ({ kind: 'laid', view: 'side', through: g, rank: 3, tone: 'trim', filled: true })),
    // nose: edge of the bonnet, lifted over the two kidneys; the band of the lamps; the foot of the black spoiler
    { kind: 'laid', view: 'front', through: [[0, 0.552], [0.115, 0.552], [0.155, 0.534], [0.4, 0.534], [0.71, 0.534]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.01, 0.395], [0.01, 0.513], [0.02, 0.523], [0.092, 0.523], [0.105, 0.51], [0.103, 0.397], [0.092, 0.385], [0.02, 0.385]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.057, 0.397], [0.057, 0.51]], rank: 3, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.137, 0.408], [0.14, 0.51], [0.7, 0.51], [0.695, 0.408]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.145, 0.46], [0.46, 0.46]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.142], [0.4, 0.142], [0.68, 0.142]], rank: 1, tone: 'trim' },
    // bonnet: the two ribs, which end before the front edge of its lid, the lid, the lids of the lamps, the vents between the ribs
    { kind: 'laid', view: 'top', through: [[0.232, 1.87], [0.27, 1.592], [0.355, 0.98]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0, 1.966], [0.39, 1.956], [0.43, 1.93], [0.46, 1.2], [0.42, 1.128], [0.36, 1.13]], rank: 2, filled: true },
    { kind: 'laid', view: 'top', through: shut([[0.44, 2.146], [0.69, 2.12], [0.715, 1.94], [0.447, 1.97]]), rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.83], [0.235, 1.82], [0.275, 1.56], [0, 1.56]], rank: 2, tone: 'trim', filled: true },
    ...[1.74, 1.65].map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [0.25, z]], rank: 3, tone: 'trim', filled: true })),
    // roof and tail: the buttresses, the slats between them, the end of the deck
    { kind: 'laid', view: 'top', through: [[0, -0.684], [0.61, -0.684]], rank: 1 },
    { kind: 'free', through: [[0.612, 1.084, -0.69], [0.64, 1.024, -1.17], [0.66, 0.978, -1.49], [0.674, 0.932, -1.72], [0.684, 0.882, -1.925]], rank: 1 },
    ...SLATS.map((z): LineRule => { const t = (z + 0.7) / -0.59; return { kind: 'free', through: [[0, 1.116 - 0.13 * t, z], [0.3, 1.106 - 0.12 * t, z], [0.59, 1.087 - 0.102 * t, z]], rank: 1 }; }),
    { kind: 'free', through: [[0, 0.862, -1.972], [0.35, 0.853, -1.966], [0.68, 0.828, -1.944]], rank: 1 },
    // the black panel with the lamps, the bumper with its black band
    { kind: 'free', through: [[0, 0.778, -2], [0.41, 0.777, -1.984], [0.67, 0.776, -1.958], [0.726, 0.772, -1.934], [0.774, 0.588, -1.91], [0.756, 0.588, -1.95], [0.7, 0.588, -1.99], [0.62, 0.587, -2.012], [0.36, 0.586, -2.022], [0, 0.586, -2.048]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.508], [0.4, 0.508], [0.77, 0.508], [0.755, 0.436], [0.4, 0.436], [0, 0.436]], rank: 1, tone: 'trim' },
  ],
  lamps: {
    head: [[[0.47, 0.422], [0.603, 0.422], [0.605, 0.498], [0.47, 0.498]]],
    tail: [[[0.355, 0.602], [0.53, 0.602], [0.715, 0.602], [0.7, 0.68], [0.68, 0.75], [0.52, 0.75], [0.345, 0.75]]],
    reverse: null,
  },
};
