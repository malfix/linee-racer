import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

const ring = (n: number, x: number, y: number, rx: number, ry = rx, square = 1): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    return [x + rx * Math.sign(c) * Math.abs(c) ** square, y + ry * Math.sign(s) * Math.abs(s) ** square];
  });

/** a round arch: points on a circle about the axle at z, y, between two angles (degrees, 0 = straight ahead of it); `wider`: how much more at the sides than at the top */
const arc = (z: number, y: number, r: number, from: number, to: number, wider = 0): [number, number][] =>
  Array.from({ length: Math.round((to - from) / 4) + 1 }, (_, i) => {
    const a = ((from + i * 4) * Math.PI) / 180;
    const q = r + wider * Math.cos(a) ** 2;
    return [z + q * Math.cos(a), y + q * Math.sin(a)];
  });

/** how much of a point at this height belongs to the lip of the tail: none under 0.5 m, all of it over 0.7 m */
const lip = (y: number): number => { const t = Math.min(1, Math.max(0, (y - 0.5) / 0.2)); return t * t * (3 - 2 * t); };

/**
 * Ferrari 250 GTO of 1962, from the model by Jayakrishnan Marath. What it
 * lacks, or has different from photographs of the real cars, is drawn from
 * those: the spoiler turned up at the end of the tail, the three D-shaped
 * openings over the grille, the two slots behind the front wheel and the
 * wide vent behind the rear one.
 */
