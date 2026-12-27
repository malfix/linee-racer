import type { HandMade, Section } from './build';
import type { LineRule, Recipe } from './fromModel';
import { ring, solid } from './shelby-cobra-427';
import type { V3 } from './views';

type P2 = [number, number];
const shut = (p: P2[]): P2[] => [...p, p[0]];
const lerp = (t: P2[], v: number): number => {
  const i = Math.max(1, Math.min(t.length - 1, t.findIndex(([a]) => a >= v)));
  const [a, b] = [t[i - 1], t[i]];
  return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]);
};

/**
 * The lower half of the model sits too low for the real tyres: height in the model, height drawn. The
 * lamps come to 65 cm from the ground, the crease of the flank clears the front tyre.
 */
const RISE: P2[] = [[0, 0], [0.166, 0.17], [0.43, 0.455], [0.56, 0.6], [0.632, 0.665], [0.86, 0.875], [1.24, 1.24], [2, 2]];
/** and over each axle the arches go up a little more: the front one clears the tyre, the rear one just covers its top, as in the photographs */
const AXLE = 1.3715;
const up = (y: number, z = 0): number => {
  const h = lerp(RISE, y), side = Math.min(1, Math.max(0, (0.5 - Math.abs(Math.abs(z) - AXLE)) / 0.22));
  return h + side * (z > 0 ? 0.042 : 0.022) * lerp([[0, 0], [0.25, 0], [0.6, 1], [0.665, 0.4], [0.76, 0], [2, 0]], h);
};
const flank = (p: P2[]): P2[] => p.map(([z, y]) => [z, up(y, z)]);
const face = (p: P2[]): P2[] => p.map(([x, y]) => [x, up(y)]);

