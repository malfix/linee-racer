import type { HandMade } from './build';
import { crowned, type LineRule, type Recipe } from './fromModel';
import { Panels } from './land-rover-defender-90';
import type { V3 } from './views';

type P = [number, number];
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], LEFT: V3 = [1, 0, 0], RIGHT: V3 = [-1, 0, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];

/** the hub of the wheels: the arches are measured round it */
const HUB = 0.315;
/** a wheel arch, half round over the hub and straight down under it: from the front foot over the top to the rear one */
const arch = (z: number, r: number, top: number): P[] => Array.from({ length: 21 }, (_, i): P => {
  const a = (i / 20) * Math.PI;
  return [z + r * Math.cos(a), HUB + (top - HUB) * Math.sin(a)];
});
/** the arches of the model, polygons lower than the real tyre, and the ones they become: middle, edge as it is, edge as it should be */
const ARCHES: { z: number; was: P[]; is: P[] }[] = [
  { z: 1.2365, is: arch(1.2365, 0.35, 0.672), was: [[1.556, 0.315], [1.52, 0.42], [1.496, 0.466], [1.422, 0.55], [1.342, 0.592], [1.24, 0.606], [1.15, 0.592], [1.06, 0.55], [0.99, 0.46], [0.956, 0.315]] },
  { z: -1.2365, is: arch(-1.2365, 0.35, 0.662), was: [[-0.946, 0.315], [-0.996, 0.48], [-1.116, 0.584], [-1.256, 0.604], [-1.376, 0.556], [-1.466, 0.485], [-1.57, 0.33], [-1.575, 0.315]] },
];
/** how far from the hub an edge is, in the direction `a` */
const reach = (edge: P[], z: number, a: number): number => {
  const p = edge.map(([h, y]): P => [Math.atan2(y - HUB, h - z), Math.hypot(h - z, y - HUB)]);
  const i = p.findIndex((q) => q[0] >= a);
  if (i < 0) return p[p.length - 1][1];
  if (!i) return p[0][1];
  const [a0, r0] = p[i - 1], [a1, r1] = p[i];
  return r0 + ((r1 - r0) * (a - a0)) / (a1 - a0);
};
/** half the width of the flank along the car, without the lips of the arches: they stand out twice as far in the model as in photographs */
const FLANK: P[] = [[-2.3, 0.65], [-2, 0.702], [-1.5, 0.768], [-1, 0.806], [-0.3, 0.83], [0.6, 0.812], [1, 0.79], [1.5, 0.734], [1.9, 0.62], [2.1, 0.5]];
const flankAt = (z: number): number => {
  const i = Math.max(1, FLANK.findIndex((p) => p[0] >= z)), [z0, a] = FLANK[i - 1], [z1, b] = FLANK[i];
  return a + ((b - a) * Math.max(0, z - z0)) / (z1 - z0);
};
/** the arches made round and high enough for the tyres, the panel round them moved less and less up to 25 cm away */
const rounded = ([x0, y0, z]: V3): V3 => {
  // the roof, nearly flat, is domed by 2 cm: seen edge-on its outline broke up
  const y = y0 + 0.02 * Math.max(0, Math.min(1, (y0 - 1.38) / 0.03)) * Math.max(0, 1 - (x0 / 0.55) ** 2) * Math.max(0, 1 - ((z + 0.3) / 0.8) ** 2);
  const flank = flankAt(z), x = y < 0.76 && Math.abs(x0) > flank ? Math.sign(x0) * (flank + (Math.abs(x0) - flank) * 0.5) : x0;
  if (Math.abs(x) < 0.6 || y > 0.95) return [x, y, z];
  for (const { z: c, was, is } of ARCHES) {
    const low = Math.max(0, y - HUB), r = Math.hypot(z - c, low), a = low ? Math.atan2(low, z - c) : z > c ? 0 : Math.PI, from = reach(was, c, a);
    if (r < 0.2 || r > from + 0.25) continue;
    const by = (reach(is, c, a) - from) * Math.min(1, 1 - (r - from) / 0.25);
    return [x, y + by * Math.sin(a), z + by * Math.cos(a)];
  }
  return [x, y, z];
};
/** a bright bumper that wraps round the corner, and its overrider. `plan`: x and z of its outer edge from the middle */
function bumper(c: HandMade, plan: P[], y0: number, y1: number, back: number, guard: { x: number; y: P; z: P }): void {
  const out = plan[0][1] > 0 ? AHEAD : BACK, s = out[2], p = new Panels();
  const at = (y: number): V3[] => plan.map(([x, z]): V3 => [x, y, z]);
  const lo = at(y0), hi = at(y1), end = plan[plan.length - 1];
  for (let i = 1; i < lo.length; i++) p.face([lo[i - 1], lo[i], hi[i], hi[i - 1]], i === lo.length - 1 ? LEFT : out);
  const inner = (y: number): V3[] => [[end[0] - 0.05, y, end[1]], [plan[2][0], y, plan[2][1] - s * 0.07], [0, y, back]];
  p.face([...hi, ...inner(y1)], UP).face([...lo, ...inner(y0)], DOWN);
  c.shell({ v: p.v, t: p.t }, 'chrome');
  c.line([...hi, lo[lo.length - 1]], 1, 'chrome');
  c.line(lo, 1, 'chrome');
  const { x, y: [a, b], z: [near, far] } = guard, g = new Panels();
  const face: V3[] = [[x, a, far], [x + 0.05, a, far], [x + 0.05, b, far], [x, b, far]], root = face.map(([h, u]): V3 => [h, u, near]);
  g.face(face, out);
  ([DOWN, LEFT, UP, RIGHT]).forEach((n, i) => g.face([face[i], face[(i + 1) % 4], root[(i + 1) % 4], root[i]], n));
  c.shell({ v: g.v, t: g.t }, 'chrome');
  c.line([...face, face[0]], 1, 'chrome');
  c.line([root[3], face[3]], 2, 'chrome');
  c.line([root[2], face[2]], 2, 'chrome');
}

