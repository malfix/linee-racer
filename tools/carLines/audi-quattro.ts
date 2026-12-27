import type { Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** the points of an arch, and four more between each two on a smooth curve: with the crease of the blister so near, the tool would follow that instead */
const close = (p: P2[]): P2[] => p.flatMap((b, i) => {
  if (i === p.length - 1) return [b];
  const a = p[i - 1] ?? b, c = p[i + 1], d = p[i + 2] ?? c;
  const on = (t: number, k: 0 | 1): number => b[k] + (t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))) / 2;
  return [0, 0.2, 0.4, 0.6, 0.8].map((t): P2 => [on(t, 0), on(t, 1)]);
});

/** a square lens, with a point halfway along every side to keep it on the surface */
const lens = (x0: number, x1: number, y0: number, y1: number): P2[] => {
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  return [[x0, y0], [x, y0], [x1, y0], [x1, y], [x1, y1], [x, y1], [x0, y1], [x0, y]];
};

/**
 * The spoiler on the edge of the tailgate, redrawn with flat faces: a blade
 * across the car whose rear edge turns up, and at each end a foot that runs
 * forward along the hatch. In the model it stands 4 cm higher; the height is
 * judged against the lamps on a photograph. Points: distance forward, height.
 */
const TIP: P2 = [-1.868, 1.044], UP: P2 = [-2.178, 1.08], HEEL: P2 = [-2.132, 1.002], TOE: P2 = [-2.02, 1.004];
const IN = 0.598, OUT = 0.655;
const foot = (x: number): V3[] => [TIP, UP, HEEL, TOE].map(([z, y]) => [x, y, z]);
const FRONT: P2 = [-2.05, 1.034], UNDER: P2 = [-2.156, 1.026];
const blade = ([a, b]: P2, [c, d]: P2): V3[] => [[0, b, a], [IN, b, a], [IN, d, c], [0, d, c]];
const SPOILER: V3[][] = [
  foot(OUT), foot(IN).reverse(),
  ...[[TIP, UP], [UP, HEEL], [HEEL, TOE], [TOE, TIP]].map(([[a, b], [c, d]]): V3[] => [[IN, b, a], [OUT, b, a], [OUT, d, c], [IN, d, c]]),
  blade(FRONT, UP), blade(UP, UNDER), blade(UNDER, FRONT),
];

/**
 * The two bumpers, redrawn as a few flat faces with a surface of their own: in
 * the model they are thin skins full of slots. Rows from the top edge down
 * (height, then distance across and forward), each from the arch round the
 * corner to the middle of the car.
 */
