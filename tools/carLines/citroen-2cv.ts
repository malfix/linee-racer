import type { HandMade } from './build';
import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the canvas roof from the header over the windscreen to the frame of the rear window: along the car, and how high */
const CANVAS: P2[] = [[0.27, 1.48], [0.17, 1.52], [0.06, 1.553], [-0.1, 1.578], [-0.27, 1.595], [-0.43, 1.6], [-0.6, 1.597], [-0.77, 1.582], [-0.95, 1.548], [-1.09, 1.497], [-1.24, 1.425]];

/** a headlamp: where its middle is, and how thick the bullet is along the car */
const LAMP = { x: 0.463, y: 0.826, z: 1.688, r: 0.084 };
const BULLET: P2[] = [[1.684, 0.084], [1.625, 0.079], [1.55, 0.053], [1.495, 0.014]];
const round = (r: number, n = 12): P2[] => Array.from({ length: n }, (_, i): P2 => { const a = (i / n) * 2 * Math.PI; return [LAMP.x + r * Math.sin(a), LAMP.y - r * Math.cos(a)]; });

/** a bumper: a blade `deep` m thick, between two heights, along points (x, z) from the middle to its end */
function blade(c: HandMade, at: P2[], lo: number, hi: number, deep: number): void {
  const v = at.flatMap(([x, z]): V3[] => [[x, lo, z], [x, hi, z], [x, hi, z - deep], [x, lo, z - deep]]);
  const t: [number, number, number][] = [];
  const quad = (a: number, b: number, d: number, e: number): void => { t.push(...(deep > 0 ? [[a, b, d], [a, d, e]] : [[a, d, b], [a, e, d]]) as [number, number, number][]); };
  for (let i = 0; i + 1 < at.length; i++) for (let k = 0; k < 4; k++) quad(i * 4 + k, (i + 1) * 4 + k, (i + 1) * 4 + ((k + 1) % 4), i * 4 + ((k + 1) % 4));
  const e = (at.length - 1) * 4;
  quad(e, e + 3, e + 2, e + 1);
  c.shell({ v, t }, 'chrome');
  const out = deep > 0 ? 0.002 : -0.002, end = at[at.length - 1];
  c.line([...at.map(([x, z]): V3 => [x, hi - 0.003, z + out]), [end[0], lo + 0.003, end[1] + out], ...[...at].reverse().map(([x, z]): V3 => [x, lo + 0.003, z + out])], 1, 'chrome');
}

/**
 * Citroën 2CV6 Charleston, from the model by MaximePages: round chromed headlamps, wings of the other colour and the
 * curve of the paint on the doors. The model has its roof rolled back and a window folded up: the canvas is closed here,
 * and the grille has its bars, after photographs;
 * headlamps and bumpers are made again by hand where the model has them, because few triangles make rags of them. Exhaust, suspension arms, mud flaps, plates and the one mirror are left out.
 */
