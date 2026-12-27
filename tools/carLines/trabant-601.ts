import type { HandMade } from './build';
import { crowned, type LineRule, type Recipe } from './fromModel';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];

/** a headlamp: where its middle is, and its chromed ring along the car (z, radius) */
const LAMP = { x: 0.578, y: 0.696, r: 0.086, z: 1.572 };
const RING: P2[] = [[1.568, 0.09], [1.556, 0.108], [1.49, 0.113], [1.4, 0.098]];
const round = (r: number, n = 14): P2[] => Array.from({ length: n }, (_, i): P2 => { const a = (i / n) * 2 * Math.PI; return [LAMP.x + r * Math.sin(a), LAMP.y - r * Math.cos(a)]; });

/** half an ellipse over a wheel, from its foot behind to its foot in front (z, y) */
const arch = (z: number, rz: number, y: number, ry: number, from: number, to: number): P2[] =>
  Array.from({ length: 21 }, (_, i): P2 => { const a = Math.PI - from - ((Math.PI - from - to) * i) / 20; return [z + rz * Math.cos(a), y + ry * Math.sin(a)]; });

/** a tall tail lamp in its frame: the outline of each from behind, and the leaning plane they are on */
const FRAME: P2[] = [[0.548, 0.51], [0.548, 0.82], [0.565, 0.865], [0.59, 0.9], [0.612, 0.9], [0.635, 0.865], [0.65, 0.82], [0.65, 0.51]];
const LENS: P2[] = [[0.56, 0.612], [0.56, 0.815], [0.575, 0.857], [0.594, 0.888], [0.608, 0.888], [0.626, 0.857], [0.64, 0.815], [0.64, 0.612]];
const leaning = ([x, y]: P2): V3 => [x, y, -1.832 - (y - 0.606) * 0.19];

/** a bumper: a blade between two heights, along points (x, z) from the middle to its end, with a black upright on it */
function bumper(c: HandMade, at: P2[], lo: number, hi: number, deep: number, post: { z: number; lo: number; hi: number }): void {
  const v = at.flatMap(([x, z]): V3[] => [[x, lo, z], [x, hi, z], [x, hi, z - deep], [x, lo, z - deep]]);
  const t: [number, number, number][] = [];
  const face = (a: number, b: number, d: number): void => { t.push(deep > 0 ? [a, b, d] : [a, d, b]); };
  for (let i = 0; i + 1 < at.length; i++) for (let k = 0; k < 4; k++) {
    const [a, b] = [i * 4 + k, i * 4 + ((k + 1) % 4)];
    face(a, a + 4, b + 4);
    face(a, b + 4, b);
  }
  const e = (at.length - 1) * 4;
  face(e, e + 3, e + 2);
  face(e, e + 2, e + 1);
  c.shell({ v, t }, 'chrome');
  const out = Math.sign(deep) * 0.003, end = at[at.length - 1];
  const edge = (y: number): V3[] => at.map(([x, z]): V3 => [x + (x > 0.6 ? 0.002 : 0), y, z + out]);
  c.line([...edge(hi - 0.003), [end[0] + 0.002, lo + 0.003, end[1] + out], ...edge(lo + 0.003).reverse()], 1, 'chrome');
  const side = (z: number): { z: number; p: P2[] } => ({ z, p: [[0.306, post.lo], [0.354, post.lo], [0.354, post.hi], [0.306, post.hi]] });
  c.loft(deep > 0 ? [side(post.z), side(post.z - 0.09)] : [side(post.z + 0.09), side(post.z)], 'trim', true);
  c.line(([[0.306, post.lo], [0.306, post.hi], [0.354, post.hi], [0.354, post.lo], [0.306, post.lo]] as P2[]).map(([x, y]): V3 => [x, y, post.z + out]), 2, 'trim');
}

/**
 * Trabant 601 S de luxe saloon with the square bumpers of the 1980s, from the model by Declan McCulloch, whose proportions are already the published ones (within 2%).
 * It is one mesh for body, glass and interior: the lines are laid where its materials and edges are. Headlamp rings and bumpers are
 * made again by hand, because few triangles make rags of them; the vent on the rear pillar comes from photographs.
 * The one mirror, the exhaust, wipers, badge and plates are left out.
 */