type Row = { y: number; p: P2[] };
const FRONT_BUMPER: Row[] = [
  { y: 0.582, p: [[0.836, 1.52], [0.806, 1.8], [0.77, 2.0], [0.74, 2.054], [0.66, 2.092], [0.4, 2.12], [0, 2.132]] },
  { y: 0.448, p: [[0.818, 1.61], [0.795, 1.8], [0.757, 1.985], [0.724, 2.036], [0.64, 2.082], [0.4, 2.11], [0, 2.124]] },
  { y: 0.346, p: [[0.79, 1.634], [0.77, 1.8], [0.735, 1.93], [0.7, 1.985], [0.62, 2.03], [0.4, 2.056], [0, 2.068]] },
  { y: 0.286, p: [[0.786, 1.636], [0.77, 1.82], [0.742, 1.95], [0.71, 2.005], [0.63, 2.05], [0.4, 2.074], [0, 2.084]] },
];
const REAR_BUMPER: Row[] = [
  { y: 0.604, p: [[0.848, -1.482], [0.842, -1.8], [0.818, -2.1], [0.76, -2.196], [0.64, -2.214], [0.4, -2.228], [0, -2.238]] },
  { y: 0.484, p: [[0.83, -1.58], [0.815, -1.8], [0.792, -2.09], [0.74, -2.18], [0.64, -2.206], [0.4, -2.216], [0, -2.222]] },
  { y: 0.362, p: [[0.808, -1.634], [0.795, -1.85], [0.77, -2.04], [0.72, -2.102], [0.62, -2.12], [0.4, -2.13], [0, -2.136]] },
  { y: 0.332, p: [[0.808, -1.642], [0.8, -1.85], [0.78, -2.05], [0.73, -2.12], [0.63, -2.14], [0.4, -2.15], [0, -2.156]] },
];
/** the black band of the nose, with the grille and the lamps, from the front wheel arch round the corner */
const BAND_Z: P2[] = [[0.758, 1.93], [0.738, 2.034], [0.7, 2.074], [0.638, 2.098], [0.545, 2.11], [0.354, 2.114], [0, 2.118]];
const BAND: Row[] = [{ y: 0.762, p: BAND_Z }, { y: 0.614, p: BAND_Z }];
const row = ({ y, p }: Row): V3[] => p.map(([x, z]) => [x, y, z]);
/** between two rows, a strip of faces; the way round decides which side is out */
const strip = (a: V3[], b: V3[], out: number): V3[][] => a.slice(1).map((_, i) => (out > 0 ? [a[i], b[i], b[i + 1], a[i + 1]] : [a[i + 1], b[i + 1], b[i], a[i]]));
const bumper = (rows: Row[], out: number): V3[][] => {
  const all = rows.map(row);
  // the ledge between the bumper and the body above it
  const ledge = all[0].map(([x, y, z], i): V3 => [x * 0.92, y - 0.012, i ? z - 0.1 * out : z]);
  return [ledge, ...all].slice(1).flatMap((r, i) => strip(i ? all[i - 1] : ledge, r, out));
};
/** a row as a line, just clear of the faces */
const edge = (r: Row, out: number): V3[] => row(r).map(([x, y, z], i) => [x ? x + 0.003 : 0, y, i ? z + 0.004 * out : z]);
/** the arch end of a bumper as a line */
const arch = (rows: Row[]): V3[] => rows.map(({ y, p }) => [p[0][0] + 0.003, y, p[0][1]]);
/** points of the front or the rear (distance across, height) laid on a bumper */
const on = (rows: Row[], out: number, points: P2[]): V3[] => points.map(([x, y]) => {
  const z = rows.map(({ p }) => { const i = p.findIndex((q) => q[0] <= x), [a, b] = [p[i - 1], p[i]]; return b[1] + ((x - b[0]) / (a[0] - b[0])) * (a[1] - b[1]); });
  const i = Math.max(1, rows.findIndex((r) => r.y <= y)), t = (y - rows[i].y) / (rows[i - 1].y - rows[i].y);
  return [x, y, z[i] + t * (z[i - 1] - z[i]) + 0.005 * out];
});

/** the four lenses, in pieces that follow the band */
const LENSES: V3[][] = [[0.368, 0.538], [0.55, 0.638], [0.638, 0.7], [0.7, 0.724]].map(([a, b]) => on(BAND, 1, [[a, 0.624], [b, 0.624], [b, 0.738], [a, 0.738]]));
/** walls inside, ahead of and behind the cabin: without them the pictures from the front and the rear see through the car where the bumpers were */
const wall = (x0: number, x1: number, up: P2[]): V3[][] => up.slice(1).map(([z, y], i) => [[x0, up[i][1], up[i][0]], [x1, up[i][1], up[i][0]], [x1, y, z], [x0, y, z]]);
const WALLS: V3[][] = [
  ...wall(0, 0.57, [[1.55, 0.282], [1.55, 0.6]]), ...wall(0, 0.57, [[-1.55, 0.282], [-1.55, 0.62]]),
  // beside the wheels they lean as the edge of the arch does
  ...wall(0.57, 0.8, [[0.88, 0.282], [0.925, 0.456], [1.03, 0.61]]), ...wall(0.57, 0.8, [[-0.912, 0.282], [-0.956, 0.466], [-1.06, 0.62]]),
];

/** the sill under the door, which in the model is a thin strip far under the car */
const SILL: V3[] = [[0.8, 0.362, -0.336], [0.8, 0.362, 0.784], [0.785, 0.282, 0.87], [0.785, 0.282, -0.9]];

