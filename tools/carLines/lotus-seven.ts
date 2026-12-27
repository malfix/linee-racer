import type { Tone } from '../../src/render/lineModel';
import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { HandMade, type P2, type Section } from './build';

/**
 * Lotus Seven Series 3 (1968), drawn by hand on the cross-sections of the 3D
 * model "Lotus- Seven" by perceval-66 (CC BY 4.0). Scaled by one factor to the
 * published wheelbase of 2260 mm the model has its windscreen 1.11 m high (the
 * published height) and a tail 0.45 m behind the axle. Body, windscreen,
 * exhaust, lamps and the driver's side (left) are the model's.
 *
 * The model does not say its series. From nine photographs of the cars of
 * 1968-1970: the long front wings that sweep down to the cockpit (the model has
 * small ones over the wheel, which the works sold as an option), the wide rear
 * wings, the thirteen-inch wheels, the spare wheel on the tail, the grille.
 * The driver is not in the model either.
 *
 * What makes it this car: the bare aluminium body, as narrow as its two seats,
 * between wheels that stand clear of it; the wings; the lamps on stalks; the
 * nose lower than everything else; the sides cut away beside the driver.
 *
 * z: front axle 1.13, rear axle -1.13. y from the ground.
 */
const F = 1.13, R = -1.13;

const hull = (z: number, yb: number, w: number, over: P2[]): Section => ({ z, p: [[0, yb], [w - 0.028, yb], [w, yb + 0.03], ...over] });
/** the same with the top cut away, down to `side` */
const open = (z: number, w: number, side: number): Section =>
  ({ z, p: [[0, 0.2], [w - 0.028, 0.2], [w, 0.23], [w, side], [w - 0.022, side], [w - 0.024, 0.3], [0.2, 0.28], [0, 0.28]] });

export const ring = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

/** a closed surface through sections all round, on one side of the car only */
export function solid(c: HandMade, s: Section[], tone: Tone): void {
  const n = s[0].p.length, t: V3[] = [];
  for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n);
    t.push([a, a + n, b], [b, a + n, b + n]);
  }
  const e = (s.length - 1) * n;
  for (let j = 1; j + 1 < n; j++) t.push([0, j, j + 1], [e, e + j + 1, e + j]);
  c.shell({ v: s.flatMap((q) => q.p.map(([x, y]): V3 => [x, y, q.z])), t }, tone, false);
}

