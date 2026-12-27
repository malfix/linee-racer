import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** the four equal round lamps of the tail: distance from the middle; height, radius */
const LAMPS = [0.418, 0.638], LAMP_Y = 0.735, LAMP_R = 0.073;
/** the two headlamps behind the clear glass of each side */
const HEAD = [[0.395, 0.65, 0.034], [0.51, 0.65, 0.038]];
/** the wing, rebuilt with flat faces: rear and front edge of the top of the blade, which bend down into a wide foot at each end */
const REAR: V3[] = [[0, 1.074, -2.21], [0.585, 1.074, -2.2], [0.648, 0.93, -2.105]], AHEAD: V3[] = [[0, 1.047, -1.995], [0.585, 1.045, -1.985], [0.648, 0.935, -1.83]];
/** the same edges of its underside */
const REAR_LOW: V3[] = [[0, 1.043, -2.19], [0.56, 1.043, -2.185], [0.6, 0.93, -2.1]], AHEAD_LOW: V3[] = [[0, 1.03, -2.0], [0.56, 1.03, -1.995], [0.6, 0.935, -1.86]];
const strip = (a: V3[], b: V3[]): { as: string; corners: V3[] }[] => [0, 1].map((i) => ({ as: 'wing', corners: [a[i], a[i + 1], b[i + 1], b[i]] }));

