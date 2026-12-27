import type { LineRule, Recipe } from './fromModel';
import type { Mesh } from './hull';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** two rings of the same number of corners joined into one closed piece, its faces outwards; `open`: these sides of the ring lie on the middle of the car and are left out */
function between(a: V3[], b: V3[], caps: [number, number, number][], open: number[] = []): Mesh {
  const n = a.length, t: Mesh['t'] = [...caps, ...caps.map(([i, j, k]): [number, number, number] => [k + n, j + n, i + n])];
  for (let i = 0; i < n; i++) if (!open.includes(i)) { const j = (i + 1) % n; t.push([j, i, i + n], [j, i + n, j + n]); }
  const v = [...a, ...b];
  // the volume says which way the faces look
  const vol = t.reduce((s, [i, j, k]) => {
    const [p, q, r] = [v[i], v[j], v[k]];
    return s + p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]);
  }, 0);
  return { v, t: vol > 0 ? t : t.map(([i, j, k]) => [i, k, j]) };
}

/**
 * The upper wing seen from above, round its left half: distance from the middle, height of its upper and lower face, place along
 * the car. Along the back edge from the middle outwards, then forwards along the arm to the hatch, and back on the inside.
 */
const BLADE: [number, number, number, number][] = [
  [0, 1.215, 1.154, -2.178], [0.3, 1.213, 1.152, -2.165], [0.5, 1.21, 1.148, -2.144], [0.61, 1.202, 1.142, -2.108], [0.652, 1.184, 1.136, -2.052], [0.658, 1.17, 1.135, -1.98],
  [0.646, 1.16, 1.137, -1.83], [0.606, 1.157, 1.139, -1.65], [0.553, 1.158, 1.139, -1.49], [0.506, 1.158, 1.139, -1.49],
  [0.497, 1.156, 1.139, -1.8], [0.46, 1.156, 1.139, -1.838], [0.3, 1.156, 1.139, -1.858], [0, 1.157, 1.139, -1.876],
];
const top = BLADE.map(([x, y, , z]): V3 => [x, y, z]), under = BLADE.map(([x, , y, z]): V3 => [x, y, z]);
const BLADE_FACES: [number, number, number][] = [[0, 1, 12], [0, 12, 13], [1, 2, 11], [1, 11, 12], [2, 3, 11], [3, 4, 11], [4, 5, 11], [5, 6, 11], [6, 10, 11], [6, 7, 10], [7, 8, 9], [7, 9, 10]];

/** the pillar in the middle, from the side: place along the car, height */
const PILLAR: P2[] = [[-1.915, 0.94], [-1.888, 1.145], [-2.1, 1.145], [-2.02, 1.075], [-2.0, 1.02], [-2.012, 0.94]];

/** a door mirror: its front face, then its glass */
const FACE: V3[] = [[0.75, 0.892, 0.552], [0.902, 0.898, 0.53], [0.902, 0.982, 0.53], [0.75, 0.984, 0.552]];
const GLASS: V3[] = [[0.74, 0.886, 0.488], [0.914, 0.892, 0.488], [0.914, 0.99, 0.488], [0.74, 0.992, 0.488]];

/** the opening of an arch over its upper half, from front to rear */
const FRONT_ARCH: P2[] = [[1.634, 0.212], [1.63, 0.29], [1.606, 0.37], [1.578, 0.45], [1.54, 0.514], [1.484, 0.566], [1.42, 0.594], [1.36, 0.604], [1.304, 0.606], [1.24, 0.598], [1.17, 0.576], [1.106, 0.538], [1.054, 0.484], [1.014, 0.41], [0.996, 0.33], [0.986, 0.222]];
const REAR_ARCH: P2[] = [[-0.942, 0.222], [-0.944, 0.37], [-0.966, 0.442], [-1.012, 0.512], [-1.074, 0.576], [-1.13, 0.61], [-1.2, 0.638], [-1.288, 0.648], [-1.37, 0.64], [-1.45, 0.61], [-1.524, 0.56], [-1.566, 0.508], [-1.598, 0.44], [-1.626, 0.35], [-1.652, 0.256]];

