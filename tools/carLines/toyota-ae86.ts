import type { Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/**
 * The raised headlamp, redrawn with few flat faces: its outline from the side
 * (distance forward, height), from the hinge over the lid to the lip, then the
 * face down to the bumper; its two sides; how much lower the lid is outside.
 */
const POD: P2[] = [[1.762, 0.752], [1.824, 0.83], [1.884, 0.874], [1.944, 0.888], [1.996, 0.884], [1.966, 0.85], [1.966, 0.588]];
const IN = 0.37, OUT = 0.648, FALL = 0.022;
const podSide = (x: number, fall: number): V3[] => POD.map(([z, y]) => [x, y > 0.8 ? y - fall : y, z]);
const INNER = podSide(IN, 0), OUTER = podSide(OUT, FALL);
const PODS: V3[][] = [OUTER, [...INNER].reverse(), ...POD.slice(1).map((_, i) => [INNER[i], INNER[i + 1], OUTER[i + 1], OUTER[i]])];
/** the square lens in the face of it */
const LENS: P2[] = [[0.392, 0.655], [0.408, 0.638], [0.608, 0.638], [0.624, 0.655], [0.624, 0.808], [0.608, 0.824], [0.408, 0.826], [0.392, 0.81]];
/** the nose under the raised lamp, where the model has an open pit: distance forward, height */
const NOSE: P2[] = [[1.745, 0.757], [1.824, 0.728], [1.884, 0.686], [1.914, 0.656], [1.938, 0.58]];
/** the edge of a side of the pod, just clear of it, from the bumper back to the hinge */
const edge = (side: V3[], out: number): V3[] => side.map(([x, y, z]): V3 => [x + 0.003 * out, y + 0.003, z + 0.003]).reverse();
const IN_EDGE = edge(INNER, -1), OUT_EDGE = edge(OUTER, 1);

/** a door mirror, as few flat pieces: a block (its front face, then its glass) on an arm from the corner of the window */
const FACE: V3[] = [[0.745, 0.994, 0.455], [0.925, 0.986, 0.435], [0.925, 0.88, 0.435], [0.745, 0.872, 0.455]];
const GLASS: V3[] = [[0.735, 1.003, 0.368], [0.945, 0.996, 0.368], [0.945, 0.87, 0.368], [0.735, 0.862, 0.368]];
const MIRROR: V3[][] = [[...FACE].reverse(), GLASS, ...[0, 1, 2, 3].map((i) => [FACE[i], FACE[(i + 1) % 4], GLASS[(i + 1) % 4], GLASS[i]]),
  [[0.745, 0.93, 0.45], FACE[3], [0.69, 0.872, 0.55], [0.69, 0.92, 0.5]]];
/** the end of the rear bumper behind the wheel, which the model leaves torn where its mud flap was */
const BUMPER_END: V3[] = [[0.79, 0.54, -1.44], [0.79, 0.54, -1.68], [0.775, 0.31, -1.68], [0.775, 0.3, -1.55], [0.785, 0.42, -1.504]];

/**
 * Toyota Sprinter Trueno AE86, three doors, first series (1983-85), from the
 * model by Martin Trafas, checked against photographs of a GT APEX. The headlamps
 * are drawn raised, as the model has them and as the car is best known.
 * Left out: the exhaust (on one side only) and the mud flaps.
 */
export const AE86: Recipe = {
  id: 'toyota-ae86',
  credit: {
    title: 'Toyota AE86 Sprinter Trueno Zenki', author: 'Martin Trafas',
    source: 'https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  split: [
    { of: /^CarBody\/(Trim1|Mirror|Primary|Secondary)$/, lo: [0.775, 0.83, 0.2], hi: [1.1, 1.05, 0.6], as: 'old_mirrors' },
    { of: /^CarBody\/Trim[12]$/, lo: [0, 0, -2.06], hi: [0.7, 0.275, -1.25], as: 'underneath' },
    { of: /^CarBody\//, lo: [0.3, 0, -2.2], hi: [0.58, 0.31, -1.4], as: 'exhaust' },
    { of: /^CarBody\/Trim[12]$/, lo: [0.5, 0, -1.6], hi: [0.9, 0.5, -1.44], as: 'mud_flaps' },
    { of: /^CarBody\/Trim[12]$/, lo: [0, 0.9, 0.55], hi: [0.68, 1.0, 0.8], as: 'wipers' },
    { of: /^CarBody\/Trim[12]$/, lo: [0, 0.965, -1.95], hi: [0.6, 1.03, -1.68], as: 'wipers' },
  ],
  patch: [
    ...MIRROR.map((corners) => ({ as: 'mirrors', corners })),
    { as: 'bumper_end', corners: BUMPER_END },
    ...PODS.map((corners) => ({ as: 'pods', corners })),
    { as: 'lens', corners: LENS.map(([x, y]): V3 => [x, y, 1.969]) },
    ...NOSE.slice(1).map(([z, y], i) => ({ as: 'nose', corners: [[0.36, NOSE[i][1], NOSE[i][0]], [0.36, y, z], [0.655, y, z], [0.655, NOSE[i][1], NOSE[i][0]]] as V3[] })),
  ],
  // the raised lamps of the model go too: they are redrawn as pods
  discard: /^(Interior|SteeringWheel|Headlights|.._Wheel|.._Caliper|CarBody\/(Trueno|LicensePlate|Shadow))|^(underneath|exhaust|mud_flaps|wipers|old_mirrors)$/,
  widthOf: /^CarBody\/Primary$/,
  widthBelow: 0.6,
  heightOf: /^CarBody\/(Primary|Trim1)$/,
  tyres: /\/TireMaterial$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 28, weld: 0.001 }, { of: /^(pods|lens)$/, tone: 'body', triangles: 40, weld: 0.001 }],
  bodyTriangles: 300,
  // wide enough to close the grille and the grooves between the bumpers and the body: their edges are lines
  fill: { side: 0.05, front: 0.1, rear: 0.05, top: 0.04 },
  tidy: 0.002,
  wheel: { rim: 0.6, spokes: 8, grooves: 0 },
  lines: [
    // glass; the side windows end in a point low behind the wheel
    { kind: 'outline', view: 'front', of: /^CarBody\/Windows$/, rank: 1, tone: 'glass', tol: 0.006 },
    { kind: 'laid', view: 'side', through: [[-1.654, 0.96], [-0.984, 1.252], [-0.864, 1.277], [-0.494, 1.284], [0.006, 1.266], [0.09, 1.232], [0.386, 1.036], [0.556, 0.876], [-0.55, 0.882], [-1.614, 0.896], [-1.654, 0.96]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.624, 1.282], [-0.714, 0.882]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.5, 1.282], [-0.56, 0.882]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.265], [0.476, 1.262], [0.592, 0.99], [0.585, 0.978], [0, 0.978]], rank: 1, tone: 'glass', filled: true },
    // arches
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.54, 0.228], [1.516, 0.406], [1.446, 0.526], [1.336, 0.606], [1.206, 0.63], [1.076, 0.61], [0.956, 0.536], [0.866, 0.406], [0.836, 0.226], [0.834, 0.168]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.008, through: [[-0.858, 0.168], [-0.86, 0.246], [-0.904, 0.386], [-0.984, 0.506], [-1.094, 0.586], [-1.224, 0.61], [-1.344, 0.596], [-1.434, 0.536], [-1.504, 0.42], [-1.55, 0.285]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the edge of the black flares over them
    { kind: 'laid', view: 'side', through: [[0.83, 0.37], [0.9, 0.55], [0.99, 0.645], [1.1, 0.688], [1.21, 0.694], [1.33, 0.67], [1.42, 0.62], [1.476, 0.565]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.85, 0.37], [-0.93, 0.55], [-1.03, 0.644], [-1.13, 0.676], [-1.23, 0.68], [-1.33, 0.668], [-1.41, 0.63], [-1.47, 0.58]], rank: 2 },
    // the two-tone paint: top edge of the black, the strip in it, sill
    { kind: 'laid', view: 'side', through: [[0.96, 0.645], [0, 0.649], [-1.03, 0.654]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.4, 0.65], [-1.7, 0.65], [-1.99, 0.645]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.87, 0.534], [0, 0.534], [-0.9, 0.534]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.85, 0.488], [0, 0.488], [-0.88, 0.488]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[0.81, 0.376], [0.7, 0.257], [0, 0.257], [-0.66, 0.257], [-0.824, 0.376]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.834, 0.172], [0, 0.172], [-0.858, 0.172]], rank: 1 },
    // door, handle
    { kind: 'laid', view: 'side', through: [[0.616, 0.92], [0.646, 0.706], [0.66, 0.566], [0.616, 0.257]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.644, 0.876], [-0.68, 0.646], [-0.68, 0.526], [-0.628, 0.257]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.56, 0.77], [-0.56, 0.82], [-0.395, 0.82], [-0.395, 0.77]]), rank: 3, tone: 'trim' },
    // the hatch, from the roof to the lamps
    { kind: 'laid', view: 'side', through: [[-1.7, 0.968], [-1.948, 0.856], [-2.0, 0.656]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.558, -1.0], [0.62, -1.28], [0.705, -1.68]], rank: 2 },
    // bumpers from the side
    { kind: 'laid', view: 'side', through: [[1.476, 0.582], [1.7, 0.582], [1.94, 0.582]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.5, 0.516], [1.8, 0.516], [2.0, 0.516]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.52, 0.46], [1.8, 0.46], [2.0, 0.46]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[1.55, 0.228], [1.75, 0.228], [1.88, 0.228]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.53, 0.542], [-1.8, 0.542], [-2.02, 0.542], [-2.08, 0.542]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.6, 0.404], [-1.8, 0.413], [-2.04, 0.422], [-2.1, 0.424]], rank: 1 },
    { kind: 'laid', view: 'side', through: shut([[1.73, 0.602], [1.73, 0.652], [1.885, 0.652], [1.91, 0.602]]), rank: 2, tone: 'chrome' },
    // nose: edge of the bonnet and grille between the lamps, bumper with its long lamps, chin
    { kind: 'laid', view: 'front', through: [[0, 0.656], [0.36, 0.654]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.62], [0.36, 0.62]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.584], [0.36, 0.584], [0.7, 0.58]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.54], [0.395, 0.54], [0.412, 0.536], [0.62, 0.534], [0.62, 0.464], [0.412, 0.462], [0, 0.462]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.404, 0.536], [0.404, 0.462]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.5], [0.39, 0.5]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.63, 0.516], [0.76, 0.516]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.286], [0.35, 0.286], [0.66, 0.28]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.232], [0.35, 0.232], [0.7, 0.232]], rank: 1, filled: true },
    // the raised lamps
    { kind: 'free', through: IN_EDGE, rank: 1 },
    { kind: 'free', through: OUT_EDGE, rank: 1 },
    { kind: 'free', through: [IN_EDGE[2], OUT_EDGE[2]], rank: 1 },
    { kind: 'free', through: [IN_EDGE[1], OUT_EDGE[1]], rank: 2 },
    { kind: 'free', through: [IN_EDGE[6], OUT_EDGE[6]], rank: 2 },
    // bonnet
    { kind: 'laid', view: 'top', through: [[0.65, 1.745], [0.665, 1.2], [0.68, 0.71]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.366, 1.74], [0.366, 1.3], [0.366, 0.87]], rank: 3 },
    { kind: 'laid', view: 'top', through: [[0, 0.79], [0.3, 0.766], [0.52, 0.73], [0.68, 0.69]], rank: 2, filled: true },
    // tail: foot of the hatch, the band of the lamps, recess of the plate, bumper
    { kind: 'laid', view: 'rear', through: [[0, 0.962], [0.4, 0.96], [0.655, 0.947]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.824], [0.4, 0.824], [0.7, 0.822]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.782], [0.306, 0.782], [0.306, 0.62], [0.295, 0.582], [0.26, 0.566], [0, 0.566]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.306, 0.782], [0.5, 0.782], [0.725, 0.782], [0.728, 0.645], [0.5, 0.645], [0.306, 0.645]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.624, 0.782], [0.624, 0.645]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.542], [0.4, 0.542], [0.6, 0.542], [0.68, 0.542], [0.72, 0.542], [0.75, 0.542]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.424], [0.4, 0.424], [0.6, 0.424], [0.68, 0.424], [0.72, 0.424]], rank: 1, filled: true },
  ],
  lamps: {
    head: /^lens$/,
    tail: [[[0.316, 0.655], [0.41, 0.655], [0.41, 0.735], [0.502, 0.735], [0.502, 0.655], [0.614, 0.655], [0.614, 0.772], [0.316, 0.772]]],
    reverse: [[[0.424, 0.655], [0.424, 0.722], [0.492, 0.722], [0.492, 0.655]]],
  },
};
