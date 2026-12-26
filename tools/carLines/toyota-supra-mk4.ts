import type { LineRule, Recipe } from './fromModel';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 12): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the round lamps under the two covers, from the middle of the car outwards: distance from the middle, height, radius */
const HEAD = [[0.431, 0.609, 0.074], [0.571, 0.606, 0.055], [0.683, 0.603, 0.042]];
/** clear, red, red, amber */
const TAIL = [[0.266, 0.834, 0.044], [0.378, 0.836, 0.048], [0.488, 0.834, 0.047], [0.588, 0.828, 0.04]];

/**
 * Toyota Supra MK4 of 1993 with the big rear wing, from the model by Mike
 * Farrant. The model is one mesh of one material whose panel gaps, glass
 * and lamps are only painted on its texture: the lines are placed by the
 * points below, read from the textured model. The intake at the foot of the
 * door, which the model has not, comes from photographs.
 */
export const SUPRA: Recipe = {
  id: 'toyota-supra-mk4',
  credit: {
    title: 'Toyota Supra MK4 (LowPoly)', author: 'Mike Farrant',
    source: 'https://sketchfab.com/3d-models/toyota-supra-mk4-lowpoly-36e53ad2f8f04e819baf5519dcb1bf7a',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  loose: true,
  // piece 0 is the whole body, 1 to 4 the wheels, 5 and 6 the mirrors; the rest is wipers, aerial, the exhaust (on the left only: a drawing is the same on both sides) and the insides of the lamps
  split: [{ of: /^piece 0$/, lo: [0, 1.06, -2.3], hi: [0.8, 1.3, -1.8], as: 'wing' },
    { of: /^piece 0$/, lo: [0.5, 0.975, -2.16], hi: [0.7, 1.3, -1.7], as: 'wing' }],
  discard: /^piece ([1-4]|[7-9]|\d\d)$/,
  widthOf: /^piece 0$/,
  tyres: /^piece [1-4]$/,
  shells: [{ of: /^wing$/, tone: 'body', triangles: 52 }, { of: /^piece [56]$/, tone: 'body', triangles: 24 }],
  bodyTriangles: 285,
  // wide enough to close the mouth, the ducts beside it and the recess of the plate: their edges are lines
  fill: { side: 0.05, front: 0.09, rear: 0.09, top: 0.05 },
  // the mouth and the ducts are also open in the side view: closed there too, the nose is one smooth surface
  plugs: [{ view: 'side', lo: [1.85, 0.24], hi: [2.26, 0.51], width: 0.3 }, { view: 'front', lo: [0.55, 0.28], hi: [0.77, 0.52], width: 0.3 }],
  wheel: { rim: 0.7, spokes: 5, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.207], [0.3, 1.203], [0.5, 1.185], [0.55, 1.155], [0.63, 1.035], [0.705, 0.91]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0.72, 0.525], [0.6, 0.572], [0.5, 0.605], [0.3, 0.635], [0, 0.65]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.34, 0.9], [0.2, 1.022], [0.1, 1.1], [0, 1.163], [-0.06, 1.187], [-0.15, 1.203], [-0.3, 1.216], [-0.45, 1.215], [-0.58, 1.206], [-0.7, 1.192], [-0.8, 1.167], [-0.9, 1.12], [-0.975, 1.065], [-1.0, 1.03], [-0.985, 0.99], [-0.93, 0.955], [-0.85, 0.933], [-0.75, 0.922], [-0.4, 0.915], [0, 0.91], [0.34, 0.9]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.72, 1.186], [-0.72, 0.922]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -0.94], [0.44, -0.94], [0.47, -0.96], [0.5, -1.1], [0.55, -1.38], [0.575, -1.5], [0.573, -1.61], [0.5, -1.7], [0.4, -1.77], [0.27, -1.83], [0.13, -1.86], [0, -1.865]], rank: 1, tone: 'glass' },
    // arches; the foot of the sill between them, laid just inside the edge, where a traced line would wander
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.65, 0.2], [1.66, 0.38], [1.635, 0.47], [1.59, 0.545], [1.53, 0.605], [1.45, 0.65], [1.37, 0.675], [1.29, 0.683], [1.2, 0.675], [1.13, 0.65], [1.07, 0.61], [1.0, 0.55], [0.95, 0.49], [0.92, 0.41], [0.9, 0.33]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[0.9, 0.33], [0.865, 0.265], [0.79, 0.224], [0.57, 0.25], [0, 0.245], [-0.57, 0.24], [-0.68, 0.234], [-0.79, 0.226], [-0.89, 0.218]], rank: 1 },
    { kind: 'trace', view: 'side', snap: 0.008, through: [[-0.897, 0.21], [-0.91, 0.36], [-0.945, 0.45], [-1.0, 0.53], [-1.07, 0.605], [-1.15, 0.655], [-1.23, 0.68], [-1.31, 0.686], [-1.39, 0.68], [-1.47, 0.655], [-1.54, 0.61], [-1.6, 0.54], [-1.65, 0.46], [-1.68, 0.36], [-1.7, 0.255]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the intake at the foot of the door, and the crease of the sill that starts from it
    { kind: 'laid', view: 'side', through: [[-0.8, 0.43], [-0.785, 0.36], [-0.74, 0.31], [-0.67, 0.29], [-0.52, 0.302], [-0.61, 0.335], [-0.68, 0.385], [-0.74, 0.425], [-0.8, 0.43]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.52, 0.302], [0, 0.31], [0.5, 0.33]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.9, 0.48], [-0.8, 0.48], [-0.695, 0.48]], rank: 2 },
    // door
    { kind: 'laid', view: 'side', through: [[-0.7, 0.918], [-0.735, 0.8], [-0.73, 0.7], [-0.71, 0.56], [-0.675, 0.43]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.38, 0.895], [0.48, 0.87], [0.555, 0.8], [0.59, 0.7], [0.6, 0.58], [0.592, 0.45], [0.565, 0.37], [0.515, 0.33]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.56, 0.768], [-0.69, 0.77]], rank: 3 },
    // bonnet: its edges, and the one over the wipers
    { kind: 'laid', view: 'top', through: [[0.72, 0.525], [0.6, 0.71], [0.5, 0.765], [0.3, 0.81], [0, 0.825]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.712, 0.6], [0.705, 0.9], [0.695, 1.3], [0.68, 1.6], [0.66, 1.85]], rank: 2 },
    { kind: 'laid', view: 'front', through: [[0, 0.656], [0.2, 0.656], [0.34, 0.652]], rank: 2 },
    // nose: covers of the lamps, mouth, ducts with the indicators at their top, seam of the bumper
    { kind: 'laid', view: 'front', through: [[0.755, 0.538], [0.75, 0.6], [0.72, 0.655], [0.68, 0.688], [0.62, 0.7], [0.45, 0.7], [0.39, 0.693], [0.35, 0.655], [0.325, 0.585], [0.345, 0.55], [0.42, 0.537], [0.6, 0.537], [0.755, 0.538]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.42], [0.47, 0.42], [0.52, 0.4], [0.53, 0.35], [0.505, 0.315], [0.46, 0.3], [0, 0.298]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.212], [0.45, 0.212], [0.7, 0.21]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.95, 0.212], [1.8, 0.21], [1.655, 0.21]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.36], [0.27, 0.36], [0.528, 0.36]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.745, 0.5], [0.605, 0.5], [0.592, 0.44], [0.575, 0.34], [0.59, 0.3], [0.65, 0.3], [0.71, 0.34], [0.74, 0.42], [0.745, 0.5]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.742, 0.44], [0.594, 0.44]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'side', through: [[1.9, 0.53], [1.73, 0.532], [1.6, 0.535]], rank: 2 },
    // tail: edge of the deck, lamp covers, bumper, plate, foot
    { kind: 'laid', view: 'top', through: [[0, -0.865], [0.42, -0.865], [0.51, -0.89], [0.6, -1.2], [0.655, -1.55], [0.645, -2.0]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 1.02], [0.25, 1.01], [0.4, 0.99], [0.55, 0.955], [0.64, 0.915]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.2, 0.81], [0.215, 0.785], [0.25, 0.778], [0.45, 0.777], [0.6, 0.779], [0.64, 0.8], [0.645, 0.845], [0.61, 0.878], [0.55, 0.888], [0.3, 0.89], [0.24, 0.878], [0.205, 0.845], [0.2, 0.81]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.853], [0.205, 0.85]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.762], [0.3, 0.762], [0.6, 0.76], [0.7, 0.75], [0.76, 0.745]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.12, 0.75], [-1.99, 0.745], [-1.985, 0.6], [-1.97, 0.4], [-1.94, 0.26]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.655], [0.235, 0.655], [0.235, 0.537], [0, 0.537]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.445], [0.4, 0.445], [0.7, 0.445]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.32], [0.3, 0.32], [0.6, 0.315], [0.65, 0.29], [0.71, 0.222]], rank: 1, tone: 'trim' },
    // the two outer lamps, clear and amber; the red ones between them light up
    ...[TAIL[0], TAIL[3]].map(([x, y, r]): LineRule => ({ kind: 'laid', view: 'rear', through: shut(round(x, y, r)), rank: 1, tone: 'chrome' })),
    // the wing
    { kind: 'free', through: [[0, 1.247, -2.137], [0.3, 1.24, -2.13], [0.45, 1.227, -2.117], [0.53, 1.19, -2.095], [0.577, 1.13, -2.075], [0.607, 1.05, -2.045], [0.632, 0.945, -2.015], [0.636, 0.942, -1.86], [0.612, 0.957, -1.7]], rank: 1 },
    { kind: 'free', through: [[0, 1.245, -2.0], [0.4, 1.238, -1.995], [0.49, 1.21, -1.97], [0.55, 1.15, -1.92], [0.592, 1.065, -1.825], [0.612, 0.957, -1.7]], rank: 1 },
    { kind: 'free', through: [[0, 1.218, -2.125], [0.3, 1.205, -2.118], [0.45, 1.183, -2.105], [0.515, 1.145, -2.09], [0.55, 1.06, -2.055], [0.568, 0.965, -2.025]], rank: 1 },
    { kind: 'outline', view: 'front', of: /^piece [56]$/, rank: 2, alone: true, tol: 0.008 },
  ],
  lamps: { head: HEAD.map(([x, y, r]) => round(x, y, r)), tail: [TAIL[1], TAIL[2]].map(([x, y, r]) => round(x, y, r)), reverse: null },
};
