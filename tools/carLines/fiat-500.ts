import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

/** the row of slots under the rear window: how far each is from the middle; the row bends down towards its ends */
const SLOTS = [0.027, 0.08, 0.133, 0.186, 0.239, 0.292];
const bend = (x: number): number => 0.35 * x * x;

/**
 * Fiat 500 F as it was from 1968 to 1972, from the model by Parsa Farvadian: doors hinged at the front, square tail
 * lamps, hub caps, an upright badge on the nose and none of the bumper hoops of the 500 L. The folding roof, which the
 * model leaves out, and the lamp over the plate are drawn after photographs; the badge is only its edge.
 */
export const FIAT_500: Recipe = {
  id: 'fiat-500',
  credit: {
    title: 'Fiat 500 - 1970 Model', author: 'Parsa Farvadian',
    source: 'https://sketchfab.com/3d-models/fiat-500-1970-model-213cd126fcd744809fb7996eb88366f5',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  discard: /^((FL|FR|BL|BR)-|Interior|Driver|Passenger|Steering|.*Rollbar|.*Logo|.*Screws|.*Holders|Rear License|Rear Trunk Handle|Rear Trunk Chrome|Door Handles)/,
  widthOf: /^Main Chassis\//,
  heightOf: /^Roof\//,
  tyres: /-Tire/,
  shells: [
    { of: /^Front Bumper\//, tone: 'chrome', triangles: 34 },
    { of: /^Rear Bumper\//, tone: 'chrome', triangles: 34 },
    { of: /^Side Mirrors\//, tone: 'chrome', triangles: 18 },
  ],
  patch: [
    // the openings of the arches are wider than the wall the tool puts behind the wheels: it is made larger
    ...[[0.55, 1.27], [-1.23, -0.55]].map(([a, b]) => ({ as: 'well', corners: [[0.45, 0.21, a], [0.45, 0.21, b], [0.45, 0.58, b], [0.45, 0.58, a]] as V3[] })),
    // and the sills are thin lips under the doors: closed from side to side, as deep as they are
    ...[0.6, -0.6].map((z) => ({ as: 'sill', corners: [[0, 0.214, z], [0.65, 0.214, z], [0.65, 0.32, z], [0, 0.32, z]] as V3[] })),
  ],
  // the roof is almost flat between the windscreen and the rear window, and few triangles make a hollow of it, where the outline breaks: domed by 1 cm, up to the published height
  shape: ([x, y, z]) => [x, y + 0.01 * Math.max(0, Math.min(1, (y - 1.2) / 0.08)) * Math.max(0, 1 - (x / 0.45) ** 2) * Math.max(0, 1 - ((z + 0.13) / 0.45) ** 2), z],
  bodyTriangles: 335,
  tidy: 0.0025,
  fill: { side: 0.03, front: 0.03, rear: 0.04, top: 0.03 },
  wheel: { rim: 0.62, spokes: 0, grooves: 0 },
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^Front WIndow\//, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^(Front Side WIndows|Front Side Windows Chrome)\//, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^Rear Side Windows\//, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'rear', of: /^Rear Window\//, rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.174, 1.166], [0.178, 0.88]], rank: 2, tone: 'chrome' },
    // arches and sill
    { kind: 'trace', view: 'side', snap: 0.004, through: [[1.245, 0.28], [1.222, 0.322], [1.2, 0.378], [1.168, 0.427], [1.132, 0.474], [1.074, 0.528], [0.974, 0.551], [0.915, 0.556], [0.857, 0.545], [0.792, 0.513], [0.76, 0.484], [0.723, 0.444], [0.695, 0.399], [0.671, 0.353], [0.648, 0.305], [0.622, 0.252]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.004, through: [[-0.642, 0.262], [-0.652, 0.314], [-0.671, 0.363], [-0.696, 0.41], [-0.73, 0.451], [-0.771, 0.486], [-0.82, 0.512], [-0.871, 0.528], [-0.925, 0.53], [-0.978, 0.522], [-1.03, 0.503], [-1.074, 0.476], [-1.115, 0.442], [-1.147, 0.4], [-1.174, 0.355], [-1.192, 0.305], [-1.205, 0.27]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[0.62, 0.25], [0.585, 0.222], [0, 0.222], [-0.585, 0.222], [-0.64, 0.26]], rank: 1 },
    // the swollen lips of the wings
    { kind: 'laid', view: 'side', through: [[1.237, 0.429], [1.18, 0.526], [1.1, 0.586], [1.007, 0.611], [0.927, 0.616], [0.847, 0.605], [0.767, 0.57], [0.693, 0.516], [0.64, 0.43], [0.593, 0.343]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-1.257, 0.336], [-1.22, 0.416], [-1.154, 0.493], [-1.074, 0.546], [-1, 0.573], [-0.92, 0.584], [-0.84, 0.573], [-0.754, 0.536], [-0.68, 0.47], [-0.627, 0.39], [-0.597, 0.29]], rank: 2 },
    // the gutter round the side of the roof, and the shoulder that runs from the bonnet to the tail
    { kind: 'trace', view: 'side', through: [[-1, 0.826], [-0.86, 1.036], [-0.68, 1.166], [-0.48, 1.21], [-0.28, 1.228], [0, 1.228], [0.2, 1.212], [0.34, 1.156], [0.46, 1.016], [0.54, 0.896]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.24, 0.668], [-1.16, 0.68], [-0.76, 0.696], [-0.32, 0.7], [0.1, 0.704], [0.6, 0.708]], rank: 1 },
    // door
    { kind: 'trace', view: 'side', through: [[0.568, 0.856], [0.6, 0.656], [0.596, 0.416], [0.52, 0.304], [0, 0.296], [-0.28, 0.304], [-0.332, 0.356], [-0.336, 0.836], [-0.308, 1.22]], rank: 2 },
    // the folding roof
    { kind: 'laid', view: 'top', through: [[0, 0.33], [0.36, 0.33], [0.385, 0.3], [0.385, -0.34], [0.36, -0.37], [0, -0.37]], rank: 1, tone: 'trim' },
    // bonnet with its rib, the face under it, badge, lamps, bumper
    { kind: 'laid', view: 'front', through: [[0, 0.712], [0.33, 0.712], [0.42, 0.712], [0.47, 0.712], [0.52, 0.712], [0.555, 0.712], [0.572, 0.722], [0.57, 0.75], [0.55, 0.79], [0.53, 0.83]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.53, 0.69], [0.5, 0.674], [0.3, 0.69], [0, 0.71]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.026, 0.72], [0.026, 1.0], [0.022, 1.28]], rank: 2 },
    { kind: 'laid', view: 'front', through: [[0.33, 0.446], [0.31, 0.556], [0.22, 0.642], [0.1, 0.656], [0, 0.658]], rank: 2 },
    { kind: 'laid', view: 'front', through: [[0, 0.54], [0.023, 0.538], [0.023, 0.478], [0, 0.466]], rank: 2, tone: 'chrome' },
    { kind: 'outline', view: 'front', of: /^Front Headlight Chrome\//, rank: 1, tone: 'chrome', parts: 2 },
    { kind: 'outline', view: 'front', of: /^Front Bumper\//, rank: 1, tone: 'chrome', alone: true },
    // tail: the band of slots, the engine lid with its louvres, lamps, plate and its lamp, bumper
    { kind: 'laid', view: 'rear', through: [[0, 0.936], [0.2, 0.925], [0.4, 0.89]], rank: 2 },
    ...SLOTS.map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, 0.922 - bend(x)], [x, 0.87 - bend(x)]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'rear', through: [[0, 0.848], [0.2, 0.842], [0.4, 0.822], [0.4, 0.62], [0.4, 0.416], [0, 0.416]], rank: 1 },
    ...[0.814, 0.792, 0.77, 0.748].map((y): LineRule => ({ kind: 'laid', view: 'rear', through: [[0.135, y], [0.33, y - 0.014]], rank: 2, tone: 'trim' })),
    { kind: 'outline', view: 'rear', of: /^Tail Lights /, rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.66], [0.045, 0.655], [0.082, 0.636], [0.105, 0.594], [0, 0.594]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.59], [0.13, 0.59], [0.13, 0.43], [0, 0.43]], rank: 3, tone: 'trim' },
    { kind: 'outline', view: 'rear', of: /^Rear Bumper\//, rank: 1, tone: 'chrome', alone: true },
    // the handle of the door
    { kind: 'laid', view: 'side', through: [[-0.28, 0.79], [-0.17, 0.79]], rank: 3, tone: 'chrome' },
  ],
  lamps: { head: /^Front Headlights\//, tail: /^Tail Lights Red\//, reverse: null },
};