function byHand(c: HandMade): void {
  bumper(c, [[0, 2.06], [0.35, 2.045], [0.58, 1.98], [0.7, 1.87], [0.765, 1.68]], 0.3, 0.4, 1.9, { x: 0.28, y: [0.275, 0.44], z: [2.0, 2.095] });
  bumper(c, [[0, -2.225], [0.38, -2.205], [0.65, -2.14], [0.745, -2.03], [0.775, -1.83]], 0.335, 0.44, -2.05, { x: 0.36, y: [0.315, 0.475], z: [-2.15, -2.255] });
  // the flasher under the headlamp, round the corner: laid on the body, which is uneven there, it broke up
  const lens = (y: number, back = 0): V3[] => [[0.45, y, 1.955 - back], [0.575, y, 1.905 - back], [0.635, y, 1.8 - back]];
  const top = lens(0.472), low = lens(0.424), f = new Panels();
  f.face([low[0], low[1], top[1], top[0]], AHEAD).face([low[1], low[2], top[2], top[1]], LEFT);
  f.face([...top, ...lens(0.472, 0.06).reverse()], UP).face([...low, ...lens(0.424, 0.06).reverse()], DOWN);
  c.shell({ v: f.v, t: f.t }, 'chrome');
  c.line([...top, ...[...low].reverse(), top[0]], 1, 'chrome');
  // the small bright mirror on the door
  const plate = (z: number): V3[] => [[0.79, 0.945, z], [0.9, 0.945, z - 0.015], [0.9, 1.025, z - 0.015], [0.79, 1.025, z]];
  const m = new Panels(), behind = plate(0.42), front = plate(0.46);
  m.face(behind, BACK).face(front, AHEAD);
  ([DOWN, LEFT, UP, RIGHT]).forEach((n, i) => m.face([behind[i], behind[(i + 1) % 4], front[(i + 1) % 4], front[i]], n));
  c.shell({ v: m.v, t: m.t }, 'chrome');
  c.line([...behind, behind[0]], 1, 'chrome');
  c.line([...front, front[0]], 2, 'chrome');
  c.line([[0.755, 0.9, 0.46], [0.81, 0.945, 0.44]], 2, 'chrome');
}

