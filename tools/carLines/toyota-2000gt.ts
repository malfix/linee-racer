import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const round = (x: number, y: number, r: number, n = 12): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the crown of the roof before `dome`: distance forward, height. The model has a wide groove down the middle of it, which the car has not */
const ROOF: P2[] = [[-0.265, 1.15], [-0.38, 1.156], [-0.5, 1.158], [-0.71, 1.136], [-0.95, 1.096], [-1.2, 1.029]];
/** the two round lamps of each side of the tail: distance from the middle; height, radius */
const LAMPS = [0.42, 0.565], LAMP_Y = 0.515, LAMP_R = 0.062;
/** the large lamp at each end of the grille */
const HEAD: P2 = [0.408, 0.482], HEAD_R = 0.066;
/**
 * The overriders of the model stand 13 cm behind the tail, on the car about 8: the tail is stretched
 * back to them, the overall length stays the published one.
 */
const TAIL = -2.07, BACK = 0.045, END = -2.2;
const tail = ([x, y, z]: V3): V3 => {
  if (z > -1.55) return [x, y, z];
  if (z > TAIL) return [x, y, z - (BACK * (-1.55 - z)) / (-1.55 - TAIL)];
  return [x, y, END + ((z - END) * (TAIL - BACK - END)) / (TAIL - END)];
};
/** the rear arches of the model are 7 cm lower than on the photographs, where they just clear the tyre: raised, with the panel up to the waist */
const AXLE = -1.158, FOOT = 0.18, TOP = 0.572, WAIST = 0.72, LIFT = 0.07;
const arch = (z: number, y: number): number => {
  const side = Math.min(1, Math.max(0, (0.46 - Math.abs(z - AXLE)) / 0.16));
  if (y <= FOOT || y >= WAIST) return y;
  return y + side * LIFT * (y < TOP ? (y - FOOT) / (TOP - FOOT) : (WAIST - y) / (WAIST - TOP));
};

/**
 * How much the roof comes down: across, where the model is nearly flat (its outline breaks where two faces are level),
 * and towards the windscreen, where the model ends in a peak and the car in a curve.
 */
const dome = ([x, y, z]: V3): number =>
  Math.min(1, Math.max(0, (y - 1) / 0.08)) * (0.1 * x * x + 0.022 * Math.min(1, Math.max(0, (z + 0.55) / 0.285)) ** 2);
/** the rear face of an overrider, from the side: height, distance forward */
const GUARD: P2[] = [[0.385, -2.172], [0.43, -2.198], [0.5, -2.206], [0.56, -2.194], [0.61, -2.166]];
/** the rear arch as the model has it, before it is raised: distance forward, height */
const REAR: P2[] = [[-0.809, 0.19], [-0.824, 0.33], [-0.86, 0.44], [-0.93, 0.524], [-1.03, 0.558], [-1.154, 0.568], [-1.27, 0.558], [-1.37, 0.52], [-1.44, 0.45], [-1.486, 0.35], [-1.5, 0.19]];

/**
 * Toyota 2000GT, first series (1967-69), from the model by AudreyGroneck: its lamps stand above
 * the grille, on the cars of 1969 they are smaller and in line with it. Checked against twelve
 * photographs. The model lacks the lids of the pop-up headlamps, the shut lines of doors, bonnet and
 * hatch and the panels behind the front wheels, and has the lamps, grille and rear window too small: they
 * are laid here where the photographs have them. The pop-up lamps are shut: at night the light
 * comes from the fixed ones beside the grille. Left out: the exhausts, and the fuel cap (on one side only).
 */
