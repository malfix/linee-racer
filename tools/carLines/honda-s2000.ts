import type { Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = <T>(p: T[]): T[] => [...p, p[0]];

/** the tail lamp (half, from the rear): high beside the number plate, it runs round the corner of the wing */
const TAIL: P2[] = [[0.332, 0.656], [0.396, 0.756], [0.42, 0.772], [0.456, 0.78], [0.56, 0.784], [0.64, 0.778], [0.69, 0.764], [0.712, 0.735], [0.726, 0.65], [0.53, 0.654]];
/** the two round lamps in it: the red one, and next to the middle of the car the clear one */
const round = (x: number, y: number, r: number, n: number): P2[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const RED = round(0.61, 0.724, 0.06, 12), CLEAR = round(0.456, 0.716, 0.042, 8);
/** the headlamp (half, from the front): a wedge that follows the edge of the bonnet and ends in a point over the wheel */
const HEAD: P2[] = [[0.386, 0.55], [0.4, 0.586], [0.456, 0.646], [0.526, 0.673], [0.626, 0.688], [0.7, 0.688], [0.712, 0.656], [0.696, 0.596], [0.676, 0.562], [0.526, 0.55]];
/** the edge of the soft top on the body, from above */
const FOOT: P2[] = [[0, -1.372], [0.2, -1.362], [0.374, -1.34], [0.48, -1.316], [0.544, -1.286], [0.61, -1.22], [0.654, -1.146], [0.69, -1.05], [0.706, -0.96], [0.716, -0.79]];
/** the edge of the mirror's glass, on a plane that looks a little inwards */
const MIRROR = ([[0.772, 0.89], [0.764, 0.93], [0.772, 0.974], [0.85, 0.98], [0.878, 0.966], [0.888, 0.935], [0.872, 0.902], [0.84, 0.89]] as P2[]).map(([x, y]): V3 => [x, y, 0.032 - 0.4 * (x - 0.73)]);
/** the end of an exhaust pipe, one on each side */
const PIPE = Array.from({ length: 9 }, (_, i): V3 => [0.427 + 0.043 * Math.cos((i / 8) * 2 * Math.PI), 0.292 + 0.041 * Math.sin((i / 8) * 2 * Math.PI), -2.06]);

/**
 * Honda S2000 of 1999 (AP1), soft top up, from the model by mc010699. Its
 * proportions are right to 2%; its side windows are open, and are closed here.
 */
export const S2000: Recipe = {
  id: 'honda-s2000',
  credit: {
    title: '1999 Honda S2000 AP1', author: 'mc010699',
    source: 'https://sketchfab.com/3d-models/1999-honda-s2000-ap1-737fd0a261fd4f32b431c838dcc57c0f',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // the holder of the front number plate, further forward than the nose
  strip: [{ of: /^Body\/Plastic$/, lo: [0, 0.7, 4.2], hi: [0.4, 1.2, 5] }],
  split: [{ of: /^DoorSkins\//, lo: [0.745, 0.85, -0.06], hi: [1.1, 1.1, 0.22], as: 'mirrors' }],
  // left out: wheels, interior, badges, plates, and the box of a model kit that lies in the cabin
  discard: /^(FL|FR|RL|RR|BrakeDisk.*|Seats|Badges|License Plate.*|Exhaust|Dashboard|Floor|Cube|Circle|RollBars|Gauges|TamiyaBox|Misc)\//,
  patch: [{ as: 'window', corners: [[0.69, 0.88, -0.78], [0.585, 1.15, -0.74], [0.58, 1.17, -0.12], [0.69, 0.86, 0.22]] }],
  plugs: [
    { view: 'front', lo: [0, 0.24], hi: [0.42, 0.48], width: 0.34 }, { view: 'front', lo: [0.42, 0.22], hi: [0.74, 0.44], width: 0.32 },
    { view: 'side', lo: [1.64, 0.2], hi: [1.99, 0.44], width: 0.32 },
    { view: 'rear', lo: [0, 0.2], hi: [0.6, 0.37], width: 0.2 },
  ],
  // the roof one smooth dome, without the bows under the cloth, more curved than the model's: where it is flat its outline breaks, seen from behind or from the side
  shape: ([x, y, z]) => [x, (y > 1.2 && z < 0.02 && z > -0.98 ? Math.min(y, 1.261 - 0.17 * x * x - 0.2 * (z + 0.48) ** 2) : y) + 0.03 * Math.max(0, Math.min(1, (y - 1.2) / 0.05)) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - ((z + 0.45) / 0.6) ** 4), z],
  widthOf: /^Body\//,
  heightOf: /^SoftTop\//,
  tyres: /\/Tire$/,
  shells: [{ of: /^mirrors$/, tone: 'body', triangles: 30 }],
  bodyTriangles: 295,
  fill: { side: 0.05, front: 0.05, rear: 0.05, top: 0.05 },
  wheel: { rim: 0.65, spokes: 5, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.51], [0.17, 0.503], [0.314, 0.482], [0.474, 0.434], [0.6, 0.355], [0.682, 0.255], [0.514, -0.075], [0.485, -0.07], [0.274, -0.022], [0, 0.006]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.756, 0.9], [-0.738, 1.07], [-0.722, 1.118], [-0.69, 1.14], [-0.5, 1.156], [-0.142, 1.158], [0.028, 0.986], [0.17, 0.862]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.01], [0.3, 1.004], [0.512, 0.99], [0.44, 1.15], [0.415, 1.182], [0.36, 1.206], [0.2, 1.224], [0, 1.23]], rank: 1, tone: 'glass' },
    // soft top: its edge on the body, the seams at the shoulders of the roof
    { kind: 'laid', view: 'top', through: FOOT, rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'top', through: [[0.455, -0.1], [0.45, -0.35], [0.436, -0.65], [0.42, -0.955], [0, -0.96]], rank: 2, tone: 'trim' },
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.008, through: [[1.572, 0.202], [1.558, 0.376], [1.518, 0.506], [1.458, 0.586], [1.338, 0.664], [1.2, 0.686], [1.058, 0.656], [0.948, 0.586], [0.878, 0.486], [0.842, 0.356], [0.828, 0.16], [-0.838, 0.16], [-0.842, 0.316], [-0.862, 0.436], [-0.922, 0.556], [-1.022, 0.64], [-1.122, 0.672], [-1.218, 0.676], [-1.322, 0.65], [-1.422, 0.586], [-1.498, 0.496], [-1.542, 0.386], [-1.566, 0.214]], rank: 1, rim: true, round: true, tol: 0.004 },
    // the crease low on the flank, which turns down behind the front wheel
    { kind: 'laid', view: 'side', through: [[-0.82, 0.344], [0, 0.34], [0.398, 0.336], [0.538, 0.304], [0.668, 0.22]], rank: 1 },
    // door
    { kind: 'trace', view: 'side', through: [[0.258, 0.846], [0.318, 0.806], [0.368, 0.716], [0.378, 0.516], [0.358, 0.336], [0.332, 0.276], [-0.602, 0.3], [-0.672, 0.34], [-0.742, 0.496], [-0.798, 0.696], [-0.818, 0.776], [-0.806, 0.846], [-0.772, 0.896]], rank: 2 },
    { kind: 'laid', view: 'side', filled: true, through: shut<P2>([[-0.72, 0.79], [-0.6, 0.79], [-0.525, 0.745], [-0.54, 0.726], [-0.7, 0.734], [-0.722, 0.76]]), rank: 3 },
    // bonnet: the crests of the wings beside it, which start between the lamps, and its front edge
    { kind: 'laid', view: 'top', through: [[0.346, 1.918], [0.394, 1.748], [0.504, 1.448], [0.578, 1.108], [0.634, 0.748], [0.69, 0.388]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 1.862], [0.274, 1.844], [0.344, 1.824], [0.37, 1.778]], rank: 1 },
    // nose: mouth, ducts, lamps; the seam between lamp and wheel
    { kind: 'laid', view: 'front', filled: true, through: [[0, 0.46], [0.335, 0.46], [0.375, 0.448], [0.39, 0.416], [0.374, 0.336], [0.345, 0.292], [0.3, 0.262], [0.25, 0.256], [0, 0.256]], rank: 1 },
    { kind: 'laid', view: 'front', filled: true, through: shut<P2>([[0.5, 0.376], [0.664, 0.376], [0.68, 0.356], [0.654, 0.29], [0.624, 0.274], [0.5, 0.274]]), rank: 1 },
    { kind: 'laid', view: 'front', filled: true, through: [[0, 0.36], [0.38, 0.36]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', filled: true, through: shut(HEAD), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[1.47, 0.588], [1.6, 0.588]], rank: 2 },
    { kind: 'free', through: shut(MIRROR), rank: 2 },
    // boot lid
    { kind: 'laid', view: 'top', through: [[0, -1.522], [0.3, -1.504], [0.6, -1.448], [0.5, -1.962]], rank: 2 },
    // tail: the third brake lamp under the lip, the lamps and the edge of the lid between them, the bumper, the plate, the pipes
    { kind: 'laid', view: 'rear', through: [[0, 0.872], [0.17, 0.862], [0.334, 0.836], [0.494, 0.818]], rank: 1 },
    { kind: 'laid', view: 'rear', filled: true, through: [[0, 0.828], [0.2, 0.828], [0.334, 0.836]], rank: 2 },
    { kind: 'laid', view: 'rear', filled: true, through: shut(TAIL), rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.656], [0.332, 0.656]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.846, 0.656], [-1.6, 0.65], [-1.362, 0.644]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.602], [0.3, 0.602], [0.6, 0.604], [0.7, 0.606]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.95, 0.606], [-1.86, 0.606], [-1.72, 0.608]], rank: 2 },
    { kind: 'laid', view: 'rear', filled: true, through: [[0, 0.56], [0.186, 0.56], [0.186, 0.376], [0, 0.376]], rank: 2 },
    { kind: 'free', through: PIPE, rank: 1, tone: 'chrome' },
  ],
  lamps: {
    head: [HEAD.map(([x, y]): P2 => [0.56 + (x - 0.56) * 0.78, 0.62 + (y - 0.62) * 0.7])],
    tail: [RED],
    reverse: [CLEAR],
  },
};
