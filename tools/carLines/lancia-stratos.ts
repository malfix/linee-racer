import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

const round = (x: number, y: number, r: number, n: number): [number, number][] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** the slats over the engine: height, half width at the edge, where they leave the slope and where they end */
const SLATS = [[1.074, 0.424, -0.66, -0.784], [1.024, 0.458, -0.776, -0.9], [0.974, 0.498, -0.892, -1.014], [0.926, 0.538, -1.006, -1.126]] as const;
/** half of the black blade over the end of the roof, from the middle down to its foot on the shoulder: across, up, and how far back it leans */
const BLADE = [[0, 1.116, 0], [0.3, 1.114, 0], [0.442, 1.106, 0], [0.662, 0.892, -0.046], [0.654, 0.86, -0.05]] as const;
const bladeEdge = (z: number): V3[] => BLADE.map(([x, y, lean]) => [x, y, z + lean]);
const [FRONT, BACK] = [-0.574, -0.676].map(bladeEdge);
const LAMP = { x: 0.608, y: 0.624, z: -1.712 };

/**
 * Lancia Stratos HF, from the model by James Slater. The model is the works
 * rally car; the car of the game is the road one (190 HP, 980 kg), drawn with
 * the two black spoilers it could be had with. Left out: the lamps on the
 * nose, the vent and the aerial on the roof, mud flaps, exhausts, livery.
 * From photographs of the road car: the grille between the lamps, the small
 * lamps beside the number plate, the pipes.
 */
