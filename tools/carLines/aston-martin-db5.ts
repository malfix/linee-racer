import type { HandMade } from './build';
import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const round = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the three round lamps of each side of the tail, one over the other: distance from the middle, heights (indicator, brake, reverse), radius */
const LAMP_X = 0.64, LAMP_Y = [0.77, 0.667, 0.57], LAMP_R = 0.036;

/**
 * The bumpers, blades with a bulge towards each end and an upright overrider: from a mesh they come out ragged,
 * so they are made by hand on the model's own measurements. Each station: x, z, upper and lower edge.
 */
const FRONT = [[0, 1.98, 0.454, 0.378], [0.4, 1.972, 0.454, 0.378], [0.5, 1.96, 0.46, 0.372], [0.6, 1.982, 0.482, 0.354], [0.68, 1.968, 0.482, 0.352], [0.75, 1.91, 0.47, 0.37], [0.795, 1.755, 0.434, 0.422]];
const REAR = [[0, -2.52, 0.454, 0.378], [0.4, -2.515, 0.454, 0.378], [0.5, -2.53, 0.46, 0.372], [0.6, -2.564, 0.482, 0.352], [0.7, -2.548, 0.482, 0.352], [0.765, -2.46, 0.474, 0.36], [0.785, -2.25, 0.458, 0.378], [0.797, -1.93, 0.436, 0.422]];
const OVERRIDER: P2[] = [[0, 0.56], [0.018, 0.5], [0.036, 0.43], [0.032, 0.37], [0.018, 0.338], [-0.018, 0.338], [-0.032, 0.37], [-0.036, 0.43], [-0.018, 0.5]];
function bumpers(c: HandMade): void {
  for (const [blade, z] of [[FRONT, 2], [REAR, -2.575]] as [number[][], number][]) {
    c.strip(blade.map(([x, at, y]): V3 => [x, y, at]), blade.map(([x, at, , y]): V3 => [x, y, at]), 1, 'chrome', false);
    c.line([...blade.map(([x, at, y]): V3 => [x, y, at]), ...[...blade].reverse().map(([x, at, , y]): V3 => [x, y, at])], 1, 'chrome');
    c.plate(OVERRIDER.map(([x, y]) => [0.424 + x, y, z]), 1, 'chrome');
  }
}

