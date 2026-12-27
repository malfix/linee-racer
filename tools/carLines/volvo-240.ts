import type { HandMade } from './build';
import type { LineRule, Recipe } from './fromModel';
import { Panels } from './land-rover-defender-90';
import type { V3 } from './views';

type P = [number, number];
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], LEFT: V3 = [1, 0, 0], RIGHT: V3 = [-1, 0, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
/** half an ellipse from its front foot over the top to its rear one */
const arch = (z: number, y: number, a: number, b: number, n = 16): P[] =>
  Array.from({ length: n + 1 }, (_, i): P => [z + a * Math.cos((i / n) * Math.PI), y + b * Math.sin((i / n) * Math.PI)]);

/** the arches of the drawing */
const FRONT = arch(1.29, 0.3, 0.4, 0.385), REAR = { z: -1.35, y: 0.3, a: 0.365, b: 0.36 };
/** the edge of the rear arch in the model: it runs far back behind the wheel, where the car's is round */
const EDGE: P[] = [[-0.9, 0.3], [-0.998, 0.38], [-1.04, 0.509], [-1.094, 0.569], [-1.17, 0.609], [-1.3, 0.635], [-1.4, 0.619], [-1.506, 0.575], [-1.68, 0.409], [-1.79, 0.295], [-1.85, 0.2]];

/** a point near the edge of the rear arch, moved in or out with it */
function rounded([x, y, z]: V3): V3 {
  if (Math.abs(x) < 0.6 || y > 0.85 || Math.abs(z - REAR.z) > 0.75) return [x, y, z];
  const dz = z - REAR.z, dy = Math.max(0.005, y - REAR.y), r = Math.hypot(dz, dy), c = dz / r, s = dy / r;
  let was = 0;
  for (let i = 1; i < EDGE.length; i++) {
    const a = [EDGE[i - 1][0] - REAR.z, EDGE[i - 1][1] - REAR.y], b = [EDGE[i][0] - REAR.z, EDGE[i][1] - REAR.y];
    const ka = c * a[1] - s * a[0], kb = c * b[1] - s * b[0];
    if (ka * kb > 0 || ka === kb) continue;
    const t = ka / (ka - kb), at = c * (a[0] + t * (b[0] - a[0])) + s * (a[1] + t * (b[1] - a[1]));
    if (at > 0) was = at;
  }
  if (!was || r < was - 0.03) return [x, y, z];
  const is = 1 / Math.hypot(c / REAR.a, s / REAR.b), k = (is - was) * Math.max(0, Math.min(1, 1 - (r - was) / 0.2));
  return [x, y + s * k, z + c * k];
}

/** arches and lower edge of the body, one line from bumper to bumper, and how far out the flank is at a height */
const EDGE_LINE: P[] = [[1.72, 0.29], ...FRONT, [0.88, 0.265], [-0.98, 0.265], ...arch(REAR.z, REAR.y, REAR.a, REAR.b), [-1.8, 0.31], [-2.13, 0.319]];
const flank = (y: number): number => 0.866 - 0.62 * Math.max(0, 0.62 - y) ** 1.8;

/** a black bumper: one blade that wraps round the corner to the side. `plan`: x and z of its outer edge from the middle */
function bumper(c: HandMade, plan: P[], y0: number, y1: number, back: number): void {
  const out = back < 0 ? BACK : AHEAD, n = plan.length;
  const at = (y: number): V3[] => plan.map(([x, z]) => [x, y, z]);
  const lo = at(y0), hi = at(y1), p = new Panels();
  for (let i = 1; i < n; i++) p.face([lo[i - 1], lo[i], hi[i], hi[i - 1]], i === n - 1 ? LEFT : out);
  const inner = (y: number): V3[] => [[0.6, y, plan[n - 1][1]], [0.6, y, back], [0, y, back]];
  p.face([...hi, ...inner(y1)], UP).face([...lo, ...inner(y0)], DOWN);
  c.shell({ v: p.v, t: p.t }, 'trim');
  c.line([...hi, lo[n - 1]], 1, 'trim');
  c.line(lo, 1, 'trim');
  c.line(at(y0 + (y1 - y0) * 0.6).map(([x, y, z]) => [x + 0.003, y, z + 0.003 * Math.sign(back)]), 3, 'trim');
}

function byHand(c: HandMade): void {
  bumper(c, [[0, 2.266], [0.32, 2.262], [0.69, 2.2], [0.785, 2.13], [0.822, 1.76]], 0.372, 0.506, 2.05);
  bumper(c, [[0, -2.518], [0.485, -2.5], [0.69, -2.44], [0.765, -2.33], [0.816, -2.01]], 0.4, 0.54, -2.3);
  // the bar across the grille, from low on the car's right to high on its left, without the badge it carries
  c.line([[-0.162, 0.542, 2.18], [0.138, 0.782, 2.18], [0.162, 0.782, 2.18], [-0.138, 0.542, 2.18], [-0.162, 0.542, 2.18]], 1, 'chrome', false);
  // the black mirror on the corner of the door
  const plate = (z: number): V3[] => [[0.735, 0.955, z], [0.87, 0.945, z - 0.04], [0.89, 0.97, z - 0.045], [0.89, 1.03, z - 0.045], [0.735, 1.03, z]];
  const m = new Panels(), behind = plate(0.43), front = plate(0.49);
  m.face(behind, BACK).face(front, AHEAD);
  ([[0, DOWN], [1, DOWN], [2, LEFT], [3, UP], [4, RIGHT]] as const).forEach(([i, out]) => m.face([behind[i], behind[(i + 1) % 5], front[(i + 1) % 5], front[i]], out));
  c.shell({ v: m.v, t: m.t }, 'trim');
  c.line([...behind, behind[0]], 1, 'trim');
  c.line([...front, front[0]], 2, 'trim');
}

/** points along an edge of a lamp, which is not flat */
const across = (from: number, to: number, y: number, n = 5): P[] => Array.from({ length: n + 1 }, (_, i): P => [from + ((to - from) * i) / n, y]);

/**
 * Volvo 240 Turbo, 1982, from the model by Libau Media, which has two cars side by side: the plain one is kept (the same body, at
 * its height; the other sits 4 cm lower). Front and tail are those of the photographs in the FIA form A-5020 of March 1982.
 */
export const VOLVO_240: Recipe = {
  id: 'volvo-240',
  credit: {
    title: 'Volvo 240 styled sedan car downloadable', author: 'Libau Media',
    source: 'https://sketchfab.com/3d-models/volvo-240-styled-sedan-car-downloadable-66697669831b47cea7874fc8c4544e74',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  strip: [{ of: /./, lo: [160, -999, -999], hi: [999, 999, 999] }],
  split: [{ of: /\/(black|metal)/, lo: [0.765, 0.9, 0.3], hi: [1.2, 1.1, 0.56], as: 'mirror' }],
  discard: /^(Cylinder|Circle|mirror$|Cube_|Cube\/|Cube\.(010|012|018|022|023|024)\b)/,
  widthOf: /main_body/,
  tyres: /^Cylinder/,
  // the roof is almost flat between the pillars, where few triangles break its outline: its ends are 2 cm lower
  shape: (p) => { const [x, y, z] = rounded(p); return [x, y - 0.02 * Math.max(0, Math.min(1, (y - 1.28) / 0.08)) * Math.min(1, ((z + 0.47) / 0.8) ** 2), z]; },
  // a flat underside between the wheels, under nose and tail, and a wall behind each wheel: open, they take most of the triangles
  patch: [
    { as: 'floor', corners: [[0, 0.262, -0.98], [0.74, 0.262, -0.98], [0.74, 0.262, 0.88], [0, 0.262, 0.88]] },
    ...[0.88, -0.98].map((z) => ({ as: 'floor', corners: [[0, 0.262, z], [0.74, 0.262, z], [0.74, 0.45, z], [0, 0.45, z]] as V3[] })),
    { as: 'floor', corners: [[0, 0.27, 1.7], [0.76, 0.27, 1.7], [0.72, 0.25, 2.1], [0, 0.25, 2.12]] },
    { as: 'floor', corners: [[0, 0.3, -1.72], [0.78, 0.3, -1.72], [0.72, 0.4, -2.35], [0, 0.4, -2.37]] },
    ...[1.7, -1.72].map((z) => ({ as: 'floor', corners: [[0, 0.28, z], [0.76, 0.28, z], [0.76, 0.5, z], [0, 0.5, z]] as V3[] })),
    ...[[0.86, 1.72], [-1.74, -0.96]].map(([a, b]) => ({ as: 'wall', corners: [[0.5, 0.27, a], [0.5, 0.27, b], [0.5, 0.75, b], [0.5, 0.75, a]] as V3[] })),
  ],
  shells: [],
  bodyTriangles: 335,
  fill: { side: 0.03, front: 0.04, rear: 0.04, top: 0.03 },
  over: 0.01,
  tidy: 0.0025,
  wheel: { rim: 0.65, spokes: 5, grooves: 0, star: true },
  lines: [
    // glass
    { kind: 'laid', view: 'top', through: [[0, 0.803], [0.376, 0.768], [0.71, 0.655], [0.72, 0.63], [0.604, 0.366], [0.51, 0.303], [0, 0.303]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'top', through: [[0, -1.212], [0.523, -1.212], [0.58, -1.263], [0.654, -1.503], [0.624, -1.558], [0.366, -1.611], [0, -1.637]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.25, 1.299], [0.2, 1.299], [0.24, 1.277], [0.53, 0.959], [-0.25, 0.959], [-0.25, 1.299]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.926, 1.293], [-0.63, 1.301], [-0.34, 1.299], [-0.344, 0.965], [-1.026, 0.971], [-0.926, 1.293]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.994, 1.283], [-1.13, 1.251], [-1.34, 1.0], [-1.32, 0.975], [-1.094, 0.975], [-0.994, 1.283]], rank: 1, tone: 'glass' },
    // edge of the roof, down to the bonnet and to the boot
    { kind: 'laid', view: 'side', through: [[0.65, 0.905], [0.3, 1.355], [0, 1.375], [-0.63, 1.379], [-1.21, 1.329], [-1.65, 0.975]], rank: 1 },
    // shoulder, bright strip, sill
    { kind: 'laid', view: 'side', through: [[2.07, 0.783], [1.3, 0.85], [0.65, 0.905], [-0.3, 0.905], [-1.2, 0.909], [-1.85, 0.909], [-2.35, 0.839]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[1.81, 0.729], [1.2, 0.76], [0.67, 0.775], [-1.09, 0.779], [-2.2, 0.757]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[0.86, 0.395], [-0.93, 0.395]], rank: 2 },
    // arches and lower edge in one line
    { kind: 'trace', view: 'side', through: EDGE_LINE, rank: 1, rim: true, round: true, snap: 0, drawn: false },
    { kind: 'free', through: EDGE_LINE.slice(0, -1).map(([z, y]): V3 => [flank(y), y, z]), rank: 1 },
    // doors
    { kind: 'laid', view: 'side', through: [[0.646, 0.899], [0.674, 0.769], [0.678, 0.619], [0.666, 0.399]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.297, 1.319], [-0.302, 0.943], [-0.256, 0.903], [-0.256, 0.399]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.95, 1.309], [-1.086, 0.969], [-1.09, 0.679], [-0.985, 0.54], [-0.944, 0.399]], rank: 2 },
    ...[-0.05, -0.91].map((z): LineRule => ({ kind: 'laid', view: 'side', through: [[z, 0.87], [z - 0.16, 0.87], [z - 0.16, 0.815], [z, 0.815], [z, 0.87]], rank: 3, tone: 'trim' })),
    // bonnet: rear edge, the raised middle that runs down to the grille, front edge
    { kind: 'laid', view: 'top', through: [[0, 0.965], [0.4, 0.904], [0.7, 0.793]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.414, 0.904], [0.366, 1.697], [0.295, 2.1]], rank: 1 },
    // nose: lamps and grille
    { kind: 'laid', view: 'front', through: [[0, 0.798], [0.308, 0.798], [0.308, 0.526], [0, 0.526]], rank: 1, tone: 'chrome' },
    ...[0.077, 0.154, 0.231].map((x): LineRule => ({ kind: 'laid', view: 'front', through: [[x, 0.785], [x, 0.54]], rank: 2, tone: 'trim' })),
    ...[0.73, 0.662, 0.594].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.295, y]], rank: 2, tone: 'trim' })),
    { kind: 'laid', view: 'front', through: [[0.32, 0.79], [0.66, 0.79], [0.73, 0.785]], rank: 1 },
    // the indicator, round the corner
    { kind: 'free', through: [[0.665, 0.772, 2.11], [0.725, 0.77, 2.085], [0.747, 0.766, 2.04], [0.767, 0.762, 1.945], [0.785, 0.575, 1.945], [0.771, 0.572, 2.06], [0.742, 0.572, 2.115], [0.665, 0.572, 2.13], [0.665, 0.772, 2.11]], rank: 1, tone: 'chrome' },
    // the spoiler under the bumper
    { kind: 'laid', view: 'front', through: [[0, 0.255], [0.4, 0.255], [0.74, 0.262], [0.765, 0.3]], rank: 1 },
    // boot lid and the band of lamps
    { kind: 'laid', view: 'top', through: [[0.695, -1.6], [0.7, -1.844], [0.63, -2.36]], rank: 2 },
    { kind: 'laid', view: 'rear', through: [[0, 0.893], [0.4, 0.892], [0.62, 0.887], [0.7, 0.78]], rank: 1 },
    { kind: 'free', through: [[0, 0.76, -2.44], [0.2, 0.76, -2.45], [0.4, 0.76, -2.446], [0.6, 0.76, -2.42], [0.7, 0.76, -2.396], [0.722, 0.76, -2.33]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.735], [0.255, 0.735], [0.255, 0.605], [0, 0.605]], rank: 2, tone: 'trim' },
    // the lamps have six parts
    { kind: 'laid', view: 'rear', through: across(0.33, 0.7, 0.661), rank: 2, tone: 'chrome' },
    ...[0.455, 0.585].map((x): LineRule => ({ kind: 'laid', view: 'rear', through: [[x, 0.74], [x, 0.585]], rank: 2, tone: 'chrome' })),
    // and end round the corner
    { kind: 'free', through: [[0.7, 0.744, -2.398], [0.722, 0.744, -2.33], [0.752, 0.578, -2.33], [0.706, 0.578, -2.404]], rank: 2, tone: 'chrome' },
  ],
  extra: byHand,
  lamps: {
    head: [[[0.325, 0.772], [0.655, 0.772], [0.655, 0.572], [0.325, 0.572]]],
    tail: [[...across(0.32, 0.698, 0.744), ...across(0.705, 0.32, 0.578)]],
    reverse: [[[0.462, 0.736], [0.578, 0.736], [0.578, 0.668], [0.462, 0.668]]],
  },
};
