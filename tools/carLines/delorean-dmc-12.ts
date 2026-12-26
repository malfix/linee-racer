import type { LineRule, Recipe } from './fromModel';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

const ring = (x: number, y: number, z: number, r: number): [number, number, number][] =>
  Array.from({ length: 9 }, (_, i) => [x + r * Math.cos((i / 8) * 2 * Math.PI), y + r * Math.sin((i / 8) * 2 * Math.PI), z]);

/** the six black slats over the rear window: where the rear edge of each is */
const SLATS = [-1.0, -1.16, -1.325, -1.495, -1.665, -1.83];
/** half the width of the frame that holds them, at `z` */
const frame = (z: number): number => 0.524 + ((-0.848 - z) / 1.106) * 0.046;
/** a lamp cluster of the tail leans outwards at its foot: its outer edge at height `y` */
const outer = (y: number): number => 0.655 - ((y - 0.688) / 0.112) * 0.055;

/** DeLorean DMC-12, from the model by JandroS. The slats behind the doors, which it has not, are read on photographs */
export const DELOREAN: Recipe = {
  id: 'delorean-dmc-12',
  credit: {
    title: 'DeLorean DMC-12', author: 'JandroS',
    source: 'https://sketchfab.com/3d-models/delorean-dmc-12-7001f739fe594314b5a3081163577139',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // the pipes end behind the bumper here, not on the car: without them the length is that of the bodywork
  strip: [{ of: /^Tubos/, lo: [0, -9, -9], hi: [9, 9, 9] }],
  // the hollow under the slats of the rear window, closed: their edges are lines
  patch: [{ as: 'slats', corners: [[0, 1.1, -0.85], [0.524, 1.094, -0.856], [0.572, 0.864, -1.962], [0, 0.864, -1.966]] }],
  // the face of the bumper leans back under its edge by 5 cm in the model, and few triangles make a beak of it: on the car it stands almost upright
  shape: ([x, y, z]) => {
    if (z < 1.88 || y > 0.515 || y < 0.33) return [x, y, z];
    return [x, y, z + 0.045 * Math.min(1, (z - 1.88) / 0.1) * Math.min(1, (0.515 - y) / 0.12)];
  },
  // left out: the wheels, the badge and the number plate
  discard: /Wheel|^Tire |^DMCLogo|Plate_4\/Material.008/,
  widthOf: /^(Back Body|Body Front|Doors|Top T)/,
  tyres: /^Tire /,
  shells: [{ of: /^Retrovisores/, tone: 'trim', triangles: 36 }],
  bodyTriangles: 400,
  fill: { side: 0.05, front: 0.06, rear: 0.06, top: 0.05 },
  wheel: { rim: 0.7, spokes: 20, grooves: 0 },
  lines: [
    // glass: windscreen, the side window and the small pane in it that opens, the pointed quarter window
    { kind: 'laid', view: 'top', through: [[0, 0.72], [0.4, 0.702], [0.8, 0.655], [0.69, 0.4], [0.56, 0.078], [0.3, 0.08], [0, 0.082]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.6, 0.796], [-0.6, 1.076], [-0.354, 1.076], [-0.028, 1.058], [0.406, 0.87], [0.552, 0.802]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.41, 0.796], [-0.364, 0.92], [-0.314, 0.95], [-0.034, 0.942], [0.046, 0.894], [0.172, 0.796]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.854, 1.074], [-0.944, 0.82], [-1.684, 0.82], [-1.75, 0.838], [-1.758, 0.858], [-1.714, 0.888], [-1.534, 0.934], [-1.194, 1.006]]), rank: 1, tone: 'glass' },
    // the two black slats between the door and the quarter window
    ...[0, 0.055].map((d): LineRule => ({ kind: 'laid', view: 'side', through: shut([[-0.802 + d, 1.07], [-0.878 + d, 0.84], [-0.846 + d, 0.84], [-0.77 + d, 1.075]]), rank: 2, tone: 'trim' })),
    // arches and sill, one line from bumper to bumper
    { kind: 'trace', view: 'side', snap: 0.006, through: [[-1.584, 0.235], [-1.578, 0.38], [-1.524, 0.57], [-1.394, 0.67], [-1.2, 0.704], [-1.0, 0.66], [-0.864, 0.546], [-0.81, 0.37], [-0.806, 0.215], [0.856, 0.215], [0.86, 0.37], [0.91, 0.546], [1.006, 0.62], [1.206, 0.664], [1.406, 0.61], [1.526, 0.5], [1.562, 0.334], [1.548, 0.254]], rank: 1, rim: true, round: true, tol: 0.003 },
    { kind: 'laid', view: 'side', through: [[-0.8, 0.336], [0, 0.336], [0.85, 0.336]], rank: 1, tone: 'trim' },
    // the black strip round the whole car, at the height of the top of the bumpers
    { kind: 'laid', view: 'side', through: [[-2.08, 0.588], [-1.934, 0.586], [-1.7, 0.584], [-1.54, 0.576]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.862, 0.546], [0, 0.541], [0.908, 0.536]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.52, 0.52], [1.7, 0.521], [1.87, 0.522], [2.045, 0.52]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.845, 0.512], [0, 0.507], [0.892, 0.502]], rank: 2, tone: 'trim' },
    // gullwing door: down the side, and across the roof to the spine
    { kind: 'laid', view: 'side', through: [[0.642, 0.786], [0.576, 0.54], [0.496, 0.336]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.69, 1.09], [-0.688, 0.79], [-0.534, 0.546], [-0.414, 0.336]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.184, 0.08], [0.184, -0.3], [0.184, -0.672], [0.5, -0.683], [0.62, -0.69]], rank: 1 },
    // bonnet, flat from the windscreen to the edge of the nose
    { kind: 'laid', view: 'top', through: [[0.8, 0.662], [0.77, 1.25], [0.736, 1.856], [0.4, 1.868], [0, 1.876]], rank: 2 },
    { kind: 'laid', view: 'front', through: [[0, 0.662], [0.4, 0.662], [0.775, 0.66], [0.866, 0.526]], rank: 1 },
    // nose: lamps and grille in one black band, the bumper under it, the chin
    { kind: 'laid', view: 'front', through: [[0, 0.522], [0.4, 0.522], [0.85, 0.52], [0.85, 0.39], [0.4, 0.39], [0, 0.39]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.376, 0.65], [0.376, 0.532]], rank: 1, tone: 'chrome' },
    ...[0.626, 0.602, 0.578, 0.554].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.37, y]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'front', through: shut([[0.47, 0.496], [0.73, 0.496], [0.73, 0.432], [0.47, 0.432]]), rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0, 0.3], [0.4, 0.3], [0.84, 0.3]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'side', through: [[1.862, 0.665], [1.862, 0.523], [1.862, 0.372]], rank: 2 },
    // the slats over the rear window, black, in their frame
    { kind: 'laid', view: 'top', through: [[0, -0.846], [0.3, -0.846], [0.524, -0.856], [0.548, -1.42], [0.572, -1.965], [0.3, -1.968], [0, -1.968]], rank: 1 },
    ...SLATS.map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z], [frame(z), z]], rank: 1, tone: 'trim' })),
    ...SLATS.map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z + 0.05], [frame(z), z + 0.05]], rank: 2, tone: 'trim' })),
    // tail: the edge of the lid, the black panel with the lamps, the bumper, the exhausts
    { kind: 'laid', view: 'rear', through: shut([[0, 0.82], [0.4, 0.82], [0.604, 0.816], [0.7, 0.666], [0.4, 0.666], [0, 0.666]]).slice(0, 6), rank: 1 },
    ...[0.725, 0.762].map((y): LineRule => ({ kind: 'laid', view: 'rear', through: [[0.29, y], [outer(y), y]], rank: 2, tone: 'trim' })),
    ...[0.405, 0.475, 0.545].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, 0.69], [x, 0.798]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'rear', through: shut([[0, 0.8], [0.17, 0.8], [0.17, 0.69], [0, 0.69]]).slice(0, 4), rank: 3, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0, 0.588], [0.4, 0.588], [0.755, 0.588], [0.76, 0.42], [0.4, 0.42], [0, 0.42]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.938, 0.84], [-1.936, 0.586], [-1.932, 0.38]], rank: 2 },
    { kind: 'free', through: ring(0.56, 0.372, -2.166, 0.03), rank: 2, tone: 'chrome' },
  ],
  lamps: {
    head: [[[0.395, 0.642], [0.565, 0.642], [0.565, 0.562], [0.395, 0.562]], [[0.585, 0.642], [0.752, 0.642], [0.752, 0.562], [0.585, 0.562]]],
    tail: [[[0.345, 0.69], [0.655, 0.69], [0.6, 0.798], [0.345, 0.798]]],
    reverse: [[[0.29, 0.69], [0.34, 0.69], [0.34, 0.798], [0.29, 0.798]]],
  },
};