/** Aston Martin DB5, from the model by OddPhish3D */
export const DB5: Recipe = {
  id: 'aston-martin-db5',
  credit: {
    title: 'Aston Martin DB5 (007)', author: 'OddPhish3D',
    source: 'https://sketchfab.com/3d-models/aston-martin-db5-007-ddaf22acac9a43e7831166609af26058',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // left out with the wheels: the floor (Plane), and the mirrors on the wings, which most of the cars in the photographs have not
  discard: /^(FrontTyre|RearTyre|FrontRim|RearRim|FrontWheel|FrontHub|RearHub|TrunkHandle|Plane|WingMirror|DoorHandle|FrontBumper|RearBumper)/,
  widthOf: /^FrontFender\.003/,
  tyres: /^(Front|Rear)Tyre/,
  shells: [],
  bodyTriangles: 390,
  // the rear arch is lower than the top of the real tyre: raised by 3 cm, less and less towards its feet;
  // the panel under the tail ends in small steps, which left a notch in the middle: one straight edge
  shape: ([x, y, z]) => {
    if (z < -2.1 && y < 0.3) return [x, 0.267, z];
    const near = 1 - Math.abs(z + 1.2445) / 0.56;
    return [x, near > 0 && y > 0.35 && y < 0.8 ? y + 0.034 * Math.sin(Math.min(1, near * 1.6) * Math.PI / 2) * Math.min(1, (y - 0.35) / 0.25, (0.8 - y) / 0.12) : y, z];
  },
  // walls behind the wheels: these arches run well behind the tyres, and the surface would be open from side to side there
  patch: [{ as: 'well', corners: [[0.54, 0.2, 0.64], [0.54, 0.2, 1.68], [0.54, 0.74, 1.68], [0.54, 0.74, 0.64]] }, { as: 'well', corners: [[0.54, 0.2, -1.8], [0.54, 0.2, -0.8], [0.54, 0.7, -0.8], [0.54, 0.7, -1.8]] }],
  plugs: [{ view: 'front', lo: [0, 0.46], hi: [0.52, 0.74], width: 0.3 }],
  fill: { side: 0.05, front: 0.04, rear: 0.05, top: 0.05 },
  wheel: { rim: 0.6, spokes: 20, grooves: 0, wire: true },
  tidy: 0.004,
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^Windshield/, rank: 1, tone: 'glass', tol: 0.008 },
    { kind: 'laid', view: 'side', through: shut([[0.036, 0.888], [-0.034, 1.04], [-0.114, 1.156], [-0.214, 1.208], [-0.374, 1.224], [-0.614, 1.212], [-0.854, 1.184], [-0.778, 0.892]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.9, 1.186], [-1.114, 1.138], [-1.334, 1.056], [-1.474, 0.976], [-1.55, 0.918], [-1.524, 0.906], [-0.824, 0.892]]), rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'top', of: /^RearWindow\./, rank: 1, tone: 'glass', tol: 0.008 },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.652, 0.246], [1.63, 0.39], [1.61, 0.49], [1.546, 0.59], [1.446, 0.68], [1.326, 0.72], [1.186, 0.726], [1.066, 0.71], [0.966, 0.64], [0.886, 0.53], [0.81, 0.39], [0.746, 0.27], [0.696, 0.18], [0.658, 0.156], [0.186, 0.154], [-0.254, 0.158], [-0.614, 0.18], [-0.804, 0.204], [-0.828, 0.23], [-0.842, 0.37], [-0.874, 0.5], [-0.934, 0.61], [-1.034, 0.68], [-1.134, 0.707], [-1.234, 0.712], [-1.354, 0.698], [-1.494, 0.638], [-1.554, 0.604], [-1.634, 0.49], [-1.69, 0.37], [-1.734, 0.26], [-1.76, 0.232]], rank: 1, rim: true, round: true, tol: 0.003 },
    { kind: 'laid', view: 'side', through: [[-1.76, 0.232], [-2.1, 0.248], [-2.42, 0.25]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.652, 0.246], [1.76, 0.256], [1.886, 0.284]], rank: 1 },
    // the vent behind the front wheel and the bright strip across it
    { kind: 'laid', view: 'side', through: [[0.47, 0.72], [0.49, 0.738], [0.78, 0.738], [0.804, 0.715], [0.804, 0.665], [0.78, 0.644], [0.5, 0.642], [0.47, 0.665], [0.47, 0.72]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[0.424, 0.692], [0.832, 0.692]], rank: 1, tone: 'chrome', filled: true },
    // door and its handle
    { kind: 'trace', view: 'side', through: [[0.25, 0.888], [0.316, 0.846], [0.346, 0.75], [0.356, 0.53], [0.354, 0.316], [-0.514, 0.318], [-0.694, 0.326], [-0.73, 0.338], [-0.784, 0.46], [-0.874, 0.68], [-0.886, 0.77], [-0.882, 0.846], [-0.864, 0.886]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.81, 0.784], [-0.64, 0.778]], rank: 2, tone: 'chrome' },
    // bonnet: its edge, the scoop, the swelling behind it
    { kind: 'trace', view: 'top', through: [[0, 1.796], [0.25, 1.77], [0.33, 1.72], [0.386, 1.64], [0.45, 1.4], [0.53, 1.02], [0.566, 0.76], [0.562, 0.58], [0.51, 0.52], [0.41, 0.51], [0, 0.526]], rank: 2 },
    { kind: 'laid', view: 'front', through: [[0, 0.87], [0.12, 0.866], [0.2, 0.852], [0.256, 0.832], [0.16, 0.84], [0, 0.846]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.254, 1.63], [0.22, 1.2], [0.176, 0.63]], rank: 2 },
    // grille
    { kind: 'outline', view: 'front', of: /^(GrillTrim|Grill)\./, rank: 1, tone: 'chrome' },
    ...([[0.655, 0.29], [0.6, 0.41], [0.545, 0.46]] as P2[]).map(([y, x]): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [x / 2, y], [x, y]], rank: 2, tone: 'trim', filled: true })),
    // headlamps behind their glass, and the small round lamp under each (from photographs: the model has none)
    // the rim of the glass is a plane that leans back with the wing, just clear of it: laid on the surface it goes under its folds
    { kind: 'free', through: shut(round(0, 0, 1, 16)).map(([x, y]) => [0.664 + 0.102 * x, 0.697 + 0.117 * y, 1.812 - 0.022 * x - 0.074 * y]), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: shut(round(0.655, 0.53, 0.028, 8)), rank: 2, tone: 'chrome' },
    // tail: upper edge, lid of the boot, plate, handle, lamps in their upright frame
    // (the edge is not laid on the surface: its few faces would make it wavy)
    { kind: 'free', through: [[0, 0.862, -2.332], [0.3, 0.861, -2.332], [0.574, 0.854, -2.332]], rank: 1 },
    { kind: 'trace', view: 'rear', through: [[0.574, 0.85], [0.578, 0.56], [0.55, 0.542], [0, 0.542]], rank: 1 },
    { kind: 'trace', view: 'top', through: [[0.576, -2.46], [0.576, -1.9], [0.54, -1.85], [0, -1.876]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.7], [0.25, 0.7], [0.25, 0.59], [0, 0.59]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0, 0.755], [0.07, 0.75], [0.11, 0.735]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: shut([[0.592, 0.78], [0.605, 0.815], [0.64, 0.828], [0.674, 0.815], [0.688, 0.78], [0.686, 0.56], [0.67, 0.522], [0.64, 0.51], [0.608, 0.522], [0.594, 0.56]]), rank: 1, tone: 'chrome', filled: true },
    // the lowest lamp lights up in reverse only: its rim is always there
    { kind: 'laid', view: 'rear', through: shut(round(LAMP_X, LAMP_Y[2], LAMP_R, 8)), rank: 2, tone: 'chrome', filled: true },
  ],
  extra: bumpers,
  lamps: { head: [round(0.664, 0.7, 0.078, 14)], tail: LAMP_Y.slice(0, 2).map((y) => round(LAMP_X, y, LAMP_R, 10)), reverse: [round(LAMP_X, LAMP_Y[2], LAMP_R, 10)] },
};
