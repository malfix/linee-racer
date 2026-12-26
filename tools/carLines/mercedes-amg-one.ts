import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
type Tone = LineRule['tone'];
type Rank = LineRule['rank'];

const round = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/**
 * The model's raised wing reaches 9 cm behind its bumper and the tool took it for part of the length: the overhangs are
 * drawn out again until nose and diffuser are the published 4.756 m apart.
 */
const AXLE = 1.36;
const real = ([x, y, z]: V3): V3 => [x, y, Math.abs(z) < AXLE ? z : Math.sign(z) * (AXLE + (Math.abs(z) - AXLE) * (z > 0 ? 1.049 : 1.054))];

/*
 * What stands clear of the body is made of a few flat pieces instead of the many thin layers of the model, at the places
 * they have there: the four views would melt them into the body.
 */
interface Station { z: number; half: P2[] }
/** the intake on the roof, from its mouth to where it is only the fin: half sections, from the top round to the foot, which is inside the deck */
const SCOOP: Station[] = [
  { z: -0.068, half: [[0, 1.259], [0.08, 1.25], [0.112, 1.212], [0.1, 1.165], [0.068, 1.125]] },
  { z: -0.32, half: [[0, 1.243], [0.075, 1.232], [0.108, 1.196], [0.092, 1.15], [0.06, 1.1]] },
  { z: -0.64, half: [[0, 1.2], [0.052, 1.19], [0.075, 1.155], [0.06, 1.1], [0.045, 0.96]] },
  { z: -1.0, half: [[0, 1.124], [0.003, 1.12], [0.004, 1.1], [0.004, 0.98], [0.004, 0.82]] },
];
/** the fin seen from the side: along its top, the point of its tail, and down to the deck */
const FIN: P2[] = [[-1.0, 1.126], [-1.4, 1.104], [-1.8, 1.088], [-2.0, 1.076], [-2.04, 1.064], [-2.0, 1.04], [-1.9, 0.985], [-1.86, 0.93], [-1.866, 0.86], [-1.9, 0.77]];
/** the lower stage of the wing: half span, height of the leading and trailing edge, where they are along the car */
const WING: { x: number; lead: P2; trail: P2 }[] = [
  { x: 0, lead: [0.928, -2.03], trail: [0.95, -2.245] }, { x: 0.56, lead: [0.926, -2.02], trail: [0.946, -2.235] },
  { x: 0.76, lead: [0.9, -1.985], trail: [0.918, -2.18] }, { x: 0.9, lead: [0.858, -1.95], trail: [0.868, -2.08] },
];
/** the upper stage, over the trailing edge of the lower one */
const FLAP = { x: 0.53, low: [0.945, -2.225] as P2, high: [1.03, -2.32] as P2 };
/** the mirror: its glass at the back, its smaller front end */
const GLASS: V3[] = [[0.815, 0.858, 0.625], [0.92, 0.842, 0.605], [0.952, 0.865, 0.6], [0.945, 0.9, 0.602], [0.91, 0.915, 0.61], [0.825, 0.908, 0.63]];
const NOSE: V3[] = [[0.82, 0.862, 0.75], [0.89, 0.858, 0.74], [0.91, 0.872, 0.735], [0.905, 0.885, 0.735], [0.885, 0.896, 0.74], [0.825, 0.892, 0.75]];

/** the glass over the headlamp, from the front */
const LAMP: P2[] = shut([[0.4475, 0.614], [0.65, 0.655], [0.8625, 0.697], [0.8875, 0.682], [0.835, 0.607], [0.78, 0.573], [0.56, 0.559]]);

/** the slim rear light, many points so that it stays on the round tail */
const LIGHT: P2[] = [[0.36, 0.7], [0.44, 0.7], [0.52, 0.699], [0.58, 0.697], [0.64, 0.695], [0.7, 0.69], [0.75, 0.684], [0.8, 0.676]];
const LIGHTS: P2[] = [...LIGHT, ...[...LIGHT].reverse().map(([x, y]): P2 => [x, y - 0.022])];