export const TRABANT_601: Recipe = {
  id: 'trabant-601',
  credit: {
    title: 'Trabant', author: 'Declan McCulloch',
    source: 'https://sketchfab.com/3d-models/trabant-b2506c44e3004c998ce656cd07527124',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  turned: 'quarter',
  loose: true,
  // the roof, nearly flat, is domed by 1 cm: its far edge broke from the rear three-quarters
  // the roof rounder by 2 cm: its outline broke into dashes
  shape: crowned({ from: 1.35, side: 0.47, at: -0.41, half: 0.76 }, { down: 0.02 }, ([x, y, z]) => [x, y + 0.01 * Math.max(0, Math.min(1, (y - 1.38) / 0.03)) * Math.max(0, 1 - (x / 0.5) ** 2) * Math.max(0, 1 - ((z + 0.25) / 0.7) ** 2), z]),
  fromRight: true,
  split: [
    // door handles, wipers
    { of: /^piece 0$/, lo: [0.725, 0.78, -0.4], hi: [0.8, 0.88, -0.15], as: 'gone' },
    { of: /./, lo: [0.6, 0.94, 0.4], hi: [0.8, 1.1, 0.8], as: 'gone' },
  ],
  patch: [
    { as: 'lens', corners: round(LAMP.r, 12).map(([x, y]): V3 => [x, y, LAMP.z]) },
    { as: 'tail', corners: LENS.map(leaning).map(([x, y, z]): V3 => [x, y, z - 0.012]) },
    // the walls behind the wheels, the panel behind the rear bumper and the one behind the grille
    { as: 'wall', corners: [[0.49, 0.2, 0.6], [0.49, 0.2, 1.4], [0.49, 0.68, 1.4], [0.49, 0.68, 0.6]] },
    { as: 'wall', corners: [[0.49, 0.2, -1.4], [0.49, 0.2, -0.6], [0.49, 0.68, -0.6], [0.49, 0.68, -1.4]] },
    { as: 'wall', corners: [[0, 0.26, -1.7], [0.66, 0.26, -1.7], [0.66, 0.44, -1.735], [0, 0.44, -1.735]] },
    { as: 'wall', corners: [[0, 0.4, 1.535], [0.3, 0.4, 1.51], [0.3, 0.64, 1.51], [0, 0.64, 1.535]] },
    { as: 'wall', corners: [[0.3, 0.4, 1.51], [0.51, 0.4, 1.47], [0.51, 0.64, 1.47], [0.3, 0.64, 1.51]] },
  ],
  discard: /^(piece ([1-9]|1[0-7]|2[0-24-9]|3[0-9]|4[05-9]|5\d)|gone)$/,
  widthOf: /^piece 0$/,
  widthBelow: 0.5,
  tyres: /^piece [1-4]$/,
  shells: [{ of: /^lens$/, tone: 'chrome', triangles: 10 }, { of: /^tail$/, tone: 'trim', triangles: 6 }],
  bodyTriangles: 360,
  over: 0.01,
  tidy: 0.003,
  fill: { side: 0.03, front: 0.06, rear: 0.04, top: 0.04 },
  wheel: { rim: 0.62, spokes: 0, grooves: 0 },
  lines: [
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.319], [0.344, 1.305], [0.45, 1.297], [0.5, 1.268], [0.52, 1.222], [0.552, 1.092], [0.572, 0.99], [0.55, 0.966], [0.31, 0.967], [0, 0.98]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[0.24, 0.94], [-0.285, 0.943], [-0.31, 0.965], [-0.32, 1.217], [-0.305, 1.265], [-0.27, 1.292], [0.046, 1.29], [0.15, 1.268], [0.217, 1.25], [0.303, 1.188], [0.391, 1.076], [0.434, 0.984], [0.415, 0.939]]), rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: shut([[-0.952, 1.202], [-1.034, 1.089], [-1.062, 1.03], [-1.057, 0.99], [-1.035, 0.973], [-0.45, 0.97], [-0.42, 0.985], [-0.404, 1.019], [-0.396, 1.217], [-0.406, 1.265], [-0.445, 1.292], [-0.726, 1.295], [-0.85, 1.284], [-0.904, 1.261]]), rank: 1, tone: 'glass' },
    // (the glass of the model is folded in the middle: its lower edge climbs a little there, or from the chase camera it is a V)
    { kind: 'laid', view: 'rear', through: [[0, 1.329], [0.336, 1.311], [0.425, 1.289], [0.459, 1.262], [0.473, 1.201], [0.504, 1.089], [0.519, 1.04], [0.505, 1.024], [0.47, 1.018], [0.4, 1.018], [0.3, 1.021], [0.2, 1.023], [0.1, 1.027], [0, 1.03]], rank: 1, tone: 'glass' },
    // the roof, a lid with an edge of its own all round
    { kind: 'laid', view: 'top', through: [[0, 0.425], [0.32, 0.39], [0.465, 0.335], [0.522, 0.27], [0.522, 0.03], [0.502, -0.4], [0.466, -0.98], [0.425, -1.035], [0.3, -1.065], [0, -1.108]], rank: 1 },
    // the crease from the tail fin to the headlamp
    { kind: 'laid', view: 'side', through: [[-1.86, 0.88], [-1.3, 0.905], [-0.6, 0.9], [0, 0.895], [0.68, 0.87], [1.2, 0.826], [1.5, 0.785]], rank: 1 },
    // doors, handle, sill
    { kind: 'laid', view: 'side', through: [[0.506, 0.87], [0.506, 0.5], [0.506, 0.285]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.38, 0.895], [-0.38, 0.5], [-0.38, 0.298]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.36, 0.838], [-0.21, 0.834]], rank: 3, tone: 'chrome' },
    { kind: 'laid', view: 'side', through: [[-0.68, 0.306], [0, 0.294], [0.66, 0.28]], rank: 1 },
    // the vent on the rear pillar
    { kind: 'laid', view: 'side', through: shut([[-1.005, 1.215], [-1.055, 1.215], [-1.15, 1.05], [-1.1, 1.05]]), rank: 2, tone: 'chrome' },
    // arches
    { kind: 'trace', view: 'side', exact: true, through: arch(0.992, 0.314, 0.275, 0.336, 0, 0.26), rank: 1, rim: true },
    { kind: 'trace', view: 'side', exact: true, through: arch(-1.012, 0.316, 0.285, 0.318, 0.36, 0), rank: 1, rim: true },
    // bonnet between the wings, its front edge, the scuttle
    { kind: 'laid', view: 'top', through: [[0.594, 0.68], [0.556, 1.0], [0.505, 1.27], [0.455, 1.45]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.655], [0.3, 0.65], [0.415, 0.645], [0.44, 0.665], [0.455, 0.73]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 0.735], [0.3, 0.725], [0.5, 0.695], [0.594, 0.65]], rank: 2 },
    // grille
    { kind: 'laid', view: 'front', through: [[0, 0.612], [0.44, 0.606], [0.48, 0.585], [0.495, 0.54], [0.474, 0.47], [0.44, 0.437], [0.394, 0.426], [0, 0.42]], rank: 1, tone: 'chrome' },
    ...[0.565, 0.518, 0.47].map((y): LineRule => ({ kind: 'laid', view: 'front', through: [[0, y], [0.472, y]], rank: 2, tone: 'chrome' })),
    ...[0.08, 0.16, 0.24, 0.32, 0.4].map((x): LineRule => ({ kind: 'laid', view: 'front', through: [[x, 0.606], [x, 0.427]], rank: 3, tone: 'chrome' })),
    // indicators
    { kind: 'laid', view: 'front', through: shut([[0.54, 0.457], [0.63, 0.457], [0.63, 0.5], [0.54, 0.5]]), rank: 2, tone: 'trim' },
    // tail: the fold of the boot lid, its sides, the tall lamps in their chromed frames, plate
    { kind: 'laid', view: 'rear', through: [[0, 0.675], [0.3, 0.67], [0.525, 0.66]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.53, 0.855], [0.53, 0.66], [0.53, 0.52]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, -1.472], [0.25, -1.45], [0.42, -1.43], [0.485, -1.437], [0.525, -1.475], [0.543, -1.55], [0.54, -1.76]], rank: 2 },
    { kind: 'free', through: [...FRAME, FRAME[0]].map(leaning), rank: 1, tone: 'chrome' },
    { kind: 'free', through: ([[0.548, 0.6], [0.65, 0.6]] as P2[]).map(leaning), rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.63], [0.25, 0.63], [0.25, 0.525], [0, 0.525]], rank: 3, tone: 'trim' },
  ],
  extra: (c) => {
    c.loft(RING.map(([z, r]) => ({ z, p: round(r) })), 'chrome', true, 'none');
    const ring = round(0.11).map(([x, y]): V3 => [x, y, 1.558]);
    c.line([...ring, ring[0]], 1, 'chrome');
    bumper(c, [[0, 1.605], [0.33, 1.572], [0.63, 1.51], [0.7, 1.472], [0.738, 1.345]], 0.266, 0.362, 0.05, { z: 1.633, lo: 0.236, hi: 0.388 });
    bumper(c, [[0, -1.861], [0.33, -1.85], [0.6, -1.826], [0.69, -1.79], [0.735, -1.655]], 0.406, 0.496, -0.05, { z: -1.911, lo: 0.388, hi: 0.512 });
  },
  lamps: { head: /^lens$/, tail: /^tail$/, reverse: null },
};