/** the bumpers, the windscreen's frame, the seats and the driver */
function byHand(c: HandMade): void {
  // ---- bumpers: a blade with a flat top, its ends round the corner
  const blade = (p: [number, number, number, number][]): void => {
    const top = p.map(([x, y, , z]): V3 => [x, y, z]), low = p.map(([x, , y, z]): V3 => [x, y, z]);
    const back = p.map(([x, y, , z], i): V3 => [Math.max(0, x - (i > p.length - 3 ? 0.05 : 0)), y, z - Math.sign(z) * 0.07]);
    c.strip(back, top, 1, 'chrome', false).strip(top, low, 1, 'chrome', false);
    c.line([...top, ...[...low].reverse()], 1, 'chrome');
  };
  blade([[0, 0.505, 0.425, 2.184], [0.3, 0.503, 0.425, 2.155], [0.42, 0.5, 0.42, 2.125], [0.52, 0.495, 0.415, 2.085], [0.7, 0.495, 0.415, 2.062], [0.775, 0.495, 0.42, 2.02], [0.815, 0.495, 0.425, 1.95], [0.822, 0.492, 0.435, 1.86]]);
  blade([[0, 0.62, 0.53, -2.428], [0.45, 0.62, 0.53, -2.412], [0.62, 0.622, 0.53, -2.39], [0.7, 0.635, 0.54, -2.355], [0.75, 0.665, 0.565, -2.29], [0.775, 0.69, 0.6, -2.19]]);

  // ---- windscreen: only its frame, one sees through it; the frames of the quarter lights
  c.line([[0, 0.9, 0.6], [0.3, 0.894, 0.575], [0.5, 0.885, 0.535], [0.62, 0.878, 0.49], [0.682, 0.87, 0.44], [0.645, 1.02, 0.235], [0.605, 1.165, 0.045], [0.57, 1.195, 0.055], [0.45, 1.215, 0.08], [0.25, 1.236, 0.11], [0, 1.245, 0.125]], 1, 'chrome');
  c.line([[0.625, 0.9, 0.47], [0.572, 1.155, 0.1], [0.45, 1.178, 0.13], [0.25, 1.198, 0.16], [0, 1.207, 0.175]], 2, 'chrome');
  c.line([[0.665, 0.88, 0.1], [0.612, 1.125, 0.075]], 2, 'chrome');

  // ---- the one mirror, on the driver's door
  const glass = ring(0.735, 0.955, 0.052, 8).map(([x, y]): V3 => [x, y, 0.33]);
  c.shell({ v: glass.slice(0, -1), t: glass.slice(2, -1).map((_, k): V3 => [0, k + 1, k + 2]) }, 'chrome', false);
  c.line(glass, 1, 'chrome', false);

  // ---- seats, front and rear
  c.strip([[0.13, 0.5, -0.33], [0.13, 0.86, -0.42], [0.18, 0.93, -0.44], [0.33, 0.945, -0.445]], [[0.57, 0.5, -0.33], [0.57, 0.86, -0.42], [0.52, 0.93, -0.44], [0.34, 0.945, -0.445]], 2, 'second');
  c.strip([[0, 0.5, -1.02], [0, 0.905, -1.14]], [[0.5, 0.5, -1.02], [0.5, 0.895, -1.14]], 2, 'second', false);
  c.line([[0, 0.905, -1.14], [0.5, 0.895, -1.14], [0.5, 0.5, -1.02]], 2, 'second');

  // ---- driver: helmet, shoulders, and the wheel in front of him
  const X = 0.35, Y = 1.13, Z = -0.24;
  solid(c, Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: Z + 0.135 * Math.cos(a), p: ring(0, 0, q, 9).slice(0, -1).map(([x, y]): P2 => [X + x * 0.112, Y + y * 0.12]) };
  }), 'second');
  c.line([[X - 0.1, Y + 0.03, Z + 0.05], [X - 0.05, Y + 0.036, Z + 0.12], [X + 0.05, Y + 0.036, Z + 0.12], [X + 0.1, Y + 0.03, Z + 0.05]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[X + w, 0.52], [X + w, top - 0.1], [X + w * 0.75, top - 0.03], [X + 0.05, top], [X - 0.05, top], [X - w * 0.75, top - 0.03], [X - w, top - 0.1], [X - w, 0.52]] });
  solid(c, [chest(Z + 0.1, 0.17, 0.96), chest(Z - 0.02, 0.21, 1.015), chest(Z - 0.14, 0.2, 1.01)], 'trim');
  c.line(ring(X, 0.88, 0.19, 12).map(([x, y]): V3 => [x, y, 0.27 - (y - 0.88) * 0.35]), 2, 'trim', false);
  for (const s of [-1, 1]) c.line([[X + s * 0.2, 0.91, Z + 0.01], [X + s * 0.21, 0.81, Z + 0.24], [X + s * 0.16, 0.92, 0.25]], 2, 'trim', false);
}

const HEAD: P2 = [0.646, 0.645];
/** the three upright lenses of each tail lamp: inner and outer edge, bottom, top */
const LENS: P2[] = [[0.5, 0.538], [0.554, 0.592], [0.608, 0.646]];
const LOW = 0.668, TALL = 0.782;
const lens = ([a, b]: P2): P2[] => [[a, LOW], [b, LOW], [b, TALL], [a, TALL]];

/**
 * Ford Mustang Convertible of 1965, roof down, from the model by Kristian LaGrange, checked against
 * photographs. The lower half is raised (RISE), the arches more, the two sunken panels of the model's bonnet, which the
 * car has not, are left out; bumpers, windscreen frame and seats are made again, a driver is added.
 */
