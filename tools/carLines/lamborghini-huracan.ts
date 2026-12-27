import type { LineRule, Recipe } from './fromModel';

type P2 = [number, number];

/** the wheel arches: centre along the car, its height, radius; the model's are polygons */
const FRONT = [1.31, 0.343, 0.375] as const, REAR = [-1.305, 0.36, 0.392] as const;
/** an arch in the side view, from its front foot to its back one, down to the sill; behind the rear wheel there is none */
const arch = ([z, y, r]: typeof FRONT | typeof REAR, n = 18): P2[] => [[z + r + 0.008, 0.17], [z + r + 0.008, 0.27],
  ...Array.from({ length: n + 1 }, (_, i): P2 => [z + r * Math.cos((i / n) * Math.PI), y + r * Math.sin((i / n) * Math.PI)]), ...(z > 0 ? [[z - r, 0.17] as P2] : [])];

const shut = (p: P2[]): P2[] => [...p, p[0]];
const round = (x: number, y: number, r: number, n = 9): P2[] =>
  shut(Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]));

/** the lens of a headlamp, from the front, and the first of the two Y inside it; the other is as far as SECOND */
const LENS: P2[] = [[0.5, 0.552], [0.78, 0.64], [0.72, 0.532], [0.55, 0.502]];
const HEAD_Y: P2[] = [[0.538, 0.545], [0.584, 0.541], [0.61, 0.522], [0.618, 0.528], [0.598, 0.549], [0.622, 0.58], [0.61, 0.578], [0.584, 0.555]];
const SECOND: P2 = [0.095, 0.024];
/** a tail lamp from behind: a bar that ends in a downward stroke */
const TAIL: P2[] = [[0.46, 0.8], [0.462, 0.824], [0.744, 0.806], [0.85, 0.708], [0.79, 0.708], [0.71, 0.782]];
/** the pipes, two a side: distance from the middle, height, radius */
const PIPES = [[0.63, 0.386], [0.75, 0.376]] as const, PIPE_R = 0.054;
/** the slats beside the engine window, from above: inner end, outer end */
const SLATS: [P2, P2][] = [[[0.264, -0.768], [0.424, -0.87]], [[0.274, -0.938], [0.434, -1.04]], [[0.284, -1.098], [0.43, -1.19]], [[0.29, -1.228], [0.42, -1.32]], [[0.296, -1.358], [0.41, -1.435]]];

