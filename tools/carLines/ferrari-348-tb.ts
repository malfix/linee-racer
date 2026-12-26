import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

/** the strakes of each side: height over the intake, how far back that is, height at their tip on the door */
const STRAKES = [[0.5, -0.392, 0.483], [0.434, -0.386, 0.418], [0.372, -0.37, 0.356]] as const;
const TIP = 0.77;
/** the slats of the tail: height, and where they end at the slanted side of the band */
const SLATS = [[0.758, 0.774], [0.728, 0.788], [0.698, 0.799], [0.668, 0.808]] as const;
/** the band of the tail from the middle outwards: x and z of its foot, x and z of its top */
const BAND = [[0, -1.94, 0, -1.885], [0.257, -1.935, 0.25, -1.88], [0.527, -1.922, 0.505, -1.867], [0.669, -1.906, 0.637, -1.851], [0.74, -1.883, 0.705, -1.828], [0.804, -1.834, 0.763, -1.779], [0.822, -1.782, 0.785, -1.743]] as const;
/** the slats of the engine cover: how far back, half width */
const COVER = [[-1.14, 0.456], [-1.23, 0.475], [-1.32, 0.494], [-1.41, 0.513], [-1.5, 0.532], [-1.59, 0.55]] as const;

/** an arch: up from its front foot, round the wheel, down to its rear foot (side view) */
const arch = (z: number, y: number, r: number, front: [number, number][], rear: [number, number][]): [number, number][] =>
  [...front, ...Array.from({ length: 31 }, (_, i): [number, number] => [z + r * Math.cos((i / 30) * Math.PI), y + r * Math.sin((i / 30) * Math.PI)]), ...rear];

const circle = (x: number, y: number, z: number, r: number): V3[] =>
  Array.from({ length: 9 }, (_, i) => [x + r * Math.cos((i / 8) * 2 * Math.PI), y + r * Math.sin((i / 8) * 2 * Math.PI), z]);

/**
 * Ferrari 348 TB, from the model by o1o6o. Doors, engine cover and intake
 * edges are painted on its texture, not modelled: their points were read from
 * it by eye. The model has the headlamps up: they are left out, and a flat lid
 * closes each opening.
 */