export const GTO: Recipe = {
  id: 'ferrari-250-gto',
  credit: {
    title: 'Ferrari 250 GTO 1962', author: 'Jayakrishnan Marath',
    source: 'https://sketchfab.com/3d-models/ferrari-250-gto-1962-9dc5da1ed66a48b4b9dca4e6a508965f',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  discard: /\/(Tyre.*|lambert1|Viper_Metal|Rear_View_Mirror.|Mirror_Black|Default_Material|Wiper_Rubber|Prancing_Horse|Exhaust|Backli.*|Fog_.*|Headlight_Texture)$/,
  widthOf: /\/material$/,
  tyres: /^polySurface31[45]\/lambert1$/,
  // the model's tail comes straight down to its end: the real one turns up into a spoiler, and under it the panel leans forward
  shape: ([x, y, z]: V3) => {
    const end = Math.min(1, Math.max(0, (-1.86 - z) / 0.31));
    return [x, y + 0.12 * end ** 2 * lip(y), z + 0.08 * end * (1 - lip(y))];
  },
  plugs: [
    { view: 'front', lo: [0, 0.26], hi: [0.62, 0.45], width: 0.17 },
    { view: 'side', lo: [1.9, 0.25], hi: [2.13, 0.45], width: 0.13 },
    { view: 'side', lo: [-1.79, 0.36], hi: [-1.6, 0.6], width: 0.1 },
  ],
  shells: [],
  bodyTriangles: 540,
  wheel: { rim: 0.66, spokes: 20, grooves: 0, wire: true },
  lines: [
    // glass
    { kind: 'outline', view: 'top', of: /^polySurface283\/Glass$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^polySurface32[78]\/Glass$/, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'top', of: /^polySurface331\/Glass$/, rank: 1, tone: 'glass' },
    // arches and sill, one line from nose to tail
    { kind: 'trace', view: 'side', through: [[1.611, 0.224], ...arc(1.2, 0.325, 0.371, 10, 150), [0.704, 0.212], [0, 0.208], [-0.723, 0.224], [-0.792, 0.397], ...arc(-1.2, 0.335, 0.367, 30, 150, 0.022), [-1.6, 0.375], [-1.643, 0.261]], snap: 0.002, smooth: 150, rank: 1, rim: true, round: true, tol: 0.004 },
    // the haunch over the rear wheel, from the door to the spoiler
    { kind: 'laid', view: 'top', through: [[0.552, -2.13], [0.525, -2.05], [0.505, -1.93], [0.5, -1.8], [0.515, -1.66], [0.54, -1.52], [0.575, -1.36], [0.608, -1.23], [0.622, -1.114], [0.636, -0.95], [0.655, -0.8]], rank: 2 },
    // the two slots behind the front wheel, the vent behind the rear one
    ...[0, -0.125].map((d): LineRule => ({ kind: 'laid', view: 'side', through: [[0.46, 0.635], [0.48, 0.645], [0.525, 0.645], [0.54, 0.63], [0.46, 0.365], [0.44, 0.355], [0.395, 0.355], [0.38, 0.37], [0.46, 0.635]].map(([z, y]): [number, number] => [z + d, y]), rank: 1 })),
    { kind: 'laid', view: 'side', through: [[-1.6, 0.545], [-1.7, 0.54], [-1.79, 0.505], [-1.85, 0.45], [-1.865, 0.395], [-1.84, 0.355], [-1.79, 0.34], [-1.69, 0.335], [-1.655, 0.42], [-1.6, 0.545]], rank: 1 },
    // door
    { kind: 'trace', view: 'side', through: [[-0.859, 1.058], [-0.769, 0.778], [-0.711, 0.49], [-0.677, 0.391], [-0.573, 0.34], [0.156, 0.334], [0.156, 0.732], [0.133, 0.773]], rank: 2 },
    // nose: covered headlamps, grille, driving lamps and brake intakes beside it, the three openings over it
    { kind: 'outline', view: 'front', of: /^polySurface30[78]\/Silver$/, rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: ring(24, 0, 0.354, 0.286, 0.077).filter(([x]) => x > -0.001).sort((a, b) => a[1] - b[1]), rank: 1, tone: 'chrome' },
    ...[0.375, 0.333].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.268, y]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'front', through: ring(12, 0.396, 0.35, 0.078, 0.045, 0.5), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: ring(10, 0.54, 0.345, 0.047, 0.05), rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.85], [0.075, 1.85], [0.067, 1.91], [0.04, 1.943], [0, 1.952]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.135, 1.85], [0.285, 1.84], [0.277, 1.9], [0.25, 1.935], [0.21, 1.946], [0.17, 1.94], [0.143, 1.91], [0.135, 1.85]], rank: 1 },
    // bonnet, boot
    { kind: 'trace', view: 'top', through: [[0, 1.456], [0.26, 1.44], [0.36, 1.34], [0.372, 1.2], [0.426, 0.52], [0.36, 0.396], [0, 0.396]], rank: 2 },
    { kind: 'trace', view: 'top', through: [[0, -1.732], [0.43, -1.734], [0.404, -2.05], [0.38, -2.076], [0, -2.076]], rank: 2 },
    // the cut tail: edge of the spoiler, round the panel
    { kind: 'laid', view: 'rear', through: [[0, 0.838], [0.26, 0.835], [0.42, 0.81], [0.52, 0.782], [0.582, 0.745], [0.616, 0.692], [0.636, 0.62], [0.642, 0.538], [0.634, 0.488], [0.61, 0.446], [0.575, 0.416], [0.526, 0.396], [0.474, 0.387], [0, 0.385]], rank: 1 },
    { kind: 'laid', view: 'rear', through: ring(10, 0.48, 0.596, 0.037), rank: 1, tone: 'chrome' },
    // the four exhausts, in pairs: the mouth of each and the two edges of its outer side
    ...[[0.45, -1], [0.535, 1]].flatMap(([x, out]): LineRule[] => [
      { kind: 'free', through: ring(8, x, 0.24, 0.036).map(([h, y]): V3 => [h, y, -2.12]), rank: 1, tone: 'chrome' },
      ...[-1, 1].map((up): LineRule => ({ kind: 'free', through: [[x + out * 0.025, 0.24 + up * 0.025, -2.12], [x + out * 0.025, 0.235 + up * 0.025, -1.88]], rank: 2, tone: 'chrome' })),
    ]),
  ],
  // the round lamps are under a cover; at the tail the red ones, with the reflector under them
  lamps: { head: [ring(12, 0.6, 0.555, 0.09).slice(0, -1)], tail: [ring(10, 0.48, 0.514, 0.037).slice(0, -1), [[0.44, 0.434], [0.52, 0.434], [0.52, 0.466], [0.44, 0.466]]], reverse: null },
};