export function lotusSeven(): CarDrawing {
  const c = new HandMade();

  // ---- the nose, in the colour of the wings
  const nose = c.loft([
    hull(1.575, 0.275, 0.262, [[0.264, 0.47], [0.25, 0.535], [0.2, 0.572], [0.1, 0.589], [0, 0.594]]),
    hull(1.5, 0.25, 0.294, [[0.296, 0.52], [0.268, 0.567], [0.2, 0.609], [0.1, 0.624], [0, 0.632]]),
    hull(1.35, 0.23, 0.314, [[0.314, 0.59], [0.29, 0.643], [0.22, 0.68], [0.11, 0.698], [0, 0.715]]),
    hull(1.2, 0.21, 0.34, [[0.341, 0.615], [0.314, 0.675], [0.24, 0.722], [0.12, 0.737], [0, 0.754]]),
    hull(1.06, 0.203, 0.362, [[0.363, 0.632], [0.332, 0.69], [0.248, 0.745], [0.12, 0.75], [0, 0.77]]),
  ], 'body');
  nose.across(1.575, 1);
  c.line(nose.s.map((q): V3 => [q.p[3][0] + 0.008, q.p[3][1], q.z]), 1);
  const mouth: P2[] = [[0, 0.31], [0.165, 0.31], [0.205, 0.34], [0.222, 0.45], [0.205, 0.512], [0.13, 0.544], [0, 0.552]];
  c.line(mouth.map(([x, y]): V3 => [x, y, 1.58]), 1, 'body');
  for (const [x, y] of [[0.212, 0.358], [0.22, 0.406], [0.221, 0.454], [0.206, 0.502]]) c.line([[0, y, 1.58], [x, y, 1.58]], 2, 'chrome');

  // ---- the body, bare aluminium, from the bonnet to the tail
  const body = c.loft([
    hull(1.06, 0.203, 0.362, [[0.363, 0.632], [0.332, 0.69], [0.248, 0.745], [0.12, 0.75], [0, 0.77]]),
    // (one flat run from here to the foot of the windscreen: more sections fold its long faces, and break the outline)
    hull(0, 0.2, 0.474, [[0.475, 0.68], [0.438, 0.73], [0.32, 0.783], [0.16, 0.792], [0, 0.813]]),
    hull(-0.16, 0.2, 0.489, [[0.489, 0.69], [0.455, 0.738], [0.33, 0.783], [0.16, 0.791], [0, 0.809]]),
    open(-0.17, 0.49, 0.69),
    open(-0.21, 0.492, 0.63),
    open(-0.27, 0.495, 0.55),
    open(-0.5, 0.498, 0.522),
    open(-0.79, 0.498, 0.515),
    open(-0.85, 0.499, 0.56),
    open(-0.9, 0.499, 0.68),
    hull(-0.915, 0.2, 0.499, [[0.499, 0.69], [0.48, 0.73], [0.35, 0.752], [0.16, 0.762], [0, 0.776]]),
    hull(-1.25, 0.2, 0.5, [[0.5, 0.69], [0.48, 0.73], [0.35, 0.758], [0.16, 0.772], [0, 0.787]]),
    hull(-1.565, 0.262, 0.5, [[0.5, 0.685], [0.48, 0.722], [0.35, 0.736], [0.16, 0.742], [0, 0.753]]),
  ], 'chrome');
  // edge of the bonnet, edge of the cockpit, corner of the tail
  const clear = (j: number, d: number, from: number, to: number): void => { c.line(body.s.filter((q) => q.z <= from && q.z >= to).map((q): V3 => [q.p[j][0] + d, q.p[j][1], q.z]), 1, 'chrome'); };
  clear(3, 0.01, 1.06, -1.565);
  clear(1, 0.042, 1.06, -0.8);
  // (across the car they stand 8 mm clear: seen from low behind, the flat panel before them would hide them here and there)
  const across = (from: Section[], z: number, dz: number, rank: 1 | 2, tone: 'body' | 'chrome'): void => {
    const q = from.reduce((m, x) => (Math.abs(x.z - z) < Math.abs(m.z - z) ? x : m));
    c.line(q.p.slice(3).map(([x, y]): V3 => [x + (x > 0.3 ? 0.004 : 0), y + 0.008, q.z + dz]), rank, tone);
  };
  across(body.s, -0.16, 0, 1, 'chrome'); across(body.s, -0.915, 0, 1, 'chrome'); across(body.s, 0, 0.07, 2, 'chrome');
  across(nose.s, 1.06, 0, 1, 'body');
  across(body.s, -1.565, -0.006, 1, 'chrome');
  c.line([[0.472, 0.262, -1.57], [0.505, 0.292, -1.57], [0.505, 0.685, -1.57]], 1, 'chrome');
  c.line([[0, 0.262, -1.57], [0.472, 0.262, -1.57]], 1, 'chrome');

  // ---- front wings: a long blade from ahead of the wheel to the foot of the windscreen, clear of the body until behind the wheel
  const wing: [number, P2, P2, P2][] = [
    [1.45, [0.52, 0.55], [0.63, 0.555], [0.735, 0.54]],
    [1.38, [0.485, 0.625], [0.62, 0.64], [0.755, 0.605]],
    [1.26, [0.465, 0.675], [0.615, 0.698], [0.763, 0.65]],
    [1.12, [0.458, 0.69], [0.612, 0.714], [0.764, 0.664]],
    [0.96, [0.452, 0.675], [0.61, 0.698], [0.763, 0.648]],
    [0.78, [0.435, 0.63], [0.6, 0.648], [0.752, 0.6]],
    [0.56, [0.42, 0.56], [0.57, 0.572], [0.715, 0.522]],
    [0.34, [0.441, 0.482], [0.545, 0.488], [0.645, 0.446]],
    [0.14, [0.462, 0.41], [0.51, 0.412], [0.557, 0.384]],
    [0.02, [0.475, 0.365], [0.49, 0.365], [0.504, 0.352]],
  ];
  const edge = (k: 1 | 2 | 3): V3[] => wing.map((s): V3 => [s[k][0], s[k][1], s[0]]);
  c.strip(edge(1), edge(2), 1, 'body', false).strip(edge(2), edge(3), 1, 'body', false);
  c.line([...edge(1).slice(0, 6).reverse(), edge(2)[0], ...edge(3)], 1, 'body');
  c.line(edge(1).slice(5).map(([x, y, z]): V3 => [x + 0.004, y + 0.004, z]), 1, 'body');

  // ---- rear wings: as wide as the wheels, closed to the side but for the arch
  const cy = 0.3, arc = Array.from({ length: 13 }, (_, i) => ((-4 + (188 * i) / 12) * Math.PI) / 180);
  const round = (x: number, r: number): V3[] => arc.map((a): V3 => [x, cy + r * Math.sin(a), R + r * Math.cos(a) * (r > 0.33 ? 1.02 : 1)]);
  const bands = [round(0.501, 0.408), round(0.715, 0.402), round(0.753, 0.382), round(0.764, 0.345), round(0.762, 0.318)];
  for (let i = 0; i + 1 < bands.length; i++) c.strip(bands[i], bands[i + 1], 1, 'body', false);
  c.line([...bands[0], bands[1][12], bands[3][12]], 1, 'body');
  c.line(bands[2], 1, 'body').line(bands[4], 1, 'body');
  c.line([bands[0][0], bands[1][0], bands[3][0], bands[4][0]], 1, 'body');

  // ---- windscreen: only its frame, one sees through it
  c.line([[0, 0.82, -0.02], [0.24, 0.8, -0.018], [0.4, 0.765, -0.008], [0.468, 0.705, 0.012], [0.476, 0.8, -0.03], [0.472, 1.01, -0.125], [0.445, 1.057, -0.148], [0.38, 1.077, -0.156], [0.2, 1.1, -0.168], [0, 1.107, -0.172]], 1, 'chrome');
  c.line([[0.452, 0.78, -0.022], [0.45, 1, -0.122], [0.428, 1.036, -0.14], [0.37, 1.055, -0.148], [0.2, 1.079, -0.158], [0, 1.086, -0.162]], 2, 'glass');

  // ---- lamps on their stalks beside the nose
  const X = 0.412, Y = 0.7;
  const bowl = ([z, r]: [number, number]): Section => ({ z, p: ring(X, Y, r, 10).slice(0, -1) });
  c.loft(([[1.42, 0.088], [1.4, 0.094], [1.33, 0.078], [1.28, 0.034]] as [number, number][]).map(bowl), 'chrome', true);
  c.line(ring(X, Y, 0.094, 14).map(([x, y]): V3 => [x, y, 1.401]), 1, 'chrome');
  c.line([[X, 0.612, 1.37], [X, 0.53, 1.36], [0.3, 0.48, 1.36]], 2, 'trim');
  c.line(ring(0.39, 0.5, 0.03, 6).map(([x, y]): V3 => [x, y, 1.4]), 2, 'chrome');

  // ---- front suspension in the open air: lower wishbone, upper arm, spring
  c.line([[0.33, 0.24, 1.36], [0.57, 0.225, F], [0.345, 0.24, 0.98]], 2, 'trim');
  c.line([[0.32, 0.47, 1.3], [0.56, 0.4, F]], 2, 'trim');
  for (const d of [0, 0.045]) c.line([[0.37 + d, 0.545, F + 0.06], [0.49 + d, 0.25, F + 0.04]], 2, 'trim');

  // ---- spare wheel on the tail
  const wheel = ([z, r]: [number, number]): Section => ({ z, p: Array.from({ length: 9 }, (_, i): P2 => { const a = (i / 8) * Math.PI; return [i % 8 ? r * Math.sin(a) : 0, 0.475 - r * Math.cos(a)]; }) });
  const spare = c.loft(([[-1.6, 0.25], [-1.63, 0.288], [-1.73, 0.288], [-1.768, 0.245], [-1.76, 0.178]] as [number, number][]).map(wheel), 'trim');
  spare.across(-1.73, 1).across(-1.76, 1, 0, 8, false, 'chrome');
  c.line(ring(0, 0.475, 0.045, 8).filter(([x]) => x > -0.001).map(([x, y]): V3 => [Math.max(0, x), y, -1.8]).sort((a, b) => a[1] - b[1]), 2, 'chrome');
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * Math.PI;
    c.line([[0.045 * Math.sin(a), 0.475 - 0.045 * Math.cos(a), -1.8], [0.172 * Math.sin(a), 0.475 - 0.172 * Math.cos(a), -1.77]], 2, 'chrome');
  }

  // ---- exhaust, on the left: out of the side under the wing, the silencer, the tail before the rear wheel
  const pipe = (z: number, r: number, x = 0.545): Section => ({ z, p: ring(x, 0.25, r, 6).slice(0, -1) });
  solid(c, [pipe(0.38, 0.024, 0.49), pipe(0.24, 0.024), pipe(0.02, 0.024), pipe(-0.02, 0.05), pipe(-0.52, 0.05), pipe(-0.56, 0.024), pipe(-0.72, 0.024, 0.565)], 'trim');
  for (const y of [0.298, 0.202]) c.line([[0.55, y, -0.02], [0.55, y, -0.52]], 1, 'trim', false);
  for (const y of [0.274, 0.226]) c.line([[0.565, y, 0.24], [0.565, y, -0.02]], 2, 'trim', false).line([[0.565, y, -0.56], [0.587, y, -0.72]], 2, 'trim', false);
  for (const z of [-0.02, -0.52]) c.line([[0.545, 0.3, z], [0.594, 0.275, z], [0.594, 0.225, z], [0.545, 0.2, z]], 2, 'trim', false);

  // ---- seats, and on the left the driver: helmet, shoulders, arms, wheel
  c.strip([[0.05, 0.3, -0.72], [0.05, 0.69, -0.83], [0.1, 0.735, -0.84], [0.25, 0.75, -0.845]], [[0.45, 0.3, -0.72], [0.45, 0.69, -0.83], [0.4, 0.735, -0.84], [0.26, 0.75, -0.845]], 2, 'trim');
  const D = 0.25;
  solid(c, Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: -0.62 + 0.132 * Math.cos(a), p: ring(D, 1, q, 9).slice(0, -1).map(([x, y]): P2 => [D + (x - D) * 0.108, 0.985 + (y - 1) * 0.12]) };
  }), 'second');
  c.line([[D - 0.096, 1.012, -0.57], [D - 0.05, 1.018, -0.5], [D + 0.05, 1.018, -0.5], [D + 0.096, 1.012, -0.57]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[D + w, 0.45], [D + w, top - 0.1], [D + w * 0.75, top - 0.03], [D + 0.05, top], [D - 0.05, top], [D - w * 0.75, top - 0.03], [D - w, top - 0.1], [D - w, 0.45]] });
  solid(c, [chest(-0.54, 0.16, 0.82), chest(-0.66, 0.2, 0.872), chest(-0.78, 0.19, 0.865)], 'trim');
  c.line(ring(D, 0, 0.17, 12).map(([x, h]): V3 => [x, 0.76 + h * 0.95, -0.3 + h * 0.3]), 2, 'trim', false);
  for (const s of [-1, 1]) c.line([[D + s * 0.19, 0.77, -0.64], [D + s * 0.2, 0.66, -0.45], [D + s * 0.155, 0.78, -0.31]], 2, 'trim', false);

  // the lamps on the rear face of the wings
  const face = (y: number, x: number): V3 => [x, y, R - 1.02 * Math.sqrt(0.402 ** 2 - (y - cy) ** 2) - 0.006];
  return {
    id: 'lotus-seven',
    credit: {
      title: 'Lotus- Seven', author: 'perceval-66',
      source: 'https://sketchfab.com/3d-models/lotus-seven-d4d94af953134786851eec3ce6ca3061',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    // eight slim spokes, in the model as on the alloy wheels sold as an option
    wheel: { rim: 0.6, spokes: 8, grooves: 0 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [ring(X, Y, 0.078, 12).slice(0, -1).map(([x, y]): V3 => [x, y, 1.424])],
      tail: [[face(0.405, 0.555), face(0.405, 0.7), face(0.47, 0.7), face(0.47, 0.555)]],
      reverse: [],
      beam: [Y, 1.43],
    },
  };
}
