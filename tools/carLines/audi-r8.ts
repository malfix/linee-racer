import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the wheel arches: centre along the car, its height, radius; the model's are polygons, a little flat on top */
const FRONT = [1.323, 0.325, 0.366] as const, REAR = [-1.325, 0.338, 0.384] as const;
/** an arch in the side view, from its front foot to its back one */
const arch = ([z, y, r]: typeof FRONT | typeof REAR, n = 18): P2[] => [[z + r, 0.155],
  ...Array.from({ length: n + 1 }, (_, i): P2 => [z + r * Math.cos((i / n) * Math.PI), y + r * Math.sin((i / n) * Math.PI)]), [z - r, 0.155]];

/** the model's body leans by 0.76 degrees on its wheels, one mirror 2.4 cm lower than the other: set upright */
const LEAN = 0.0133;
const upright = ([x, y, z]: V3): V3 => [x - LEAN * (y - 0.6), y + LEAN * x, z];

/** a headlamp from the front, a tail lamp from behind */
const LENS: P2[] = [[0.43, 0.572], [0.53, 0.587], [0.63, 0.601], [0.73, 0.613], [0.826, 0.624], [0.824, 0.506], [0.69, 0.504], [0.56, 0.502]];
const TAIL: P2[] = [[0.366, 0.712], [0.43, 0.78], [0.56, 0.786], [0.7, 0.788], [0.834, 0.786], [0.842, 0.7], [0.7, 0.702], [0.54, 0.706]];

/** the wing, its front and back edge from the middle outwards: flat between the struts, then down and forward */
const WING_FRONT: V3[] = [[0, 0.946, -1.84], [0.3, 0.946, -1.81], [0.56, 0.942, -1.735], [0.785, 0.876, -1.63]];
const WING_BACK: V3[] = [[0, 0.962, -2.004], [0.3, 0.962, -1.982], [0.58, 0.956, -1.915], [0.8, 0.884, -1.765]];

/**
 * Audi R8 Coupé V10 plus of 2015 (Typ 4S), from the model by jasonjliang: the second generation before its facelift,
 * with the fixed wing. The wing is redrawn; the side blades and the shut lines, which the model has only on its
 * texture or not at all, are laid after photographs. The blades are of bare carbon on this version: both halves have the
 * neutral tone, so that they stand out from the paint.
 */