interface Piece { as: string; corners: V3[] }
const piece = (as: string, ...corners: V3[]): Piece => ({ as, corners });
const strip = (as: string, a: V3[], b: V3[]): Piece[] => a.slice(1).map((p, i) => piece(as, a[i], p, b[i + 1], b[i]));
const section = (s: Station): V3[] => s.half.map(([x, y]) => [x, y, s.z]);
const PIECES: Piece[] = [
  ...SCOOP.slice(1).flatMap((s, i) => strip('scoop', section(SCOOP[i]), section(s))),
  piece('scoop', ...section(SCOOP[0]), [0, 1.125, SCOOP[0].z]),
  // the foot of the fin is inside the deck
  ...FIN.slice(1).map(([z, y], i) => piece('fin', [0.006, FIN[i][1], FIN[i][0]], [0.006, y, z], [0.006, 0.84, -1.3])),
  // and it starts inside the intake, so that no gap is left where the two meet
  piece('fin', [0.006, 1.1, -0.7], [0.006, 1.12, -1.0], [0.006, 0.84, -1.3], [0.006, 0.84, -0.7]),
  ...strip('wing', WING.map((w): V3 => [w.x, ...w.lead]), WING.map((w): V3 => [w.x, ...w.trail])),
  piece('wing', [0, ...FLAP.low], [FLAP.x, ...FLAP.low], [FLAP.x, ...FLAP.high], [0, ...FLAP.high]),
  ...GLASS.map((g, i) => { const j = (i + 1) % GLASS.length; return piece('mirror', GLASS[j], NOSE[j], NOSE[i], g); }),
  piece('mirror', ...[...GLASS].reverse()), piece('mirror', ...NOSE),
];

const free = (through: V3[], rank: Rank, tone: Tone = 'body', mirror = true): LineRule => ({ kind: 'free', through: through.map(real), rank, tone, mirror });
const front = (through: P2[], rank: Rank, tone: Tone = 'body'): LineRule => ({ kind: 'laid', view: 'front', through, rank, tone, filled: true });
const rear = (through: P2[], rank: Rank, tone: Tone = 'body'): LineRule => ({ kind: 'laid', view: 'rear', through, rank, tone, filled: true });
const top = (through: P2[], rank: Rank, tone: Tone = 'body'): LineRule => ({ kind: 'laid', view: 'top', through, rank, tone, filled: true });
const side = (through: P2[], rank: Rank, tone: Tone = 'body'): LineRule => ({ kind: 'laid', view: 'side', through, rank, tone, filled: true });