export const T2000GT: Recipe = {
  id: 'toyota-2000gt',
  credit: {
    title: 'Toyota 2000GT', author: 'AudreyGroneck',
    source: 'https://sketchfab.com/3d-models/toyota-2000gt-3e6a48df80e242fcb9ff8d07c2ac86fa',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  turned: true,
  // bits of the grille made of the material of the tyres, by which the axles are found
  strip: [{ of: /^Tire$/, lo: [0, -0.12, -1], hi: [0.24, 0, -0.77] }],
  split: [
    { of: /^(Chrome|lambert1)$/, lo: [0.44, 0, 0.8], hi: [0.85, 0.645, 1.52], as: 'wheels' },
    { of: /^(Chrome|lambert1)$/, lo: [0.44, 0, -1.52], hi: [0.85, 0.645, -0.8], as: 'wheels' },
    { of: /^(Chrome|lambert1)$/, lo: [0.62, 0.72, 0.55], hi: [0.85, 0.95, 0.95], as: 'mirrors' },
    { of: /^Chrome$/, lo: [0.76, 0.55, -0.8], hi: [0.85, 0.7, -0.2], as: 'handles' },
    { of: /^lambert1$/, lo: [0.16, 0.34, -2.3], hi: [0.28, 0.64, -1.95], as: 'overriders' },
  ],
  patch: ROOF.slice(1).map(([z, y], i) => ({ as: 'roof', corners: [[0, ROOF[i][1] + 0.007, ROOF[i][0]], [0, y + 0.007, z], [0.107, y, z], [0.107, ROOF[i][1], ROOF[i][0]]] })),
  shape: (p) => tail([p[0], Math.abs(p[0]) > 0.5 ? arch(p[2], p[1]) : p[1] - dome(p), p[2]]),
  // the grille with its lamps, the recesses of the tail lamps, the gap for the exhausts
  plugs: [
    { view: 'front', lo: [0, 0.37], hi: [0.52, 0.6], width: 0.24 },
    { view: 'rear', lo: [0.28, 0.4], hi: [0.62, 0.64], width: 0.2 },
    { view: 'rear', lo: [0, 0.17], hi: [0.2, 0.46], width: 0.4 },
  ],
  discard: /^(Tire|Exhaust|wheels|handles)$/,
  widthOf: /^Paint$/,
  widthBelow: 0.6,
  tyres: /^Tire$/,
  shells: [{ of: /^mirrors$/, tone: 'chrome', triangles: 30 }, { of: /^overriders$/, tone: 'chrome', triangles: 24 }],
  bodyTriangles: 365,
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  fill: 0.05,
  tidy: 0.002,
  wheel: { rim: 0.62, spokes: 8, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.252], [0.2, 0.236], [0.42, 0.2], [0.52, 0.135], [0.6, 0.02], [0.645, -0.11], [0.515, -0.365], [0.42, -0.285], [0.22, -0.245], [0, -0.235]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.2, 0.712], [-0.44, 1.072], [-0.7, 1.056], [-0.91, 1.014], [-0.832, 0.712]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.942, 1.006], [-1.03, 0.973], [-1.12, 0.925], [-1.19, 0.87], [-1.225, 0.828], [-1.11, 0.77], [-0.95, 0.722], [-0.868, 0.712]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.29], [0.3, -1.298], [0.475, -1.318], [0.48, -1.35], [0.44, -1.6], [0.4, -1.78], [0.37, -1.815], [0.2, -1.84], [0, -1.845]], rank: 1, tone: 'glass', filled: true },
    // arches, and the sill between them
    { kind: 'trace', view: 'side', snap: 0.01, through: [[1.502, 0.214], [1.494, 0.294], [1.46, 0.414], [1.39, 0.54], [1.29, 0.624], [1.154, 0.656], [1.01, 0.62], [0.91, 0.53], [0.83, 0.39], [0.806, 0.25], [0.79, 0.19]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.01, through: REAR.map(([z, y]): P2 => [z, arch(z, y)]), rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[0.772, 0.196], [0.4, 0.196], [0, 0.196], [-0.4, 0.196], [-0.6, 0.196], [-0.786, 0.196]], rank: 1 },
    // door, its handle, the panel behind the front wheel
    { kind: 'laid', view: 'side', through: [[0.37, 0.69], [0.4, 0.6], [0.41, 0.45], [0.39, 0.196]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.85, 0.7], [-0.862, 0.62], [-0.84, 0.52], [-0.775, 0.39], [-0.68, 0.28], [-0.57, 0.196]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.74, 0.612], [-0.61, 0.612]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: shut([[0.49, 0.26], [0.49, 0.6], [0.505, 0.615], [0.7, 0.615], [0.715, 0.6], [0.72, 0.42], [0.705, 0.26]]), rank: 2 },
    // front bumpers, with the turn lamps under them, and the marker behind the rear wheel
    { kind: 'laid', view: 'side', through: shut([[1.845, 0.506], [1.7, 0.508], [1.58, 0.506], [1.56, 0.478], [1.58, 0.45], [1.7, 0.446], [1.845, 0.446]]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[1.6, 0.446], [1.64, 0.4], [1.75, 0.376], [1.845, 0.374]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: shut([[-1.76, 0.482], [-1.8, 0.502], [-1.91, 0.5], [-1.925, 0.48], [-1.91, 0.462], [-1.8, 0.462]]), rank: 2, tone: 'chrome' },
    // bonnet with its two hooks, lids of the pop-up headlamps
    { kind: 'laid', view: 'top', through: [[0.53, 0.26], [0.5, 0.5], [0.465, 0.9], [0.43, 1.25], [0.405, 1.33], [0.36, 1.37], [0.2, 1.4], [0, 1.41]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.26, 1.36], [0.265, 1.49]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'top', through: shut([[0.335, 1.63], [0.36, 1.56], [0.42, 1.505], [0.49, 1.49], [0.535, 1.52], [0.57, 1.6], [0.58, 1.68], [0.555, 1.73], [0.49, 1.74], [0.4, 1.71], [0.35, 1.675]]), rank: 1 },
    // nose: the lamps stand above the grille, which dips in the middle
    { kind: 'laid', view: 'front', through: shut([[0.31, 0.385], [0.31, 0.56], [0.335, 0.585], [0.42, 0.582], [0.478, 0.555], [0.502, 0.5], [0.495, 0.43], [0.46, 0.392], [0.4, 0.38]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.505], [0.15, 0.52], [0.31, 0.532]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.375], [0.15, 0.378], [0.31, 0.385]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.44], [0.25, 0.452]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0.25, 0.545], [0.25, 0.375]], rank: 1, tone: 'chrome', filled: true },
    // lower edge of nose and tail: against a dark road the surface alone does not show it
    { kind: 'laid', view: 'front', through: [[0, 0.24], [0.52, 0.245], [0.63, 0.27]], rank: 1, filled: true },
    { kind: 'free', through: [[0, 0.208, -1.732], [0.3, 0.208, -1.722], [0.55, 0.21, -1.7]], rank: 1 },
    // mirrors on the wings
    { kind: 'outline', view: 'rear', of: /^mirrors$/, rank: 1, tone: 'chrome', alone: true },
    { kind: 'outline', view: 'side', of: /^mirrors$/, rank: 1, tone: 'chrome', alone: true },
    // tail: hatch, lip, lamps in their frame, overriders
    { kind: 'laid', view: 'top', through: [[0, -1.225], [0.42, -1.235], [0.5, -1.27], [0.535, -1.4], [0.565, -1.7], [0.595, -2.05]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.692], [0.3, 0.682], [0.55, 0.654], [0.64, 0.636]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: shut([[0.335, 0.435], [0.335, 0.6], [0.355, 0.612], [0.58, 0.605], [0.635, 0.58], [0.655, 0.52], [0.638, 0.455], [0.59, 0.422], [0.355, 0.422]]), rank: 1, tone: 'chrome', filled: true },
    ...LAMPS.map((x): LineRule => ({ kind: 'laid', view: 'rear', through: shut(round(x, LAMP_Y, LAMP_R)), rank: 1, tone: 'chrome', filled: true })),
    { kind: 'free', through: [...GUARD.map(([y, z]): V3 => [0.182, y, z]), ...[...GUARD].reverse().map(([y, z]): V3 => [0.258, y, z]), [0.182, GUARD[0][0], GUARD[0][1]]], rank: 1, tone: 'chrome' },
  ],
  lamps: { head: [round(HEAD[0], HEAD[1], HEAD_R)], tail: [round(LAMPS[1], LAMP_Y, LAMP_R * 0.7, 10)], reverse: [round(LAMPS[0], LAMP_Y, LAMP_R * 0.7, 10)] },
};
