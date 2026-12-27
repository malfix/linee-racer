import type { HandMade, P2, Section } from './build';
import type { LineRule, Recipe } from './fromModel';
import { ring, solid } from './shelby-cobra-427';
import type { V3 } from './views';

/** the headlamp: its middle, and a circle round it in the plane of its ring, which leans back with the wing */
const LAMP: V3 = [0.598, 0.624, 1.612];
const lamp = (r: number, out: number, n: number): V3[] => ring(LAMP[0], LAMP[1], r, n).map(([x, y]) => [x, y, LAMP[2] + out - 0.5 * (y - LAMP[1])]);

/** what is thin or missing in the model: the screen, a driver, the lamps, the exhaust */
function byHand(c: HandMade): void {
  // ---- the low wraparound screen: only its edge, one sees through it
  c.line([[0, 1.013, 0.336], [0.25, 1.012, 0.33], [0.4, 1.008, 0.312], [0.436, 0.992, 0.31], [0.512, 0.842, 0.366]], 1, 'glass');
  c.line([[0, 0.868, 0.522], [0.16, 0.866, 0.506], [0.31, 0.858, 0.462], [0.42, 0.85, 0.418], [0.512, 0.842, 0.366]], 1, 'glass');

  // ---- seats
  c.strip([[0.07, 0.45, -0.2], [0.07, 0.7, -0.27], [0.12, 0.765, -0.285], [0.25, 0.78, -0.29]], [[0.46, 0.45, -0.2], [0.46, 0.7, -0.27], [0.41, 0.765, -0.285], [0.26, 0.78, -0.29]], 2, 'trim');

  // ---- driver: helmet, shoulders, arms, and the wheel in front of him. He sits low: real ones look over the screen by more
  const X = 0.265, Z = -0.13;
  solid(c, Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: Z + 0.13 * Math.cos(a), p: ring(0, 0, q, 9).slice(0, -1).map(([x, y]): P2 => [X + x * 0.11, 0.942 + y * 0.115]) };
  }), 'second');
  c.line([[X - 0.1, 0.965, Z + 0.05], [X - 0.05, 0.972, Z + 0.12], [X + 0.05, 0.972, Z + 0.12], [X + 0.1, 0.965, Z + 0.05]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[X + w, 0.46], [X + w, top - 0.1], [X + w * 0.75, top - 0.03], [X + 0.05, top], [X - 0.05, top], [X - w * 0.75, top - 0.03], [X - w, top - 0.1], [X - w, 0.46]] });
  solid(c, [chest(-0.02, 0.17, 0.78), chest(-0.14, 0.21, 0.83), chest(-0.26, 0.2, 0.82)], 'trim');
  c.line(ring(X, 0.765, 0.165, 12).map(([x, y]): V3 => [x, y, 0.255 - (y - 0.765) * 0.3]), 2, 'trim', false);
  for (const s of [-1, 1]) c.line([[X + s * 0.2, 0.74, -0.1], [X + s * 0.21, 0.66, 0.08], [X + s * 0.145, 0.8, 0.24]], 2, 'trim', false);

  // ---- headlamps: the chrome ring, and a glass that bulges a little
  c.line(lamp(0.124, 0, 18), 1, 'chrome');
  const rim = lamp(0.12, 0, 12).slice(0, -1), glass = lamp(0.085, 0.03, 12).slice(0, -1);
  c.shell({ v: [...rim, ...glass], t: rim.flatMap((_, k): [number, number, number][] => {
    const n = (k + 1) % 12;
    return [[k, n, 12 + k], [n, 12 + n, 12 + k], ...(k > 1 ? [[12, 11 + k, 12 + k] as [number, number, number]] : [])];
  }) }, 'chrome');

  // ---- the single tail pipe, in the middle
  const half = (r: number, y: number, z: number): V3[] => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [i % 6 ? r * Math.sin(a) : 0, y - r * Math.cos(a), z]; });
  const pipe = (r: number, y: number, z: number): Section => ({ z, p: half(r, y, z).map(([x, h]): P2 => [x, h]) });
  c.loft([pipe(0.036, 0.25, -1.6), pipe(0.036, 0.235, -1.83)], 'chrome');
  c.line(half(0.036, 0.235, -1.832), 1, 'chrome');
}

