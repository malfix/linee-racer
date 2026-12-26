import type { LineRule, Recipe } from './fromModel';

type P2 = [number, number];

const oval = (x: number, y: number, a: number, b = a, n = 12): P2[] =>
  Array.from({ length: n }, (_, i) => [x + a * Math.cos((i / n) * 2 * Math.PI), y + b * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];
/** the mesh of an opening from `from` to `to`, `y0` to `y1`: two lines that go up and down across each other, `n` strokes each */
const mesh = (from: number, to: number, y0: number, y1: number, n: number): LineRule[] => [0, 1].map((odd) => ({
  kind: 'laid', view: 'front', rank: 2, tone: 'trim', filled: true,
  through: Array.from({ length: n + 1 }, (_, i): P2 => [from + ((to - from) * i) / n, (i + odd) % 2 ? y1 : y0]),
}));

/** the clear headlamp, from the grille to the corner */
const HEADLAMP: P2[] = [[0.42, 0.605], [0.436, 0.728], [0.6, 0.732], [0.71, 0.712], [0.772, 0.672], [0.783, 0.605]];
/** where the round lens of the xenon is in it */
const XENON: [number, number, number] = [0.6, 0.676, 0.038];
const EXHAUST = [0.491, 0.351, 0.077, 0.044] as const;

/**
 * Audi RS6 sedan (C5), from the model by o1o6o. Its shut lines, the edges of
 * the lamps and the grilles are painted, not modelled: their points were read
 * from the painted views.
 */
export const RS6: Recipe = {
  id: 'audi-rs6-c5',
  credit: {
    title: '2002 Audi RS6 Sedan', author: 'o1o6o',
    source: 'https://sketchfab.com/3d-models/2002-audi-rs6-sedan-c39facb76c7e45b1b82a3bb4052bfc4a',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  split: [{ of: /^(Body|Parts)\//, lo: [0.8, 0.88, 0.5], hi: [1.1, 1.1, 0.9], as: 'mirrors' },
    { of: /^Parts\//, lo: [0.38, 0.28, -2.6], hi: [0.6, 0.42, -2.05], as: 'exhausts' }],
  discard: /^(Wheel|Brake|Logo|License Plate)\/|^exhausts$/,
  widthOf: /^Body\//,
  widthBelow: 0.6,
  tyres: /^Wheel\//,
  // the sill, which in the model leans inwards with an uneven foot, made upright and straight: a smooth surface needs fewer triangles
  shape: ([x, y, z]) => (Math.abs(z) < 1.05 && y < 0.36 ? [Math.abs(x) > 0.6 ? Math.sign(x) * 0.868 : x, y < 0.215 ? 0.18 : y, z] : [x, y, z]),
  shells: [{ of: /^mirrors$/, tone: 'chrome', triangles: 20 }],
  bodyTriangles: 335,
  fill: { side: 0.04, front: 0.08, rear: 0.08, top: 0.04 },
  wheel: { rim: 0.69, spokes: 5, grooves: 0 },
  lines: [
    // glass, with the bright trim round the side windows
    { kind: 'laid', view: 'top', through: [[0, 1.224], [0.287, 1.194], [0.535, 1.134], [0.728, 1.011], [0.64, 0.66], [0.566, 0.35], [0.287, 0.4], [0, 0.418]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-1.555, 0.988], [-1.508, 1.036], [-1.26, 1.176], [-0.954, 1.278], [-0.615, 1.332], [-0.285, 1.347], [-0.05, 1.332], [0.165, 1.296], [0.36, 1.227], [0.555, 1.14], [0.696, 1.038], [0.875, 0.918], [0.5, 0.932], [-0.15, 0.957], [-0.81, 0.975], [-1.555, 0.988]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-0.29, 1.342], [-0.215, 0.96]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.95, 1.275], [-1.18, 0.984]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.158], [0.287, -1.143], [0.56, -1.116], [0.634, -1.683], [0.628, -1.78], [0.505, -1.833], [0.28, -1.893], [0, -1.917]], rank: 1, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.012, through: [[2.33, 0.225], [2.05, 0.18], [1.776, 0.168], [1.749, 0.336], [1.725, 0.462], [1.665, 0.552], [1.575, 0.627], [1.47, 0.666], [1.38, 0.672], [1.275, 0.663], [1.185, 0.627], [1.095, 0.552], [1.041, 0.462], [1.014, 0.336], [1.017, 0.18], [0, 0.18], [-0.996, 0.18], [-1.014, 0.336], [-1.035, 0.447], [-1.095, 0.552], [-1.185, 0.624], [-1.275, 0.663], [-1.374, 0.672], [-1.47, 0.663], [-1.575, 0.618], [-1.656, 0.552], [-1.71, 0.462], [-1.74, 0.336], [-1.749, 0.258], [-2.01, 0.276], [-2.256, 0.309]], rank: 1, rim: true, round: true, clear: 0.03, tol: 0.004 },
    // the flares: their outer edge on the wings
    { kind: 'laid', view: 'side', through: [[0.96, 0.47], [1.0, 0.6], [1.09, 0.7], [1.22, 0.752], [1.38, 0.766], [1.54, 0.748], [1.67, 0.69], [1.755, 0.595], [1.795, 0.47]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.955, 0.42], [-0.985, 0.56], [-1.06, 0.68], [-1.19, 0.752], [-1.374, 0.776], [-1.54, 0.745], [-1.67, 0.67], [-1.76, 0.55], [-1.795, 0.42]], rank: 1 },
    // doors
    { kind: 'laid', view: 'side', through: [[0.88, 0.918], [0.925, 0.84], [0.94, 0.61], [0.936, 0.4], [0.91, 0.306], [0.87, 0.3], [-0.18, 0.312], [-0.84, 0.315], [-1.178, 0.897], [-1.166, 0.963]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.204, 0.948], [-0.165, 0.81], [-0.147, 0.642], [-0.162, 0.462], [-0.19, 0.312]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.935, 0.5], [0, 0.51], [-0.93, 0.516]], rank: 3 },
    { kind: 'laid', view: 'side', through: [[-1.118, 0.836], [-0.945, 0.836]], rank: 3 },
    { kind: 'laid', view: 'side', through: [[-0.14, 0.814], [0.03, 0.814]], rank: 3 },
    // bonnet: its sides, and the two creases that open out from the grille
    { kind: 'laid', view: 'top', through: [[0.69, 2.06], [0.705, 1.6], [0.712, 1.02]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.374, 2.2], [0.47, 1.9], [0.53, 1.5], [0.545, 1.15]], rank: 2 },
    // nose: the grille in its bright frame, the lamps, the bumper
    { kind: 'laid', view: 'front', through: [[0, 0.737], [0.2, 0.737], [0.376, 0.735], [0.363, 0.566], [0.2, 0.564], [0, 0.564]], rank: 1, tone: 'chrome', filled: true },
    ...mesh(0, 0.36, 0.572, 0.729, 5),
    { kind: 'laid', view: 'front', through: shut(HEADLAMP), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut(oval(...XENON, XENON[2], 10)), rank: 2, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'side', through: [[2.36, 0.565], [2.2, 0.585], [1.98, 0.6], [2.0, 0.55], [1.995, 0.4], [1.945, 0.342], [1.77, 0.33]], rank: 2 },
    // the three openings of the bumper: the middle one in a bright frame, the large ones at the sides with the fog lamps
    { kind: 'laid', view: 'front', through: [[0, 0.374], [0.2, 0.374], [0.322, 0.374], [0.308, 0.3], [0.262, 0.269], [0.13, 0.267], [0, 0.267]], rank: 1, tone: 'chrome', filled: true },
    ...mesh(0, 0.3, 0.276, 0.366, 5),
    { kind: 'laid', view: 'front', through: shut([[0.366, 0.402], [0.55, 0.402], [0.726, 0.402], [0.69, 0.285], [0.55, 0.28], [0.366, 0.28]]), rank: 1, filled: true },
    ...mesh(0.374, 0.6, 0.288, 0.394, 3),
    { kind: 'laid', view: 'front', through: shut(oval(0.655, 0.35, 0.036, 0.036, 9)), rank: 2, tone: 'chrome', filled: true },
    // tail: the lip on the lid, the lid, the lamps, the plate, the bright strip
    { kind: 'laid', view: 'rear', through: [[0, 0.99], [0.3, 0.984], [0.47, 0.973], [0.56, 0.958]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, -2.225], [0.3, -2.21], [0.56, -2.165]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.613, -1.786], [0.6, -2.0], [0.587, -2.2]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0.595, 0.963], [0.578, 0.756], [0.562, 0.668]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.655], [0.3, 0.655], [0.55, 0.652], [0.515, 0.62], [0.3, 0.618], [0, 0.618]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0.578, 0.756], [0.68, 0.756], [0.78, 0.756]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.21, 0.963], [-2.12, 0.912], [-2.03, 0.858], [-2.07, 0.756], [-2.18, 0.756]], rank: 1 },
    { kind: 'laid', view: 'rear', through: shut([[0.6, 0.822], [0.615, 0.868], [0.73, 0.862], [0.735, 0.826]]), rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.876], [0.316, 0.876], [0.305, 0.66]], rank: 2, filled: true },
    // rear bumper: where it meets the wing, the dark panel under it, the two oval pipes
    { kind: 'laid', view: 'side', through: [[-2.07, 0.756], [-2.058, 0.552], [-2.016, 0.462], [-1.95, 0.426], [-1.76, 0.402]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.426], [0.3, 0.426], [0.575, 0.426], [0.628, 0.4], [0.64, 0.305]], rank: 1, filled: true },
    { kind: 'free', through: shut(oval(...EXHAUST)).map(([x, y]) => [x, y, -2.375 + 0.35 * (y - EXHAUST[1])]), rank: 1, tone: 'chrome' },
  ],
  lamps: {
    head: [oval(...XENON)],
    tail: [[[0.592, 0.768], [0.68, 0.768], [0.745, 0.768], [0.75, 0.81], [0.68, 0.81], [0.602, 0.81]], [[0.612, 0.88], [0.68, 0.876], [0.735, 0.873], [0.68, 0.905], [0.608, 0.945]]],
    reverse: [[[0.612, 0.83], [0.622, 0.86], [0.722, 0.855], [0.728, 0.832]]],
  },
};
