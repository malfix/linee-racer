import type { Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];

/** the band of the tail: a low strip under the wing, and at each end a lamp that rises beside it (half, from the rear) */
const STRIP = 0.764, FOOT = 0.648, INNER = 0.622;
const CORNER: P2[] = [[INNER, 0.832], [0.695, 0.832], [0.745, 0.764], [0.782, FOOT]];

/** the slot of the intake behind the door (side view) */
const SLOT: P2[] = [[-0.772, 0.642], [-0.722, 0.64], [-0.698, 0.53], [-0.668, 0.44], [-0.638, 0.388], [-0.694, 0.386], [-0.752, 0.52]];

/** the front edge of the wing, a hoop that starts from the wings of the car */
const WING: V3[] = [[0, 0.89, -1.9], [0.25, 0.888, -1.895], [0.43, 0.88, -1.87], [0.55, 0.868, -1.81], [0.615, 0.856, -1.72], [0.635, 0.846, -1.58]];

const oval = (x: number, y: number, z: number, a: number, b: number): V3[] =>
  Array.from({ length: 11 }, (_, i) => [x + a * Math.cos((i / 10) * 2 * Math.PI), y + b * Math.sin((i / 10) * 2 * Math.PI), z]);

/**
 * Honda NSX, from the model by gaelgiraudo10. The model is simple and its
 * proportions are right to 1%; what it leaves out (the seams of the bumpers,
 * the wing between the lamps, the band of the tail in one piece) is drawn from
 * photographs of cars of 1990 and 1991.
 */