/** points along an edge of a tail lamp: the panel under it is not flat */
const across = (from: number, to: number, y: number): P[] => Array.from({ length: 6 }, (_, i): P => [from + ((to - from) * i) / 5, y]);

/** the air outlet behind the side window: its slats lean like its ends */
const slat = (k: number): P[] => [[-1.504 + 0.3 * k, 0.942], [-1.466 + 0.3 * k, 0.822]];

/**
 * Saab 99 two-door of 1972, from the model by bovee.senne. The model is 7%
 * wide and 6% low for its length: fitted to the published size it has the
 * proportions of the photographs. Its wheel arches are made round and higher; the bumpers and the
 * mirrors are made again of flat faces, and so are the front flashers; the headlamps are as wide as in the photographs.
 */
export const SAAB_99: Recipe = {
  id: 'saab-99',
  credit: {
    title: '1972 SAAB 99 - high poly', author: 'bovee.senne',
    source: 'https://sketchfab.com/3d-models/1972-saab-99-high-poly-1fb770eeb4304125a8c39333c05d201e',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  loose: true,
  turned: true,
  // kept: body with the windscreen, bonnet, boot lid, glass, grille, headlamps and tail lamps
  discard: /^piece (?!(4|16|43|31|32|37|38|67|12|13|19|21|22|44|45)$)/,
  widthOf: /^piece 4$/,
  tyres: /^piece [0-3]$/,
  // the roof rounder by 2 cm: its outline broke into dashes
  shape: crowned({ from: 1.36, side: 0.57, at: -0.32, half: 0.86 }, { up: 0.02 }, rounded),
  patch: [
    // the floor between the wheels, flat undersides of nose and tail, and a wall behind each wheel
    { as: 'floor', corners: [[0, 0.216, -0.885], [0.76, 0.216, -0.885], [0.76, 0.216, 0.885], [0, 0.216, 0.885]] },
    ...[0.885, -0.885].map((z) => ({ as: 'floor', corners: [[0, 0.216, z], [0.76, 0.216, z], [0.76, 0.5, z], [0, 0.5, z]] as V3[] })),
    { as: 'wall', corners: [[0.58, 0.3, 0.87], [0.58, 0.3, 1.66], [0.58, 0.72, 1.66], [0.58, 0.72, 0.87]] },
    { as: 'wall', corners: [[0.58, 0.32, -0.87], [0.58, 0.32, -1.64], [0.58, 0.72, -1.64], [0.58, 0.72, -0.87]] },
  ],
  shells: [],
  bodyTriangles: 510,
  // the rear side window flush with its frame and the recess of the plate closed: their steps were stray lines
  plugs: [
    { view: 'side', lo: [-1.2, 0.92], hi: [-0.42, 1.33], width: 0.45 },
    { view: 'rear', lo: [-0.42, 0.44], hi: [0.42, 0.74], width: 0.8 },
  ],
  fill: { side: 0.05, front: 0.05, rear: 0.05, top: 0.05 },
  over: 0.01,
  tidy: 0.004,
  wheel: { rim: 0.62, spokes: 0, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.366], [0.3, 1.357], [0.49, 1.338], [0.526, 1.308], [0.65, 0.975], [0.34, 0.998], [0, 1.014]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.39, 1.302], [0.26, 1.292], [0.3, 1.27], [0.506, 0.965], [0.49, 0.95], [-0.348, 0.942], [-0.39, 1.302]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.96, 1.288], [-0.458, 1.306], [-0.41, 0.946], [-0.928, 0.95], [-1.09, 0.972], [-1.146, 1.0], [-1.144, 1.07], [-1.0, 1.272], [-0.96, 1.288]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'rear', through: [[0, 1.368], [0.3, 1.352], [0.44, 1.33], [0.476, 1.3], [0.56, 1.13], [0.545, 1.1], [0.4, 1.086], [0, 1.082]], rank: 1, tone: 'glass' },
    // arches (only the shape of the surface comes from the traced line) and sill, and the bright trim round them
    { kind: 'trace', view: 'side', snap: 0.004, through: [...[...ARCHES[1].is].reverse(), [-0.8845, 0.218], [0.8845, 0.218], ...[...ARCHES[0].is].reverse()], rank: 1, rim: true, drawn: false },
    ...ARCHES.map(({ is }): LineRule => ({ kind: 'free', through: is.filter((_, i) => !(i % 2)).map(([z, y]): V3 => [flankAt(z) + 0.026, y, z]), rank: 1 })),
    { kind: 'free', through: [-0.8845, -0.3, 0.6, 0.8845].map((z): V3 => [flankAt(z) + 0.008, 0.218, z]), rank: 1 },
    ...ARCHES.map(({ z }): LineRule => ({ kind: 'laid', view: 'side', through: arch(z, 0.385, z > 0 ? 0.708 : 0.698).slice(2, 19).filter((_, i) => !(i % 2)), rank: 2, tone: 'chrome' })),
    // the crease of the flank, which in front is the edge of the bonnet
    { kind: 'laid', view: 'side', through: [[-2.2, 0.736], [-0.39, 0.736], [0.712, 0.736], [1.31, 0.724], [1.7, 0.712], [1.86, 0.71]], rank: 1 },
    // gutter: up the windscreen pillar, along the roof, down beside the rear window
    { kind: 'laid', view: 'side', through: [[0.6, 0.9], [0.382, 1.31], [0.282, 1.348], [-0.448, 1.378], [-1.0, 1.352], [-1.118, 1.34], [-1.54, 1.03]], rank: 1 },
    // door: it ends at the sill, whose line is its lower edge
    { kind: 'laid', view: 'side', through: [[-0.448, 1.366], [-0.4, 0.94], [-0.392, 0.736], [-0.372, 0.49], [-0.345, 0.225]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.68, 0.225], [0.704, 0.45], [0.712, 0.736], [0.606, 0.89]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.345, 0.835], [-0.22, 0.835], [-0.22, 0.812], [-0.345, 0.812], [-0.345, 0.835]], rank: 2, tone: 'chrome' },
    // air outlet
    { kind: 'laid', view: 'side', through: [...slat(0), ...slat(1).reverse(), slat(0)[0]], rank: 1, tone: 'chrome' },
    ...[0.2, 0.4, 0.6, 0.8].map((k): LineRule => ({ kind: 'laid', view: 'side', through: slat(k), rank: 3, tone: 'chrome' })),
    // bonnet: the soft crease over the wing, the raised middle
    { kind: 'laid', view: 'top', through: [[0.683, 0.62], [0.655, 1], [0.628, 1.4], [0.6, 1.88]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.37, 0.82], [0.345, 1.27]], rank: 3 },
    // nose: edge of the bonnet, the bright frame of lamps and grille, the shield and the bars
    { kind: 'laid', view: 'front', through: [[0, 0.73], [0.15, 0.73], [0.3, 0.73], [0.45, 0.727], [0.6, 0.72]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0.52, 0.488], [0.3, 0.486], [0, 0.484]], rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0, 0.704], [0.078, 0.7], [0.092, 0.6], [0.08, 0.5], [0, 0.484]], rank: 1, tone: 'chrome' },
    ...[0.664, 0.628, 0.592, 0.556, 0.52].map((y, i): LineRule => ({ kind: 'laid', view: 'front', through: [[0.092, y], [0.29, y]], rank: i % 2 ? 3 : 2, tone: 'chrome' })),
    // tail: boot lid, its lip, the corners, the plate
    { kind: 'laid', view: 'top', through: [[0.6, -1.5], [0.602, -1.7], [0.6, -2], [0.588, -2.19]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.868], [0.4, 0.852], [0.59, 0.836]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.655, 0.74], [0.68, 0.61], [0.7, 0.5]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0, 0.655], [0.19, 0.655], [0.19, 0.525], [0, 0.525]], rank: 3, tone: 'trim' },
  ],
  extra: byHand,
  lamps: {
    head: [[[0.305, 0.69], [0.575, 0.684], [0.562, 0.6], [0.535, 0.535], [0.5, 0.51], [0.305, 0.506]]],
    tail: [[...across(0.37, 0.632, 0.658), ...across(0.632, 0.37, 0.556)]],
    reverse: [[[0.302, 0.658], [0.355, 0.658], [0.355, 0.556], [0.302, 0.556]]],
  },
};
