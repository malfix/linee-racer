import type { LineRule, Recipe } from './fromModel';
import type { HandMade } from './build';
import type { V3 } from './views';

const circle = (x: number, y: number, z: number, r: number): V3[] =>
  Array.from({ length: 9 }, (_, i) => [x + r * Math.cos((i / 8) * 2 * Math.PI), y + r * Math.sin((i / 8) * 2 * Math.PI), z]);

/** the arches are low in the model: over each wheel the flank between the axle and the shoulder is moved up, most of all where the arch ends */
const lift = (y: number, z: number): number => {
  const near = Math.max(0, Math.min(1, (0.56 - Math.min(Math.abs(z - 1.225), Math.abs(z + 1.225))) / 0.14));
  const up = y < 0.32 || y > 0.7 ? 0 : y < 0.61 ? (y - 0.32) / 0.29 : (0.7 - y) / 0.09;
  return y + 0.055 * near * up;
};
/** the roof is 2 cm low in the model, under the air boxes that in photographs are level with it: the cabin is stretched up, fading out behind it */
const tall = (y: number, z: number): number => y + 0.062 * Math.max(0, y - 0.75) * Math.max(0, Math.min(1, (z + 0.65) / 0.19));
/** the lines of the cabin, given as in the model, moved with it */
const raised = (l: LineRule): LineRule => (l.kind === 'laid' && (l.view === 'side' || l.view === 'front')
  ? { ...l, through: l.through.map(([h, u]): [number, number] => [h, tall(u, l.view === 'side' ? h : 0)]) } : l);
/** a smooth line through the points of an arch of the model (side view), many more of them, moved up with it */
const arch = (p: [number, number][]): [number, number][] => p.slice(1).flatMap((b, i) => {
  const a = p[i], o = p[Math.max(0, i - 1)], e = p[Math.min(p.length - 1, i + 2)];
  return [0.25, 0.5, 0.75, 1].map((t): [number, number] => {
    const [z, y] = [0, 1].map((c) => 0.5 * (2 * a[c] + (b[c] - o[c]) * t + (2 * o[c] - 5 * a[c] + 4 * b[c] - e[c]) * t * t + (3 * a[c] - o[c] - 3 * b[c] + e[c]) * t * t * t));
    return [z, lift(y, z)];
  });
});

/** the slots of the engine cover: front edge, rear edge, half width */
const SLOTS = [[-0.52, -0.61, 0.28], [-0.74, -0.835, 0.3], [-0.965, -1.06, 0.32], [-1.19, -1.285, 0.34]] as const;
/** the louvres behind the air boxes */
const LOUVRES = [-1.42, -1.49, -1.56, -1.63, -1.7];

/** the air box on each side of the engine, faces of its own to keep its edges sharp: [inner edge, outer edge, foot] from front to back */
function airBox(c: HandMade): void {
  const [a, b, d, e]: V3[] = [[0.545, 1.06, -0.648], [0.868, 0.962, -0.648], [0.868, 0.82, -0.648], [0.52, 0.88, -0.648]];
  const [f, g]: V3[] = [[0.54, 1.0, -1.06], [0.868, 0.892, -1.06]];
  const [h, i]: V3[] = [[0.54, 0.95, -1.13], [0.875, 0.835, -1.13]];
  c.shell({ v: [a, b, d, e, f, g, h, i], t: [[0, 2, 1], [0, 3, 2], [0, 1, 5], [0, 5, 4], [4, 5, 7], [4, 7, 6], [1, 2, 7], [1, 7, 5], [0, 4, 6], [0, 6, 3]] }, 'body');
  const out = (p: V3, dz = 0): V3 => [p[0], p[1] + 0.004, p[2] + dz];
  c.line([out(a, 0.004), out(b, 0.004), [d[0], d[1], d[2] + 0.004]], 1);
  c.line([out(a), out(f), out(h)], 1);
  c.line([out(b), out(g), out(i)], 1);
  c.line([out(f), out(g)], 1);
  for (const t of [0.3, 0.6]) c.line([[a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, -0.643], [b[0], b[1] + (d[1] - b[1]) * t, -0.643]], 2, 'trim');
}