/** Lamborghini Huracan LP 610-4, from the model by jkazulyblanco */
export const HURACAN: Recipe = {
  id: 'lamborghini-huracan',
  credit: {
    title: 'Lamborghini huracan', author: 'jkazulyblanco',
    source: 'https://sketchfab.com/3d-models/lamborghini-huracan-dc5d8c922ada44cc87d4bd4f7d147929',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  split: [{ of: /^lambert15SG$/, lo: [0.915, 0.67, 0.5], hi: [1.2, 0.92, 0.88], as: 'mirrors' }, { of: /^lambert15SG$/, lo: [0.86, 0.7, 0.55], hi: [1.2, 0.92, 0.84], as: 'mirrors' }],
  // what is left is the painted body with its glass; the rest is interior, engine, floor, grilles, badge and wheels
  discard: /^(?!(lambert15SG|mirrors)$)/,
  widthOf: /^lambert15SG$/,
  widthBelow: 0.6,
  tyres: /^lambert14SG$/,
  // the groove under the door and the intake behind the side window, closed: their folds would show as broken strokes
  patch: [
    { as: 'lambert15SG', corners: [[0.93, 0.152, 0.94], [0.93, 0.152, -0.5], [0.93, 0.19, -0.5], [0.93, 0.19, 0.94]] },
    { as: 'lambert15SG', corners: [[0.93, 0.19, 0.94], [0.93, 0.19, -0.4], [0.908, 0.3, -0.2], [0.912, 0.3, 0.94]] },
    { as: 'lambert15SG', corners: [[0.652, 1.03, -0.45], [0.735, 0.915, -0.6], [0.815, 0.905, -1]] },
  ],
  // the roof is almost flat, and seen from the side its outline broke: domed by 1.2 cm in the middle
  shape: ([x, y, z]) => [x, y + 0.012 * Math.max(0, Math.min(1, (y - 1.06) / 0.06)) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - (z / 0.5) ** 4), z],
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 26 }],
  bodyTriangles: 260,
  tidy: 0.006,
  // a car this low is seen almost along its roof, its engine cover and its tail: at 4 mm over the surface the lines there went
  // under the next face every few pixels, and looked dashed when the car was small
  over: 0.012,
  // the slats and the slot behind them; the edges of what is closed are drawn as lines
  fill: { side: 0.05, front: 0.06, rear: 0.06, top: 0.05 },
  plugs: [
    // the mouths, from the front and round the corner, and the lenses, a hollow in the model
    { view: 'front', lo: [0, 0.17], hi: [0.83, 0.42], width: 0.26 }, { view: 'side', lo: [1.95, 0.17], hi: [2.36, 0.42], width: 0.26 },
    { view: 'front', lo: [0.48, 0.48], hi: [0.8, 0.66], width: 0.16 },
    // the strip of mesh with the lamps, the hexagon in the black part, the recess of the pipes
    { view: 'rear', lo: [0, 0.68], hi: [0.92, 0.86], width: 0.16 }, { view: 'rear', lo: [0, 0.29], hi: [0.9, 0.5], width: 0.22 },
    // the intake behind the side window and the one in the sill
    { view: 'side', lo: [-1.05, 0.84], hi: [-0.45, 1.04], width: 0.2 }, { view: 'side', lo: [-0.9, 0.2], hi: [-0.25, 0.44], width: 0.26 },
    { view: 'side', lo: [-2.1, 0.66], hi: [-1.7, 0.9], width: 0.16 },
  ],
  wheel: { rim: 0.76, spokes: 10, grooves: 0, twin: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 1.532], [0.324, 1.502], [0.504, 1.442], [0.768, 1.292], [0.628, 0.545], [0.464, 0.562], [0.3, 0.578], [0, 0.582]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: shut([[1.15, 0.822], [0.832, 0.948], [0.532, 1.046], [0.292, 1.08], [0.032, 1.09], [-0.308, 1.066], [-0.484, 1.02], [-0.628, 0.92], [-0.298, 0.856], [0.872, 0.752]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.17, 1.076], [-0.262, 0.862]], rank: 2, tone: 'glass' },
    // arches and sill
    ...[FRONT, REAR].map((a): LineRule => ({ kind: 'trace', view: 'side', snap: 0, through: arch(a), rank: 1, rim: true, round: true, exact: true })),
    { kind: 'laid', view: 'side', through: [[0.935, 0.17], [0, 0.17], [-0.915, 0.176]], rank: 1, filled: true },
    // the intake behind the side window, and the crease that runs from it to the front wheel
    { kind: 'laid', view: 'side', through: [[-0.484, 1.02], [-0.72, 0.968], [-0.99, 0.912], [-0.628, 0.92]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.99, 0.912], [-0.708, 0.836], [-0.468, 0.758], [0.1, 0.694], [0.652, 0.63], [0.92, 0.6]], rank: 1 },
    // door
    { kind: 'laid', view: 'side', through: [[-0.298, 0.856], [-0.468, 0.758], [-0.358, 0.456], [-0.212, 0.262], [0.888, 0.222], [0.904, 0.5], [0.872, 0.752]], rank: 2 },
    // the intake in the sill, before the rear wheel
    { kind: 'laid', view: 'side', through: [[-0.88, 0.318], [-0.508, 0.396], [-0.32, 0.39], [-0.42, 0.262], [-0.612, 0.296], [-0.508, 0.396]], rank: 1, filled: true },
    // bonnet: its end, its sides up to the windscreen, its two creases
    { kind: 'laid', view: 'top', through: [[0, 2.178], [0.066, 2.178], [0.116, 2.206], [0.3, 2.166], [0.464, 2.108], [0.634, 1.702], [0.79, 1.275]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.394, 1.992], [0.354, 1.602]], rank: 2 },
    // nose: the lens, the edge of the paint, the two hexagonal mouths, the painted fangs between them, the splitter
    { kind: 'laid', view: 'front', through: shut(LENS), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.376], [0.32, 0.376], [0.7, 0.434], [0.756, 0.52]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.32, 0.336], [0.564, 0.386], [0.704, 0.412], [0.814, 0.26], [0.774, 0.2], [0.504, 0.2], [0.264, 0.28]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.336], [0.32, 0.336]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.264, 0.28], [0.39, 0.2], [0.49, 0.166], [0.78, 0.166], [0.92, 0.16]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.176], [0.2, 0.176], [0.44, 0.18]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.36, 0.29], [0.794, 0.29]], rank: 2, tone: 'trim', filled: true },
    // roof and engine cover: the end of the roof, the edges of the cover, the window in the middle, the slats
    { kind: 'laid', view: 'top', through: [[0, -0.46], [0.244, -0.464], [0.508, -0.6], [0.604, -0.524]], rank: 2, filled: true },
    { kind: 'laid', view: 'top', through: [[0.508, -0.6], [0.404, -1.738], [0.368, -1.812], [0.444, -1.94]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0, -0.578], [0.232, -0.578], [0.272, -1.424], [0.232, -1.544], [0, -1.544]], rank: 1, tone: 'glass', filled: true },
    ...SLATS.map((s): LineRule => ({ kind: 'laid', view: 'top', through: s, rank: 1, tone: 'trim', filled: true })),
    // tail: the lip, the lid, the strip of mesh between the lamps, the edge of the bumper
    { kind: 'laid', view: 'rear', through: [[0, 0.89], [0.444, 0.89], [0.764, 0.838], [0.88, 0.7]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.81], [0.404, 0.81], [0.444, 0.89]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.704], [0.36, 0.708], [0.55, 0.69], [0.8, 0.692], [0.88, 0.692]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.532], [0.504, 0.532], [0.92, 0.446]], rank: 1, filled: true },
    // under it, all black: the middle hexagon, the pipes in their recess, the diffuser
    { kind: 'laid', view: 'rear', through: [[0, 0.482], [0.374, 0.482], [0.28, 0.386], [0, 0.386]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: shut([[0.6, 0.454], [0.82, 0.446], [0.864, 0.304], [0.54, 0.304]]), rank: 1, filled: true },
    ...PIPES.map(([x, y]): LineRule => ({ kind: 'laid', view: 'rear', through: round(x, y, PIPE_R), rank: 1, tone: 'chrome', filled: true })),
    { kind: 'laid', view: 'rear', through: [[0, 0.304], [0.54, 0.304]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.19], [0.424, 0.194], [0.88, 0.25]], rank: 1, filled: true },
  ],
  lamps: { head: [HEAD_Y, HEAD_Y.map(([x, y]): P2 => [x + SECOND[0], y + SECOND[1]])], tail: [TAIL], reverse: null },
};
