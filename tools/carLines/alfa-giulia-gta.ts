import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** the headlamp at the end of the grille: distance from the middle, height, radius of the chrome ring */
const LAMP_X = 0.52, LAMP_Y = 0.628, LAMP_R = 0.096;
/** the tail lamp, square inside and rounded towards the corner of the car */
const TAIL: P2[] = [[0.374, 0.566], [0.374, 0.718], [0.55, 0.716], [0.582, 0.702], [0.596, 0.676], [0.594, 0.614], [0.58, 0.58], [0.55, 0.566]];
const TAIL_EDGE: P2[] = TAIL.map(([x, y]) => [x + (x > 0.48 ? 0.014 : -0.014), y + (y > 0.642 ? 0.014 : -0.014)]);
/** the slot under the grille that only the GTA has, one each side */
const SLOT: P2[] = [[0.056, 0.45], [0.04, 0.47], [0.04, 0.492], [0.056, 0.508], [0.262, 0.508], [0.286, 0.494], [0.288, 0.468], [0.268, 0.45]];

/**
 * Alfa Romeo Giulia Sprint GTA in racing trim, from the model by dagtholander. The model is called
 * "Giulia Sprint", but it is the GTA: the two slots under the grille, no bumpers, the wheels with a ring of
 * holes. Its number, badges, stickers and plate are left out, with the mirrors and the exhaust (one side only).
 */
