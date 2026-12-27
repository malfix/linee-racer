import type { LineRule, Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const round = (x: number, y: number, r: number, n = 12): P2[] =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
const shut = <T>(p: T[]): T[] => [...p, p[0]];
const box = (x0: number, x1: number, y0: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** the blade of the wing, rebuilt with flat faces: rear and front edge of its top, from the middle to the foot on the wing base; how thick it is */
const REAR: V3[] = [[0, 1, -2.02], [0.3, 0.992, -2], [0.48, 0.965, -1.965], [0.6, 0.922, -1.91]];
const AHEAD: V3[] = [[0, 0.988, -1.83], [0.3, 0.981, -1.825], [0.46, 0.954, -1.79], [0.57, 0.916, -1.72]];
const under = (p: V3[]): V3[] => p.map(([x, y, z]) => [x * 0.98, y - 0.03, z]);
const strip = (a: V3[], b: V3[]): { as: string; corners: V3[] }[] => [0, 1, 2].map((i) => ({ as: 'blade', corners: [a[i], a[i + 1], b[i + 1], b[i]] }));
/** the housing of a mirror: its rear face, and the smaller front one */
const GLASS: P2[] = [[0.775, 0.832], [0.795, 0.915], [0.87, 0.928], [0.93, 0.905], [0.942, 0.86], [0.9, 0.828]];
const back: V3[] = GLASS.map(([x, y]) => [x, y, 0.405]);
const front: V3[] = GLASS.map(([x, y]) => [0.77 + (x - 0.77) * 0.88, 0.875 + (y - 0.875) * 0.7, 0.475]);

/** the band of the tail lamps: its lower and upper edge; from the middle outwards, where the lenses change: red, clear, red, amber */
const LOW = 0.618, HIGH = 0.736, LENS = [0.315, 0.41, 0.48, 0.69];
/** the same band from above, down to its point on the flank: distance from the middle, distance forward */
const BAND: P2[] = [[0, -2.02], [0.3, -2.018], [0.5, -2.008], [0.6, -1.986], [0.68, -1.945], [0.74, -1.885], [0.775, -1.83], [0.803, -1.7]];
const bandAt = (x: number): number => {
  const i = BAND.findIndex(([a]) => a > x), [a, za] = BAND[i - 1], [b, zb] = BAND[i];
  return za + ((zb - za) * (x - a)) / (b - a);
};
/** a point of the drawing on the band, just off its surface */
const onBand = (x: number, y: number): V3 => [x + (x > 0.7 ? 0.008 : 0), y, bandAt(x) - 0.01];
/** corners of the turn lamp in the nose, just off the surface */
const TURN: V3[] = [[0.43, 0.506, 2.012], [0.55, 0.506, 1.966], [0.65, 0.506, 1.892], [0.705, 0.507, 1.822], [0.695, 0.46, 1.875], [0.65, 0.447, 1.94], [0.55, 0.447, 2.005], [0.445, 0.447, 2.04]];

/**
 * Toyota MR2 Turbo (SW20) for North America, model year 1993, from the model by Nominous, checked against a dozen photographs.
 * The model is titled "Rev 2 (1993)" and has its nose, side strip, wheels and wing, but the tail lamps are the round ones that came for
 * 1994 (its parts call them "Kouki"): here the lamps are those of 1993, square and joined by a dark
 * panel. It also has a closed roof, where nearly every American Turbo of 1993 had the T-bar: the two panels are drawn
 * from photographs. The pop-up headlamps are shut: at night the light comes from the fog lamps in the mouth. Left out: badges, plate,
 * aerial, fuel lid (on one side only).
 */
export const MR2: Recipe = {
  id: 'toyota-mr2',
  credit: {
    title: 'Toyota MR2 SW20 Rev 2 (1993)', author: 'Nominous',
    source: 'https://sketchfab.com/3d-models/toyota-mr2-sw20-rev-2-1993-2f371671ca984abea31e0f851e62918b',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // interior, wheels, plate, badges, exhaust; blade of the wing and mirrors, made again below
  discard: /^(Tire|Wheel|Brake|Seat|Dash|Climate|Pedal|Steering|Shift|Center|Carpet|RearStorage|RearTrim|Instrument|Pointer|Lightbulb|Lighter|Ashtray|Clock|Domelight|SunVisor|RearView|Glove|DoorsInterior|RoofInterior|WindshieldW|PillarA[23_]|E-Brake|ShadowPlane|LicensePlate|Exhaust\d|SpoilerAntenna|ToyotaEmblem|WheelWells|Kouki|Spoiler1|SideMirrors)/,
  widthOf: /^(Body|FrontBumper|RearBumper)/,
  heightOf: /^Body/,
  widthBelow: 0.6,
  tyres: /^Tire(Front|Back).*Tires/,
  // the foot of the sills and of the lip in one plane each, and the roof a little more curved across: nearly flat, its outline breaks up
  shape: ([x, y, z]) => [x, (z > -0.86 ? Math.max(y, z > 0.86 ? 0.15 : 0.136) : y) - 0.04 * x * x * Math.min(1, Math.max(0, (y - 1.1) / 0.08)), z],
  patch: [
    ...BAND.slice(1).map(([x, z], i): { as: string; corners: V3[] } => ({ as: 'band', corners: [[BAND[i][0], 0.6, BAND[i][1]], [x, 0.6, z], [x, 0.75, z], [BAND[i][0], 0.75, BAND[i][1]]] })),
    ...strip(REAR, AHEAD), ...strip(under(REAR), REAR), ...strip(under(AHEAD), under(REAR)), ...strip(AHEAD, under(AHEAD)),
    { as: 'mirror', corners: back }, { as: 'mirror', corners: front },
    ...back.map((p, i): { as: string; corners: V3[] } => ({ as: 'mirror', corners: [p, back[(i + 1) % 6], front[(i + 1) % 6], front[i]] })),
    // the model has no floor: without these one sees the inside of nose and tail through the arches
    ...[-1.2, 1.2].map((z): { as: string; corners: V3[] } => ({ as: 'well', corners: [[0.56, 0.15, z - 0.46], [0.56, 0.15, z + 0.42], [0.56, 0.68, z + 0.42], [0.56, 0.68, z - 0.46]] })),
    { as: 'wall', corners: [[0, 0.135, -0.86], [0.8, 0.135, -0.86], [0.8, 0.5, -0.86], [0, 0.5, -0.86]] },
  ],
  shells: [{ of: /^blade$/, tone: 'body', triangles: 24 }, { of: /^mirror$/, tone: 'body', triangles: 20 }],
  bodyTriangles: 330,
  over: 0.01,
  fill: { side: 0.05, front: 0.06, rear: 0.06, top: 0.05 },
  plugs: [
    { view: 'front', lo: [0, 0.1], hi: [0.7, 0.42], width: 0.4 },
    { view: 'rear', lo: [0, 0.1], hi: [0.75, 0.36], width: 0.4 },
    { view: 'side', lo: [-0.86, 0.33], hi: [-0.44, 0.56], width: 0.3 },
  ],
  tidy: 0.003,
  wheel: { rim: 0.63, spokes: 5, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.902], [0.25, 0.888], [0.42, 0.838], [0.6, 0.75], [0.7, 0.684], [0.52, 0.186], [0.3, 0.194], [0, 0.198]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[0.668, 0.792], [0.168, 1.116], [0.088, 1.137], [-0.05, 1.158], [-0.2, 1.166], [-0.382, 1.148], [-0.424, 0.858], [0.1, 0.826]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.402, 1.142], [-0.602, 1.092], [-0.72, 1.048], [-0.822, 1.0], [-0.872, 0.888], [-0.444, 0.86]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.822, 1], [-1, 0.888], [-0.872, 0.888]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-0.935, 0.925], [-0.856, 0.925]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'rear', of: /^(Windshield|Body|Pillar|Window|Engine)/, through: [[0, 1.138], [0.3, 1.133], [0.46, 1.112], [0.51, 1.07], [0.535, 0.99], [0.545, 0.91]], rank: 1, tone: 'glass' },
    // rear edge of the roof and the two sails beside the engine lid
    { kind: 'laid', view: 'top', through: [[0, -0.678], [0.4, -0.685], [0.496, -0.7], [0.56, -0.77], [0.605, -0.95], [0.632, -1.17], [0.622, -1.38], [0.612, -1.46]], rank: 1 },
    // T-bar: one lift-out panel on each side of a bar in the middle
    { kind: 'laid', view: 'top', through: [[0.54, 0.15], [0.085, 0.158], [0.085, -0.36], [0.55, -0.385]], rank: 1, tone: 'trim' },
    // arches and sill
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.574, 0.15], [1.568, 0.286], [1.538, 0.426], [1.478, 0.536], [1.398, 0.6], [1.308, 0.636], [1.208, 0.648], [1.118, 0.644], [1.028, 0.622], [0.938, 0.566], [0.878, 0.496], [0.838, 0.406], [0.818, 0.266], [0.818, 0.15]], rank: 1, rim: true, round: true, tol: 0.011 },
    { kind: 'trace', view: 'side', snap: 0.006, through: [[-0.836, 0.15], [-0.84, 0.266], [-0.852, 0.386], [-0.892, 0.476], [-0.962, 0.556], [-1.062, 0.612], [-1.142, 0.63], [-1.222, 0.634], [-1.322, 0.622], [-1.422, 0.582], [-1.492, 0.526], [-1.532, 0.426], [-1.572, 0.306], [-1.612, 0.22]], rank: 1, rim: true, round: true, tol: 0.011 },
    { kind: 'laid', view: 'side', through: [[0.818, 0.15], [0, 0.15], [-0.836, 0.15]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.81, 0.264], [0, 0.262], [-0.83, 0.254]], rank: 2 },
    // the black strip round the car
    { kind: 'laid', view: 'side', through: [[0.915, 0.55], [0, 0.578], [-0.955, 0.598]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-1.43, 0.616], [-1.7, 0.626]], rank: 1, tone: 'trim' },
    // door, its handle, the intake ahead of the rear wheel with its slat
    { kind: 'laid', view: 'side', through: [[0.668, 0.79], [0.71, 0.74], [0.735, 0.6], [0.725, 0.42], [0.69, 0.264]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.424, 0.858], [-0.47, 0.76], [-0.478, 0.66], [-0.462, 0.5], [-0.43, 0.36], [-0.388, 0.26]], rank: 1 },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.42, 0.685], [-0.42, 0.738], [-0.24, 0.735], [-0.23, 0.7], [-0.26, 0.68]]), rank: 2 },
    { kind: 'laid', view: 'side', through: shut<P2>([[-0.822, 0.535], [-0.56, 0.53], [-0.5, 0.49], [-0.468, 0.385], [-0.6, 0.366], [-0.73, 0.378], [-0.79, 0.44]]), rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-0.8, 0.46], [-0.492, 0.455]], rank: 2, filled: true },
    // bonnet, and the lids of the pop-up headlamps in its corners
    { kind: 'laid', view: 'top', through: [[0, 1.836], [0.4, 1.828], [0.6, 1.808], [0.646, 1.76], [0.67, 1.55], [0.7, 1.15], [0.71, 0.775], [0.6, 0.86], [0.45, 0.945], [0.3, 0.99], [0, 1.004]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.396, 1.828], [0.396, 1.58], [0.41, 1.566], [0.668, 1.55]], rank: 1 },
    // nose: turn lamp with the side marker behind it, mouth with the bar and the fog lamps, lip
    { kind: 'free', through: shut(TURN), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: shut<P2>([[1.76, 0.512], [1.55, 0.524], [1.56, 0.494], [1.76, 0.478]]), rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.386], [0.3, 0.394], [0.5, 0.398], [0.565, 0.386], [0.565, 0.33], [0.5, 0.236], [0.3, 0.23], [0, 0.23]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.306], [0.35, 0.306]], rank: 1, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.162], [0.5, 0.162], [0.8, 0.162]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[2.02, 0.162], [1.8, 0.162], [1.574, 0.162]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[2.0, 0.256], [1.8, 0.262], [1.58, 0.264]], rank: 1, filled: true },
    // tail: engine lid with its two louvred vents, base of the wing
    { kind: 'laid', view: 'top', through: shut<P2>([[0.062, -0.915], [0.382, -0.915], [0.382, -1.44], [0.062, -1.44]]), rank: 1 },
    ...[-1.02, -1.125, -1.23, -1.335].map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0.062, z], [0.382, z]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'side', through: [[-1.86, 0.822], [-1.7, 0.83], [-1.4, 0.845], [-1.27, 0.86], [-1.235, 0.88]], rank: 2 },
    // the band of the lamps, from side to side, and round the corner
    { kind: 'free', through: [...BAND.slice(0, -1).map(([x]) => onBand(x, HIGH)), [0.811, LOW, -1.7], ...BAND.slice(0, -1).reverse().map(([x]) => onBand(x, LOW))], rank: 1 },
    ...[LENS[0], LENS[3]].map((x): LineRule => ({ kind: 'free', through: [onBand(x, LOW), onBand(x, HIGH)], rank: 1 })),
    // bumper, plate, tail pipes
    { kind: 'free', through: [[0, 0.552, -2.084], [0.4, 0.552, -2.078], [0.56, 0.552, -2.06], [0.66, 0.551, -2.052], [0.732, 0.55, -2.01], [0.782, 0.549, -1.852], [0.812, 0.549, -1.74], [0.844, 0.549, -1.54]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.51], [0.178, 0.51], [0.178, 0.358], [0, 0.358]], rank: 2, filled: true },
    { kind: 'laid', view: 'rear', through: [[0, 0.25], [0.4, 0.25], [0.7, 0.23]], rank: 1, filled: true },
    { kind: 'laid', view: 'side', through: [[-1.98, 0.23], [-1.8, 0.224], [-1.612, 0.22]], rank: 1, filled: true },
    { kind: 'free', through: shut(round(0.53, 0.29, 0.042, 10)).map(([x, y]): V3 => [x, y, -2]), rank: 1, tone: 'chrome' },
    // blade of the wing, mirrors
    { kind: 'free', through: [...REAR, ...[...AHEAD].reverse()].map(([x, y, z]): V3 => [x, y + 0.003, z]), rank: 1 },
    { kind: 'free', through: under(REAR).map(([x, y, z]): V3 => [x, y, z - 0.003]), rank: 2 },
    { kind: 'free', through: shut(back).map(([x, y, z]): V3 => [x, y, z - 0.003]), rank: 1 },
    { kind: 'free', through: [2, 4, 5].flatMap((i, k): V3[] => (k === 1 ? [front[2], front[4]] : [back[i]])).map(([x, y, z]): V3 => [x + 0.004, y, z]), rank: 1 },
  ],
  lamps: {
    head: [[[0.372, 0.35], [0.52, 0.35], [0.52, 0.31], [0.475, 0.262], [0.372, 0.262]]],
    tail: [box(LENS[0] + 0.012, LENS[1] - 0.008, LOW + 0.014, HIGH - 0.014), box(LENS[2] + 0.008, LENS[3] - 0.012, LOW + 0.014, HIGH - 0.014)],
    reverse: [box(LENS[1] + 0.004, LENS[2] - 0.004, LOW + 0.02, HIGH - 0.02)],
  },
};
