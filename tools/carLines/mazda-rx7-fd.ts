import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the centre line of the nose behind the number plate the model carries: height, distance forward */
const NOSE: P2[] = [[0.36, 2.034], [0.434, 2.038], [0.5, 2.012], [0.543, 1.98], [0.6, 1.9]];
/** no number plate: what stands out of the nose goes back into it */
const noPlate = ([x, y, z]: V3): V3 => {
  if (Math.abs(x) > 0.225 || z < 1.9 || y < NOSE[0][0] || y > 0.57) return [x, y, z];
  const i = Math.max(1, NOSE.findIndex((p) => p[0] >= y)), a = NOSE[i - 1], b = NOSE[i];
  return [x, y, Math.min(z, a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]) - 0.4 * x * x)];
};

/** the slim clear lens of the 1992 nose: the model has the tall lamps of 1999 */
const LENS: P2[] = [[0.468, 0.482], [0.5, 0.505], [0.57, 0.52], [0.66, 0.525], [0.724, 0.52], [0.738, 0.5], [0.724, 0.468], [0.66, 0.45], [0.56, 0.446], [0.49, 0.456]];
/** the two round red lamps of each side of the tail, behind the dark band */
const TAIL = [0.508, 0.636], TAIL_Y = 0.718, TAIL_R = 0.053;

/** the mirror, redrawn with few faces: edge of its glass, edge of its front, from below on the inside round to above; then the arm */
const GLASS: V3[] = [[0.845, 0.83, 0.15], [0.95, 0.835, 0.05], [0.985, 0.855, 0.035], [0.985, 0.9, 0.035], [0.94, 0.918, 0.055], [0.85, 0.91, 0.145]];
const FRONT: V3[] = [[0.83, 0.835, 0.24], [0.93, 0.84, 0.15], [0.995, 0.86, 0.085], [0.99, 0.89, 0.085], [0.92, 0.905, 0.15], [0.84, 0.895, 0.22]];
const ARM: V3[] = [[0.76, 0.77, 0.215], [0.775, 0.77, 0.285], [0.84, 0.87, 0.235], [0.845, 0.86, 0.155]];
const MIRROR: V3[][] = [[...GLASS].reverse(), FRONT, ...GLASS.map((p, i) => [p, GLASS[(i + 1) % 6], FRONT[(i + 1) % 6], FRONT[i]]), ARM];

/** the rear wing, redrawn with few flat faces: the outline of a pod from the side and the section of the blade, both as height and distance forward */
const POD: P2[] = [[0.855, -1.66], [0.985, -1.795], [1, -1.86], [0.99, -2.045], [0.94, -2.035], [0.81, -1.94], [0.8, -1.7]];
const BLADE: P2[] = [[0.94, -1.885], [0.972, -1.94], [0.976, -2.05], [0.936, -2.005]];
/** a pod leans outwards as it rises */
const podSide = (x: number): V3[] => POD.map(([y, z]) => [x + 0.15 * (y - 0.9), y, z]);
const between = (a: V3[], b: V3[]): V3[][] => a.map((p, i) => [p, a[(i + 1) % a.length], b[(i + 1) % a.length], b[i]]);
const across = (x: number): V3[] => BLADE.map(([y, z]) => [x, y, z]);
const WING: V3[][] = [podSide(0.65).reverse(), podSide(0.59), ...between(podSide(0.65), podSide(0.59)), ...between(across(0.595), across(0))];

/**
 * Mazda RX-7 FD of 1992, from the model by wallon. The model wears the nose of
 * 1999, wide wheels and a number plate: the nose here is drawn as photographs
 * show it on cars of 1992-1994.
 */