export const AUDI_R8: Recipe = {
  id: 'audi-r8',
  credit: {
    title: 'Audi R8', author: 'jasonjliang',
    source: 'https://sketchfab.com/3d-models/audi-r8-57c798d774004b38a1a08f62f9c76651',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  loose: true,
  // the ground under the car and the beams of its lamps
  strip: [{ of: /^piece (30|5[6-9]|82)$/, lo: [0, -99, -99], hi: [99, 99, 99] }],
  shape: upright,
  // the hollow under the doors, closed: it would show as broken strokes. Walls behind the wheels, whose arches reach past the tool's own
  patch: [
    { as: 'piece 0', corners: [[0.886, 0.15, 0.96], [0.886, 0.15, -0.945], [0.935, 0.275, -0.945], [0.918, 0.24, 0.96]] },
    ...[1.323, -1.325].map((z) => ({ as: 'piece 0', corners: [[0.64, 0.15, z + 0.5], [0.64, 0.15, z - 0.5], [0.64, 0.75, z - 0.5], [0.64, 0.75, z + 0.5]] as V3[] })),
  ],
  // kept: the body, its left mirror, the diffuser, the floor, the rear window and its slats, grilles and lenses that close the openings
  discard: /^(?!piece (0|1|2|12|15|31|33|37|38|39|48|61|62|65|69|79|81)$)/,
  widthOf: /^piece 0$/,
  tyres: /^piece [4-7]$/,
  shells: [{ of: /^piece 12$/, tone: 'body', triangles: 40 }],
  bodyTriangles: 460,
  tidy: 0.005,
  over: 0.01,
  fill: { side: 0.05, front: 0.06, rear: 0.06, top: 0.05 },
  plugs: [
    // grille, side intakes and lenses; the same round the corner
    { view: 'front', lo: [0, 0.22], hi: [0.45, 0.58], width: 0.4 }, { view: 'front', lo: [0.42, 0.24], hi: [0.86, 0.64], width: 0.26 },
    { view: 'side', lo: [1.8, 0.22], hi: [2.2, 0.62], width: 0.26 },
    // tail lamps, the grilles under them, the exhausts, the diffuser
    { view: 'rear', lo: [0.3, 0.48], hi: [0.88, 0.8], width: 0.3 }, { view: 'rear', lo: [0, 0.12], hi: [0.86, 0.42], width: 0.4 },
    { view: 'side', lo: [-2.1, 0.26], hi: [-1.8, 0.74], width: 0.26 },
  ],
  wheel: { rim: 0.74, spokes: 10, grooves: 0, twin: true },
  lines: [
    // glass; behind the side window the upper half of the blade
    { kind: 'laid', view: 'top', through: [[0, 1.36], [0.14, 1.356], [0.28, 1.334], [0.51, 1.254], [0.67, 1.13], [0.734, 1.026], [0.556, 0.514], [0.28, 0.574], [0, 0.59]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.43, 0.874], [0.9, 0.835], [0.733, 0.94], [0.583, 1.03], [0.443, 1.1], [0.303, 1.134], [0.123, 1.14], [-0.017, 1.134], [-0.277, 1.102], [-0.487, 1.076], [-0.43, 0.874]], rank: 1, tone: 'glass', filled: true },
    { kind: 'laid', view: 'side', through: [[-0.487, 1.076], [-0.8, 1.012], [-0.862, 0.975], [-0.84, 0.89], [-0.43, 0.874]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'top', through: [[0, -0.596], [0.46, -0.58], [0.48, -1.25], [0.532, -1.37], [0.532, -1.47], [0.28, -1.555], [0, -1.576]], rank: 1, tone: 'glass', filled: true },
    // arches and sill
    ...[FRONT, REAR].map((a): LineRule => ({ kind: 'trace', view: 'side', snap: 0, through: arch(a), rank: 1, rim: true, exact: true })),
    { kind: 'laid', view: 'side', through: [[0.93, 0.16], [0.45, 0.16], [0, 0.16], [-0.45, 0.16], [-0.91, 0.16]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[0.93, 0.236], [0, 0.25], [-0.86, 0.266]], rank: 2, filled: true },
    // the side blade, in the hollow behind the door, and the crease of the door that runs into it
    { kind: 'laid', view: 'side', through: shut([[-0.381, 0.738], [-0.69, 0.736], [-0.735, 0.71], [-0.735, 0.66], [-0.64, 0.4], [-0.58, 0.338], [-0.247, 0.3]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'side', through: [[-0.357, 0.676], [0.2, 0.708], [0.773, 0.746]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.247, 0.3], [0.8, 0.27]], rank: 2, filled: true },
    // door
    { kind: 'laid', view: 'side', through: [[-0.43, 0.874], [-0.381, 0.738]], rank: 2, filled: true },
    { kind: 'laid', view: 'side', through: [[0.88, 0.835], [0.885, 0.76], [0.85, 0.6], [0.85, 0.36], [0.8, 0.27]], rank: 2, filled: true },
    // the front wing from the lamp to the door, the haunch from the blade to the tail lamp
    { kind: 'laid', view: 'side', through: [[1.79, 0.624], [1.663, 0.716], [1.463, 0.785], [1.263, 0.8], [1.043, 0.78], [0.773, 0.746]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.84, 0.89], [-1.017, 0.85], [-1.277, 0.864], [-1.477, 0.85], [-1.737, 0.795]], rank: 1 },
    // bonnet
    { kind: 'laid', view: 'top', through: [[0.734, 1.026], [0.7, 1.26], [0.6, 1.75], [0.504, 2.1]], rank: 1 },
    // the upper edge of the lens again, as far from the surface as the other lines: the lamp's own is closer, and broke
    { kind: 'laid', view: 'front', through: LENS.slice(0, 5), rank: 1, tone: 'chrome', filled: true },
    // nose: the big frame of the grille, the intakes under the lamps with their two slats, the lip
    { kind: 'laid', view: 'front', through: [[0, 0.564], [0.35, 0.562], [0.43, 0.48], [0.38, 0.258], [0.362, 0.24], [0, 0.238]], rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: shut([[0.565, 0.49], [0.82, 0.49], [0.8, 0.268], [0.515, 0.262]]), rank: 1, filled: true },
    ...[0.655, 0.745].map((x): LineRule => ({ kind: 'laid', view: 'front', through: [[x, 0.49], [x - 0.04, 0.265]], rank: 2, tone: 'trim', filled: true })),
    { kind: 'laid', view: 'front', through: [[0, 0.2], [0.34, 0.203], [0.62, 0.2], [0.88, 0.23]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.155], [0.2, 0.155], [0.4, 0.155], [0.6, 0.156], [0.75, 0.158], [0.885, 0.16]], rank: 1, filled: true },
    // tail: the edge of the lid (1.2 cm clear of it: laid, it wavered over the small faces there and broke in the chase camera),
    // the grilles under the lamps, the exhausts, the diffuser with its fins
    { kind: 'free', through: [[0, 0.88, -1.978], [0.21, 0.871, -1.98], [0.516, 0.87, -1.928], [0.69, 0.855, -1.858], [0.845, 0.808, -1.764]], rank: 1 },
    { kind: 'laid', view: 'rear', through: shut([[0.4, 0.68], [0.836, 0.676], [0.828, 0.512], [0.48, 0.514]]), rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.76, 0.676], [0.735, 0.512]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.514], [0.48, 0.514]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.416], [0.5, 0.41], [0.54, 0.36], [0.64, 0.155], [0, 0.155]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.64, 0.155], [0.77, 0.158], [0.885, 0.16]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: shut([[0.565, 0.36], [0.77, 0.352], [0.812, 0.282], [0.605, 0.276]]), rank: 1, tone: 'chrome', filled: true },
    ...[0.164, 0.37].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, 0.35], [x, 0.16]], rank: 2, tone: 'trim', filled: true })),
  ],
  extra: (c) => {
    c.strip(WING_FRONT, WING_BACK, 1, 'body', false);
    c.line([...WING_FRONT, ...[...WING_BACK].reverse()], 1);
    c.plate([[0.5, 0.94, -1.77], [0.5, 0.955, -1.93], [0.5, 0.84, -1.9], [0.5, 0.84, -1.78]], 2, 'body');
  },
  lamps: { head: [LENS], tail: [TAIL], reverse: null },
};