export const STRATOS: Recipe = {
  id: 'lancia-stratos',
  credit: {
    title: 'Lancia Stratos HF - Rally - Alitalia Livery', author: 'James Slater',
    source: 'https://sketchfab.com/3d-models/lancia-stratos-hf-rally-alitalia-livery-76dfbe905346419d817fa03d1e46e547',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  turned: 'quarter',
  split: [
    { of: /^mechanical$/, lo: [0.66, 0.72, 0.3], hi: [0.95, 0.9, 0.56], as: 'mirrors' },
    { of: /^bodywork$/, lo: [0, 1.03, -0.04], hi: [0.1, 1.2, 0.28], as: 'roof_vent' },
    { of: /^bodywork$/, lo: [0, 0.87, -1.13], hi: [0.6, 1.1, -0.69], as: 'slats' },
    { of: /^bodywork$/, lo: [0, 0.862, -0.77], hi: [0.68, 1.12, -0.56], as: 'roof_spoiler' },
  ],
  patch: [
    // the roof under the vent, and the slope under the slats
    { as: 'bodywork', corners: [[0, 1.082, -0.04], [0.14, 1.082, -0.04], [0.14, 1.082, 0.08], [0, 1.082, 0.08]] },
    { as: 'bodywork', corners: [[0, 1.082, 0.08], [0.14, 1.082, 0.08], [0.14, 1.03, 0.29], [0, 1.03, 0.3]] },
    { as: 'bodywork', corners: [[0, 1.075, -0.56], [0.39, 1.07, -0.56], [0.39, 1.058, -0.68], [0, 1.058, -0.68]] },
    { as: 'bodywork', corners: [[0, 1.058, -0.68], [0.39, 1.058, -0.68], [0.54, 0.88, -1.126], [0, 0.88, -1.126]] },
    ...SLATS.map(([y, x, z0, z1]) => ({ as: 'louvres', corners: [[0, y, z0], [x - 0.03, y, z0], [x, y, z1], [0, y, z1]] as V3[] })),
    ...FRONT.slice(1).map((p, i) => ({ as: 'blade', corners: [FRONT[i], p, BACK[i + 1], BACK[i]] })),
  ],
  discard: /^(mechanical|roof_vent|tyre|slats|roof_spoiler)$/,
  widthOf: /^bodywork$/,
  tyres: /^tyre$/,
  shells: [{ of: /^mirrors$/, tone: 'trim', triangles: 22 }, { of: /^blade$/, tone: 'trim', triangles: 14 }, { of: /^louvres$/, tone: 'trim', triangles: 16 }],
  bodyTriangles: 336,
  fill: { side: 0.03, rear: 0.03, top: 0.03, front: 0.03 },
  plugs: [{ view: 'front', lo: [0, 0.29], hi: [0.67, 0.44], width: 0.16 }],
  wheel: { rim: 0.6, spokes: 5, grooves: 0 },
  lines: [
    // the visor and the side window
    { kind: 'outline', view: 'front', of: /^glass$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^glass$/, rank: 1, tone: 'glass' },
    // the arches; the sill is the edge of the surface itself
    { kind: 'trace', view: 'side', snap: 0.01, through: [[1.464, 0.172], [1.456, 0.226], [1.396, 0.45], [1.316, 0.558], [1.216, 0.624], [1.086, 0.65], [0.956, 0.624], [0.836, 0.524], [0.776, 0.388], [0.752, 0.288], [0.744, 0.236]], rank: 1, rim: true, clear: 0.03, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.01, through: [[-0.72, 0.26], [-0.748, 0.348], [-0.798, 0.478], [-0.884, 0.568], [-0.984, 0.624], [-1.094, 0.64], [-1.224, 0.608], [-1.32, 0.528], [-1.374, 0.448], [-1.4, 0.348], [-1.408, 0.292]], rank: 1, rim: true, clear: 0.03, round: true, tol: 0.004 },
    // the edge that runs from the tail to the front wing, and the bulges over the wheels
    { kind: 'laid', view: 'side', through: [[-0.618, 0.812], [-0.044, 0.772], [0.68, 0.72], [0.846, 0.684]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.7, -1.676], [0.708, -1.112], [0.724, -0.616]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.748, 1.392], [0.684, 1.328], [0.624, 1.272], [0.564, 1.188], [0.526, 1.088], [0.544, 1.008], [0.598, 0.918], [0.68, 0.864]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.508, 0.342], [-1.464, 0.498], [-1.418, 0.612], [-1.304, 0.718], [-1.184, 0.758], [-1.094, 0.766], [-0.984, 0.752], [-0.844, 0.698], [-0.72, 0.624]], rank: 2 },
    // the shut line of the whole tail, the door with its curved edge, the join along the side
    { kind: 'laid', view: 'side', through: [[-0.58, 1.058], [-0.618, 0.812], [-0.714, 0.618], [-0.798, 0.478]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.496, 0.984], [-0.464, 0.808], [-0.374, 0.566], [-0.16, 0.292], [0.67, 0.292], [0.7, 0.388], [0.716, 0.502], [0.706, 0.608], [0.672, 0.72]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.634, 0.566], [0.816, 0.506]], rank: 2 },
    // nose: its edge, the mouth with the lamps in the corners, the lids of the headlamps, the louvres
    { kind: 'laid', view: 'front', through: [[0, 0.426], [0.354, 0.426], [0.66, 0.426]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.756, 0.426], [1.396, 0.45]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.412], [0.36, 0.412], [0.65, 0.412], [0.65, 0.358], [0.618, 0.312], [0.36, 0.308], [0, 0.3]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.36, 0.412], [0.36, 0.308]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.374], [0.36, 0.374]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.338], [0.36, 0.338]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0.412, 1.528], [0.628, 1.528], [0.62, 1.718], [0.584, 1.768], [0.46, 1.788], [0.412, 1.748], [0.412, 1.528]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.59], [0.356, 1.59], [0.356, 1.174], [0, 1.174]], rank: 2 },
    ...[190, 221, 252, 283, 314, 345].map((r): LineRule => ({ kind: 'laid', view: 'top', through: [[0.02, (964 - r) * 0.002], [0.34, (964 - r) * 0.002]], rank: 2, tone: 'trim' })),
    // roof spoiler: a blade bent down to the shoulders
    ...[FRONT, BACK].map((through): LineRule => ({ kind: 'free', through, rank: 1, tone: 'trim' })),
    { kind: 'free', through: [[0.654, 0.86, -0.624], [0.654, 0.86, -0.726]], rank: 1, tone: 'trim' },
    // the slats behind it
    ...SLATS.map(([y, x, z0, z1]): LineRule => ({ kind: 'free', through: [[x - 0.03, y + 0.003, z0], [x, y + 0.003, z1 - 0.003], [0, y + 0.003, z1 - 0.003]], rank: 1, tone: 'trim' })),
    // tail: the edge of the deck, the black spoiler cut round the lamps, the recess of the number plate
    { kind: 'laid', view: 'top', through: [[0, -1.676], [0.7, -1.676]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.854], [0.738, 0.854], [0.766, 0.828], [0.786, 0.624], [0.728, 0.622], [0.704, 0.704], [0.664, 0.744], [0.608, 0.76], [0.552, 0.744], [0.512, 0.704], [0.498, 0.66], [0, 0.66]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-1.772, 0.856], [-1.644, 0.738], [-1.5, 0.644], [-1.428, 0.616], [-1.676, 0.622]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0, 0.582], [0.3, 0.582], [0.47, 0.468], [0.47, 0.318]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.372], [0.384, 0.372], [0.474, 0.292], [0.57, 0.288], [0.694, 0.312]], rank: 2 },
    { kind: 'free', through: shut(round(LAMP.x, LAMP.y, 0.11, 18)).map(([x, y]): V3 => [x, y, LAMP.z]), rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.33, 0.6], [0.45, 0.6], [0.45, 0.65], [0.33, 0.65], [0.33, 0.6]], rank: 2, tone: 'trim' },
    // the silencer across the car and its two pipes
    { kind: 'free', through: [[0, 0.225, -1.5], [0.34, 0.225, -1.5], [0.36, 0.37, -1.5]], rank: 2, tone: 'trim' },
    { kind: 'free', through: shut(round(0.42, 0.265, 0.032, 8)).map(([x, y]): V3 => [x, y, -1.62]), rank: 2, tone: 'chrome' },
    { kind: 'free', through: [[0.388, 0.265, -1.62], [0.388, 0.265, -1.5]], rank: 2, tone: 'chrome' },
    { kind: 'free', through: [[0.452, 0.265, -1.62], [0.452, 0.265, -1.4]], rank: 2, tone: 'chrome' },
  ],
  lamps: {
    head: [[[0.375, 0.402], [0.638, 0.402], [0.638, 0.36], [0.61, 0.322], [0.375, 0.32]]],
    tail: [round(LAMP.x, LAMP.y, 0.085, 14)],
    reverse: [[[0.33, 0.6], [0.45, 0.6], [0.45, 0.65], [0.33, 0.65]]],
  },
};