export const GIULIA_GTA: Recipe = {
  id: 'alfa-giulia-gta',
  credit: {
    title: '1965 Alfa Romeo Giulia Sprint', author: 'dagtholander',
    source: 'https://sketchfab.com/3d-models/1965-alfa-romeo-giulia-sprint-3b30a0277a7b45a58496c843e6588212',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // the scene holds the car twice: the second one, with its doors open, stands beside the first
  strip: [{ of: /./, lo: [3, -9, -9], hi: [20, 9, 9] }],
  split: [
    { of: /^Cube\.027.*\/misc$/, lo: [0, 0, -2.05], hi: [0.9, 0.46, 1.7], as: 'floor' },
    { of: /\/chrome$/, lo: [0, 0, -2.4], hi: [0.6, 0.35, -1.3], as: 'exhaust' },
    { of: /\/chrome$/, lo: [0, 0.93, 0.44], hi: [0.45, 1.06, 0.72], as: 'wipers' },
    { of: /\/chrome$/, lo: [0.62, 0.84, 0.1], hi: [0.9, 1.04, 0.32], as: 'mirrors' },
  ],
  discard: /^(floor|exhaust|wipers|mirrors)$|\/(interior|tire)$|^Cube\.025/,
  widthOf: /^Cube\.027.*\/body$/,
  tyres: /\/tire$/,
  shells: [],
  bodyTriangles: 450,
  tidy: 0.002,
  // wide enough to close the grille, the slots and the recesses of the lamps: their edges are lines
  fill: { side: 0.08, front: 0.1, rear: 0.05, top: 0.04 },
  // the magnesium wheel has fourteen holes in a ring: spokes, for whoever sees it turn
  wheel: { rim: 0.6, spokes: 12, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.276], [0.3, 1.27], [0.48, 1.254], [0.512, 1.226], [0.566, 1.09], [0.608, 0.98], [0.594, 0.958], [0.45, 0.957], [0.25, 0.957], [0, 0.957]], rank: 1, tone: 'glass', filled: true },
    { kind: 'outline', view: 'rear', of: /^Plane\.007.*glass$/, rank: 1, tone: 'glass', tol: 0.007 },
    { kind: 'laid', view: 'side', through: shut<P2>([[0.272, 0.936], [0.062, 1.202], [0.012, 1.242], [-0.208, 1.256], [-0.548, 1.238], [-0.738, 1.212], [-0.868, 1.178], [-0.978, 1.136], [-1.088, 1.022], [-1.158, 0.942], [-1.148, 0.912], [-1.108, 0.9], [-0.538, 0.912], [0.022, 0.928]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.562, 1.236], [-0.566, 0.914]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.018, 1.236], [0.082, 0.93]], rank: 2, tone: 'glass' },
    // arches and sill, one line from nose to tail; the rear arch is low, and covers the top of the tyre
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.602, 0.262], [1.558, 0.396], [1.502, 0.496], [1.432, 0.572], [1.352, 0.622], [1.276, 0.652], [1.172, 0.668], [1.072, 0.654], [0.992, 0.624], [0.928, 0.584], [0.862, 0.512], [0.802, 0.412], [0.762, 0.332], [0.732, 0.25], [-0.798, 0.25], [-0.828, 0.342], [-0.898, 0.496], [-0.978, 0.562], [-1.048, 0.582], [-1.138, 0.592], [-1.298, 0.578], [-1.378, 0.552], [-1.448, 0.506], [-1.518, 0.436], [-1.568, 0.352], [-1.598, 0.272], [-1.638, 0.246]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the crease along the whole side
    { kind: 'laid', view: 'side', through: [[1.652, 0.758], [1.1, 0.785], [0.512, 0.8], [0, 0.8], [-0.578, 0.786], [-1.2, 0.757], [-1.838, 0.722]], rank: 1 },
    // door
    { kind: 'trace', view: 'side', through: [[0.362, 0.922], [0.442, 0.896], [0.518, 0.802], [0.514, 0.332], [-0.578, 0.322], [-0.582, 0.782], [-0.558, 0.912]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.53, 0.815], [-0.39, 0.815]], rank: 3, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[1.522, 0.698], [1.598, 0.698]], rank: 3, tone: 'chrome' },
    // the bonnet stands a step above the nose: its front edge
    { kind: 'laid', view: 'top', through: [[0, 1.684], [0.25, 1.684], [0.49, 1.682]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.49, 1.682], [0.494, 1.1], [0.494, 0.54]], rank: 2 },
    // nose: the grille with a lamp at each end, the shield, the two slots
    // its upper edge is the lip of the nose, which stands out over it
    { kind: 'free', through: [[0.096, 0.757, 1.816], [0.3, 0.75, 1.8], [0.48, 0.737, 1.778], [0.6, 0.727, 1.76], [0.656, 0.71, 1.744]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.656, 0.708], [0.655, 0.615]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.026, 0.55], [0.2, 0.55], [0.44, 0.56]], rank: 1, filled: true },
    ...[0.7, 0.65, 0.6].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0.1, y], [0.424, y]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: [[0, 0.754], [0.08, 0.752], [0.094, 0.738], [0.09, 0.66], [0.066, 0.59], [0.03, 0.53], [0, 0.5]], rank: 1, tone: 'chrome', filled: true },
    ...[[0.7, 0.092], [0.655, 0.088], [0.61, 0.072], [0.565, 0.05]].map(([y, x]): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [x, y]], rank: 2, tone: 'chrome', filled: true })),
    { kind: 'free', through: shut(round(LAMP_X, LAMP_Y, LAMP_R, 16)).map(([x, y]): V3 => [x, y, 1.782]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: shut(SLOT), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.262], [0.3, 0.264], [0.5, 0.276], [0.57, 0.306], [0.62, 0.35]], rank: 1 },
    // tail: the edge of the lid, the panel of the lamps, the foot
    { kind: 'laid', view: 'top', through: [[0, -1.65], [0.3, -1.612], [0.49, -1.55], [0.53, -1.54], [0.546, -1.58], [0.51, -2.11]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.765], [0.3, 0.76], [0.51, 0.746], [0.6, 0.738]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.546], [0.3, 0.546], [0.6, 0.542], [0.66, 0.54]], rank: 1 },
    { kind: 'laid', view: 'rear', through: shut(TAIL_EDGE), rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.294], [0.4, 0.292], [0.62, 0.286]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.64, 0.25], [-1.8, 0.272], [-2.0, 0.298]], rank: 1 },
  ],
  lamps: { head: [round(LAMP_X, LAMP_Y, LAMP_R * 0.78, 12)], tail: [TAIL], reverse: null },
};