/** the small round mirrors at the foot of the pillars, instead of the model's, which are large and stand far out */
function mirrors(c: HandMade): void {
  const z = 0.82, y = 0.795, x = 0.8;
  const rim = Array.from({ length: 8 }, (_, k): V3 => [x + 0.066 * Math.cos((k / 8) * 2 * Math.PI), y + 0.044 * Math.sin((k / 8) * 2 * Math.PI), z - 0.04]);
  c.shell({ v: [...rim, [x, y, z + 0.06], [x, y, z - 0.04]], t: rim.flatMap((_, k): [number, number, number][] => [[k, (k + 1) % 8, 8], [(k + 1) % 8, k, 9]]) }, 'trim');
  c.line([...rim, rim[0]].map(([a, b, q]): V3 => [a, b, q - 0.003]), 1, 'trim');
}

/**
 * Lamborghini Countach LP 400, the first series, from the model by daelus.
 * Its headlamps are up: they are left out, and a flat lid closes each opening.
 * From photographs: the arches higher over the tyres, the roof level with the air boxes, the mirrors.
 */
export const COUNTACH: Recipe = {
  id: 'lamborghini-countach',
  credit: {
    title: 'Lamborghini Countach LP400', author: 'daelus',
    source: 'https://sketchfab.com/3d-models/lamborghini-countach-lp400-cef185a8cd654827b5831f8cbff04ae2',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  patch: [{ as: 'lids', corners: [[0.52, 0.518, 1.785], [0.862, 0.534, 1.785], [0.89, 0.604, 1.61], [0.52, 0.59, 1.61]] }],
  split: [{ of: /Headlight_reflector$/, lo: [0, 0.2, -2.1], hi: [0.6, 0.46, -1.5], as: 'pipes' }],
  shape: ([x, y, z]) => [x, tall(Math.abs(x) > 0.6 ? lift(y, z) : y, z), z],
  // left out besides the wheels: raised headlamps, badges, mirrors ("Engine" is their material), the ends of the exhausts (drawn as lines)
  discard: /^(Wheel|Rims|Headlight\.001)|Logo|Body\/(Cotton|Leather_texture|Metal|Engine|Mirror|black)$|^pipes$/,
  widthOf: /Body\/Car_paint$/,
  tidy: 0.003,
  tyres: /^Wheel.*\/Tire_Rubber$/,
  shells: [],
  bodyTriangles: 370,
  fill: { side: 0.03, top: 0.075, rear: 0.072, front: 0.05 },
  plugs: [
    { view: 'side', lo: [-0.52, 0.48], hi: [0.08, 0.76], width: 0.24 },
    { view: 'top', lo: [0.5, -1.84], hi: [0.9, -1.3], width: 0.4 },
    { view: 'rear', lo: [0, 0.2], hi: [0.5, 0.45], width: 1.1 },
  ],
  wheel: { rim: 0.6, spokes: 10, grooves: 0 },
  lines: ([
    // glass
    { kind: 'laid', view: 'front', through: [[0, 1.027], [0.49, 1.022], [0.805, 0.735], [0.5, 0.716], [0, 0.71]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.234, 0.8], [-0.234, 1.04], [0.306, 1.03], [0.42, 1.005], [0.99, 0.73], [0.626, 0.732], [-0.234, 0.8]], rank: 1, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[0.306, 1.03], [0.626, 0.732]], rank: 2, tone: 'glass' },
    { kind: 'laid', view: 'side', through: [[-0.304, 1.035], [-0.304, 0.805], [-0.47, 0.815], [-0.444, 0.978], [-0.304, 1.035]], rank: 1, tone: 'glass' },
    // arches, sill between them drawn by the outline of the surface
    { kind: 'trace', view: 'side', snap: 0, through: arch([[0.87, 0.17], [0.88, 0.354], [0.926, 0.462], [1.006, 0.548], [1.126, 0.6], [1.212, 0.608], [1.326, 0.594], [1.446, 0.53], [1.526, 0.438], [1.606, 0.302], [1.656, 0.214]]), rank: 1, rim: true, round: true, tol: 0.003 },
    { kind: 'trace', view: 'side', snap: 0, through: arch([[-1.626, 0.18], [-1.626, 0.282], [-1.594, 0.442], [-1.504, 0.548], [-1.35, 0.616], [-1.234, 0.606], [-1.114, 0.572], [-0.954, 0.498], [-0.82, 0.415], [-0.765, 0.33], [-0.794, 0.17]]), rank: 1, rim: true, round: true, tol: 0.003 },
    // the shoulder, from the screen to the tail
    { kind: 'laid', view: 'side', through: [[0.93, 0.7], [0.766, 0.7], [0.406, 0.73], [0.006, 0.754], [-0.27, 0.775], [-0.634, 0.808], [-1.134, 0.824], [-1.346, 0.814], [-1.634, 0.778], [-1.784, 0.745], [-1.925, 0.712]], rank: 1 },
    // the intake in the flank, and the door
    { kind: 'laid', view: 'side', through: [[-0.48, 0.725], [-0.46, 0.732], [-0.234, 0.692], [0.042, 0.634], [-0.164, 0.584], [-0.314, 0.538], [-0.46, 0.528], [-0.48, 0.54], [-0.48, 0.725]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.36, 0.708], [-0.36, 0.536]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[-0.24, 0.69], [-0.24, 0.564]], rank: 2, tone: 'trim' },
    { kind: 'laid', view: 'side', through: [[1.022, 0.71], [0.946, 0.602], [0.726, 0.36], [0.002, 0.362], [-0.15, 0.565]], rank: 2 },
    { kind: 'laid', view: 'side', through: [[-0.198, 0.69], [-0.274, 0.766]], rank: 2 },
    // nose: its edge, the black bumper with the driving lamps in it
    { kind: 'laid', view: 'front', through: [[0, 0.348], [0.4, 0.348], [0.775, 0.346]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.234], [0.52, 0.234], [0.775, 0.24], [0.775, 0.346]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'front', through: [[0.276, 0.244], [0.444, 0.244], [0.444, 0.32], [0.276, 0.32], [0.276, 0.244]], rank: 1, tone: 'chrome' },
    // the bonnet, wider towards the nose, and the lids of the headlamps
    { kind: 'laid', view: 'top', through: [[0, 1.366], [0.372, 1.366], [0.502, 2.11]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.525, 1.785], [0.86, 1.785], [0.888, 1.615], [0.525, 1.61], [0.525, 1.785]], rank: 2 },
    // roof: the trough of the periscope, and the edge over the rear window
    { kind: 'laid', view: 'top', through: [[0, 0.134], [0.168, 0.134], [0.232, -0.45]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, -0.458], [0.372, -0.458], [0.42, -1.2], [0.462, -1.9]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[0.306, 1.045], [-0.234, 1.048], [-0.45, 1.046]], rank: 2 },
    // engine cover
    ...SLOTS.map(([z0, z1, x]): LineRule => ({ kind: 'laid', view: 'top', through: [[0, z0], [x, z0], [x + 0.014, z1], [0, z1]], rank: 1, tone: 'trim' })),
    { kind: 'laid', view: 'top', through: [[0, -1.424], [0.2, -1.424], [0.38, -1.424]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0.535, -1.35], [0.872, -1.35], [0.872, -1.784], [0.545, -1.784], [0.535, -1.35]], rank: 1 },
    ...LOUVRES.map((z): LineRule => ({ kind: 'laid', view: 'top', through: [[0.54, z], [0.87, z]], rank: 2, tone: 'trim' })),
    // tail: its upper edge, the panel of the lamps, plate, lower edge, exhausts
    { kind: 'laid', view: 'rear', through: [[0, 0.708], [0.43, 0.708], [0.5, 0.752], [0.9, 0.704]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.426, 0.692], [0.498, 0.738], [0.892, 0.69], [0.892, 0.546], [0.512, 0.486], [0.426, 0.542], [0.426, 0.692]], rank: 1, tone: 'trim' },
    { kind: 'laid', view: 'rear', through: [[0.45, 0.584], [0.566, 0.584], [0.566, 0.686], [0.45, 0.686], [0.45, 0.584]], rank: 2, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.542], [0.426, 0.542]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.93, 0.29], [0.5, 0.272], [0.43, 0.4], [0, 0.42]], rank: 1 },
    ...[0.27, 0.368].map((x): LineRule => ({ kind: 'free', through: circle(x, 0.35, -1.95, 0.04), rank: 2, tone: 'chrome' })),
  ] satisfies LineRule[]).map(raised),
  extra: (c) => { airBox(c); mirrors(c); },
  // in front the white lenses in the nose, always in sight; the headlamps under the lids stay closed
  lamps: {
    head: [[[0.516, 0.412], [0.78, 0.416], [0.85, 0.492], [0.516, 0.484]]],
    tail: [[[0.742, 0.584], [0.862, 0.584], [0.862, 0.68], [0.742, 0.686]], [[0.598, 0.584], [0.718, 0.584], [0.718, 0.686], [0.598, 0.686]]],
    reverse: [[[0.45, 0.584], [0.566, 0.584], [0.566, 0.686], [0.45, 0.686]]],
  },
};
