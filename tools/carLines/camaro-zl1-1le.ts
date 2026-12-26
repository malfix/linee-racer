import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];
/**
 * the wheel arches of the model, half an ellipse on two short legs: middle (z, y), half width, height. Its tyres are
 * larger than the real ones (0.69 m across against 0.67), and the arches with them: `by` brings them in, a flange behind their edge with it
 */
const ARCHES = [{ z: 1.418, y: 0.375, a: 0.382, b: 0.35, by: 0.945 }, { z: -1.41, y: 0.4, a: 0.386, b: 0.337, by: 0.934 }];
const BODY_SIDE = 0.95, SILL = 0.17;
const ramp = (v: number, a: number, b: number): number => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** the model corrected: sills, flares, arches. Coordinates in the car's frame, the pieces added outside BODY_SIDE left alone */
function tighter([x0, y0, z]: V3): V3 {
  // sills straight and upright from arch to arch, and a flat edge under the nose: the model's slope and curl in, too fine for few triangles
  if (Math.abs(z) < 1.04 && y0 < 0.23) return [Math.abs(x0) > 0.6 ? Math.sign(x0) * 0.93 : x0, y0 < 0.21 ? SILL : y0, z];
  const y = z > 1.8 && y0 < 0.215 && Math.abs(x0) < BODY_SIDE && y0 !== SPLIT.top && y0 !== SPLIT.foot ? 0.185 : y0;
  if (Math.abs(x0) < 0.6 || Math.abs(x0) > BODY_SIDE) return [x0, y, z];
  // the flares end in a step towards the door: as few triangles it is a stray edge over the arch, so the door comes out to meet them
  // behind the rear arch the same step was a stray edge up to the haunch
  const out = 0.033 * ramp(y, 0.85, 0.6) * (z < -1.62 ? 0.5 * ramp(z, -2.2, -1.7) : z < 0 ? ramp(z, -0.6, -0.97) * (z > -1.02 ? 1 : 0) : ramp(z, 0.65, 0.99) * (z < 1.03 ? 1 : 0));
  const x = Math.abs(x0) > 0.85 ? Math.sign(x0) * Math.max(Math.abs(x0), Math.min(0.947, Math.abs(x0) + out)) : x0;
  const w = ARCHES[z > 0 ? 0 : 1], dy = Math.max(0, y - w.y), e = Math.hypot((z - w.z) / w.a, dy / w.b);
  if (e > 1.35 || e < 0.5) return [x, y, z];
  const k = e < 1 ? w.by / e : w.by + ((1 - w.by) * (e - 1)) / 0.35;
  return [x, y - dy + dy * k, w.z + (z - w.z) * k];
}
/** the edge of an arch from its front foot to its rear one */
const arch = (w: (typeof ARCHES)[0]): P2[] => Array.from({ length: 25 }, (_, i) => [w.z + w.by * w.a * Math.cos((i / 24) * Math.PI), w.y + w.by * w.b * Math.sin((i / 24) * Math.PI)]);

/** the rear wing, middle to end: its front edge, its back edge, how deep the lip at the back is */
const LEAD: V3[] = [[0, 1.165, -2.17], [0.3, 1.162, -2.16], [0.5, 1.155, -2.09], [0.712, 1.14, -1.95]];
const TRAIL: V3[] = [[0, 1.213, -2.375], [0.35, 1.211, -2.365], [0.53, 1.206, -2.32], [0.712, 1.196, -2.255]];
const LIP = 0.05, under = ([x, y, z]: V3): V3 => [x, y - LIP, z + 0.006];
/** the plate at the end of the wing, as seen from the side: z, y */
const PLATE: V3[] = ([[-1.88, 1.122], [-1.955, 1.045], [-2.12, 1.045], [-2.262, 1.115], [-2.262, 1.2]] as P2[]).map(([z, y]) => [0.716, y, z]);
/** the wing stands on three legs: one in the middle, one on each side */
const legs = (x: number, z: number): V3[] => [[x, 1.012, z + 0.15], [x, 1.15, z + 0.09], [x, 1.17, z], [x, 1.012, z - 0.01]];
const LEGS = [legs(0.51, -2.27), legs(0.006, -2.34)];