export const RX7: Recipe = {
  id: 'mazda-rx7-fd',
  credit: {
    title: 'Mazda RX-7', author: 'wallon',
    source: 'https://sketchfab.com/3d-models/mazda-rx-7-45cb02e634ed477a9a04bb19813443f2',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  shape: noPlate,
  patch: [...MIRROR.map((corners) => ({ as: 'mirrors', corners })), ...WING.map((corners) => ({ as: 'wing', corners }))],
  // out: wheels, exhausts, interior, intercooler, washers, mirrors, wing
  discard: /wheel|Cube(\.00[1-7])?\/|Cylinder|Torus|intercooler|Plane\.038/,
  widthOf: /^Plane.*Car_body$/,
  tyres: /wheel\/wheel/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 40 }, { of: /^wing$/, tone: 'body', triangles: 60 }],
  bodyTriangles: 290,
  // wide enough to close the mouth and the side intakes of the 1999 nose, and the recess of the plate
  fill: { side: 0.055, front: 0.09, rear: 0.1, top: 0.06 },
  wheel: { rim: 0.68, spokes: 5, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.735], [0.266, 0.717], [0.486, 0.657], [0.61, 0.56], [0.688, 0.457], [0.6, 0.21], [0.496, -0.04], [0.26, 0], [0, 0.017]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[0.369, 0.801], [0.162, 0.927], [0.03, 1.02], [-0.072, 1.084], [-0.16, 1.125], [-0.251, 1.148], [-0.39, 1.156], [-0.537, 1.152], [-0.637, 1.118], [-0.695, 1.066], [-0.737, 1.004], [-0.776, 0.911], [-0.752, 0.861], [-0.637, 0.832], [-0.323, 0.809], [-0.071, 0.803], [0.369, 0.801]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.683, 1.074], [-0.634, 0.836]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.713], [0.13, -1.708], [0.246, -1.689], [0.36, -1.632], [0.446, -1.553], [0.52, -1.45], [0.566, -1.353], [0.598, -1.25], [0.61, -1.153], [0.606, -1.08], [0.582, -1.013], [0.545, -0.95], [0.496, -0.909], [0.44, -0.885], [0.366, -0.873], [0, -0.869]], rank: 1, tone: 'glass' },
    // the two bubbles of the roof: the edges of the hollow between them
    { kind: 'laid', view: 'top', through: [[0.17, 0.005], [0.12, -0.12], [0.1, -0.35], [0.12, -0.6], [0.17, -0.86]], rank: 2, filled: true },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.6, 0.15], [1.579, 0.277], [1.569, 0.398], [1.534, 0.491], [1.455, 0.57], [1.355, 0.627], [1.198, 0.648], [1.091, 0.637], [0.99, 0.591], [0.898, 0.498], [0.848, 0.355], [0.829, 0.194], [0, 0.192], [-0.823, 0.198], [-0.827, 0.404], [-0.88, 0.518], [-0.994, 0.618], [-1.109, 0.655], [-1.226, 0.664], [-1.337, 0.647], [-1.452, 0.575], [-1.537, 0.482], [-1.58, 0.375], [-1.606, 0.224]], rank: 1, rim: true, round: true, clear: 0.042, tol: 0.004 },
    // door, and the hollow behind the front wheel that runs into it
    { kind: 'trace', view: 'side', through: [[0.38, 0.798], [0.476, 0.712], [0.495, 0.612], [0.49, 0.412], [0.466, 0.269], [-0.074, 0.266], [-0.323, 0.296], [-0.466, 0.346], [-0.587, 0.408], [-0.709, 0.575], [-0.773, 0.747], [-0.778, 0.875]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.669, 0.469], [0.698, 0.496], [0.762, 0.491], [0.798, 0.441], [0.805, 0.384], [0.769, 0.298], [0.698, 0.252], [0.626, 0.255], [0.598, 0.284], [0.669, 0.469]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[0.6, 0.322], [0.4, 0.314], [0.16, 0.302]], rank: 2 },
    // bonnet, lids of the pop-up lamps
    { kind: 'laid', view: 'top', through: [[0.676, 1.517], [0.678, 1.1], [0.676, 0.707], [0.666, 0.543]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.472, 1.817], [0.246, 1.872], [0, 1.891]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.472, 1.817], [0.468, 1.62], [0.48, 1.55], [0.512, 1.502], [0.565, 1.477], [0.63, 1.472], [0.695, 1.488], [0.738, 1.525], [0.752, 1.585], [0.722, 1.735], [0.7, 1.782], [0.666, 1.817], [0.6, 1.838], [0.516, 1.843], [0.472, 1.817]], rank: 1 },
    // nose of 1992: slim lens, wide low mouth, a small duct under each lens, dark lip
    { kind: 'laid', view: 'front', through: shut(LENS), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.4], [0.2, 0.396], [0.36, 0.38], [0.41, 0.35], [0.43, 0.315], [0.41, 0.288], [0.2, 0.272], [0, 0.268]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.53, 0.352], [0.69, 0.362], [0.705, 0.34], [0.69, 0.296], [0.56, 0.29], [0.535, 0.31]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.222], [0.3, 0.225], [0.51, 0.232]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'side', through: [[1.585, 0.258], [1.75, 0.257], [1.86, 0.25], [1.95, 0.232]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'side', through: [[1.6, 0.15], [1.75, 0.152], [1.9, 0.164], [2, 0.17]], rank: 1, filled: true },
    { kind: 'free', through: [...GLASS, GLASS[0]], rank: 2 },
    // tail: the dark band with the lamps in it, bumper, plate. The exhaust (on the right) and the fuel flap (on the left) are not drawn: a drawing is the same on both sides
    { kind: 'laid', view: 'rear', through: [[0, 0.838], [0.2, 0.832], [0.406, 0.815], [0.56, 0.802], [0.686, 0.788], [0.736, 0.768], [0.762, 0.735], [0.766, 0.7], [0.742, 0.655], [0.68, 0.65], [0.516, 0.651], [0.47, 0.662], [0.436, 0.681], [0.396, 0.717], [0.342, 0.733], [0.17, 0.742], [0, 0.745]], rank: 1 },
    ...TAIL.map((x): LineRule => ({ kind: 'laid', view: 'rear', through: shut(round(x, TAIL_Y, TAIL_R, 11)), rank: 1 })),
    { kind: 'laid', view: 'rear', through: [[0, 0.551], [0.3, 0.55], [0.6, 0.542], [0.74, 0.53]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.315], [0.246, 0.324], [0.486, 0.33], [0.656, 0.31], [0.74, 0.29]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.501], [0.2, 0.501], [0.2, 0.362], [0, 0.362]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: shut([[0.462, 0.514], [0.6, 0.512], [0.65, 0.5], [0.668, 0.482], [0.64, 0.462], [0.464, 0.458]]), rank: 2, filled: true },
    // wing: the two pods and the edges of the blade between them
    { kind: 'free', through: [...podSide(0.653).slice(0, 6), podSide(0.653)[0]], rank: 1 },
    { kind: 'free', through: [across(0)[1], across(0.6)[1]].map(([x, y, z]): V3 => [x, y + 0.003, z]), rank: 1 },
    { kind: 'free', through: [across(0)[2], across(0.6)[2]].map(([x, y, z]): V3 => [x, y + 0.003, z - 0.002]), rank: 1 },
  ],
  lamps: { head: [LENS], tail: TAIL.map((x) => round(x, TAIL_Y, TAIL_R * 0.7, 10)), reverse: [[[0.466, 0.508], [0.54, 0.508], [0.54, 0.464], [0.468, 0.464]]] },
};