/**
 * Audi quattro, first series (1980-82, four square headlamps, 10 valves), from
 * the model by Robert Doman, checked against photographs. The model wears the
 * colours and the lamps of a rally car on the body of the road car: they are
 * left out, and so is the exhaust, which is on one side only.
 */
export const QUATTRO: Recipe = {
  id: 'audi-quattro',
  credit: {
    title: '1980 Audi Ur Quattro', author: 'Robert Doman',
    source: 'https://sketchfab.com/3d-models/1980-audi-ur-quattro-b9ccdd8ddc154ee99ab153794042fd07',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  // the four round rally lamps and what holds them
  strip: [{ of: /^(BlackPaint|RedPaint|SilverPaint)$/, lo: [0, -9, -9], hi: [9, 9, 9] }],
  split: [
    { of: /^Plastic$/, lo: [0.75, 0.88, 0.5], hi: [1, 1.05, 0.65], as: 'mirrors' },
    { of: /./, lo: [0, 1.004, -2.3], hi: [0.7, 1.2, -2.03], as: 'old_spoiler' },
    { of: /./, lo: [0.585, 1.03, -2.03], hi: [0.68, 1.2, -1.86], as: 'old_spoiler' },
    { of: /^(?!bumpers|walls)/, lo: [0, 0, 1.5], hi: [0.9, 0.59, 2.3], as: 'old_bumpers' },
    { of: /^(?!bumpers|walls)/, lo: [0, 0, -2.4], hi: [0.9, 0.606, -1.47], as: 'old_bumpers' },
  ],
  patch: [...SPOILER.map((corners) => ({ as: 'spoiler', corners })), { as: 'sill', corners: SILL }, ...WALLS.map((corners) => ({ as: 'walls', corners })), ...LENSES.map((corners) => ({ as: 'lens', corners })), ...[...bumper(FRONT_BUMPER, 1), ...bumper(REAR_BUMPER, -1), ...bumper(BAND, 1)].map((corners) => ({ as: 'bumpers', corners }))],
  // the crease under the front blister a finger higher, clear of the arch: the tool would pull it down to the arch
  shape: ([x, y, z]) => [x, Math.abs(x) > 0.7 && z > 0.8 && z < 1.88 ? y + 0.014 * Math.max(0, 1 - Math.abs(y - 0.73) / 0.05) : y, z],
  discard: /^(Chair|Inside_Metal|AudiLogo|Exhaust|Rubber|Rims|Under|lambert1|old_spoiler|old_bumpers)$/,
  widthOf: /^Metal$/,
  tyres: /^Rubber$/,
  shells: [{ of: /^mirrors$/, tone: 'trim', triangles: 24, weld: 0.001 }, { of: /^spoiler$/, tone: 'trim', triangles: 40, weld: 0.001 }, { of: /^(bumpers|lens)$/, tone: 'body', triangles: 160, weld: 0.001 }],
  bodyTriangles: 330,
  // closes the slats of the grille and the vents behind the windows: their edges are lines
  fill: { side: 0.06, front: 0.06, rear: 0.05, top: 0.04 },
  tidy: 0.002,
  // the cast 6J wheels of the first cars
  wheel: { rim: 0.6, spokes: 5, grooves: 0, star: true },
  lines: [
    // glass: windscreen, the side windows in their black frame, the pillar between them, rear window
    { kind: 'outline', view: 'front', of: /^Glass$/, rank: 1, tone: 'glass', tol: 0.006 },
    { kind: 'laid', view: 'side', through: shut([[-1.412, 0.912], [-1.424, 0.96], [-0.986, 1.286], [0.124, 1.286], [0.314, 1.194], [0.7, 0.912], [-0.36, 0.912]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.48, 1.28], [-0.444, 0.915]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.376, 1.28], [-0.302, 0.915]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.192], [0.43, -1.204], [0.47, -1.24], [0.565, -1.772], [0, -1.772]], rank: 1, tone: 'glass' },
    // arches
    { kind: 'trace', view: 'side', snap: 0.008, through: close([[0.87, 0.284], [0.914, 0.456], [1.014, 0.606], [1.114, 0.656], [1.264, 0.676], [1.414, 0.652], [1.51, 0.592]]), rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.008, through: close([[-0.902, 0.284], [-0.906, 0.346], [-0.946, 0.466], [-1.026, 0.58], [-1.126, 0.646], [-1.256, 0.668], [-1.376, 0.652], [-1.474, 0.602]]), rank: 1, rim: true, round: true, tol: 0.004 },
    // the squared blisters over them: the edge above, the crease below
    { kind: 'laid', view: 'side', through: [[-2.036, 0.772], [-1.7, 0.788], [-1.43, 0.796], [-1.046, 0.794], [-0.7, 0.78], [-0.396, 0.766]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.03, 0.77], [-1.4, 0.752], [-1.066, 0.748], [-0.396, 0.764]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.794, 0.752], [1.114, 0.752], [1.514, 0.736], [1.886, 0.716]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.794, 0.75], [1.014, 0.742], [1.214, 0.733], [1.886, 0.722]], rank: 2 },
    // the fold along the doors, sill
    { kind: 'laid', view: 'side', through: [[-1.0, 0.59], [0, 0.59], [0.99, 0.59]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.9, 0.29], [-0.336, 0.354], [0.784, 0.356], [0.87, 0.29]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.9, 0.286], [0, 0.286], [0.87, 0.286]], rank: 1 },
    // door, handle, vents behind the window
    { kind: 'laid', view: 'side', through: [[0.72, 0.9], [0.774, 0.836], [0.79, 0.736], [0.79, 0.36]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.366, 0.906], [-0.376, 0.776], [-0.38, 0.636], [-0.336, 0.356]], rank: 1 },
    { kind: 'laid', view: 'side', through: shut([[-0.306, 0.814], [-0.306, 0.84], [-0.126, 0.84], [-0.126, 0.814]]), rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: shut([[-2.046, 0.924], [-2.046, 0.966], [-1.48, 0.966], [-1.48, 0.924]]), rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-2.046, 0.945], [-1.48, 0.945]], rank: 3, tone: 'trim' },
    // bumpers: edges, arch end, lamps and slots of the front one, reflectors of the rear one
    { kind: 'free', through: edge(FRONT_BUMPER[0], 1), rank: 1 },
    { kind: 'free', through: edge(FRONT_BUMPER[1], 1), rank: 2 },
    { kind: 'free', through: edge(FRONT_BUMPER[2], 1), rank: 1 },
    { kind: 'free', through: edge(FRONT_BUMPER[3], 1), rank: 1 },
    { kind: 'free', through: arch(FRONT_BUMPER), rank: 1 },
    { kind: 'free', through: on(FRONT_BUMPER, 1, [[0.628, 0.462], [0.452, 0.462], [0.452, 0.552], [0.628, 0.552], [0.628, 0.462], [0.72, 0.462], [0.75, 0.462], [0.75, 0.552], [0.735, 0.552], [0.66, 0.552], [0.628, 0.552]]), rank: 1, tone: 'chrome' },
    { kind: 'free', through: on(FRONT_BUMPER, 1, [[0, 0.396], [0.4, 0.396], [0.63, 0.396], [0.71, 0.396]]), rank: 2, tone: 'trim' },
    { kind: 'free', through: on(FRONT_BUMPER, 1, [[0.35, 0.448], [0.35, 0.347]]), rank: 2, tone: 'trim' },
    { kind: 'free', through: edge(REAR_BUMPER[0], -1), rank: 1 },
    { kind: 'free', through: edge(REAR_BUMPER[1], -1), rank: 2 },
    { kind: 'free', through: edge(REAR_BUMPER[3], -1), rank: 1 },
    { kind: 'free', through: arch(REAR_BUMPER), rank: 1 },
    { kind: 'free', through: on(REAR_BUMPER, -1, shut([[0.59, 0.544], [0.59, 0.572], [0.73, 0.572], [0.73, 0.544]])), rank: 2, tone: 'trim' },
    // nose: edge of the bonnet, the black band of grille and lamps
    { kind: 'free', through: edge(BAND[0], 1), rank: 1 },
    { kind: 'free', through: edge(BAND[1], 1), rank: 1 },
    { kind: 'free', through: on(BAND, 1, [[0.354, 0.762], [0.354, 0.614]]), rank: 1 },
    { kind: 'free', through: on(BAND, 1, [[0.737, 0.762], [0.737, 0.614]]), rank: 1 },
    { kind: 'free', through: arch(BAND), rank: 2 },
    { kind: 'free', through: on(BAND, 1, [[0, 0.727], [0.354, 0.727]]), rank: 2, tone: 'trim' },
    { kind: 'free', through: on(BAND, 1, [[0, 0.69], [0.354, 0.69]]), rank: 2, tone: 'trim' },
    { kind: 'free', through: on(BAND, 1, [[0, 0.653], [0.354, 0.653]]), rank: 2, tone: 'trim' },
    // bonnet
    { kind: 'laid', view: 'top', through: [[0.7, 0.75], [0.702, 1.4], [0.695, 1.98]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.474, 0.8], [0.47, 1.4], [0.45, 2.02]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, 0.824], [0.3, 0.81], [0.5, 0.786], [0.74, 0.732]], rank: 2 },
    // tail: the edges of the hatch, deck, the band of the lamps and the plate
    { kind: 'laid', view: 'top', through: [[0, -1.108], [0.44, -1.112], [0.516, -1.15], [0.6, -1.52], [0.704, -2.02]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.996], [0.4, 0.996], [0.67, 0.99]], rank: 1 },
    { kind: 'free', through: [[0.67, 0.992, -2.112], [0.7, 0.99, -2.092], [0.714, 0.988, -2.028], [0.706, 0.999, -2.02]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.893], [0.62, 0.893]], rank: 1, filled: true },
    // round the corner of the lamp, where nothing seen from behind can be laid
    { kind: 'free', through: [[0.62, 0.895, -2.158], [0.712, 0.896, -2.152], [0.754, 0.896, -2.06]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.766], [0.262, 0.766], [0.262, 0.893]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0.262, 0.766], [0.608, 0.766]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: [[0.262, 0.834], [0.614, 0.834]], rank: 3, tone: 'trim', filled: true },
    { kind: 'laid', view: 'rear', through: [[0.62, 0.893], [0.604, 0.676], [0.76, 0.676]], rank: 1, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.672], [0.604, 0.676]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-2.025, 0.985], [-2.058, 0.893], [-2.04, 0.676], [-2.12, 0.676]], rank: 1 },
    // spoiler
    { kind: 'free', through: [[0, UP[1] + 0.003, UP[0]], [OUT, UP[1] + 0.003, UP[0]], [OUT + 0.003, TIP[1] + 0.003, TIP[0]]], rank: 1 },
    { kind: 'free', through: [[OUT + 0.003, UP[1], UP[0]], [OUT + 0.003, HEEL[1], HEEL[0]]], rank: 1 },
    { kind: 'free', through: [[0, UNDER[1], UNDER[0] - 0.004], [IN, UNDER[1], UNDER[0] - 0.004], [IN, HEEL[1], HEEL[0] - 0.004]], rank: 1 },
    { kind: 'free', through: [[0, FRONT[1] + 0.003, FRONT[0]], [IN, FRONT[1] + 0.003, FRONT[0]]], rank: 2 },
  ],
  lamps: {
    head: /^lens$/,
    // the red part of the lens; the white one above it
    tail: [[[0.612, 0.684], [0.66, 0.684], [0.71, 0.684], [0.754, 0.684], [0.752, 0.73], [0.75, 0.776], [0.71, 0.776], [0.66, 0.776], [0.619, 0.776], [0.615, 0.73]]],
    reverse: [lens(0.624, 0.69, 0.792, 0.832)],
  },
};
