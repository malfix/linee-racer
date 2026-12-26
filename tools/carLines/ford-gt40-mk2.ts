import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** half an ellipse over a wheel, from its front foot to its rear one: the model has only ten corners there */
const arch = (z: number, y: number, a: number, b: number): P2[] =>
  Array.from({ length: 15 }, (_, i) => [z + a * Math.cos((i / 14) * Math.PI), y + b * Math.sin((i / 14) * Math.PI)]);

/** the two round lamps of each side of the tail, one over the other: distance from the middle, heights, radius */
const LAMP_X = 0.764, LAMP_Y = [0.582, 0.448], LAMP_R = 0.046;
/** the tail leans forward from its upper edge down */
const tailZ = (y: number): number => -1.907 + (0.68 - y) * 0.548;

/** the clear cover of a headlamp, from above */
const COVER: P2[] = [[0.455, 1.65], [0.58, 1.595], [0.7, 1.55], [0.755, 1.585], [0.745, 1.66], [0.68, 1.765], [0.58, 1.85], [0.49, 1.885], [0.455, 1.86]];

/**
 * Ford GT40 Mk II as it raced at Le Mans in 1966, from the model by Julian: few
 * polygons, but proportions within 2% of the published ones. From photographs:
 * the headlamp covers and the lamps under them (a picture in the model), the
 * rounded arches, the soft corners of the glass. The race numbers and the
 * lettering of the model are left out: of the roundels only the plain circle.
 */