/** the front splitter: its edge from the middle to the corner, and the fin that closes it there */
const EDGE: P2[] = [[0, 2.392], [0.2, 2.372], [0.42, 2.31], [0.6, 2.22], [0.8, 2.115], [0.958, 2.025]];
const SPLIT = { top: 0.19, foot: 0.155, back: 0.25 };
const FIN: V3[] = [[0.962, SPLIT.foot, 2.025], [0.965, 0.215, 1.95], [0.965, 0.25, 1.88], [0.965, 0.25, 1.81], [0.965, SPLIT.foot, 1.81]];
/** the dive plane: from under the side intake to the corner, then up to the arch. TIP, OUTER, TOP are its edge; IN_* are on the bumper */
const TIP: V3 = [0.51, 0.236, 2.236], OUTER: V3 = [0.962, 0.305, 1.955], TOP: V3 = [0.966, 0.515, 1.795], IN_LOW: V3 = [0.825, 0.32, 2.03], IN_HIGH: V3 = [0.951, 0.44, 1.86];
/** the corner of the bumper from the dive plane down to the splitter: without it the lower edge of the body shows there as dashes */
const CORNER: V3[] = [[TIP[0], TIP[1] - 0.004, TIP[2]], [0.945, OUTER[1] - 0.008, OUTER[2]], [0.945, SPLIT.top, OUTER[2]], [TIP[0], SPLIT.top, TIP[2]]];

/** lids over the openings that would leave broken edges in the surface: the mouth (across; depth at its top and at its foot), a side intake, the pipes, the floor */
const MOUTH = [[0, 2.315, 2.3], [0.2, 2.3, 2.285], [0.4, 2.245, 2.25], [0.475, 2.212, 2.235]];
const INTAKE: P2[] = [[0.5, 0.248], [0.53, 0.39], [0.57, 0.434], [0.79, 0.487], [0.812, 0.47], [0.815, 0.28]];
const LIDS: V3[][] = [
  ...MOUTH.slice(1).map(([x, a, b], i): V3[] => [[MOUTH[i][0], 0.545, MOUTH[i][1]], [x, 0.545, a], [x, 0.23, b], [MOUTH[i][0], 0.23, MOUTH[i][2]]]),
  INTAKE.map(([x, y]): V3 => [x, y, 2.47 - 0.55 * x]),
  [[0.36, 0.264, -2.41], [0.68, 0.264, -2.37], [0.68, 0.42, -2.39], [0.36, 0.42, -2.42]],
  [[0, SILL, 2.25], [0.55, SILL, 2.15], [0.58, SILL, -2.1], [0, SILL, -2.2]],
];

/**
 * Chevrolet Camaro ZL1 1LE, from the model by booth4684. The model has the
 * openings of the nose, the lamps and the shut lines painted on: they are laid
 * on the surface where its textures put them. Added from photographs: the dive
 * planes, which the model has not. Wing and splitter are drawn again as
 * flat pieces, so that they keep their edges.
 */