export const F348: Recipe = {
  id: 'ferrari-348-tb',
  credit: {
    title: '1989 Ferrari 348 TB', author: 'o1o6o',
    source: 'https://sketchfab.com/3d-models/1989-ferrari-348-tb-f09392bc037442a695f4d89036092518',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  split: [{ of: /^Body(\.012)?\//, lo: [0.72, 0.8, 0.2], hi: [1.1, 1.0, 0.62], as: 'mirrors' }],
  patch: [
    { as: 'lids', corners: [[0.39, 0.553, 2.135], [0.7, 0.553, 2.05], [0.712, 0.664, 1.81], [0.39, 0.678, 1.835]] },
    // straight skirts, without the duct and the steps under the doors, and their two ends
    ...([[0.852, 0.892], [0.77, 0.914], [0.5, 0.926], [-0.5, 0.934], [-0.866, 0.94]] as const).slice(1).map(([z, x], i, all) => {
      const [z0, x0] = i ? all[i - 1] : [0.852, 0.892];
      return { as: 'skirts', corners: [[x0, 0.148, z0], [x0, 0.3, z0], [x, 0.3, z], [x, 0.148, z]] as V3[] };
    }),
    ...[[0.85, 0.892], [-0.864, 0.94]].map(([z, x]) => ({ as: 'skirts', corners: [[0.5, 0.148, z], [x, 0.148, z], [x, 0.3, z], [0.5, 0.3, z]] as V3[] })),
    // the bumper whole above the pipes and out to its corner
    { as: 'bumper', corners: [[0, 0.31, -1.95], [0.24, 0.31, -1.94], [0.24, 0.45, -1.96], [0, 0.45, -1.97]] },
    { as: 'bumper', corners: [[0.24, 0.268, -1.935], [0.54, 0.268, -1.92], [0.54, 0.45, -1.95], [0.24, 0.45, -1.96]] },
    { as: 'bumper', corners: [[0.54, 0.268, -1.92], [0.735, 0.296, -1.842], [0.775, 0.45, -1.86], [0.54, 0.45, -1.95]] },
    { as: 'bumper', corners: [[0.54, 0.45, -1.95], [0.775, 0.45, -1.86], [0.77, 0.605, -1.915], [0.54, 0.605, -1.95]] },
    // the nose whole behind the grille and beside it, and over the duct under it
    { as: 'nose', corners: [[0, 0.31, 2.226], [0.34, 0.31, 2.213], [0.34, 0.49, 2.236], [0, 0.49, 2.25]] },
    { as: 'nose', corners: [[0.34, 0.31, 2.213], [0.42, 0.31, 2.202], [0.48, 0.49, 2.203], [0.34, 0.49, 2.236]] },
    { as: 'nose', corners: [[0, 0.19, 2.22], [0.3, 0.19, 2.21], [0.3, 0.315, 2.219], [0, 0.315, 2.229]] },
    { as: 'nose', corners: [[0.3, 0.19, 2.21], [0.574, 0.19, 2.155], [0.6, 0.315, 2.172], [0.3, 0.315, 2.219]] },
    { as: 'nose', corners: [[0.574, 0.19, 2.155], [0.71, 0.182, 2.082], [0.74, 0.345, 2.125], [0.6, 0.34, 2.176]] },
    // the glass of the lamp as one flat piece, flush with the nose
    { as: 'Headlight Glass/Parts', corners: [[0.45, 0.345, 2.205], [0.69, 0.345, 2.166], [0.707, 0.46, 2.16], [0.485, 0.464, 2.209]] },
    // the band of the tail as one surface, for the lines of the slats to lie on
    ...BAND.slice(1).map(([x, zLow, xTop, zTop], i) => ({ as: 'band', corners: [[BAND[i][0], 0.638, BAND[i][1]], [x, 0.638, zLow], [xTop, 0.789, zTop], [BAND[i][2], 0.789, BAND[i][3]]] as V3[] })),
  ],
  // left out besides the wheels: badges, the raised headlamps, the pipes (drawn as lines)
  discard: /^(Wheel|Brake|Wheel Logo|Logo|Popup Light.*|Headlight|Body\.001)\//,
  widthOf: /^Body\.003\/Parts$/, // the body itself has the mirrors in one piece with it
  heightOf: /^Body\/Body$/,
  tyres: /^Wheel\/Parts$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 44 }],
  bodyTriangles: 570,
  // wide enough to close the side intakes and what is cut into the tail: their edges are lines
  fill: { side: 0.06, rear: 0.072 },
  wheel: { rim: 0.66, spokes: 5, grooves: 0 },
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^Body\.009\/Parts$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^Body\.00[678]\/Parts$/, rank: 1, tone: 'glass', grow: 0.02 },
    { kind: 'laid', view: 'side', through: [[-0.405, 0.82], [-0.335, 1.105]], rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'rear', of: /^Body\.005\/Parts$/, rank: 1, tone: 'glass' },
    // the buttresses, from the roof to the tail
    { kind: 'laid', view: 'top', through: [[0.52, -0.78], [0.545, -1.1], [0.578, -1.668]], rank: 1 },
    // arches: round, as those of the car are; the outline of the surface draws the sill between them
    { kind: 'trace', view: 'side', snap: 0, through: arch(1.225, 0.32, 0.363, [[1.604, 0.16], [1.598, 0.25]], [[0.858, 0.25], [0.852, 0.155]]), rank: 1, rim: true, round: true, tol: 0.003 },
    { kind: 'trace', view: 'side', snap: 0, through: arch(-1.225, 0.352, 0.361, [[-0.866, 0.155], [-0.865, 0.27]], [[-1.6, 0.25]]), rank: 1, rim: true, round: true, tol: 0.003 },
    // the groove all round the car at the height of the bumpers
    { kind: 'laid', view: 'side', through: [[0.915, 0.531], [0.138, 0.549], [-0.4, 0.566], [-0.94, 0.572]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.55, 0.49], [1.9, 0.492], [2.14, 0.494]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.48, 0.612], [-1.62, 0.622], [-1.8, 0.64]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.497], [0.4, 0.496], [0.72, 0.494]], rank: 1 },
    // the black skirts and spoiler
    { kind: 'laid', view: 'side', through: [[0.845, 0.268], [0, 0.268], [-0.86, 0.268]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[1.63, 0.258], [1.75, 0.258], [1.9, 0.258], [2.0, 0.258]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.258], [0.3, 0.258], [0.45, 0.258], [0.55, 0.258], [0.62, 0.258], [0.68, 0.258], [0.73, 0.258], [0.78, 0.258]], rank: 1, tone: 'trim' },
    // the intake in the door and its strakes
    { kind: 'laid', view: 'side', through: [[TIP, 0.535], [0.2, 0.547], [-0.335, 0.557], [-0.378, 0.548], [-0.398, 0.526], [-0.386, 0.42], [-0.362, 0.35], [-0.3, 0.302], [0.2, 0.3], [TIP, 0.298]], rank: 1 },
    ...STRAKES.map(([y, z, tip]): LineRule => ({ kind: 'laid', view: 'side', through: [[z, y], [(z + TIP) / 2, (y + tip) / 2], [TIP, tip]], rank: 1 })),
    // door
    { kind: 'laid', view: 'side', through: [[0.73, 0.795], [0.775, 0.76], [0.798, 0.7], [0.805, 0.63], [0.8, 0.53], [0.79, 0.4], [0.782, 0.282]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.395, 0.815], [-0.432, 0.745], [-0.45, 0.665], [-0.446, 0.56], [-0.405, 0.4], [-0.366, 0.282]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.295, 0.6], [-0.335, 0.6], [-0.335, 0.68], [-0.295, 0.68], [-0.295, 0.6]], rank: 3 },
    // nose: the grille and the lamps beside it
    { kind: 'laid', view: 'front', through: [[0, 0.468], [0.364, 0.468], [0.35, 0.37], [0.318, 0.334], [0, 0.334]], rank: 1 },
    ...([[0.434, 0.359], [0.4, 0.354], [0.366, 0.348]] as const).map(([y, x]): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [x, y]], rank: 2, tone: 'trim' })),
    { kind: 'outline', view: 'front', of: /^Headlight Glass\/Parts$/, rank: 1, tone: 'chrome' },
    // bonnet, the slot behind it, the lids of the headlamps
    { kind: 'laid', view: 'top', through: [[0, 2.158], [0.2, 2.15], [0.396, 2.13], [0.4, 1.84], [0.4, 1.55], [0.394, 1.27], [0.2, 1.29], [0, 1.296]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.394, 1.27], [0.362, 1.216], [0.2, 1.232], [0, 1.238]], rank: 3, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0.396, 2.13], [0.688, 2.05], [0.706, 1.814], [0.4, 1.84]], rank: 2 },
    // engine cover: slats between the buttresses
    { kind: 'laid', view: 'top', through: [[0, -1.7], [0.3, -1.69], [0.575, -1.665], [0.45, -1.08]], rank: 1 },
    ...COVER.map(([z, x]): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [x * 0.6, z + 0.006], [x, z + 0.02]], rank: 2, tone: 'trim' })),
    // tail: its edge, the black slatted band with slanted ends, plate, exhausts
    { kind: 'laid', view: 'rear', through: [[0, 0.818], [0.4, 0.816], [0.7, 0.806], [0.8, 0.786]], rank: 3 },
    { kind: 'laid', view: 'rear', through: [[0, 0.785], [0.25, 0.785], [0.5, 0.785], [0.637, 0.785], [0.7, 0.785], [0.758, 0.783], [0.782, 0.755], [0.8, 0.7], [0.816, 0.642], [0.8, 0.642], [0.738, 0.642], [0.667, 0.642], [0.525, 0.642], [0.255, 0.642], [0, 0.642]], rank: 1 },
    ...SLATS.map(([y, x]): LineRule => ({ kind: 'laid', view: 'rear', through: [[0, y], [0.254, y], [0.516, y], [0.654, y], [0.724, y], [x - 0.02, y], [x, y]], rank: 1, tone: 'trim' })),
    { kind: 'laid', view: 'rear', through: [[0, 0.56], [0.28, 0.56], [0.28, 0.446], [0, 0.446]], rank: 3, tone: 'trim' },
    ...[0.354, 0.442].map((x): LineRule => ({ kind: 'free', through: circle(x, 0.335, -1.975, 0.035), rank: 2, tone: 'chrome' })),
  ],
  // the lamps are behind the slats
  lamps: { head: /^Headlight Glass\/Parts$/, tail: [[[0.33, 0.655], [0.527, 0.655], [0.669, 0.655], [0.74, 0.655], [0.795, 0.655], [0.782, 0.73], [0.755, 0.772], [0.69, 0.773], [0.5, 0.773], [0.33, 0.773]]], reverse: [[[0.19, 0.655], [0.31, 0.655], [0.31, 0.773], [0.19, 0.773]]] },
};