/** Mercedes-AMG One with its wing raised (the track setting), from the model by 3dblender_1 */
export const AMG_ONE: Recipe = {
  id: 'mercedes-amg-one',
  credit: {
    title: 'Mercedes Amg One', author: '3dblender_1',
    source: 'https://sketchfab.com/3d-models/mercedes-amg-one-77b02e5a555d4819b490f67eeb348d22',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  patch: PIECES,
  shape: real,
  // left out: wheels, brakes, seats, dashboard; and the intake with the fin, the wing, its struts and the mirrors, remade above
  discard: /^(Circle\.(003_2|005_4|010_9|012_11|015_14|019_18|020_19)|Cube\.(001_21|002_22|004_24|006_25|007_26|008_27|009_28|010_29)|Cylinder_30|disk.*)\//,
  widthOf: /\/Material\.001$/,
  heightOf: /^Circle\.003_2\//,
  tyres: /\/tyre$/,
  shells: [{ of: /^scoop$/, tone: 'body', triangles: 60 }, { of: /^fin$/, tone: 'body', triangles: 20 }, { of: /^wing$/, tone: 'body', triangles: 16 }, { of: /^mirror$/, tone: 'body', triangles: 24 }],
  bodyTriangles: 285,
  // wide enough to close the mouth and the cavern of the diffuser: their edges are lines
  fill: { side: 0.05, front: 0.3, rear: 0.4, top: 0.06 },
  wheel: { rim: 0.72, spokes: 10, grooves: 0 },
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^Circle_40\/glass$/, rank: 1, tone: 'glass' },
    side(shut([[-0.85, 0.828], [-0.776, 0.862], [-0.33, 0.996], [-0.1, 1.03], [0.094, 1.046], [0.244, 1.046], [0.404, 1.002], [0.53, 0.93], [0.67, 0.82], [0.344, 0.768], [0, 0.75], [-0.316, 0.746], [-0.6, 0.776]]), 1, 'glass'),
    side([[-0.392, 0.976], [-0.41, 0.756]], 1, 'glass'),
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.71, 0.1], [1.71, 0.3], [1.7, 0.47], [1.62, 0.62], [1.5, 0.7], [1.36, 0.722], [1.23, 0.695], [1.1, 0.61], [1.015, 0.49], [0.985, 0.34], [1.04, 0.09], [-0.984, 0.09], [-0.962, 0.31], [-0.98, 0.45], [-1.05, 0.59], [-1.18, 0.7], [-1.36, 0.732], [-1.52, 0.704], [-1.64, 0.61], [-1.71, 0.48], [-1.734, 0.31], [-1.734, 0.09]], rank: 1, rim: true, round: true, clear: 0.03, tol: 0.003 },
    // the black side: the air outlet behind the front wheel and the flick before the rear one
    side([[1.01, 0.506], [0.91, 0.5], [0.72, 0.31], [0.555, 0.1]], 1),
    side([[0.7, 0.298], [0, 0.298], [-0.5, 0.29], [-0.85, 0.284], [-0.95, 0.284]], 1),
    side([[-0.85, 0.284], [-0.74, 0.19], [-0.58, 0.1]], 2),
    // door
    side([[0.88, 0.76], [0.95, 0.72], [1.04, 0.61]], 2),
    side([[-0.33, 0.75], [-0.302, 0.71], [-0.23, 0.48], [-0.155, 0.3]], 2),
    // the corner of the rear bumper
    side([[-1.71, 0.526], [-1.85, 0.526], [-1.95, 0.35], [-2.05, 0.18]], 2),
    // bonnet: the black tongue with the outlet of the radiators, the louvres over the wheels
    top([[0, 1.87], [0.17, 1.815], [0.285, 1.77], [0.395, 1.635], [0.505, 1.445], [0.565, 1.23], [0.625, 0.94]], 1),
    top([[0, 1.702], [0.2, 1.675], [0.35, 1.595], [0.49, 1.445]], 1),
    top(shut([[0.618, 1.525], [0.76, 1.505], [0.905, 1.445], [0.92, 1.35], [0.92, 1.24], [0.88, 1.118], [0.655, 1.148], [0.64, 1.27], [0.63, 1.39]]), 1),
    top([[0.628, 1.39], [0.77, 1.38], [0.92, 1.35]], 1),
    top([[0.64, 1.27], [0.78, 1.265], [0.92, 1.245]], 1),
    // nose: the wide mouth between its two framed intakes, the grille of the chin, the splitter
    front([[0, 0.418], [0.345, 0.418]], 1),
    // the framed intakes go round the corner with the body: the filled surface is a flat lid there, 12 cm in front of it
    free(shut([[0.345, 0.418, 2.262], [0.6, 0.422, 2.153], [0.8, 0.418, 2.062], [0.86, 0.36, 2.02], [0.89, 0.26, 1.993], [0.893, 0.17, 1.97], [0.75, 0.17, 2.09], [0.62, 0.172, 2.16], [0.485, 0.29, 2.203]]), 1),
    free([[0.5, 0.33, 2.188], [0.7, 0.335, 2.094], [0.868, 0.335, 2.015]], 2, 'trim'),
    free([[0.54, 0.25, 2.174], [0.7, 0.25, 2.083], [0.889, 0.25, 1.991]], 2, 'trim'),
    free([[0, 0.235, 2.308], [0.33, 0.232, 2.289], [0.43, 0.205, 2.252], [0.56, 0.135, 2.204], [0.75, 0.125, 2.084], [0.85, 0.125, 2.012], [0.9, 0.125, 1.94]], 1),
    front([[0, 0.155], [0.32, 0.155], [0.42, 0.142], [0.5, 0.115]], 2),
    { kind: 'laid', view: 'front', through: LAMP, rank: 1, tone: 'chrome' },
    // roof and deck: the black panel the fin divides, its louvres
    top([[0.115, -0.1], [0.245, -0.1], [0.33, -0.43], [0.435, -0.93], [0.465, -1.21], [0.47, -1.54], [0.43, -1.885], [0, -1.892]], 1),
    top(shut([[0.08, -1.31], [0.36, -1.31], [0.39, -1.41], [0.385, -1.78], [0.09, -1.81]]), 2),
    ...[-1.41, -1.54, -1.665].map((z) => top([[0.08, z], [0.387, z + 0.012]], 2, 'trim')),
    // the intake, the fin and the wing on its struts
    free([[0, 1.262, -0.064], [0.08, 1.253, -0.064], [0.115, 1.213, -0.064], [0.102, 1.164, -0.064], [0.07, 1.128, -0.064]], 1),
    free([[0, 1.215, -0.062], [0.066, 1.21, -0.062], [0.062, 1.15, -0.062], [0, 1.146, -0.062]], 2),
    free(SCOOP.slice(0, 3).map((s): V3 => [s.half[2][0] + 0.006, s.half[2][1], s.z]), 1),
    free([...SCOOP.slice(0, 3).map((s): V3 => [0, s.half[0][1] + 0.004, s.z]), ...FIN.map(([z, y]): V3 => [0, y + 0.007, z])], 1, 'body', false),
    free(WING.map((w): V3 => [w.x, w.lead[0] + 0.003, w.lead[1]]), 1),
    free([...WING.map((w): V3 => [w.x, w.trail[0] + 0.003, w.trail[1]]), [0.9, 0.861, -1.95]], 1),
    free([[0, FLAP.high[0] + 0.005, FLAP.high[1]], [FLAP.x, FLAP.high[0] + 0.005, FLAP.high[1]], [FLAP.x, FLAP.low[0] + 0.01, FLAP.low[1] - 0.004]], 1),
    free([[0.225, 0.925, -2.12], [0.225, 0.775, -2.0]], 1, 'trim'),
    // mirrors
    free(shut(GLASS).map(([x, y, z]): V3 => [x, y, z - 0.004]), 1),
    free([[0.83, 0.86, 0.69], [0.74, 0.79, 0.7]], 1),
    // tail: its edge, the black panel, the trapezoid over the diffuser, the exhaust with the two small pipes
    // (they go round the corners with the body, where the filled surface is a flat lid up to 28 cm behind it)
    free([[0, 0.776, -2.136], [0.4, 0.768, -2.13], [0.64, 0.752, -2.125], [0.74, 0.742, -2.105], [0.81, 0.733, -2.03], [0.89, 0.715, -1.88]], 1),
    free([[0, 0.732, -2.222], [0.5, 0.722, -2.22], [0.65, 0.714, -2.214], [0.75, 0.705, -2.11], [0.83, 0.683, -2.012], [0.873, 0.65, -1.955], [0.9, 0.57, -1.962], [0.92, 0.48, -1.955], [0.918, 0.4, -1.945], [0.875, 0.31, -2.025], [0.8, 0.3, -2.082], [0.72, 0.292, -2.115], [0.63, 0.3, -2.14]], 1),
    free([[0, 0.66, -2.239], [0.235, 0.66, -2.232], [0.33, 0.6, -2.233], [0.45, 0.47, -2.226], [0.52, 0.43, -2.2], [0.61, 0.305, -2.17], [0.7, 0.18, -2.162], [0.8, 0.183, -2.076], [0.9, 0.185, -2.038]], 1),
    rear([[0.1, 0.45], [0.42, 0.45], [0.49, 0.4], [0.66, 0.13]], 1),
    rear([[0.1, 0.45], [0.085, 0.26], [0.08, 0.13], [0.66, 0.13]], 2),
    ...[0.18, 0.3, 0.42].map((x) => rear([[x, 0.31], [x, 0.17]], 2, 'trim')),
    rear([[0.088, 0.31], [0.565, 0.31]], 2),
    free([[0, 0.414], [0.031, 0.406], [0.054, 0.383], [0.062, 0.352], [0.054, 0.321], [0.031, 0.298], [0, 0.29]].map(([x, y]): V3 => [x, y, -2.325]), 1, 'chrome'),
    free(shut(round(0.034, 0.268, 0.015, 6)).map(([x, y]): V3 => [x, y, -2.325]), 1, 'chrome'),
  ],
  lamps: { head: [[[0.51, 0.612], [0.84, 0.676], [0.8, 0.615], [0.755, 0.585], [0.57, 0.575]]], tail: [LIGHTS], reverse: null },
};