export const CAMARO_ZL1: Recipe = {
  id: 'camaro-zl1-1le',
  credit: {
    title: 'Chevrolet Camaro ZL1-1LE', author: 'booth4684',
    source: 'https://sketchfab.com/3d-models/chevrolet-camaro-zl1-1le-958fedaf07134d0fa13ca52136c4644b',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // the glow of the lamps, which stands out of the body and would be measured with it
  strip: [{ of: /glow_/, lo: [-9, -9, -9], hi: [9, 9, 9] }],
  patch: [
    ...[0, 1, 2].flatMap((i) => [
      { as: 'wing', corners: [LEAD[i], LEAD[i + 1], TRAIL[i + 1], TRAIL[i]] },
      { as: 'wing', corners: [TRAIL[i], TRAIL[i + 1], under(TRAIL[i + 1]), under(TRAIL[i])] },
    ]),
    ...LIDS.map((corners) => ({ as: 'lid', corners })),
    { as: 'plate', corners: PLATE },
    ...LEGS.map((corners) => ({ as: 'plate', corners })),
    ...EDGE.slice(1).flatMap(([x, z], i) => {
      const [x0, z0] = EDGE[i];
      return [
        { as: 'splitter', corners: [[x0, SPLIT.foot, z0], [x, SPLIT.foot, z], [x, SPLIT.top, z], [x0, SPLIT.top, z0]] as V3[] },
        { as: 'splitter', corners: [[x0, SPLIT.top, z0], [x, SPLIT.top, z], [x * 0.93, SPLIT.back, z - 0.11], [x0 * 0.93, SPLIT.back, z0 - 0.11]] as V3[] },
      ];
    }),
    { as: 'splitter', corners: FIN },
    { as: 'dive', corners: [TIP, OUTER, IN_LOW] }, { as: 'dive', corners: [IN_LOW, OUTER, IN_HIGH] }, { as: 'dive', corners: [OUTER, TOP, IN_HIGH] }, { as: 'dive', corners: CORNER },
  ],
  shape: tighter,
  // kept: body, glass, mirrors and the pieces added; the rest is interior, wheels, aerial, the model's own wing and splitter
  discard: /^(?!(Body|Windshields|MirrorL|MirrorR)\w*\/|(lid|wing|plate|splitter|dive)$)/,
  widthOf: /^Body\w*\//,
  tyres: /_tire\w*\//,
  shells: [
    { of: /^Mirror/, tone: 'trim', triangles: 26 }, { of: /^wing$/, tone: 'trim', triangles: 12 }, { of: /^plate$/, tone: 'trim', triangles: 9 },
    { of: /^splitter$/, tone: 'trim', triangles: 24 }, { of: /^dive$/, tone: 'trim', triangles: 5 },
  ],
  bodyTriangles: 262,
  fill: { side: 0.05, front: 0.06, rear: 0.06, top: 0.04 },
  wheel: { rim: 0.74, spokes: 5, grooves: 0, twin: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.8], [0.25, 0.79], [0.45, 0.755], [0.6, 0.71], [0.68, 0.67], [0.7, 0.62], [0.66, 0.43], [0.6, 0.22], [0.56, 0.18], [0.3, 0.215], [0, 0.23]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.533, 0.977], [0.317, 1.083], [0.083, 1.2], [-0.117, 1.255], [-0.383, 1.272], [-0.65, 1.258], [-0.917, 1.207], [-1.05, 1.16], [-1.105, 1.127], [-1.06, 1.098], [-0.88, 1.04], [-0.63, 1.007], [-0.1, 0.998], [0.533, 0.977]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.66, 1.256], [-0.63, 1.007]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.215], [0.43, -1.2], [0.462, -1.24], [0.48, -1.8], [0.44, -1.88], [0, -1.92]], rank: 1, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.004, through: [[1.779, 0.2], ...arch(ARCHES[0]), [1.057, SILL], [-1.05, SILL], ...arch(ARCHES[1]), [-1.77, 0.225]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the deep crease that rises along the door, the haunch over the rear wheel, the edge of the pillar
    { kind: 'laid', view: 'side', through: [[0.96, 0.3], [0.62, 0.43], [-0.2, 0.518], [-0.9, 0.583]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.83, -0.78], [0.845, -1.1], [0.845, -1.4], [0.815, -1.7], [0.77, -2], [0.735, -2.18]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.735, -1.32], [0.66, -1.6], [0.58, -1.85]], rank: 2 },
    // door and its handle
    { kind: 'laid', view: 'side', through: [[0.56, 0.975], [0.645, 0.83], [0.645, 0.5], [0.61, 0.215], [-0.2, 0.225], [-0.45, 0.245], [-0.65, 0.36], [-0.78, 0.53], [-0.85, 0.75], [-0.81, 0.86], [-0.72, 0.945], [-0.63, 1.005]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.53, 0.82], [-0.7, 0.82]], rank: 3 },
    // bonnet: the black insert and the vent in it
    { kind: 'laid', view: 'top', through: [[0, 2.165], [0.1, 2.16], [0.29, 2.1], [0.46, 1.99], [0.6, 1.84], [0.68, 1.68], [0.74, 1.5], [0.757, 1.35], [0.757, 0.79]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.775], [0.25, 1.74], [0.3, 1.68], [0.335, 1.55], [0.37, 0.97]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0, 1.66], [0.22, 1.63], [0.335, 1.55]], rank: 2, tone: 'trim' },
    // nose: the slot between the lamps, the lamps, the mouth with its mesh, the side intakes
    { kind: 'laid', view: 'front', through: [[0, 0.722], [0.43, 0.728]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.627], [0.25, 0.637], [0.43, 0.66]], rank: 1 },
    { kind: 'laid', view: 'front', through: shut<P2>([[0.43, 0.728], [0.6, 0.745], [0.815, 0.757], [0.8, 0.71], [0.76, 0.66], [0.7, 0.632], [0.57, 0.612], [0.5, 0.635], [0.43, 0.66]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.543], [0.4, 0.543], [0.46, 0.53], [0.485, 0.48], [0.475, 0.41], [0.44, 0.3], [0.42, 0.25], [0, 0.25]], rank: 1 },
    ...[0.46, 0.373, 0.286].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.065, y], [0.1, y + 0.044], [0.275, y + 0.044], [0.31, y], [0.42 + (y - 0.26) * 0.28, y]], rank: 2, tone: 'trim' })),
    // the foot of a side intake is the edge of the dive plane
    { kind: 'laid', view: 'front', through: INTAKE, rank: 1 },
    // splitter and dive plane
    { kind: 'free', through: [...EDGE.map(([x, z]): V3 => [x, SPLIT.top + 0.003, z + 0.003]), ...FIN.slice(1), FIN[0], ...EDGE.slice(0, -1).reverse().map(([x, z]): V3 => [x, SPLIT.foot, z + 0.003])], rank: 1, tone: 'trim' },
    { kind: 'free', through: shut([TIP, OUTER, TOP, IN_HIGH, IN_LOW]), rank: 1, tone: 'trim' },
    // wing: the blade with its lip, the end plate, the legs
    { kind: 'free', through: [...LEAD, ...[...TRAIL].reverse()].map(([x, y, z]): V3 => [x, y + 0.003, z]), rank: 1, tone: 'trim' },
    { kind: 'free', through: TRAIL.map(under).map(([x, y, z]): V3 => [x, y, z - 0.004]), rank: 1, tone: 'trim' },
    { kind: 'free', through: shut(PLATE.map(([x, y, z]): V3 => [x + 0.003, y, z])), rank: 1, tone: 'trim' },
    { kind: 'free', through: [LEGS[0][3], LEGS[0][0], LEGS[0][1]], rank: 1, tone: 'trim' }, { kind: 'free', through: [LEGS[0][3], LEGS[0][2]], rank: 1, tone: 'trim' },
    { kind: 'free', through: [LEGS[1][3], LEGS[1][2]].map(([, y, z]): V3 => [0, y, z]), mirror: false, rank: 1, tone: 'trim' },
    // tail: edge of the boot, lamps, third lamp, lower edge of the boot and the joint of the bumper
    { kind: 'laid', view: 'rear', through: [[0, 1.004], [0.4, 1.004], [0.74, 1.004]], rank: 1 },
    { kind: 'laid', view: 'rear', through: shut<P2>([[0.355, 0.93], [0.41, 0.958], [0.55, 0.972], [0.74, 0.972], [0.785, 0.93], [0.775, 0.852], [0.4, 0.852], [0.36, 0.87]]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.985], [0.16, 0.985], [0.16, 0.965], [0, 0.965]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0, 0.846], [0.4, 0.846]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-2.2, 0.843], [-2.12, 0.84], [-1.95, 0.735], [-1.8, 0.668], [-1.6, 0.655]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.722], [0.37, 0.722], [0.42, 0.515], [0, 0.515]], rank: 2 },
    // the black lower part, and the four pipes
    { kind: 'laid', view: 'rear', through: [[0, 0.503], [0.5, 0.5], [0.72, 0.492], [0.765, 0.46], [0.785, 0.385], [0.83, 0.335]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.25, 0.4], [-2.16, 0.35], [-1.95, 0.305], [-1.757, 0.28]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.262], [0.4, 0.262]], rank: 2, tone: 'trim' },
    ...[0.465, 0.582].map((x): LineRule => ({ kind: 'free', through: shut(round(x, 0.322, 0.046, 12)).map(([h, y]): V3 => [h, y, -2.447]), rank: 1, tone: 'chrome' })),
  ],
  lamps: {
    head: [[[0.5, 0.722], [0.66, 0.735], [0.74, 0.735], [0.71, 0.67], [0.62, 0.65], [0.52, 0.655]]],
    tail: [[[0.4, 0.875], [0.4, 0.915], [0.475, 0.92], [0.55, 0.925], [0.55, 0.875], [0.475, 0.875]], [[0.585, 0.875], [0.585, 0.927], [0.67, 0.927], [0.745, 0.927], [0.745, 0.875], [0.67, 0.875]]],
    reverse: [[[0.45, 0.935], [0.56, 0.945], [0.56, 0.957], [0.45, 0.95]]],
  },
};
