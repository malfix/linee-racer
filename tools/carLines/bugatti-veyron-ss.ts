import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the two round lamps of each side of the tail: distance from the middle, height, radius */
const LAMPS = [0.394, 0.556], LAMP_Y = 0.75, LAMP_R = 0.068;
/** the grille on the nose, right half, from the front */
const HORSESHOE: P2[] = [[0, 0.59], [0.066, 0.584], [0.115, 0.562], [0.15, 0.525], [0.175, 0.475], [0.188, 0.405], [0.183, 0.312], [0.16, 0.22], [0.143, 0.178], [0.115, 0.162], [0, 0.16]];
/** the glass over the headlamps */
const LAMP: P2[] = [[0.394, 0.513], [0.43, 0.585], [0.465, 0.637], [0.6, 0.632], [0.745, 0.616], [0.792, 0.594], [0.815, 0.54], [0.816, 0.516], [0.6, 0.512], [0.394, 0.513]];

/** the model stands too high on its wheels: its sill is 164 mm from the ground, and its arches 86 mm over the real tyres */
const LOWER = 0.056;

/** a value between the points of a table, by z from front to rear */
const table = (t: [number, number][]) => (z: number): number => {
  if (z >= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (z >= t[i][0]) return t[i][1] + ((t[i - 1][1] - t[i][1]) * (z - t[i][0])) / (t[i - 1][0] - t[i][0]);
  return t[t.length - 1][1];
};
/**
 * The deck of the Super Sport, from the roof to the tail: closed, where the 16.4 has the engine in the open between two
 * raised intakes. A window looks back out of it, under a lip at LIP, and from there a hollow runs down to the wing,
 * which lies flush (top speed setting). Heights in the middle and at the edge, from photographs.
 */
const LIP = -1.23, EDGE_X = 0.6;
const middle = table([[-0.15, 1.187], [-0.3, 1.178], [-0.5, 1.153], [-0.8, 1.109], [-1, 1.075], [LIP, 1.035], [-1.31, 0.905], [-1.5, 0.892], [-1.74, 0.874], [-1.9, 0.85], [-2.06, 0.812]]);
const edge = table([[-0.15, 1.16], [-0.42, 1.124], [-0.72, 1.082], [-1, 1.044], [-1.3, 0.998], [-1.5, 0.96], [-1.68, 0.925], [-1.9, 0.864], [-2.06, 0.808]]);
const deck = (x: number, z: number): number => {
  const a = Math.abs(x) / EDGE_X;
  if (z >= LIP) return middle(z) + (edge(z) - middle(z)) * a * a;
  const k = Math.max(0, Math.min(1, (a - 0.55) / 0.45));
  return middle(z) + (edge(z) - middle(z)) * k * k * (3 - 2 * k);
};
const COLUMNS = [0, 0.15, 0.33, 0.42, 0.51, EDGE_X], ROWS = [-0.49, -0.65, -0.8, -1, -1.15, LIP, -1.31, -1.42, -1.58, -1.74, -1.9, -2.03, -2.06];
/** the tail is round: the deck ends sooner towards the sides */
const end = (x: number, z: number): number => Math.max(z, -2.06 + 0.3 * x * x);
const DECK = ROWS.slice(1).flatMap((z, j) => COLUMNS.slice(1).map((x, i) => ({
  as: 'deck',
  corners: ([[COLUMNS[i], ROWS[j]], [x, ROWS[j]], [x, z], [COLUMNS[i], z]] as const).map(([h, w]): V3 => [h, deck(h, w) + LOWER, end(h, w)]),
})));

/** the bumper of the Super Sport closes the tail down to the lower edge of the diffuser, which on the 16.4 is an open cavern */
const TAIL_X = [0, 0.2, 0.4, 0.55, 0.66], TAIL_Z = [-2.176, -2.168, -2.135, -2.09, -2.03], TAIL_Y = [[0.47, 0], [0.36, 0], [0.24, 0.02], [0.162, 0.07]];
const BUMPER = TAIL_Y.slice(1).flatMap(([y, d], j) => TAIL_X.slice(1).map((x, i) => {
  const [y0, d0] = TAIL_Y[j];
  return { as: 'deck', corners: [[TAIL_X[i], y0 + LOWER, TAIL_Z[i] + d0], [TAIL_X[i], y + LOWER, TAIL_Z[i] + d], [x, y + LOWER, TAIL_Z[i + 1] + d], [x, y0 + LOWER, TAIL_Z[i + 1] + d0]] as V3[] };
}));

/**
 * The mirror, a few flat pieces: the model's own is made of many thin layers that do not reduce. Its glass (the edge at
 * the back) from below, inner side first, then round; the front end is smaller and further in.
 */
const GLASS: V3[] = [[0.81, 0.878, 0.646], [0.955, 0.878, 0.6], [0.976, 0.915, 0.594], [0.93, 0.95, 0.61], [0.87, 0.972, 0.626], [0.8, 0.975, 0.65]];
const NOSE: V3[] = [[0.79, 0.885, 0.74], [0.87, 0.89, 0.73], [0.895, 0.912, 0.722], [0.875, 0.93, 0.735], [0.845, 0.94, 0.745], [0.79, 0.94, 0.75]];
const raised = (p: V3[]): V3[] => p.map(([x, y, z]) => [x, y + LOWER, z]);
const MIRROR = [
  ...GLASS.map((g, i) => { const j = (i + 1) % GLASS.length; return { as: 'mirror', corners: raised([GLASS[j], NOSE[j], NOSE[i], g]) }; }),
  { as: 'mirror', corners: raised([...GLASS].reverse()) }, { as: 'mirror', corners: raised(NOSE) },
];

/** Bugatti Veyron Super Sport, from the model of the standard 16.4 by Jayakrishnan Marath */
export const VEYRON: Recipe = {
  id: 'bugatti-veyron-ss',
  credit: {
    title: 'Bugatti Veyron 16.4', author: 'Jayakrishnan Marath',
    source: 'https://sketchfab.com/3d-models/bugatti-veyron-164-29ecb587ea3644ebb09150960611cb7d',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  patch: [...DECK, ...BUMPER, ...MIRROR],
  shape: ([x, y, z]) => [x, z < -0.15 && z > -2.06 && Math.abs(x) < EDGE_X ? Math.min(y - LOWER, deck(x, z)) : y - LOWER, z],
  // kept: the parts of the body; the rest is engine, wheels, raised wing, badges, small grilles
  discard: /^(?!((Body_|pPlane9|Inverted|Base1|Glass|Back_Cover|Front_Grills|Front_Windows|Side_Windows|Fuel_Tank_Lids|Vent_Grills)[^/]*\/|(deck|mirror)$))/,
  widthOf: /^Body_/,
  tyres: /\/Tyre_/,
  shells: [{ of: /^mirror$/, tone: 'body', triangles: 44 }],
  bodyTriangles: 290,
  plugs: [{ view: 'front', lo: [0, 0.1], hi: [0.24, 0.62], width: 0.5 }],
  fill: { side: 0.12, front: 0.22, rear: 0.4, top: 0.02 },
  wheel: { rim: 0.72, spokes: 10, twin: true, grooves: 0 },
  lines: [
    // glass: windscreen, side window, and the window over the engine under the lip of the deck
    { kind: 'laid', view: 'top', through: [[0, 1.41], [0.16, 1.404], [0.32, 1.36], [0.48, 1.26], [0.6, 1.14], [0.68, 1.02], [0.732, 0.924], [0.66, 0.68], [0.612, 0.54], [0.575, 0.5], [0, 0.494]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.27, 0.804], [0.04, 0.827], [0.5, 0.846], [0.8, 0.853], [0.62, 0.957], [0.54, 0.993], [0.4, 1.043], [0.22, 1.084], [0, 1.104], [-0.2, 1.1], [-0.397, 1.081]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0.4, LIP - 0.012], [0.36, -1.28], [0.29, -1.315], [0, -1.32]], rank: 1, tone: 'glass' },
    // the bright strip from the windscreen pillar along the roof to the tail, and round the grilles there
    { kind: 'laid', view: 'top', through: [[0.765, 0.8], [0.71, 0.5], [0.65, 0.24], [0.63, 0], [0.62, -0.42], [0.628, -0.8], [0.634, -1.2], [0.64, -1.6], [0.644, -1.85], [0.65, -1.968]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0.65, 0.785], [0.658, 0.68], [0.66, 0.58], [0.652, 0.51], [0.62, 0.474], [0.5, 0.458], [0.25, 0.45], [0, 0.45]], rank: 1, tone: 'chrome', filled: true },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.73, 0.153], [1.738, 0.2], [1.744, 0.25], [1.747, 0.305], [1.728, 0.435], [1.668, 0.554], [1.585, 0.637], [1.467, 0.689], [1.348, 0.701], [1.23, 0.684], [1.111, 0.619], [1.028, 0.53], [0.98, 0.423], [0.964, 0.281], [0.992, 0.112], [-0.961, 0.112], [-0.947, 0.357], [-0.996, 0.544], [-1.09, 0.654], [-1.21, 0.719], [-1.364, 0.739], [-1.507, 0.715], [-1.625, 0.642], [-1.688, 0.568], [-1.744, 0.404], [-1.758, 0.274], [-1.746, 0.146]], rank: 1, rim: true, round: true, tol: 0.007 },
    // the crescent behind the door: its line comes from the belt, turns round the intake and runs forward over the sill
    { kind: 'laid', view: 'side', through: [[-0.27, 0.804], [-0.5, 0.782], [-0.64, 0.764], [-0.7, 0.737], [-0.727, 0.683], [-0.712, 0.624], [-0.652, 0.541], [-0.557, 0.464], [-0.415, 0.399], [-0.2, 0.351], [0, 0.321], [0.5, 0.297], [0.964, 0.291]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.362, 0.794], [-0.119, 0.339]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[0.87, 0.85], [0.903, 0.779], [0.907, 0.672], [0.9, 0.518], [0.87, 0.293]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.075, 0.685], [0.065, 0.69], [0.065, 0.665], [-0.075, 0.66]]), rank: 3, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'side', through: shut([[0.86, 0.26], [0.36, 0.26], [0.32, 0.19], [0.86, 0.18]]), rank: 3, tone: 'trim', filled: true },
    { kind: 'laid', view: 'side', through: shut(round(-0.581, 0.954, 0.058, 10)), rank: 3, tone: 'chrome', filled: true },
    // bonnet: its sides run into the nose; the ridge down the middle goes on over the roof
    { kind: 'laid', view: 'top', through: [[0, 1.45], [0.08, 1.48], [0.26, 1.46], [0.5, 1.38], [0.684, 1.23]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.684, 1.23], [0.65, 1.38], [0.56, 1.68], [0.47, 1.94], [0.42, 2.05]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.42, 0.565], [0.388, 0.51], [0.339, 0.387]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.45], [0, 1.7], [0, 2], [0, 2.14]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 0.494], [0, 0], [0, -0.5], [0, -1], [0, LIP + 0.01]], rank: 2 },
    // nose: the horseshoe, the lamps, the wide lower intakes in two storeys, the lip
    { kind: 'laid', view: 'front', through: HORSESHOE, rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: HORSESHOE.map(([x, y]): P2 => [x * 0.86, 0.375 + (y - 0.375) * 0.9]), rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: LAMP, rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: shut([[0.34, 0.385], [0.5, 0.383], [0.7, 0.379], [0.86, 0.373], [0.875, 0.31], [0.85, 0.245], [0.79, 0.208], [0.6, 0.19], [0.36, 0.184], [0.275, 0.19], [0.262, 0.23], [0.29, 0.32]]), rank: 1, filled: true },
    ...[0.291].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0.284, y], [0.5, y], [0.7, y], [0.868, y]], rank: 2, filled: true })),
    { kind: 'laid', view: 'front', through: [[0.14, 0.158], [0.4, 0.158], [0.6, 0.16], [0.8, 0.164]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[1.697, 0.515], [1.78, 0.516], [1.9, 0.516]], rank: 2 },
    // the groove that carries the lower intake round the corner to the wheel
    { kind: 'laid', view: 'side', through: [[1.8, 0.6], [1.86, 0.5], [1.9, 0.38], [1.925, 0.28], [1.985, 0.21], [2.08, 0.18]], rank: 2, filled: true },
    // the glass of the mirror
    { kind: 'free', through: [...GLASS, GLASS[0]].map(([x, y, z]): V3 => [x, y, z - 0.004]), rank: 2, tone: 'chrome' },
    // roof: the two NACA ducts, narrow in front and wide at the mouth, and the slats between them
    { kind: 'laid', view: 'top', through: shut([[0.51, -0.1], [0.525, -0.4], [0.548, -0.55], [0.58, -0.63], [0.335, -0.63], [0.37, -0.55], [0.425, -0.42], [0.45, -0.1]]), rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.567, -0.6], [0.348, -0.6]], rank: 2, tone: 'trim' },
    ...[0.07, 0.21].map((x): LineRule => ({ kind: 'laid', view: 'top', through: shut([[x - 0.018, -0.66], [x + 0.018, -0.66], [x + 0.018, -0.845], [x - 0.018, -0.845]]), rank: 2, tone: 'trim' })),
    // the hollow of the deck round the window, and the wing lying in it
    { kind: 'laid', view: 'top', through: [[0, LIP + 0.004], [0.33, LIP + 0.004], [0.43, -1.245], [0.51, -1.29], [0.555, -1.37], [0.575, -1.5], [0.58, -1.72], [0.568, -1.86], [0.52, -1.95], [0.4, -2.01], [0.2, -2.035], [0, -2.04]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, -1.765], [0.3, -1.752], [0.58, -1.72]], rank: 2 },
    // tail: brake light, lamps, grilles and plate; under the bumper the diffuser, with the twin exhaust in the middle
    { kind: 'laid', view: 'rear', through: [[0, 0.79], [0.19, 0.793]], rank: 2, tone: 'trim', filled: true },
    // each lamp on a plane that leans as the tail does there, just clear of it: laid on the surface it loses its round shape
    ...LAMPS.map((x, i): LineRule => ({ kind: 'free', through: shut(round(x, LAMP_Y, LAMP_R, 14)).map(([h, y]): V3 => [h, y, [-2.092, -2.043][i] + [0.27, 0.43][i] * (h - x) + 0.6 * (y - LAMP_Y)]), rank: 1, tone: 'chrome' })),
    { kind: 'laid', view: 'rear', through: [[0, 0.66], [0.3, 0.66], [0.655, 0.652]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.258, 0.66], [0.262, 0.505], [0.645, 0.505]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[-2, 0.57], [-1.85, 0.571], [-1.69, 0.571]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.36], [0.3, 0.36], [0.55, 0.353], [0.65, 0.325], [0.6, 0.272], [0.5, 0.245], [0.25, 0.232], [0, 0.23]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: shut([[0.018, 0.342], [0.24, 0.342], [0.222, 0.29], [0.195, 0.268], [0.018, 0.268]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.178], [0.35, 0.18], [0.58, 0.19]], rank: 2, filled: true },
    // the lower edge of the bumpers, from the arches round the corners
    { kind: 'free', through: [[0.83, 0.176, -1.752], [0.798, 0.15, -1.84], [0.724, 0.155, -1.922], [0.676, 0.169, -1.966], [0.652, 0.186, -2.04], [0.58, 0.19, -2.096]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[1.732, 0.156], [1.85, 0.158], [1.976, 0.164]], rank: 2, filled: true },
    ...[0.2, 0.42].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, 0.232], [x, 0.178]], rank: 2, filled: true })),
  ],
  lamps: { head: [[[0.62, 0.525], [0.79, 0.522], [0.785, 0.58], [0.66, 0.592]]], tail: LAMPS.map((x) => round(x, LAMP_Y, LAMP_R * 0.62, 8)), reverse: null },
};