export const MUSTANG_65: Recipe = {
  id: 'ford-mustang-1965',
  credit: {
    title: '1965 Ford Mustang Convertible', author: 'Kristian LaGrange',
    source: 'https://sketchfab.com/3d-models/1965-ford-mustang-convertible-05f2a294087541ab82f681136d134344',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  loose: true,
  // kept: body, doors, grille, bonnet, folded roof, dashboard, boot lid, lamps, tail panel
  discard: /^piece (?!(0|5|9|10|14|19|45|48|53|56|63|64|67|68|99|10[0-4]|118|119|145|148|149)$)/,
  widthOf: /^piece 0$/,
  heightOf: /^piece 21$/,
  tyres: /^piece 2[2-5]$/,
  // the published height is with the roof up: this is the top of the windscreen, from the model's own proportions
  size: { height: 1.24 },
  patch: [
    { as: 'floor', corners: [[0, 0.45, 0.7], [0.7, 0.45, 0.7], [0.7, 0.45, -1.3], [0, 0.45, -1.3]] },
    // the sill, whose foot is all small steps in the model, and the walls that close it towards the wheels
    { as: 'sill', corners: [[0.782, 0.3, 0.985], [0.782, 0.3, -0.985], [0.7, 0.166, -0.985], [0.7, 0.166, 0.985]] },
    { as: 'sill', corners: [[0, 0.166, 0.985], [0.7, 0.166, 0.985], [0.782, 0.3, 0.985], [0.782, 0.5, 0.985], [0, 0.5, 0.985]] },
    { as: 'sill', corners: [[0, 0.166, -0.985], [0.7, 0.166, -0.985], [0.782, 0.3, -0.985], [0.782, 0.5, -0.985], [0, 0.5, -0.985]] },
  ],
  shape: ([x, y, z]) => [x, up(y, Math.abs(x) > 0.5 ? z : 0), z],
  plugs: [
    { view: 'front', lo: [0, 0.5], hi: [0.76, 0.8], width: 0.3 },
    { view: 'rear', lo: [0, 0.4], hi: [0.7, 0.82], width: 0.3 },
    { view: 'top', lo: [0, 0.75], hi: [0.5, 2.05], width: 0.4 },
  ],
  shells: [],
  bodyTriangles: 310,
  over: 0.01,
  fill: 0.04,
  tidy: 0.002,
  wheel: { rim: 0.6, spokes: 5, grooves: 0, star: true },
  lines: [
    // arches, sill
    { kind: 'trace', view: 'side', snap: 0.01, through: flank([[0.992, 0.17], [1.06, 0.332], [1.14, 0.462], [1.24, 0.538], [1.37, 0.56], [1.5, 0.532], [1.6, 0.462], [1.67, 0.372], [1.72, 0.262], [1.732, 0.225]]), rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'trace', view: 'side', snap: 0.01, through: flank([[-0.994, 0.17], [-1.06, 0.336], [-1.16, 0.472], [-1.26, 0.538], [-1.378, 0.558], [-1.5, 0.532], [-1.6, 0.462], [-1.68, 0.362], [-1.736, 0.262]]), rank: 1, rim: true, round: true, tol: 0.004 },
    { kind: 'laid', view: 'side', through: [[0.985, 0.176], [0.5, 0.176], [0, 0.176], [-0.5, 0.176], [-0.985, 0.176]], rank: 1 },
    // the sculpture of the flank: a crease from the lamp, the hollow that ends it before the rear wheel, and back below
    { kind: 'laid', view: 'side', through: flank([[1.93, 0.632], [1.5, 0.633], [1.2, 0.633], [0.9, 0.634], [0.4, 0.634], [0, 0.634], [-0.4, 0.632], [-0.66, 0.628], [-0.88, 0.612], [-0.936, 0.582], [-0.86, 0.432], [-0.804, 0.316], [-0.4, 0.312], [0.2, 0.312], [0.72, 0.312], [0.93, 0.318]]), rank: 1 },
    { kind: 'laid', view: 'side', through: flank([[-0.85, 0.575], [-0.79, 0.432], [-0.745, 0.35]]), rank: 2, tone: 'chrome' },
    // door and its handle
    { kind: 'laid', view: 'side', through: [[0.475, 0.86], [0.475, 0.6], [0.47, 0.3], [0.455, 0.215]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.708, 0.86], [-0.712, 0.6], [-0.71, 0.3], [-0.695, 0.215]], rank: 1 },
    { kind: 'laid', view: 'side', through: [[-0.67, 0.805], [-0.5, 0.812]], rank: 2, tone: 'chrome' },
    // the shoulder from lamp to lamp, the edge of the cockpit
    { kind: 'laid', view: 'top', through: [[0.7, 1.9], [0.735, 1.6], [0.755, 1.25], [0.764, 0.5], [0.764, -0.1], [0.764, -0.7], [0.752, -1.3], [0.735, -1.75], [0.7, -2.25]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.69, 0.44], [0.69, 0], [0.69, -0.5], [0.69, -0.96]], rank: 1 },
    // the folded roof under its cover
    { kind: 'laid', view: 'top', through: [[0.6, -0.945], [0.655, -0.985], [0.685, -1.08], [0.69, -1.3], [0.685, -1.47], [0.65, -1.56], [0.57, -1.6], [0.3, -1.605], [0, -1.605]], rank: 1, tone: 'second' },
    { kind: 'laid', view: 'top', through: [[0.6, -0.945], [0.53, -0.95], [0.51, -1.2], [0, -1.21]], rank: 2, tone: 'second' },
    // bonnet, boot lid
    { kind: 'laid', view: 'top', through: [[0, 2.115], [0.3, 2.09], [0.43, 2.055], [0.5, 1.98], [0.52, 1.6], [0.545, 1.2], [0.57, 0.76], [0.3, 0.8], [0, 0.81]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, 2.1], [0, 1.6], [0, 1.2], [0, 0.82]], rank: 2 },
    { kind: 'laid', view: 'top', through: [[0, -1.72], [0.585, -1.72], [0.595, -1.76], [0.595, -2], [0.592, -2.3], [0.59, -2.36]], rank: 1 },
    // nose: the mouth with its bar and frame, the gills, the lamps
    { kind: 'laid', view: 'front', through: face([[0, 0.702], [0.2, 0.702], [0.38, 0.7], [0.41, 0.685], [0.41, 0.6], [0.398, 0.555], [0.36, 0.532], [0.2, 0.522], [0, 0.518]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: face([[0.12, 0.615], [0.25, 0.615], [0.405, 0.617]]), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: face([[0, 0.66], [0.12, 0.66], [0.12, 0.57], [0, 0.57]]), rank: 1, tone: 'chrome', filled: true },
    ...[0.445, 0.47, 0.495].map((x): LineRule => ({ kind: 'laid', view: 'front', through: face([[x, 0.555], [x, 0.665]]), rank: 2, filled: true })),
    { kind: 'laid', view: 'front', through: ring(HEAD[0], HEAD[1], 0.1), rank: 1, tone: 'chrome', filled: true },
    { kind: 'laid', view: 'front', through: ring(0.64, 0.352, 0.036, 8), rank: 2, tone: 'chrome', filled: true },
    { kind: 'free', through: [[0, 0.26, 2.06], [0.3, 0.26, 2.04], [0.55, 0.264, 1.97], [0.68, 0.275, 1.85]], rank: 1 },
    // tail: the panel with the three upright lenses at each end, the fuel cap, the lower edge
    { kind: 'laid', view: 'rear', through: [[0, 0.812], [0.3, 0.808], [0.6, 0.802], [0.682, 0.795]], rank: 1, filled: true },
    ...LENS.map((l): LineRule => ({ kind: 'laid', view: 'rear', through: shut(lens(l)), rank: 1, tone: 'chrome', filled: true })),
    { kind: 'laid', view: 'rear', through: [[0, 0.672], [0.034, 0.686], [0.048, 0.72], [0.034, 0.754], [0, 0.768]], rank: 2, tone: 'chrome', filled: true },
    { kind: 'free', through: [[0, 0.27, -2.15], [0.35, 0.27, -2.14], [0.62, 0.272, -2.08]], rank: 1 },
  ],
  extra: byHand,
  lamps: { head: [ring(HEAD[0], HEAD[1], 0.08, 12).slice(0, -1)], tail: LENS.map(lens), reverse: null },
};
