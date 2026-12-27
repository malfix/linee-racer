import type { HandMade } from './build';
import { crowned, type LineRule, type Recipe } from './fromModel';
import { Panels } from './land-rover-defender-90';
import type { V3 } from './views';

type P = [number, number];
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], LEFT: V3 = [1, 0, 0], RIGHT: V3 = [-1, 0, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
const circle = (x: number, y: number, r: number, n = 14): P[] =>
  Array.from({ length: n + 1 }, (_, i): P => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

/** a bumper: a bright blade and the black ends that wrap round the corners. `plan`: x and z of its outer edge from the middle, the blade ends at the third point */
function bumper(c: HandMade, plan: P[], y0: number, y1: number, back: number): void {
  const out = plan[0][1] > 0 ? AHEAD : BACK;
  const at = (y: number, from: number, to: number): V3[] => plan.slice(from, to).map(([x, z]): V3 => [x, y, z]);
  for (const [from, to, tone] of [[0, 3, 'chrome'], [2, 5, 'trim']] as const) {
    const lo = at(y0, from, to), hi = at(y1, from, to), p = new Panels();
    for (let i = 1; i < lo.length; i++) p.face([lo[i - 1], lo[i], hi[i], hi[i - 1]], from + i === 4 ? LEFT : out);
    const inner = (y: number): V3[] => [[plan[to - 1][0], y, back], [plan[from][0], y, back]];
    p.face([...hi, ...inner(y1)], UP).face([...lo, ...inner(y0)], DOWN);
    c.shell({ v: p.v, t: p.t }, tone);
    c.line(hi, 1, tone);
    c.line(lo, 1, tone);
    if (tone === 'trim') for (const i of [0, 1, 2]) c.line([lo[i], hi[i]], i === 1 ? 2 : 1, tone);
  }
}

function byHand(c: HandMade): void {
  bumper(c, [[0, 1.776], [0.35, 1.768], [0.68, 1.742], [0.754, 1.732], [0.81, 1.5]], 0.456, 0.584, 1.48);
  bumper(c, [[0, -1.938], [0.35, -1.932], [0.66, -1.91], [0.744, -1.902], [0.81, -1.625]], 0.504, 0.622, -1.6);
  // the small bright mirror of the first cars, on its stalk
  const plate = (z: number): V3[] => [[0.8, 1.1, z], [0.92, 1.1, z - 0.02], [0.92, 1.2, z - 0.02], [0.8, 1.2, z]];
  const m = new Panels(), behind = plate(0.33), front = plate(0.37);
  m.face(behind, BACK).face(front, AHEAD);
  ([[0, DOWN], [1, LEFT], [2, UP], [3, RIGHT]] as const).forEach(([i, out]) => m.face([behind[i], behind[(i + 1) % 4], front[(i + 1) % 4], front[i]], out));
  c.shell({ v: m.v, t: m.t }, 'chrome');
  c.line([...behind, behind[0]], 1, 'chrome');
  c.line([...front, front[0]], 2, 'chrome');
  c.line([[0.79, 1.04, 0.38], [0.84, 1.1, 0.35]], 2, 'chrome');
}

/** points along an edge of a tail lamp, which is not flat: drawn from corner to corner it would run under the surface */
const across = (from: number, to: number, y: number): P[] => Array.from({ length: 6 }, (_, i): P => [from + ((to - from) * i) / 5, y]);

/** the bars of the grille */
const BARS = [0.788, 0.75, 0.712, 0.674, 0.636];

/**
 * Lada Niva, the first one (VAZ-2121, 1977), from the model by Greg McKechnie: horizontal tail lamps and a tailgate that ends
 * over the number plate. Its proportions are within 2% of the published size. The large black mirrors, which are later, give way to
 * the small bright ones seen in photographs; the bumpers, bright with black ends, are made again of flat faces. The windows,
 * half open in the model, are shut, and so is the underside, where the surface would stay open.
 */
export const NIVA: Recipe = {
  id: 'lada-niva',
  credit: {
    title: 'Lada Niva', author: 'Greg McKechnie',
    source: 'https://sketchfab.com/3d-models/lada-niva-26ebf5872bce4ff4ad2baee41882d6b2',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  discard: /\/(niva_interior|niva_interior_shell|niva_chassis|niva_needle|niva_mirror)$|^(wiper|badge|number_plate|tailgate_h|rearview|mirror|front_bumper|rear_bumper|door_handle|side_repeater)/,
  widthOf: /^(bodyshell|door_skin)_low/,
  tyres: /^wheel_low/,
  patch: [
    // the pane of the door
    { as: 'pane', corners: [[0.725, 1.07, -0.48], [0.725, 1.07, 0.44], [0.665, 1.42, 0.19], [0.65, 1.51, 0], [0.65, 1.51, -0.48]] },
    // the box between the wheels, as low as the sills; flat undersides of nose and tail; a wall behind each wheel, up to the arch
    { as: 'floor', corners: [[0, 0.308, -0.69], [0.71, 0.308, -0.69], [0.71, 0.308, 0.722], [0, 0.308, 0.722]] },
    ...[0.722, -0.69].map((z) => ({ as: 'floor', corners: [[0, 0.308, z], [0.715, 0.308, z], [0.74, 0.5, z], [0, 0.5, z]] as V3[] })),
    { as: 'wall', corners: [[0.5, 0.46, 0.7], [0.5, 0.46, 1.62], [0.5, 0.88, 1.62], [0.5, 0.88, 0.7]] },
    { as: 'wall', corners: [[0.5, 0.48, -0.68], [0.5, 0.48, -1.75], [0.5, 0.84, -1.75], [0.5, 0.84, -0.68]] },
  ],
  // the lips of the arches stand 3 cm out of a flat flank: at this size the step is only stray outlines, so it is half as high
  // and the roof is almost flat between the pillars, where few triangles break its outline: domed by 3 cm
  // the body ends behind the rear bumper, not under it
  // the roof rounder by 3 cm: its outline broke into dashes
  shape: crowned({ from: 1.57, side: 0.63, at: -0.59, half: 0.83 }, { down: 0.03 }, ([x, y, z]) => [
    y < 0.95 && Math.abs(x) > 0.805 ? Math.sign(x) * (0.805 + (Math.abs(x) - 0.805) * 0.4) : x,
    (z < -1.72 ? Math.max(y, 0.52) : y) + 0.03 * Math.max(0, Math.min(1, (y - 1.52) / 0.08)) * Math.max(0, 1 - (x / 0.66) ** 2) * Math.max(0, 1 - ((z + 0.6) / 1) ** 2), z]),
  shells: [],
  bodyTriangles: 470,
  fill: { side: 0.03, front: 0.05, rear: 0.05, top: 0.03 },
  over: 0.01,
  tidy: 0.0025,
  wheel: { rim: 0.6, spokes: 0, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.554], [0.276, 1.55], [0.546, 1.536], [0.59, 1.51], [0.666, 1.11], [0.396, 1.128], [0, 1.136]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.464, 1.48], [-0.448, 1.5], [-0.054, 1.486], [0.086, 1.46], [0.176, 1.39], [0.416, 1.09], [-0.464, 1.09], [-0.464, 1.48]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-1.37, 1.13], [-1.284, 1.41], [-1.244, 1.464], [-1.154, 1.488], [-0.574, 1.496], [-0.544, 1.47], [-0.544, 1.09], [-1.338, 1.09], [-1.37, 1.13]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.464], [0.492, 1.458], [0.51, 1.438], [0.546, 1.11], [0.528, 1.09], [0, 1.096]], rank: 1, tone: 'glass' },
    // arches and sill in one line, and the flares round them
    { kind: 'trace', view: 'side', snap: 0.004, through: [[-1.5, 0.474], [-1.45, 0.58], [-1.374, 0.674], [-1.294, 0.734], [-1.184, 0.77], [-1.088, 0.776], [-0.988, 0.762], [-0.904, 0.73], [-0.83, 0.676], [-0.764, 0.6], [-0.72, 0.51], [-0.698, 0.398], [-0.69, 0.306], [0.724, 0.306], [0.724, 0.398], [0.736, 0.49], [0.77, 0.59], [0.826, 0.69], [0.906, 0.77], [1.006, 0.81], [1.116, 0.822], [1.206, 0.81], [1.306, 0.77], [1.386, 0.7], [1.45, 0.6], [1.474, 0.454]], rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[-1.52, 0.6], [-1.42, 0.72], [-1.3, 0.79], [-1.09, 0.822], [-0.92, 0.786], [-0.8, 0.71], [-0.7, 0.58], [-0.66, 0.44], [0.69, 0.44], [0.71, 0.56], [0.79, 0.72], [0.89, 0.814], [1.0, 0.856], [1.116, 0.864], [1.23, 0.852], [1.35, 0.796], [1.44, 0.7], [1.49, 0.6]], rank: 2 },
    // the two creases of the flank; the upper one runs on as the edge of the bonnet
    { kind: 'laid', view: 'side', through: [[-1.72, 0.912], [-1.114, 0.926], [0.478, 0.926], [1.606, 0.922]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-1.7, 0.864], [-1.114, 0.868], [1.6, 0.868]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[0.71, 0.922], [0.636, 1.05]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.77, 0.648], [0.4, 0.662], [0, 0.668]], rank: 1 },
    // waist: from the tail under the windows and along the wing to the nose
    { kind: 'laid', view: 'top', through: [[0.774, 0.62], [0.762, 1.1], [0.742, 1.5], [0.72, 1.6]], rank: 1 },
    // gutter over the doors, down the windscreen pillar and down the edge of the tail
    { kind: 'laid', view: 'side', through: [[0.48, 1.07], [0.182, 1.51], [0.106, 1.548], [-0.054, 1.566], [-0.494, 1.576], [-1.114, 1.566], [-1.374, 1.53], [-1.45, 1.47]], rank: 1 },
    // the three air slots of the rear pillar, one over the other
    ...[1.23, 1.3, 1.37].map((y): LineRule => ({ kind: 'laid', view: 'side', through: ([[0, 0], [0.018, 0.05], [0.048, 0.05], [0.03, 0], [0, 0]] as P[]).map(([z, h]): P => [z - 1.47 + (y - 1.23) * 0.36, y + h]), rank: 2, tone: 'trim' })),
    // door and its handle
    { kind: 'laid', view: 'side', through: [[-0.5, 1.56], [-0.5, 1.07], [-0.524, 1.05], [-0.524, 0.66], [-0.508, 0.55], [-0.474, 0.46], [-0.438, 0.444], [0.436, 0.444], [0.472, 0.47], [0.478, 0.51], [0.478, 0.7], [0.478, 0.866], [0.478, 0.926], [0.478, 1], [0.478, 1.06]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.44, 1.01], [-0.32, 1.01], [-0.32, 0.975], [-0.44, 0.975], [-0.44, 1.01]], rank: 2, tone: 'chrome' },
    // the raised middle of the bonnet
    { kind: 'laid', view: 'top', through: [[0.386, 1.2], [0.386, 0.79], [0, 0.79]], rank: 3 },
    // nose: edge of the bonnet, indicators over the grille, the black panel with lamps and grille
    { kind: 'laid', view: 'front', through: [[0, 0.922], [0.376, 0.922], [0.73, 0.922]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.456, 0.945], [0.692, 0.945], [0.692, 0.866], [0.456, 0.866], [0.456, 0.945]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.848], [0.692, 0.844], [0.712, 0.82], [0.702, 0.67], [0.67, 0.6]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.43, 0.844], [0.43, 0.6]], rank: 1, tone: 'trim' },
    ...BARS.map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.43, y]], rank: 2, tone: 'trim' })),
    // tail: the lid with its hollow, the band of lamps and plate
    { kind: 'laid', view: 'rear', through: [[0, 1.514], [0.556, 1.506], [0.588, 1.48], [0.652, 0.86], [0.636, 0.834], [0, 0.838]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.91], [0.506, 0.91], [0.566, 0.946], [0.59, 1.05]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0.272, 0.81], [0.676, 0.808], [0.692, 0.786], [0.686, 0.67], [0.66, 0.636]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.54, 0.784], [0.54, 0.66]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.8], [0.262, 0.8], [0.262, 0.646], [0, 0.646]], rank: 3, tone: 'trim' },
  ],
  extra: byHand,
  lamps: {
    head: [circle(0.572, 0.714, 0.1)],
    tail: [[...across(0.37, 0.652, 0.784), ...across(0.652, 0.37, 0.66)]],
    reverse: [[[0.296, 0.784], [0.355, 0.784], [0.355, 0.66], [0.296, 0.66]]],
  },
};