/** a grid over the engine: its edge, and some of its bars */
const GRID = { in: 0.024, out: 0.222, front: -1.178, back: -1.492 };

/**
 * Porsche 550 Spyder of 1955, from the model by PapaX007: the production car
 * built by Wendler (tail in one piece from the seats back, two grids over the
 * engine, round tail lamps), not the 550 A. Screen, driver, exhaust, lamps and
 * the two slots in the nose are redrawn from photographs.
 */
export const P550: Recipe = {
  id: 'porsche-550-spyder',
  credit: {
    title: 'Porsche Spyder', author: 'PapaX007',
    source: 'https://sketchfab.com/3d-models/porsche-spyder-587f1072f5c94c18bcb3cc36c235e87b',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  byPart: true,
  // only the bodywork stays
  discard: /^(?!Karrose|lid)/,
  widthOf: /^Karrose/,
  heightOf: /^Scheibe/,
  tyres: /^Reifen/,
  patch: [
    // the floor of the cockpit, the seat of the headlamp, the openings under the grids
    { as: 'lid', corners: [[0, 0.42, 0.5], [0.6, 0.42, 0.5], [0.6, 0.42, -0.4], [0, 0.42, -0.4]] },
    { as: 'lid', corners: ring(LAMP[0], LAMP[1], 0.12, 12).slice(0, -1).map(([x, y]): V3 => [x, y, LAMP[2] - 0.01 - 0.5 * (y - LAMP[1])]) },
    { as: 'lid', corners: [[0, 0.78, -1.15], [0.24, 0.77, -1.15], [0.24, 0.6, -1.52], [0, 0.61, -1.52]] },
    // the opening under the nose, where the real car has a flap: smooth, or its lower edge is a row of dashes
    { as: 'lid', corners: [[0, 0.33, 1.768], [0.37, 0.33, 1.742], [0.37, 0.215, 1.675], [0, 0.215, 1.7]] },
    { as: 'lid', corners: [[0, 0.215, 1.7], [0.37, 0.215, 1.675], [0.37, 0.165, 1.42], [0, 0.165, 1.42]] },
    // the end of the floor, under the tail: without it the tool finds the car hollow from below
    { as: 'lid', corners: [[0, 0.165, -1.36], [0.5, 0.165, -1.36], [0.5, 0.36, -1.36], [0, 0.36, -1.36]] },
    // the hole of the filler cap
    { as: 'lid', corners: [[0, 0.817, 0.82], [0.07, 0.817, 0.82], [0.07, 0.791, 0.97], [0, 0.791, 0.97]] },
    // the walls behind the wheels, a little further out than the tool's own: two so close together leave steps that cost a hundred triangles
    ...[1.05, -1.05].map((z) => ({ as: 'lid', corners: [[0.53, 0.1, z - 0.47], [0.53, 0.1, z + 0.47], [0.53, 0.78, z + 0.47], [0.53, 0.78, z - 0.47]] as V3[] })),
  ],
  shells: [],
  bodyTriangles: 410,
  fill: 0.03,
  tidy: 0.004,
  wheel: { rim: 0.63, spokes: 0, grooves: 0 },
  // at 4 mm over the surface the lines seen almost edge-on went in and out of it
  over: 0.01,
  lines: [
    // arches and sill, one line
    { kind: 'trace', view: 'side', snap: 0.006, through: [[1.37, 0.182], [1.436, 0.24], [1.44, 0.406], [1.396, 0.526], [1.326, 0.616], [1.186, 0.696], [1.026, 0.73], [0.886, 0.706], [0.746, 0.616], [0.67, 0.506], [0.642, 0.346], [0.638, 0.186], [0.6, 0.16], [-0.62, 0.162], [-0.634, 0.306], [-0.674, 0.426], [-0.744, 0.546], [-0.854, 0.636], [-0.994, 0.672], [-1.114, 0.666], [-1.234, 0.616], [-1.344, 0.506], [-1.424, 0.346], [-1.448, 0.266], [-1.378, 0.186]], rank: 1, rim: true, smooth: 40, tol: 0.008 },
    // door, and the joint of the tail, which lifts in one piece
    { kind: 'trace', view: 'side', through: [[-0.32, 0.77], [-0.338, 0.686], [-0.338, 0.45], [-0.31, 0.39], [0.376, 0.398], [0.406, 0.466], [0.402, 0.566], [0.366, 0.716], [0.29, 0.8]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.532, 0.264], [0.64, 0.32], [0.74, 0.374]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0.5, -0.32], [0.62, -0.33], [0.74, -0.337]], rank: 2 },
    { kind: 'trace', view: 'side', through: [[-0.504, 0.76], [-0.534, 0.646], [-0.59, 0.506], [-0.672, 0.406]], rank: 1 },
    { kind: 'laid', view: 'top', through: [[0, -0.512], [0.25, -0.508], [0.496, -0.5], [0.66, -0.5], [0.74, -0.52]], rank: 1 },
    // cockpit
    { kind: 'laid', view: 'top', through: [[0.476, 0.345], [0.51, 0.31], [0.532, 0.26], [0.536, 0.1], [0.534, -0.1], [0.528, -0.24], [0.51, -0.3], [0.48, -0.312], [0.25, -0.322], [0, -0.326]], rank: 1 },
    // bonnet with its filler cap
    { kind: 'trace', view: 'top', through: [[0, 1.674], [0.24, 1.668], [0.306, 1.654], [0.356, 1.59], [0.424, 1.17], [0.496, 0.73], [0.49, 0.67], [0.436, 0.629], [0.2, 0.638], [0, 0.644]], rank: 1 },
    { kind: 'laid', view: 'top', through: ring(0, 0.896, 0.056, 12).map(([x, z]): P2 => [z - 0.896, 0.896 + x]).slice(0, 7), rank: 2, tone: 'chrome' },
    // the valleys between the tail and its wings
    { kind: 'laid', view: 'top', through: [[0.496, -0.71], [0.45, -0.86], [0.412, -1.06], [0.4, -1.3], [0.406, -1.5], [0.416, -1.62]], rank: 1 },
    { kind: 'laid', view: 'rear', through: [[0.412, 0.62], [0.41, 0.54], [0.4, 0.46]], rank: 1 },
    // the grids over the engine
    { kind: 'laid', view: 'top', through: [[GRID.in, GRID.front], [GRID.out, GRID.front], [GRID.out, GRID.back], [GRID.in, GRID.back], [GRID.in, GRID.front]], rank: 1 },
    ...[1, 2, 3, 4, 5].map((i): LineRule => { const x = GRID.in + ((GRID.out - GRID.in) * i) / 6; return { kind: 'laid', view: 'top', through: [[x, GRID.front], [x, GRID.back]], rank: i % 2 ? 3 : 2, tone: 'trim' }; }),
    // nose: the small lamps, the slots beside the number plate, the flap under it
    { kind: 'laid', view: 'front', through: ring(0.59, 0.404, 0.054, 12), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'front', through: [[0.312, 0.345], [0.33, 0.32], [0.43, 0.32], [0.482, 0.34], [0.492, 0.366], [0.44, 0.372], [0.33, 0.362], [0.312, 0.345]], rank: 1 },
    { kind: 'laid', view: 'front', through: [[0, 0.29], [0.29, 0.288], [0.33, 0.272], [0.345, 0.18]], rank: 2 },
    // tail: lamps, the lamp of the number plate, the lower edge
    { kind: 'laid', view: 'rear', through: ring(0.564, 0.516, 0.05, 12), rank: 1, tone: 'chrome' },
    { kind: 'laid', view: 'rear', through: [[0, 0.5], [0.13, 0.5], [0.155, 0.478], [0.13, 0.455], [0, 0.455]], rank: 2, tone: 'chrome' },
    { kind: 'free', through: [[0, 0.322, -1.784], [0.25, 0.322, -1.78], [0.4, 0.318, -1.768], [0.44, 0.288, -1.7], [0.485, 0.195, -1.43]], rank: 1 },
  ],
  extra: byHand,
  lamps: { head: [ring(LAMP[0], LAMP[1], 0.1, 12).slice(0, -1)], tail: [ring(0.564, 0.516, 0.034, 10).slice(0, -1)], reverse: null },
};