export const GT40: Recipe = {
  id: 'ford-gt40-mk2',
  credit: {
    title: 'Ford GT40 Mk II nr1', author: 'Julian',
    source: 'https://sketchfab.com/3d-models/ford-gt40-mk-ii-nr1-ae378554e5214719842e476a19cd26af',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  split: [
    // suspension, gearbox and beams under the tail; pipes; towing eyes
    { of: /^CarBody/, lo: [0, 0, -2.2], hi: [0.72, 0.3, -0.9], as: 'under' },
    { of: /^CarBody/, lo: [0, 0.38, -2.2], hi: [0.165, 0.62, -1.4], as: 'pipes' },
    { of: /^CarBody/, lo: [0.36, 0.2, 2.1], hi: [0.45, 0.42, 2.3], as: 'eyes' },
    // the three scoops of the engine deck
    { of: /^CarBody/, lo: [0.355, 0.8, -1.52], hi: [0.5, 1, -1.03], as: 'scoops' },
    { of: /^CarBody/, lo: [0, 0.8, -1.5], hi: [0.172, 1, -1.205], as: 'scoops' },
  ],
  discard: /lambert11|^under$|^pipes$|^eyes$/,
  // the haunch just ahead of the rear wheel, a few millimetres out: its dent showed as a stray stroke over the arch
  shape: ([x, y, z]) => [x > 0.8 && y > 0.6 && z > -1.1 && z < -0.75 ? x + 0.004 : x, y, z],
  widthOf: /CarTexture/,
  tyres: /^Tire/,
  shells: [{ of: /^scoops$/, tone: 'body', triangles: 30 }],
  bodyTriangles: 340,
  fill: { side: 0.09, front: 0.03, rear: 0.06, top: 0.03 },
  plugs: [
    { view: 'rear', lo: [0, 0.37], hi: [0.67, 0.63], width: 0.5 },
    { view: 'front', lo: [0, 0.2], hi: [0.5, 0.4], width: 0.2 },
    // the holes the scoops, parts of their own, leave in the engine deck
    { view: 'top', lo: [0, -1.55], hi: [0.55, -1], width: 0.3 },
  ],
  wheel: { rim: 0.63, spokes: 10, grooves: 0 },
  lines: [
    // glass: windscreen, side windows, rear window
    { kind: 'laid', view: 'top', through: [[0, 0.962], [0.23, 0.938], [0.42, 0.878], [0.56, 0.815], [0.66, 0.745], [0.72, 0.68], [0.76, 0.58], [0.752, 0.528], [0.64, 0.365], [0.54, 0.235], [0.5, 0.248], [0.4, 0.318], [0.256, 0.37], [0, 0.385]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.35, 0.945], [-0.1, 0.962], [0.13, 0.965], [0.185, 0.945], [0.32, 0.845], [0.445, 0.738], [0.42, 0.722], [0, 0.73], [-0.262, 0.736], [-0.285, 0.758]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -0.606], [0.3, -0.602], [0.49, -0.604], [0.53, -0.635], [0.543, -1.02], [0.5, -1.095], [0.3, -1.102], [0, -1.102]], rank: 1, tone: 'glass' },
    // arches and sill, one line from the nose to the tail
    { kind: 'trace', view: 'side', snap: 0.002, through: [[1.574, 0.18], ...arch(1.19, 0.3, 0.386, 0.38), [0.8, 0.18], [-0.826, 0.186], ...arch(-1.21, 0.36, 0.396, 0.386), [-1.605, 0.3]], rank: 1, rim: true, round: true, tol: 0.006 },
    // the door, cut deep into the roof
    { kind: 'laid', view: 'side', through: [[0.697, 0.396], [0.69, 0.61], [0.672, 0.636], [0.598, 0.638], [0.555, 0.68]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.772, 0.51], [0.65, 0.35], [0.536, 0.2], [0.464, 0.143], [0.32, 0.12], [0.18, 0.095], [0.11, 0.05], [0.082, -0.05], [0.094, -0.178], [0.156, -0.282], [0.27, -0.356], [0.42, -0.42], [0.566, -0.43], [0.7, -0.4], [0.79, -0.355]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.375, 0.79], [-0.338, 0.65], [-0.276, 0.396]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.255, 0.63], [-0.07, 0.63], [-0.07, 0.605], [-0.255, 0.605], [-0.255, 0.63]], rank: 3, tone: 'chrome' },
    // sill, and the stripe along it
    { kind: 'laid', view: 'side', through: [[0.835, 0.392], [0, 0.392], [-0.815, 0.392]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.81, 0.33], [0.4, 0.33], [0, 0.33], [-0.4, 0.33], [-0.81, 0.33]], rank: 2, tone: 'second' },
    // the roundel of a racing car, without its number
    { kind: 'laid', view: 'side', through: shut(round(0.24, 0.535, 0.175, 16)), rank: 2, tone: 'second' },
    // the intakes behind the door: the high one beside the window, the low one that starts in the door
    { kind: 'laid', view: 'side', through: [[-0.375, 0.925], [-0.44, 0.93], [-0.5, 0.915], [-0.505, 0.86], [-0.485, 0.8], [-0.44, 0.735], [-0.375, 0.72]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.268, 0.678], [-0.432, 0.686], [-0.46, 0.65], [-0.466, 0.58], [-0.456, 0.51], [-0.43, 0.474], [-0.19, 0.478]]), rank: 1, filled: true },
    // bonnet, its opening with a fin in the middle: two outlets
    { kind: 'laid', view: 'top', through: [[0, 2], [0.2, 1.992], [0.33, 1.966], [0.366, 1.94], [0.378, 1.26], [0.335, 1.222], [0, 1.222]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 1.896], [0.21, 1.88], [0.3, 1.85], [0.326, 1.81], [0.33, 1.6], [0.33, 1.472], [0, 1.472]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.018, 1.885], [0.018, 1.66], [0, 1.472]], rank: 1 },
    // headlamp covers
    { kind: 'laid', view: 'top', through: shut(COVER), rank: 1, tone: 'glass' },
    // nose: the mouth, the slot beside it, the lamp in the corner
    { kind: 'laid', view: 'front', through: [[0, 0.392], [0.2, 0.392], [0.365, 0.382], [0.358, 0.24], [0.2, 0.222], [0, 0.222]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.31], [0.2, 0.31], [0.36, 0.305]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: shut<P2>([[0.39, 0.38], [0.46, 0.376], [0.45, 0.242], [0.386, 0.24]]), rank: 2 },
    { kind: 'laid', view: 'front', through: shut<P2>([[0.495, 0.374], [0.66, 0.37], [0.69, 0.345], [0.64, 0.275], [0.58, 0.24], [0.495, 0.235]]), rank: 1 },
    // the scoops on the engine deck: their feet and their mouths
    { kind: 'free', through: [[0, 0.856, -1.204], [0.142, 0.856, -1.204], [0.166, 0.84, -1.204], [0.172, 0.775, -1.206]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.494, -1.05], [0.498, -1.25], [0.484, -1.385], [0.436, -1.515], [0.36, -1.385], [0.352, -1.27], [0.356, -1.05]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.176, -1.206], [0.184, -1.42], [0.145, -1.49], [0, -1.49]], rank: 1 },
    { kind: 'free', through: [[0.365, 0.835, -1.048], [0.362, 0.89, -1.046], [0.385, 0.912, -1.046], [0.46, 0.912, -1.046], [0.485, 0.89, -1.046], [0.48, 0.835, -1.048]], rank: 1 },
    // tail: the black strip along its edge, the face, the two grilles and the box of the pipes
    { kind: 'laid', view: 'rear', through: [[0, 0.77], [0.4, 0.77], [0.79, 0.768], [0.82, 0.745], [0.82, 0.655], [0.812, 0.5], [0.806, 0.302], [0.4, 0.302], [0, 0.302]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.65], [0.4, 0.65], [0.815, 0.652]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: shut<P2>([[0.2, 0.612], [0.65, 0.606], [0.645, 0.405], [0.2, 0.39]]), rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.605], [0.162, 0.605], [0.162, 0.39], [0, 0.39]], rank: 1 },
    ...LAMP_Y.map((y): LineRule => ({ kind: 'free', through: shut(round(LAMP_X, y, LAMP_R, 14)).map(([x, h]): V3 => [x, h, tailZ(h) - 0.02]), rank: 1, tone: 'chrome' })),
    { kind: 'free', through: shut(round(0.076, 0.47, 0.052, 12)).map(([x, y]): V3 => [x, y, -1.87]), rank: 1, tone: 'chrome' },
  ],
  lamps: { head: [round(0.63, 0.63, 0.04, 10)], tail: [round(LAMP_X, LAMP_Y[0], LAMP_R * 0.66, 10)], reverse: [round(LAMP_X, LAMP_Y[1], LAMP_R * 0.66, 10)] },
};