/** points of the finished drawing put right, from and to: a few triangles cut these corners */
const MOVED: [V3, V3][] = [
  // the foot of the door in front, above the sill that rises there: lower down, a triangle was folded over and its edge crossed the sill
  [[0.77, 0.354, 0.824], [0.774, 0.392, 0.824]],
  // the lines of the bumper and the foot of the lamp meet at the corner of the tail
  [[0.78, 0.566, -2.154], [0.804, 0.566, -2.134]], [[0.8, 0.566, -2.1], [0.804, 0.566, -2.134]],
  [[0.79, 0.53, -2.158], [0.814, 0.53, -2.144]], [[0.81, 0.528, -2.13], [0.814, 0.53, -2.144]],
  [[0.78, 0.592, -2.066], [0.782, 0.592, -2.1]],
];
const settled = (p: V3): V3 => MOVED.find(([from]) => from.every((v, k) => Math.abs(v - p[k]) < 0.004))?.[1] ?? p;

/**
 * Ford Sierra RS500 Cosworth, the road car, from the model by TheTallOne. It
 * is the RS500 and not the plain three-door Cosworth: a second lip under the
 * big wing and, next to the indicators, a grille where that has fog lamps.
 * The wing and the mirrors are made again with flat faces, because a few
 * triangles of the model lose their edges. Ford's oval, the number plates, the
 * wipers and the sunroof are left out.
 */
