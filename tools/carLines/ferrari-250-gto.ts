import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

const ring = (n: number, x: number, y: number, rx: number, ry = rx, square = 1): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    return [x + rx * Math.sign(c) * Math.abs(c) ** square, y + ry * Math.sign(s) * Math.abs(s) ** square];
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
    { kind: 'trace', view: 'side', through: [[1.611, 0.224], [1.565, 0.409], [1.495, 0.547], [1.368, 0.645], [1.212, 0.699], [1.068, 0.674], [0.941, 0.599], [0.86, 0.501], [0.704, 0.212], [0, 0.208], [-0.723, 0.224], [-0.792, 0.397], [-0.873, 0.536], [-1.012, 0.651], [-1.208, 0.701], [-1.404, 0.663], [-1.52, 0.547], [-1.612, 0.351], [-1.643, 0.261]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the haunch over the rear wheel, from the door to the spoiler
    { kind: 'laid', view: 'side', through: [[-2.09, 0.77], [-1.98, 0.76], [-1.866, 0.772], [-1.52, 0.853], [-1.23, 0.875], [-1, 0.853], [-0.8, 0.778]], rank: 2 },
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
    { kind: 'trace', view: 'rear', through: [[0, 0.84], [0.35, 0.822], [0.567, 0.765], [0.641, 0.545], [0.602, 0.442], [0.5, 0.386], [0, 0.384]], rank: 1 },
    { kind: 'laid', view: 'rear', through: ring(10, 0.48, 0.596, 0.037), rank: 1, tone: 'chrome' },
    // the four exhausts
    ...[[0.45, -0.036], [0.535, 0.036]].flatMap(([x, edge]): LineRule[] => [
      { kind: 'free', through: ring(8, x, 0.215, 0.036).map(([h, y]): V3 => [h, y, -2.12]), rank: 1, tone: 'chrome' },
      { kind: 'free', through: [[x + edge, 0.215, -2.12], [x + edge, 0.205, -1.85]], rank: 2, tone: 'chrome' },
    ]),
  ],
  // the round lamps are under a cover; at the tail the red ones, with the reflector under them
  lamps: { head: [ring(12, 0.6, 0.555, 0.09).slice(0, -1)], tail: [ring(10, 0.48, 0.514, 0.037).slice(0, -1), [[0.44, 0.434], [0.52, 0.434], [0.52, 0.466], [0.44, 0.466]]], reverse: null },
};