/** Nissan Skyline GT-R R32 (BNR32), from the model by Blue3D */
export const R32: Recipe = {
  id: 'nissan-skyline-r32',
  credit: {
    title: 'Nissan Skyline R32 GTR', author: 'Blue3D',
    source: 'https://sketchfab.com/3d-models/nissan-skyline-r32-gtr-e2a16f567a7e4d0ab99c0bd6460ba396',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // wheels, door handles, floor and exhaust, wing, plate and its lamps, badges and lettering
  discard: /^(Circle|Plane\.(012|015|016|023|024|026|029|030)_|Plane\.002_3\/dummy)/,
  widthOf: /^Plane\.004_0\//,
  tyres: /\/tyre$/,
  // a wall ahead of the rear wheels, down to the sills: without the floor the rear bumper lets one see the inside of the nose, which came out as a ragged sheet
  patch: [
    ...strip(REAR, AHEAD), ...strip(REAR_LOW, REAR), ...strip(AHEAD_LOW, REAR_LOW), ...strip(AHEAD, AHEAD_LOW),
    { as: 'wall', corners: [[0, 0.205, -0.93], [0.8, 0.205, -0.93], [0.8, 0.5, -0.93], [0, 0.5, -0.93]] },
    // the arches are wider than the wall the tool puts behind the wheels: these close them behind it
    ...[-1.3075, 1.3075].map((z): { as: string; corners: V3[] } => ({ as: 'well', corners: [[0.577, 0.2, z - 0.5], [0.577, 0.2, z + 0.5], [0.577, 0.76, z + 0.5], [0.577, 0.76, z - 0.5]] })),
  ],
  shells: [{ of: /^wing$/, tone: 'body', triangles: 24 }, { of: /^Plane\.017_10\//, tone: 'body', triangles: 24 }],
  bodyTriangles: 292,
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  fill: { side: 0.05, front: 0.06, rear: 0.09, top: 0.05 },
  // the grille, the mouth, the slots and the holes of the lip; the recess of the plate
  plugs: [
    { view: 'front', lo: [0, 0.1], hi: [0.8, 0.72], width: 0.3 },
    { view: 'rear', lo: [0, 0.3], hi: [0.8, 0.85], width: 0.2 },
  ],
  tidy: 0.003,
  wheel: { rim: 0.66, spokes: 5, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.888], [0.2, 0.875], [0.35, 0.845], [0.5, 0.8], [0.6, 0.75], [0.702, 0.67], [0.518, 0.12], [0.362, 0.158], [0.212, 0.19], [0, 0.205]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.58, 0.912], [-0.436, 1.272], [-0.1, 1.278], [0.04, 1.256], [0.112, 1.225], [0.635, 0.889]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-1.112, 0.92], [-0.608, 0.914], [-0.464, 1.27], [-0.706, 1.268]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -0.958], [0.41, -0.932], [0.482, -0.934], [0.525, -0.995], [0.612, -1.3], [0.63, -1.458], [0.555, -1.54], [0.4, -1.61], [0.2, -1.647], [0, -1.658]], rank: 1, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    // read off the edge of the wings every ten degrees: a fold inside them would draw the line away
    { kind: 'trace', view: 'side', snap: 0.003, through: [[1.688, 0.2], [1.677, 0.251], [1.674, 0.316], [1.666, 0.379], [1.651, 0.441], [1.626, 0.5], [1.591, 0.554], [1.547, 0.601], [1.492, 0.636], [1.434, 0.664], [1.371, 0.678], [1.308, 0.686], [1.243, 0.682], [1.179, 0.669], [1.117, 0.646], [1.06, 0.611], [1.016, 0.56], [0.985, 0.502], [0.96, 0.443], [0.943, 0.38], [0.93, 0.316], [0.926, 0.205], [-0.926, 0.205], [-0.932, 0.316], [-0.945, 0.38], [-0.963, 0.442], [-0.99, 0.5], [-1.025, 0.552], [-1.071, 0.598], [-1.123, 0.632], [-1.183, 0.657], [-1.245, 0.671], [-1.308, 0.674], [-1.37, 0.67], [-1.432, 0.659], [-1.495, 0.638], [-1.55, 0.606], [-1.6, 0.562], [-1.638, 0.507], [-1.667, 0.447], [-1.688, 0.383], [-1.705, 0.316], [-1.712, 0.3]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the long hollow of the sill under the door
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.588, 0.448], [0.708, 0.424], [0.68, 0.296], [-0.495, 0.293]]), rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.588, 0.448], [-0.96, 0.462]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[0.708, 0.424], [0.97, 0.42]], rank: 2, filled: true },
    // door
    { kind: 'laid', view: 'side', through: [[0.635, 0.885], [0.7, 0.79], [0.722, 0.68], [0.708, 0.424]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.58, 0.912], [-0.6, 0.8], [-0.594, 0.448]], rank: 2, filled: true },
    // bonnet: front edge, sides, the creases of the bulge
    { kind: 'laid', view: 'front', through: [[0, 0.71], [0.328, 0.706]], rank: 1, filled: true },
    { kind: 'laid', view: 'top', through: [[0.7, 1.93], [0.735, 1.62], [0.752, 1.2], [0.752, 0.82], [0.71, 0.68]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.25, 2.1], [0.307, 1.6], [0.338, 0.95]], rank: 2 },
    // nose: glass of the headlamps with the indicator at its end, grille
    { kind: 'laid', view: 'front', through: shut<P2>([[0.303, 0.596], [0.328, 0.705], [0.5, 0.707], [0.67, 0.702], [0.75, 0.67], [0.8, 0.596], [0.72, 0.596], [0.6, 0.596], [0.45, 0.596]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0.6, 0.704], [0.62, 0.596]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.596], [0.303, 0.596]], rank: 1, filled: true },
    ...[0.633, 0.67].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.312, y]], rank: 2, tone: 'trim', filled: true })),
    // bumper: its top runs from the lamp to the arch; mouth, the two slots of each side, lip
    { kind: 'laid', view: 'side', through: [[1.83, 0.596], [1.74, 0.596], [1.62, 0.52]], rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.438], [0.332, 0.438], [0.345, 0.405], [0.345, 0.258], [0, 0.258]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut<P2>([[0.51, 0.43], [0.525, 0.386], [0.68, 0.386], [0.655, 0.434]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut<P2>([[0.51, 0.358], [0.525, 0.312], [0.668, 0.318], [0.682, 0.362]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.345, 0.258], [0.6, 0.258], [0.76, 0.258], [0.808, 0.258]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[1.95, 0.258], [1.8, 0.258], [1.69, 0.258]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[1.95, 0.194], [1.8, 0.194], [1.69, 0.198]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.192], [0.4, 0.192], [0.7, 0.192], [0.8, 0.192]], rank: 1, filled: true },
    // tail: edge of the boot, lid, lamps, bumper, plate
    { kind: 'laid', view: 'rear', through: [[0, 0.928], [0.3, 0.928], [0.63, 0.925]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.76, 0.828], [0.6, 0.828], [0.43, 0.828], [0.35, 0.805], [0.322, 0.735], [0.335, 0.66], [0.36, 0.618]], rank: 2, filled: true },
    ...LAMPS.map((x): LineRule => ({ kind: 'laid', view: 'rear', through: shut(round(x, LAMP_Y, LAMP_R, 12)), rank: 1, filled: true })),
    { kind: 'laid', view: 'rear', through: shut<P2>([[0.503, 0.693], [0.503, 0.775], [0.553, 0.775], [0.553, 0.693]]), rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.618], [0.4, 0.618], [0.7, 0.618], [0.79, 0.618]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-2.2, 0.618], [-2.08, 0.618], [-1.9, 0.57], [-1.68, 0.51]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.538], [0.235, 0.538], [0.235, 0.425], [0.2, 0.405], [0, 0.405]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.31], [0.4, 0.31], [0.7, 0.306], [0.78, 0.3]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-2.2, 0.3], [-2.0, 0.297], [-1.712, 0.3]], rank: 1, filled: true },
    // wing
    { kind: 'free', through: [...REAR, ...[...AHEAD].reverse()].map(([x, y, z]): V3 => [x, y + 0.002, z]), rank: 1 },
  ],
  lamps: { head: HEAD.map(([x, y, r]) => round(x, y, r, 8)), tail: LAMPS.map((x) => round(x, LAMP_Y, LAMP_R * 0.55, 10)), reverse: null },
};