export const SIERRA_RS500: Recipe = {
  id: 'ford-sierra-rs500',
  credit: {
    title: 'Ford Sierra Cosworth RS500', author: 'TheTallOne',
    source: 'https://sketchfab.com/3d-models/ford-sierra-cosworth-rs500-4ce93fca01c2461fa27a6dcab7b01aaf',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  split: [
    { of: /^TrunkDoor.*Exterior1$/, lo: [0, 1.122, -2.3], hi: [0.8, 1.3, -1.5], as: 'gone' },
    { of: /^TrunkDoor.*Exterior1$/, lo: [0, 0.965, -2.2], hi: [0.12, 1.14, -1.86], as: 'gone' },
    { of: /^Door(Left|Right)_/, lo: [0.728, 0.86, 0.42], hi: [1.1, 1.02, 0.64], as: 'gone' },
    // the badge and the lock on the tail
    { of: /^TrunkDoor.*Exterior[12]$/, lo: [0, 0.75, -2.4], hi: [0.68, 0.88, -2.201], as: 'gone' },
  ],
  // the walls behind the wheels: the arches are longer than the tool closes by itself, and it would see through the car
  // and a wall across the car under the floor, for the same reason: from behind it saw the back of the front spoiler
  patch: [
    ...[1.3, -1.3].map((z) => ({ as: 'wall', corners: [[0.57, 0.222, z + 0.42], [0.57, 0.7, z + 0.42], [0.57, 0.7, z - 0.42], [0.57, 0.222, z - 0.42]] as V3[] })),
    { as: 'wall', corners: [[0, 0.21, -0.95], [0.8, 0.21, -0.95], [0.8, 0.3, -0.95], [0, 0.3, -0.95]] },
  ],
  // the foot of the sill straight and upright from arch to arch: the model's rises in the middle, and its edge came and went beside the line
  // And the panel under the lip leans out to meet it: a few triangles do not keep so shallow an overhang.
  // And the roof is almost flat, and seen from behind its outline broke: domed by 1.2 cm in the middle.
  shape: ([x, y, z]) => {
    if (Math.abs(z) < 0.94 && y < 0.3 && Math.abs(x) > 0.6) return [Math.sign(x) * 0.815, y < 0.265 ? 0.224 : y, z];
    if (z < -2.08 && y > 0.77 && y < 0.955 && Math.abs(x) < 0.7) return [x, y, Math.min(z, -2.247 + 0.135 * x * x + 0.05 * Math.max(0, 1 - (y - 0.77) / 0.12))];
    return [x, y + 0.012 * Math.max(0, Math.min(1, (y - 1.29) / 0.05)) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - ((z + 0.45) / 0.8) ** 4), z];
  },
  after: settled,
  discard: /Interior1$|^Wheel|^Wiper|^UnderStuff|^Puller|^Bottom|^DoorHandle|^gone$/,
  widthOf: /^(ModSide|Frame|Bumper).*Exterior1$/,
  tyres: /^Wheel.*Exterior2$/,
  shells: [],
  bodyTriangles: 310,
  tidy: 0.004,
  // wide enough to close the lamps, the intakes and the recess of the plate: their edges are lines
  fill: { side: 0.05, front: 0.1, rear: 0.08, top: 0.05 },
  // the cross-spoke wheel, with fewer spokes than the real one
  wheel: { rim: 0.65, spokes: 10, grooves: 0 },
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // glass
    { kind: 'outline', view: 'front', of: /^Frame.*Glass$/, rank: 1, tone: 'glass', tol: 0.008 },
    { kind: 'outline', view: 'top', of: /^TrunkDoor.*Glass$/, rank: 1, tone: 'glass', alone: true, tol: 0.008 },
    { kind: 'outline', view: 'side', of: /^(DoorLeft|Frame).*Glass$/, rank: 1, tone: 'glass', parts: 2, tol: 0.006 },
    // arches and their flares, sill
    { kind: 'trace', view: 'side', snap: 0.004, through: FRONT_ARCH, rank: 1, rim: true, clear: 0.03, round: true, tol: 0.003 },
    { kind: 'trace', view: 'side', snap: 0.004, through: REAR_ARCH, rank: 1, rim: true, clear: 0.03, round: true, tol: 0.003 },
    { kind: 'laid', view: 'side', through: [[1.6, 0.506], [1.55, 0.58], [1.476, 0.64], [1.38, 0.676], [1.276, 0.686], [1.17, 0.67], [1.076, 0.634], [1.01, 0.58], [0.956, 0.526], [0.914, 0.43], [0.876, 0.366], [0.836, 0.34], [0.4, 0.34], [0, 0.34], [-0.4, 0.34], [-0.784, 0.34], [-0.856, 0.36], [-0.9, 0.45], [-0.944, 0.546], [-0.98, 0.6], [-1.044, 0.656], [-1.16, 0.706], [-1.288, 0.724], [-1.42, 0.704], [-1.544, 0.664], [-1.62, 0.582]], rank: 1 },
    { kind: 'free', through: [[0.822, 0.22, 0.986], [0.82, 0.22, 0], [0.822, 0.22, -0.942]], rank: 1 },
    // the strip along the side, the shoulder
    { kind: 'laid', view: 'side', through: [[0.956, 0.532], [0, 0.532], [-0.936, 0.532]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[1.9, 0.696], [1.35, 0.73], [0.73, 0.748], [-0.59, 0.754], [-1.3, 0.768], [-2.04, 0.774]], rank: 2 },
    // door
    { kind: 'laid', view: 'side', through: [[-0.532, 1.3], [-0.532, 0.87], [-0.56, 0.82], [-0.596, 0.75], [-0.592, 0.386], [0.724, 0.376], [0.732, 0.56], [0.732, 0.91]], rank: 2 },
    { kind: 'laid', view: 'side', through: shut([[-0.492, 0.772], [-0.492, 0.814], [-0.364, 0.814], [-0.364, 0.772]]), rank: 3, tone: 'trim' },
    // bonnet, with the two louvres that only the Cosworths have
    { kind: 'laid', view: 'top', through: [[0, 1.984], [0.3, 1.956], [0.5, 1.914], [0.62, 1.874], [0.646, 1.3], [0.65, 0.99], [0.628, 0.766], [0.45, 0.804], [0.2, 0.838], [0, 0.846]], rank: 1 },
    { kind: 'laid', view: 'top', through: shut([[0.406, 1.6], [0.406, 1.762], [0.534, 1.762], [0.534, 1.6]]), rank: 1, tone: 'trim' },
    ...[1.655, 1.708].map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0.41, z], [0.53, z]], rank: 2, tone: 'trim' })),
    // nose: the small grille between the lamps
    { kind: 'laid', view: 'front', through: [[0, 0.626], [0.2, 0.626], [0.168, 0.514], [0, 0.514]], rank: 1, filled: true },
    ...[0.588, 0.552].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.176, y]], rank: 2, tone: 'trim', filled: true })),
    // bumper: its top edge and black strip all round, the grille and the indicator, the two slots, the spoiler
    { kind: 'laid', view: 'front', through: [[0, 0.504], [0.4, 0.504], [0.62, 0.504], [0.74, 0.504]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.96, 0.504], [1.8, 0.504], [1.602, 0.504]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.474], [0.4, 0.474], [0.62, 0.474], [0.74, 0.474]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[1.96, 0.474], [1.8, 0.474], [1.586, 0.474]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'front', through: shut([[0.71, 0.455], [0.47, 0.455], [0.47, 0.376], [0.71, 0.376]]), rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0.63, 0.455], [0.63, 0.376]], rank: 2, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.396], [0.37, 0.396], [0.4, 0.38], [0.4, 0.352], [0.37, 0.336], [0, 0.336]], rank: 1, filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.312], [0.39, 0.312], [0.386, 0.28], [0.36, 0.272], [0, 0.272]], rank: 2, tone: 'trim', filled: true },
    { kind: 'laid', view: 'front', through: [[0, 0.216], [0.4, 0.216], [0.7, 0.216]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.96, 0.216], [1.8, 0.216], [1.634, 0.216]], rank: 1 },
    // tail: the lip under the wing, the lid, the recess of the plate, the bumper
    { kind: 'free', through: [[0, 0.956, -2.252], [0.3, 0.956, -2.238], [0.5, 0.955, -2.216], [0.62, 0.954, -2.194], [0.67, 0.953, -2.18], [0.715, 0.95, -2.152], [0.738, 0.946, -2.1], [0.742, 0.942, -2.03]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.925], [0.4, 0.925], [0.66, 0.925]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0.65, 0.92], [0.642, 0.736]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.736], [0.39, 0.736]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.566], [0.2, 0.566], [0.4, 0.566], [0.66, 0.566], [0.78, 0.566]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-2.1, 0.566], [-1.8, 0.565], [-1.55, 0.563]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.532], [0.4, 0.532], [0.66, 0.532], [0.79, 0.53]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-2.13, 0.53], [-1.8, 0.526], [-1.58, 0.522]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0, 0.29], [0.4, 0.29], [0.7, 0.29]], rank: 1 },
    { kind: 'free', through: [[0.76, 0.281, -2.06], [0.79, 0.272, -1.9], [0.81, 0.248, -1.645]], rank: 1 },
  ],
  lamps: {
    head: [[[0.238, 0.514], [0.44, 0.514], [0.64, 0.514], [0.654, 0.53], [0.654, 0.672], [0.638, 0.692], [0.44, 0.692], [0.238, 0.692]]],
    tail: [[[0.392, 0.592], [0.48, 0.592], [0.56, 0.592], [0.64, 0.592], [0.7, 0.592], [0.74, 0.592], [0.768, 0.592], [0.768, 0.728], [0.738, 0.73], [0.7, 0.73], [0.64, 0.73], [0.56, 0.73], [0.48, 0.73], [0.392, 0.73]]],
    reverse: null,
  },
  extra: (c) => {
    c.shell(between(top, under, BLADE_FACES, [13]), 'body');
    const out = 0.003;
    c.line(top.map(([x, y, z]): V3 => [x, y + out, z]).slice(0, 10), 1);
    c.line(top.map(([x, y, z]): V3 => [x, y + out, z]).slice(9), 1);
    c.line(under.map(([x, y, z], i): V3 => [x, y - out, i < 4 ? z - out : z]).slice(0, 8), 1);
    // the flap that the RS500 has along the back edge
    c.line([0, 1, 2, 3].map((i): V3 => [top[i][0], top[i][1] - 0.024, top[i][2] - out]), 2, 'trim');
    const side = (x: number): V3[] => PILLAR.map(([z, y]) => [x, y, z]);
    c.shell(between(side(0.03), side(-0.03), [[0, 1, 4], [0, 4, 5], [1, 2, 3], [1, 3, 4]]), 'body', false);
    for (const x of [0.032, -0.032]) {
      c.line(side(x).slice(2), 1, 'body', false);
      c.line(side(x).slice(0, 2), 1, 'body', false);
    }
    c.shell(between(FACE, GLASS, [[0, 1, 2], [0, 2, 3]]), 'body');
    c.line([...GLASS, GLASS[0]], 1);
    c.line([GLASS[1], FACE[1], FACE[2], GLASS[2]], 2);
    c.line([FACE[2], FACE[3], GLASS[3]], 2);
    c.line([[0.745, 0.91, 0.52], [0.7, 0.9, 0.54]], 2);
  },
};