export const CITROEN_2CV: Recipe = {
  id: 'citroen-2cv',
  credit: {
    title: '[FREE] 2CV Charleston 1986', author: 'MaximePages',
    source: 'https://sketchfab.com/3d-models/free-2cv-charleston-1986-abdb2d11268b405c90b117e0992693ee',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  turned: true,
  fromRight: true,
  split: [
    // the roof rolled up at the back, what hangs under the floor, the mud flaps, the front plate, the mirror, wipers
    { of: /./, lo: [0, 1.44, -1.26], hi: [0.475, 1.7, -1.09], as: 'gone' },
    { of: /./, lo: [0, 0, -2], hi: [1, 0.345, 0.95], as: 'gone' },
    { of: /./, lo: [0, 0, -2], hi: [1, 0.372, -0.45], as: 'gone' },
    { of: /./, lo: [0, 0, -1.3], hi: [0.55, 0.43, -0.93], as: 'gone' },
    { of: /./, lo: [0, 0, 0.8], hi: [0.6, 0.57, 1.35], as: 'gone' },
    { of: /./, lo: [0.45, 0, 0.62], hi: [0.76, 0.42, 0.75], as: 'gone' },
    { of: /./, lo: [0.45, 0, 0.74], hi: [0.76, 0.53, 0.875], as: 'gone' },
    { of: /./, lo: [0, 0.37, 1.72], hi: [0.235, 0.49, 2], as: 'gone' },
    { of: /./, lo: [0.6, 1.05, 0.1], hi: [0.9, 1.25, 0.6], as: 'gone' },
    { of: /./, lo: [0, 1.11, 0.475], hi: [0.5, 1.21, 0.56], as: 'gone' },
    // the door handles: a line each is enough
    ...[[-0.93, -0.79], [-0.22, -0.09]].map(([a, b]) => ({ of: /./, lo: [0.592, 0.92, a] as V3, hi: [0.8, 1.0, b] as V3, as: 'gone' })),
    // the window folded up
    { of: /^Windshield/, lo: [0.5, 1.29, -0.2], hi: [0.7, 1.6, 0.45], as: 'gone' },
    { of: /./, lo: [0.3, 0.68, 1.53], hi: [0.5, 0.745, 1.65], as: 'gone' },
    { of: /./, lo: [0.352, 0.74, 1.485], hi: [0.56, 0.94, 1.72], as: 'gone' },
    { of: /./, lo: [0, 0.28, 1.6], hi: [0.8, 0.375, 2], as: 'gone' },
    { of: /./, lo: [0.33, 0.28, 1.76], hi: [0.41, 0.6, 2], as: 'gone' },
    { of: /./, lo: [0, 0.425, -2], hi: [0.65, 0.525, -1.77], as: 'gone' },
    { of: /./, lo: [0.2, 0.525, -2], hi: [0.45, 0.665, -1.79], as: 'gone' },
  ],
  patch: [
    ...CANVAS.slice(1).map(([z, y], i) => ({ as: 'canvas', corners: [[0, CANVAS[i][1], CANVAS[i][0]], [0.47, CANVAS[i][1] - 0.006, CANVAS[i][0]], [0.47, y - 0.006, z], [0, y, z]] as V3[] })),
    // the heel of the front wing, where the mud flap was, and the foot of the sills
    { as: 'heel', corners: [[0.62, 0.36, 0.66], [0.69, 0.36, 0.75], [0.73, 0.52, 0.86], [0.73, 0.65, 0.905], [0.72, 0.6, 0.845], [0.68, 0.46, 0.765]] },
    { as: 'sill', corners: [[0.6, 0.385, -0.78], [0.6, 0.345, 0.66], [0.6, 0.43, 0.66], [0.6, 0.47, -0.78]] },
    // behind the bumpers: the foot of the bonnet and of the wings, and the panel under the boot
    { as: 'apron', corners: [[0, 0.34, 1.78], [0.27, 0.34, 1.76], [0.27, 0.45, 1.76], [0, 0.47, 1.78]] },
    { as: 'apron', corners: [[0.27, 0.34, 1.71], [0.62, 0.34, 1.62], [0.62, 0.42, 1.62], [0.27, 0.42, 1.71]] },
    { as: 'apron', corners: [[0, 0.45, -1.785], [0.5, 0.45, -1.785], [0.5, 0.56, -1.785], [0, 0.56, -1.785]] },
    { as: 'lens', corners: round(LAMP.r).map(([x, y]): V3 => [x, y, LAMP.z]) },
    { as: 'window', corners: [[0.565, 1.2, -0.18], [0.565, 1.2, 0.37], [0.51, 1.5, 0.18], [0.505, 1.52, -0.18]] },
  ],
  discard: /^(Wheels|Interior|Grid|gone)/,
  widthOf: /^material$/,
  widthBelow: 0.4,
  tyres: /^Wheels$/,
  shells: [
    { of: /^lens$/, tone: 'chrome', triangles: 10 },
  ],
  // the top is almost flat along the car, and few triangles make hollows of it, where the outline breaks: domed by 2 cm, down towards the rails
  // and the skirt of the rear wing swells by 2 cm more, clear of the tyre, which few triangles let through
  // the roof rounder by 2 cm: its outline broke into dashes
  shape: crowned({ from: 1.5, side: 0.57, at: -0.3, half: 0.71 }, { up: 0.02 }, ([x, y, z]) => [x + (x > 0.6 ? 0.02 : 0) * Math.max(0, 1 - ((y - 0.5) / 0.25) ** 2) * Math.max(0, 1 - ((z + 1.2) / 0.5) ** 2), y - 0.02 * Math.max(0, Math.min(1, (y - 1.5) / 0.08)) * Math.min(1, (x / 0.48) ** 2), z]),
  bodyTriangles: 440,
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  tidy: 0.003,
  fill: { side: 0.04, front: 0.05, rear: 0.05, top: 0.05 },
  plugs: [{ view: 'front', lo: [0, 0.36], hi: [0.25, 0.74], width: 0.4 }, { view: 'rear', lo: [0, 0.52], hi: [0.46, 0.7], width: 0.3 }],
  wheel: { rim: 0.72, spokes: 0, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.444], [0.45, 1.444], [0.484, 1.425], [0.496, 1.18], [0.475, 1.158], [0, 1.158]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.174, 1.436], [-0.148, 1.468], [0.152, 1.468], [0.192, 1.448], [0.292, 1.296], [0.406, 1.132], [0.398, 1.088], [0.362, 1.062], [-0.138, 1.062], [-0.174, 1.096]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.174, 1.298], [0.292, 1.298]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.856, 1.108], [-0.818, 1.232], [-0.728, 1.342], [-0.568, 1.432], [-0.428, 1.464], [-0.318, 1.472], [-0.272, 1.442], [-0.272, 1.092], [-0.298, 1.06], [-0.808, 1.06], [-0.848, 1.076]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-1.308, 1.108], [-1.268, 1.222], [-1.168, 1.342], [-1.028, 1.432], [-0.908, 1.464], [-0.856, 1.448], [-0.848, 1.402], [-0.928, 1.232], [-0.972, 1.102], [-1.008, 1.072], [-1.228, 1.058], [-1.278, 1.068]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.448], [0.32, 1.448], [0.37, 1.412], [0.382, 1.372], [0.382, 1.262], [0.35, 1.222], [0.3, 1.208], [0, 1.208]], rank: 1, tone: 'glass' },
    // the canvas: its edge along the roof, and down beside the rear window to the boot lid
    { kind: 'laid', view: 'top', through: [[0, 0.27], [0.44, 0.27], [0.458, 0.24], [0.458, -0.4], [0.458, -1.075]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.458, 1.502], [0.456, 1.142]], rank: 1 },
    // doors: the great curve behind them, the pillar between, the pillar of the windscreen, belt
    { kind: 'laid', view: 'side', through: [[0.06, 1.52], [-0.248, 1.522], [-0.408, 1.504], [-0.568, 1.462], [-0.728, 1.362], [-0.848, 1.262], [-0.908, 1.162], [-0.932, 1.052], [-0.934, 0.972], [-0.914, 0.832], [-0.878, 0.672], [-0.838, 0.532], [-0.798, 0.432]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.228, 1.522], [-0.228, 0.42]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.06, 1.52], [0.17, 1.495], [0.332, 1.34], [0.492, 1.132], [0.582, 1.022], [0.616, 0.932], [0.626, 0.832], [0.626, 0.4]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.93, 1.008], [0.57, 1.008]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.798, 0.434], [0.626, 0.4]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.78, 0.38], [0.64, 0.336]], rank: 1 },
    // the curve that parts the two colours, which goes on past the door up to the front wing
    { kind: 'laid', view: 'side', through: [[-0.932, 0.98], [-0.878, 0.872], [-0.77, 0.752], [-0.642, 0.668], [-0.45, 0.592], [-0.228, 0.55], [0.05, 0.542], [0.33, 0.56], [0.626, 0.625], [0.78, 0.71], [0.9, 0.85]], rank: 1, tone: 'chrome' },
    // rear wing
    { kind: 'laid', view: 'side', through: [[-1.788, 0.512], [-1.708, 0.632], [-1.588, 0.782], [-1.448, 0.892], [-1.288, 0.966], [-1.108, 1.0], [-0.948, 1.006]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.76, 0.464], [-1.4, 0.442], [-1.1, 0.42], [-0.8, 0.398]], rank: 1 },
    // front wing: its lip and its crown
    { kind: 'trace', view: 'side', snap: 0.002, through: [[0.757, 0.365], [0.785, 0.41], [0.812, 0.455], [0.838, 0.502], [0.864, 0.55], [0.887, 0.593], [0.912, 0.632], [0.95, 0.676], [0.992, 0.712], [1.04, 0.738], [1.092, 0.752], [1.212, 0.76], [1.332, 0.742], [1.432, 0.672], [1.512, 0.572], [1.572, 0.472], [1.632, 0.402]], rank: 1, rim: true, round: true, tol: 0.003 },
    { kind: 'laid', view: 'side', through: [[0.93, 0.708], [1.0, 0.77], [1.112, 0.832], [1.232, 0.856], [1.362, 0.848], [1.5, 0.8]], rank: 1 },
    // bonnet: its edge, its ribs, the scuttle
    { kind: 'laid', view: 'top', through: [[0, 0.616], [0.54, 0.616], [0.488, 0.85], [0.452, 1.0], [0.384, 1.26], [0.294, 1.51]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.325, 0.69], [0.288, 0.54], [0.25, 0.385]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.17, 0.64], [0.166, 0.9], [0.142, 1.3], [0.115, 1.54], [0.085, 1.7]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.354, 0.65], [0.33, 0.95], [0.268, 1.35], [0.18, 1.66]], rank: 2 },
    // grille
    { kind: 'laid', view: 'front', through: [[0, 0.72], [0.11, 0.714], [0.19, 0.684], [0.218, 0.632], [0.212, 0.506], [0.19, 0.49], [0, 0.49]], rank: 1, tone: 'chrome' },
    ...[0.66, 0.605, 0.55].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.21, y]], rank: 2, tone: 'chrome' })),
    // tail: boot lid with its two ribs, lamps, plate
    { kind: 'laid', view: 'rear', through: [[0, 1.142], [0.43, 1.142], [0.456, 1.116], [0.456, 0.69], [0.44, 0.672], [0, 0.672]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.064, 1.128], [0.064, 0.69]], rank: 3 },
    { kind: 'laid', view: 'rear', through: [[0, 0.655], [0.225, 0.655], [0.225, 0.545], [0, 0.545]], rank: 3, tone: 'trim' },
    ...[-0.84, -0.15].map((z): LineRule => ({ kind: 'laid', view: 'side', through: [[z, 0.976], [z - 0.05, 0.972]], rank: 3, tone: 'chrome' })),
  ],
  extra: (c) => {
    c.loft(BULLET.map(([z, r]) => ({ z, p: round(r) })), 'chrome', true);
    const ring = round(LAMP.r + 0.001).map(([x, y]): V3 => [x, y, LAMP.z + 0.002]);
    c.line([...ring, ring[0]], 1, 'chrome');
    blade(c, [[0, 1.892], [0.22, 1.868], [0.554, 1.806], [0.67, 1.68]], 0.29, 0.37, 0.05);
    // the two uprights
    const post = (z: number, top: number): { z: number; p: P2[] } => ({ z, p: [[0.342, 0.28], [0.396, 0.28], [0.396, top], [0.342, top]] });
    c.loft([post(1.897, 0.5), post(1.82, 0.585)], 'chrome', true);
    c.line([[0.342, 0.28, 1.9], [0.342, 0.5, 1.9], [0.342, 0.587, 1.822], [0.396, 0.587, 1.822], [0.396, 0.5, 1.9], [0.396, 0.28, 1.9]], 1, 'chrome');
    blade(c, [[0, -1.934], [0.5, -1.92], [0.615, -1.79]], 0.44, 0.52, -0.05);
  },
  lamps: { head: /^lens$/, tail: [[[0.272, 0.65], [0.416, 0.65], [0.392, 0.54], [0.278, 0.54]]], reverse: null },
};
