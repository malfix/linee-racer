import type { LineRule, Recipe } from './fromModel';

type P2 = [number, number];
const shut = <T>(p: T[]): T[] => [...p, p[0]];
const round = (x: number, y: number, r: number, n = 12): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

/** a tail lamp from behind; the black grille under it */
const TAIL: P2[] = [[0.485, 0.835], [0.71, 0.832], [0.79, 0.795], [0.845, 0.74], [0.865, 0.7], [0.485, 0.728]];
const GRILLE: P2[] = [[0.464, 0.733], [0.88, 0.7], [0.855, 0.44], [0.7, 0.489], [0.444, 0.517]];
/** one of the two halves of the mouth, from the front */
const MOUTH: P2[] = [[0.692, 0.413], [0.736, 0.345], [0.76, 0.21], [0.4, 0.205], [0.388, 0.25], [0.4, 0.38], [0.592, 0.409]];
/** a headlamp, from the front */
const HEAD: P2[] = [[0.85, 0.721], [0.49, 0.709], [0.574, 0.507], [0.74, 0.509]];
/** the slats over the engine: how far along the car, half their width */
const SLATS: P2[] = [[-0.8175, 0.455], [-1.0335, 0.465], [-1.2195, 0.47], [-1.4175, 0.48]];

/** Lamborghini Murciélago, from the model by CanberkYucekok: the first one, the 6.2 (rounded grilles either side of a painted middle, two round pipes) */
export const MURCIELAGO: Recipe = {
  id: 'lamborghini-murcielago',
  credit: {
    title: 'Lamborghini Murcielago', author: 'CanberkYucekok',
    source: 'https://sketchfab.com/3d-models/lamborghini-murcielago-ed038ccfb8044acdaa781aac7e5ce7ef',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  turned: -64.37,
  // the badge and the wheels
  discard: /^pPlane(37|47|48|49|50)\//,
  // the intakes in front of the rear wheels stand further out than the published width
  shape: ([x, y, z]) => (Math.abs(x) > 1 && y < 0.6 && z > -1.1 && z < 0.4 ? [Math.sign(x) * (1 + (Math.abs(x) - 1) * 0.55), y, z] : [x, y, z]),
  widthOf: /^polySurface47\/blinn9$/,
  widthBelow: 0.6,
  tyres: /^pPlane(47|48|49|50)\/lambert9$/,
  shells: [{ of: /^polySurface(18|45)\//, tone: 'body', triangles: 40 }],
  bodyTriangles: 350,
  tidy: 0.002,
  // the sill has a gap between the door and the intake
  patch: [{ as: 'sill', corners: [[1.03, 0.115, -0.9], [0.966, 0.115, 0.3], [0.966, 0.23, 0.3], [1.03, 0.23, -0.9]] }],
  fill: { side: 0.06, front: 0.09, rear: 0.12, top: 0.08 },
  plugs: [
    { view: 'front', lo: [0, 0.1], hi: [0.8, 0.44], width: 0.34 },
    { view: 'side', lo: [-0.97, 0.11], hi: [-0.3, 0.44], width: 0.36 },
    { view: 'rear', lo: [0.42, 0.42], hi: [0.91, 0.88], width: 0.52 },
  ],
  wheel: { rim: 0.72, spokes: 5, grooves: 0, star: true },
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 1.465], [0.2, 1.46], [0.388, 1.435], [0.58, 1.345], [0.798, 1.172], [0.552, 0.4445], [0, 0.4665]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: shut<P2>([[1.052, 0.797], [0.787, 0.919], [0.592, 0.985], [0.392, 1.033], [0.132, 1.063], [-0.0975, 1.071], [-0.1215, 0.825], [0.132, 0.805], [0.532, 0.779], [0.78, 0.767], [0.932, 0.775]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.18, 1.069], [-0.3475, 1.059], [-0.41, 1.029], [-0.4675, 0.959], [-0.5215, 0.857], [-0.2095, 0.837]]), rank: 1, tone: 'glass' },
    // arches, sill
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.6925, 0.135], [1.6885, 0.309], [1.6725, 0.409], [1.6125, 0.549], [1.5325, 0.639], [1.4325, 0.689], [1.3325, 0.703], [1.2325, 0.689], [1.1325, 0.629], [1.0425, 0.529], [0.9825, 0.399], [0.9725, 0.289], [0.9725, 0.13]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.006, through: [[-0.9615, 0.13], [-0.9655, 0.389], [-0.9875, 0.489], [-1.0675, 0.603], [-1.1875, 0.683], [-1.3275, 0.705], [-1.4675, 0.685], [-1.5875, 0.619], [-1.6675, 0.509], [-1.7015, 0.389], [-1.7315, 0.193]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[0.9, 0.303], [0.532, 0.353], [0.132, 0.375], [-0.3, 0.397]], rank: 1 },
    // the shoulder and the line that comes down to it from the roof
    { kind: 'laid', view: 'side', through: [[-1.95, 0.845], [-1.9, 0.863], [-1.7, 0.873], [-1.4675, 0.883], [-1.2, 0.879], [-0.9875, 0.879], [-0.7175, 0.867]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.444, -0.53], [0.538, -0.61], [0.7, -0.79], [0.876, -0.9875]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.9875, 0.879], [-0.9775, 0.799], [-0.9515, 0.713], [-0.8675, 0.619], [-0.7975, 0.529], [-0.76, 0.435], [-0.75, 0.4]], rank: 2 },
    // doors
    { kind: 'laid', view: 'side', through: [[-0.2095, 0.837], [-0.2335, 0.695], [-0.2235, 0.589], [-0.1875, 0.395]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[1.1685, 0.809], [1.1685, 0.743], [1.0525, 0.659], [0.9525, 0.539], [0.9125, 0.429], [0.9025, 0.309]], rank: 2 },
    // the intake in front of the rear wheel
    // (the slope of the model there is broken up in small pieces: a lid closes it, and its edges are read from photographs)
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.3, 0.397], [-0.64, 0.415], [-0.71, 0.36], [-0.77, 0.2], [-0.46, 0.245]]), rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.64, 0.415], [-0.7, 0.425], [-0.75, 0.4], [-0.84, 0.26], [-0.89, 0.125]], rank: 1, filled: true },
    { kind: 'free', through: [[0.972, 0.13, 0.9725], [0.972, 0.13, 0.6], [0.966, 0.13, 0.2], [0.973, 0.13, -0.15], [1.042, 0.13, -0.42], [1.024, 0.13, -0.9615]], rank: 1 },
    // nose: bonnet, mouth, chin
    { kind: 'laid', view: 'top', through: [[0.384, 1.435], [0.49, 1.8285]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.517], [0.3, 0.517], [0.574, 0.515]], rank: 1 },
    { kind: 'laid', view: 'front', through: shut(HEAD), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: shut(MOUTH), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.418], [0.3, 0.418], [0.592, 0.41]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[1.6925, 0.255], [1.9, 0.235], [2.12, 0.21]], rank: 2 },
    { kind: 'laid', view: 'front', through: [[0, 0.142], [0.4, 0.142], [0.72, 0.142]], rank: 1, filled: true },
    { kind: 'free', through: [[0.963, 0.142, 1.6925], [0.948, 0.142, 1.8], [0.911, 0.142, 1.9], [0.869, 0.142, 2.0], [0.803, 0.142, 2.1], [0.725, 0.142, 2.16]], rank: 1 },
    // engine cover
    { kind: 'laid', view: 'top', through: [[0, -0.5435], [0.444, -0.53], [0.455, -0.82], [0.485, -1.4], [0.472, -1.88], [0.464, -2.08]], rank: 1, filled: true },
    ...SLATS.map(([z, x]): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [x, z]], rank: 1, filled: true })),
    // tail
    { kind: 'laid', view: 'top', through: [[0.472, -1.99], [0.65, -1.96], [0.816, -1.92], [0.925, -1.965]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.925, 0.7], [0.928, 0.629], [0.856, 0.309], [0.798, 0.205]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.835], [0.464, 0.835], [0.46, 0.729], [0, 0.729]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.88, 0.7], ...GRILLE.slice(2), [0.462, 0.7]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.528], [0.25, 0.525], [0.444, 0.517]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.255], [0.6, 0.233], [0.798, 0.205]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.407], [0.5, 0.397], [0.7, 0.369], [0.83, 0.309]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.116, 0.527], [0.116, 0.255]], rank: 2, tone: 'trim', filled: true },
    { kind: 'free', through: shut(round(0.056, 0.463, 0.048)).map(([x, y]) => [x, y, -2.236]), rank: 1, tone: 'chrome' },
  ],
  lamps: { head: [round(0.61, 0.6, 0.042), round(0.715, 0.615, 0.036)], tail: [TAIL], reverse: null },
};