export const NSX: Recipe = {
  id: 'honda-nsx',
  credit: {
    title: '1990 Honda NSX', author: 'gaelgiraudo10',
    source: 'https://sketchfab.com/3d-models/1990-honda-nsx-b9c541ef47004870868bb3a2f767b85d',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // left out: wheels, interior, engine, the lamps under the lids, the badge
  discard: /^(R?Tire|Plane\.0(0[13-9]|1[0-5]|25)|Steering|Seat|Engine|BaseBody\/|Circle|Detail|Exhaust|Signal)/,
  patch: [
    // the bumper whole where the number plate and the underside are open
    { as: 'bumper', corners: [[0, 0.41, -2.2], [0.46, 0.41, -2.18], [0.46, 0.265, -2.09], [0, 0.265, -2.11]] },
    // the wing flat up to its front edge: in the model it dips in the middle, and a second edge shows there
    ...WING.slice(1, 5).map((q, i) => ({ as: 'wing', corners: [WING[i], q, [q[0], q[1], -2.07], [WING[i][0], WING[i][1], -2.07]].map(([x, y, z]) => [x, y - 0.006, z] as V3) })),
  ],
  widthOf: /^BaseBody\.00[12]/,
  heightOf: /^Roof/,
  tyres: /^R?Tire(\.001)?\//,
  shells: [{ of: /^Cube\.00/, tone: 'body', triangles: 40 }],
  bodyTriangles: 405,
  // wide enough to close the intakes, the mouth and what is cut into the tail: their edges are lines
  fill: { side: 0.06, rear: 0.09, front: 0.09, top: 0.04 },
  wheel: { rim: 0.65, spokes: 5, grooves: 0, star: true },
  lines: [
    // the black canopy: glass, and the line that parts it from the paint
    { kind: 'outline', view: 'front', of: /^Windshield\//, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'side', of: /^Plane\.0(02|22)\//, rank: 1, tone: 'glass' },
    { kind: 'outline', view: 'top', of: /^Plane\.028\//, rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.78, 0.745], [0.3, 0.768], [-0.2, 0.788], [-0.558, 0.806], [-0.74, 0.822]], rank: 1, tone: 'glass' },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.616, 0.2], [1.6, 0.35], [1.53, 0.52], [1.4, 0.615], [1.268, 0.638], [1.136, 0.614], [1.02, 0.54], [0.946, 0.43], [0.922, 0.2], [0.92, 0.156], [-0.874, 0.156], [-0.888, 0.32], [-0.92, 0.435], [-1.0, 0.552], [-1.12, 0.634], [-1.268, 0.662], [-1.412, 0.634], [-1.532, 0.553], [-1.604, 0.44], [-1.642, 0.25]], rank: 1, rim: true, round: true, tol: 0.003 },
    // the crease from the intake forwards, and the lower one, from its foot
    { kind: 'laid', view: 'side', through: [[-0.722, 0.64], [-0.4, 0.632], [0.1, 0.62], [0.74, 0.606]], rank: 1 },
    { kind: 'laid', view: 'side', filled: true, through: [[-0.638, 0.388], [-0.2, 0.388], [0.3, 0.386], [0.74, 0.384]], rank: 1 },
    { kind: 'laid', view: 'side', filled: true, through: [...SLOT, SLOT[0]], rank: 1 },
    { kind: 'laid', view: 'side', filled: true, through: [[-0.746, 0.63], [-0.72, 0.52], [-0.67, 0.4]], rank: 2, tone: 'trim' },
    // door
    { kind: 'trace', view: 'side', through: [[-0.558, 0.8], [-0.558, 0.632], [-0.52, 0.54], [-0.43, 0.39], [-0.384, 0.31], [-0.294, 0.232], [0.726, 0.232], [0.752, 0.32], [0.782, 0.6], [0.746, 0.69]], rank: 2 },
    // nose: the mouth, the ducts beside it, the black lip
    { kind: 'laid', view: 'front', filled: true, through: [[0, 0.374], [0.25, 0.374], [0.325, 0.366], [0.342, 0.34], [0.325, 0.2], [0, 0.2]], rank: 1 },
    { kind: 'laid', view: 'front', filled: true, through: [[0.365, 0.322], [0.52, 0.33], [0.672, 0.336], [0.69, 0.25], [0.66, 0.226], [0.365, 0.226], [0.365, 0.322]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.178], [0.35, 0.178], [0.6, 0.178], [0.75, 0.178], [0.82, 0.178]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[1.95, 0.178], [1.8, 0.178], [1.63, 0.178]], rank: 1, tone: 'trim' },
    // bonnet, and the lids of the headlamps, closed
    { kind: 'laid', view: 'top', through: [[0, 1.896], [0.24, 1.884], [0.446, 1.858]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.446, 1.858], [0.46, 1.95], [0.58, 1.936], [0.692, 1.912], [0.72, 1.7], [0.73, 1.516], [0.6, 1.535], [0.436, 1.558], [0.446, 1.858]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.73, 1.516], [0.742, 1.2], [0.742, 0.88]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.35, 1.9], [0.4, 1.5], [0.47, 1.04]], rank: 3 },
    // the seams of the bumpers, from photographs
    { kind: 'laid', view: 'side', through: [[1.9, 0.54], [1.84, 0.47], [1.79, 0.37], [1.62, 0.36]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-2.04, 0.64], [-1.99, 0.47], [-1.95, 0.36], [-1.64, 0.33]], rank: 2 },
    // tail: the wing, whose ends run into the wings of the car, the band of lamps, the bumper, plate and pipes
    { kind: 'free', through: WING, rank: 1 },
    { kind: 'laid', view: 'rear', filled: true, through: [[0, 0.832], [0.3, 0.832], [INNER, 0.832]], rank: 1 },
    { kind: 'laid', view: 'rear', filled: true, through: [[0, STRIP], [0.3, STRIP], [INNER, STRIP], ...CORNER, [0.6, FOOT], [0.3, FOOT], [0, FOOT]], rank: 1 },
    { kind: 'laid', view: 'rear', filled: true, through: [[INNER, STRIP], [INNER, FOOT]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.572], [0.4, 0.572], [0.78, 0.576]], rank: 1 },
    { kind: 'laid', view: 'rear', filled: true, through: [[0, 0.392], [0.2, 0.392], [0.21, 0.3], [0, 0.3]], rank: 3, tone: 'trim' },
    { kind: 'free', through: oval(0.53, 0.288, -2.17, 0.062, 0.036), rank: 2, tone: 'chrome' },
  ],
  // in front the lamps that show with the lids closed; behind the whole band, darker in the middle
  lamps: {
    head: [[[0.43, 0.41], [0.495, 0.409], [0.56, 0.408], [0.63, 0.41], [0.7, 0.412], [0.7, 0.456], [0.63, 0.458], [0.56, 0.46], [0.495, 0.462], [0.43, 0.464]]],
    tail: [[[INNER, FOOT + 0.01], [0.77, FOOT + 0.01], [0.736, STRIP], [0.69, 0.822], [INNER + 0.008, 0.822]], [[0.24, FOOT + 0.012], [INNER - 0.012, FOOT + 0.012], [INNER - 0.012, STRIP - 0.012], [0.24, STRIP - 0.012]]],
    reverse: [[[0.13, FOOT + 0.012], [0.228, FOOT + 0.012], [0.228, STRIP - 0.012], [0.13, STRIP - 0.012]]],
  },
};
