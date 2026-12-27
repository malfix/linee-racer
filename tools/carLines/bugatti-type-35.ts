import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { HandMade, type P2, type Section } from './build';

/**
 * Bugatti Type 35 (1924), drawn by hand on the cross-sections of the 3D model
 * "HW [XYZ]School (Detailing)" by Wearman (CC BY 4.0), which says neither make
 * nor version in its title. It is the first Type 35: the wheels are the cast
 * ones (a 35A has wire wheels), the radiator is the narrow one, and the right
 * side of the bonnet has no hole for the relief valve of a supercharger (35B,
 * 35C). A 35T looks the same from outside. Scaled by one factor to the
 * published wheelbase of 2400 mm the model is 3.67 m from the front tyres to
 * the tail (published 3.68) and 1.33 m wide over the tyres (published 1.32).
 *
 * Its shape was compared with photographs of a 1925 car in a museum. Left out:
 * the spare wheel on the left side and the exhaust under it, brake cables,
 * badges. The driver is not in the model.
 *
 * What makes it this car: the horseshoe radiator on a bonnet that widens all
 * the way to the cockpit, the polished axle in front of it in the open air,
 * the pointed tail, the strap and the louvres.
 *
 * z: front axle 1.2, rear axle -1.2. y from the ground.
 */
const F = 1.2, R = -1.2;

/** half a section of the body: flat below, upright sides, then the curve over the top (from the shoulder to the centre) */
const hull = (z: number, yb: number, w: number, over: P2[]): Section => ({ z, p: [[0, yb], [w, yb], [w, 0.62], ...over] });
/** the same with the top cut away: height and place of the edge of the cockpit */
const open = (z: number, w: number, side: number, x: number, edge: number): Section =>
  ({ z, p: [[0, 0.222], [w, 0.222], [w, 0.62], [w, side], [x, edge], [x - 0.03, edge], [0.4, 0.5], [0, 0.5]] });

/** a closed surface through sections all round, on one side of the car only */
function solid(c: HandMade, s: Section[], tone: 'second' | 'trim'): void {
  const n = s[0].p.length, t: V3[] = [];
  for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n);
    t.push([a, a + n, b], [b, a + n, b + n]);
  }
  const e = (s.length - 1) * n;
  for (let j = 1; j + 1 < n; j++) t.push([0, j, j + 1], [e, e + j + 1, e + j]);
  c.shell({ v: s.flatMap((q) => q.p.map(([x, y]): V3 => [x, y, q.z])), t }, tone, false);
}
const ring = (x: number, y: number, r: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

export function bugattiType35(): CarDrawing {
  const c = new HandMade();

  // ---- the body, one surface from the radiator to the point of the tail
  const body = c.loft([
    hull(1.0, 0.222, 0.18, [[0.178, 0.692], [0.167, 0.75], [0.149, 0.811], [0.116, 0.869], [0, 0.921]]),
    hull(0.8, 0.222, 0.238, [[0.236, 0.715], [0.221, 0.793], [0.189, 0.862], [0.136, 0.911], [0, 0.938]]),
    hull(0.6, 0.222, 0.293, [[0.291, 0.738], [0.27, 0.831], [0.219, 0.9], [0.15, 0.941], [0, 0.953]]),
    hull(0.4, 0.222, 0.343, [[0.343, 0.758], [0.313, 0.865], [0.246, 0.935], [0.159, 0.961], [0, 0.968]]),
    hull(0.2, 0.222, 0.386, [[0.386, 0.776], [0.35, 0.893], [0.266, 0.96], [0.167, 0.977], [0, 0.982]]),
    hull(0, 0.222, 0.421, [[0.421, 0.79], [0.38, 0.917], [0.282, 0.981], [0.173, 0.992], [0, 0.995]]),
    hull(-0.2, 0.222, 0.446, [[0.446, 0.8], [0.401, 0.933], [0.293, 0.995], [0.179, 1.003], [0, 1.006]]),
    hull(-0.32, 0.222, 0.456, [[0.456, 0.804], [0.408, 0.939], [0.296, 0.999], [0.18, 1.007], [0, 1.01]]),
    open(-0.335, 0.456, 0.8, 0.408, 0.939),
    open(-0.4, 0.458, 0.75, 0.453, 0.827),
    open(-0.47, 0.46, 0.68, 0.455, 0.74),
    open(-0.56, 0.461, 0.64, 0.456, 0.687),
    open(-0.75, 0.461, 0.63, 0.456, 0.667),
    open(-0.91, 0.459, 0.64, 0.454, 0.685),
    open(-0.97, 0.457, 0.68, 0.452, 0.76),
    open(-1.01, 0.456, 0.75, 0.448, 0.85),
    open(-1.045, 0.453, 0.8, 0.4, 0.932),
    hull(-1.06, 0.222, 0.452, [[0.452, 0.803], [0.4, 0.932], [0.286, 0.987], [0.175, 0.994], [0, 0.997]]),
    hull(-1.2, 0.23, 0.429, [[0.429, 0.793], [0.383, 0.919], [0.278, 0.976], [0.17, 0.984], [0, 0.987]]),
    hull(-1.4, 0.249, 0.371, [[0.371, 0.77], [0.34, 0.885], [0.254, 0.945], [0.156, 0.955], [0, 0.959]]),
    hull(-1.6, 0.283, 0.295, [[0.295, 0.739], [0.279, 0.838], [0.216, 0.897], [0.136, 0.912], [0, 0.916]]),
    hull(-1.8, 0.325, 0.199, [[0.199, 0.7], [0.195, 0.772], [0.164, 0.83], [0.11, 0.856], [0, 0.862]]),
    hull(-1.92, 0.36, 0.13, [[0.13, 0.673], [0.13, 0.721], [0.12, 0.774], [0.09, 0.812], [0, 0.825]]),
    hull(-2.03, 0.396, 0.062, [[0.062, 0.645], [0.062, 0.67], [0.061, 0.7], [0.056, 0.74], [0, 0.786]]),
    hull(-2.098, 0.42, 0.008, [[0.008, 0.63], [0.008, 0.645], [0.008, 0.66], [0.008, 0.68], [0, 0.752]]),
  ], 'body');
  body.along(1, 1).along(4, 1, -0.32, -1.06);
  // the hinge of the bonnet and the seam of the tail: a little proud of the surface, or the side view shows them dashed
  const spine = (from: number, to: number): V3[] => body.s.filter((q) => q.z <= from && q.z >= to).map((q): V3 => [0, q.p[7][1] + 0.005, q.z]);
  c.line(spine(1, -0.32), 1).line(spine(-1.06, -2.1), 1);
  // the shoulder of the tail climbs to the top of its point: which point of each section it goes through
  const climb = [4, 4.08, 4.22, 4.45, 4.85, 5.3, 6.1, 7];
  c.line(body.s.filter((q) => q.z <= -1.06).map((q, i): V3 => {
    const k = Math.min(6, Math.floor(climb[i])), t = climb[i] - k, [a, b] = [q.p[k], q.p[k + 1]];
    return [(a[0] + (b[0] - a[0]) * t) * 1.01, a[1] + (b[1] - a[1]) * t + 0.003, q.z];
  }), 1);
  body.across(-0.32, 1, 4).across(-1.06, 1, 4);
  c.line([[0, 0.42, -2.098], [0, 0.752, -2.098]], 1);
  // the strap over the bonnet, and where the body stands on the frame
  body.across(0, 1, 1, 7, false, 'trim');
  /** half the width of the body at `z`, and a little more */
  const wide = (z: number): number => {
    const i = body.s.findIndex((q) => q.z <= z), b = body.s[i], a = body.s[Math.max(0, i - 1)];
    return a === b ? b.p[1][0] : 0.003 + a.p[1][0] + ((b.p[1][0] - a.p[1][0]) * (a.z - z)) / (a.z - b.z);
  };
  c.line(body.s.filter((q) => q.z >= -1.06).map((q): V3 => [q.p[1][0] + 0.004, 0.43, q.z]), 1);
  // louvres: a tall row in the bonnet, from the radiator to the strap, a short one in the frame
  for (let k = 0; k < 11; k++) { const z = 0.86 - k * 0.075; c.line([[wide(z), 0.5, z], [wide(z), 0.65, z]], 1, 'trim'); }
  for (let k = 0; k < 7; k++) { const z = 0.5 - k * 0.13; c.line([[wide(z), 0.25, z], [wide(z), 0.31, z]], 3, 'trim'); }

  // ---- radiator: the horseshoe in polished metal, the core in it, the cap
  const shoe: P2[] = [[0, 0.397], [0.188, 0.397], [0.192, 0.6], [0.189, 0.71], [0.168, 0.8], [0.13, 0.87], [0.075, 0.913], [0, 0.927]];
  const core: P2[] = [[0, 0.408], [0.148, 0.408], [0.155, 0.6], [0.151, 0.7], [0.128, 0.8], [0.092, 0.87], [0.05, 0.903], [0, 0.911]];
  c.loft([{ z: 1.08, p: shoe }, { z: 0.955, p: shoe.map(([x, y]): P2 => [x * 1.04, y > 0.5 ? y + 0.003 : y]) }], 'chrome').across(1.08, 1).across(0.955, 1, 1);
  c.line(core.map(([x, y]): V3 => [x, y, 1.082]), 1, 'chrome');
  for (const [x, y] of [[0, 0.911], [0.05, 0.903], [0.1, 0.855]]) c.line([[x, 0.408, 1.082], [x, y, 1.082]], 3, 'trim');
  for (const [x, y] of [[0.151, 0.51], [0.155, 0.61], [0.15, 0.71], [0.126, 0.805]]) c.line([[0, y, 1.082], [x, y, 1.082]], 3, 'trim');
  c.line([[0, 0.955, 1.05], [0.036, 0.955, 1.02], [0.036, 0.922, 1.02]], 1, 'chrome');

  // ---- between the dumb irons: the tray, the springs beside it, the tube that ties their ends
  const tray = c.loft([
    { z: 0.99, p: [[0, 0.39], [0.277, 0.39], [0.277, 0.455], [0, 0.48]] },
    { z: 1.27, p: [[0, 0.4], [0.274, 0.4], [0.274, 0.455], [0, 0.455]] },
    { z: 1.4, p: [[0, 0.38], [0.271, 0.38], [0.271, 0.425], [0, 0.425]] },
    { z: 1.47, p: [[0, 0.362], [0.27, 0.362], [0.27, 0.392], [0, 0.392]] },
  ], 'body');
  tray.along(2, 1).across(1.4, 2, 2, 3);
  c.line([[0.28, 0.4, 0.86], [0.326, 0.372, 0.95], [0.326, 0.355, F], [0.326, 0.372, 1.47]], 2, 'chrome');
  c.line([[0, 0.373, 1.475], [0.342, 0.373, 1.475]], 1, 'chrome');
  // the starting handle, that reaches as far as the front tyres and a little more
  c.line([[0, 0.39, 1.475], [0, 0.385, 1.53], [0, 0.23, 1.54], [0, 0.23, 1.6]], 2, 'chrome');

  // ---- front axle: a polished tube, lower in the middle, with the springs through it
  const tube: P2[] = [[0, 0.302], [0.17, 0.303], [0.25, 0.317], [0.35, 0.352], [0.43, 0.37], [0.56, 0.373]];
  c.strip(tube.map(([x, y]): V3 => [x, y - 0.02, F + 0.02]), tube.map(([x, y]): V3 => [x, y + 0.02, F + 0.02]), 1, 'chrome', false);
  for (const d of [-0.02, 0.02]) c.line(tube.map(([x, y]): V3 => [x, y + d, F + 0.02]), 1, 'chrome');
  c.line([[0, 0.388, 1.34], [0.54, 0.388, 1.34]], 2, 'chrome');
  // friction dampers
  c.line(ring(1.19, 0.47, 0.052, 8).map(([z, y]): V3 => [0.3, y, z]), 2, 'trim');

  // ---- rear axle and the rods that hold it
  for (const d of [-0.02, 0.02]) c.line([[0.42, 0.373 + d, R], [0.555, 0.373 + d, R]], 1, 'chrome');
  c.line([[0.46, 0.38, -0.42], [0.5, 0.372, -0.62], [0.51, 0.372, R]], 2, 'chrome');

  // ---- on the right, the driver's side: his small windscreen, the lever, the filler cap, the wheel and the man
  const X = -0.235;
  c.line([[-0.355, 0.985, -0.27], [-0.352, 1.13, -0.29], [-0.33, 1.185, -0.3], [-0.29, 1.213, -0.31], [-0.2, 1.213, -0.31], [-0.16, 1.185, -0.3], [-0.138, 1.13, -0.29], [-0.135, 1.005, -0.27]], 1, 'glass', false);
  c.line([[-0.465, 0.47, -0.38], [-0.5, 0.6, -0.365], [-0.565, 0.88, -0.25]], 2, 'chrome', false);
  c.line(ring(-0.18, -1.225, 0.045, 8).map(([x, z]): V3 => [x, 0.992, z]), 2, 'chrome', false);
  c.line(ring(X, 0, 0.19, 14).map(([x, h]): V3 => [x, 0.9 + h * 0.9, -0.43 + h * 0.42]), 2, 'trim', false);
  solid(c, Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: -0.74 + 0.125 * Math.cos(a), p: ring(0, 0, q, 9).slice(0, -1).map(([x, y]): P2 => [X + x * 0.1, 1.145 + y * 0.12]) };
  }), 'second');
  // goggles
  c.line([[X - 0.09, 1.165, -0.68], [X - 0.045, 1.17, -0.625], [X + 0.045, 1.17, -0.625], [X + 0.09, 1.165, -0.68]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[X + w, 0.5], [X + w, top - 0.1], [X + w * 0.75, top - 0.03], [X + 0.05, top], [X - 0.05, top], [X - w * 0.75, top - 0.03], [X - w, top - 0.1], [X - w, 0.5]] });
  solid(c, [chest(-0.64, 0.16, 0.98), chest(-0.75, 0.2, 1.03), chest(-0.87, 0.19, 1.02)], 'trim');
  for (const s of [-1, 1]) c.line([[X + s * 0.19, 0.92, -0.73], [X + s * 0.19, 0.78, -0.56], [X + s * 0.15, 0.89, -0.45]], 2, 'trim', false);

  return {
    id: 'bugatti-type-35',
    credit: {
      title: 'HW [XYZ]School (Detailing)', author: 'Wearman',
      source: 'https://sketchfab.com/3d-models/hw-xyzschool-detailing-911f869b1a7b4e91a75c96bd0eeb89ec',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    // eight flat blades, as wide at the rim as at the hub, in a deep detachable rim
    wheel: { rim: 0.76, spokes: 8, grooves: 0, star: true, blades: true },
    shells: c.shells, lines: c.lines,
    // a Grand Prix car: no lamps at all
    lamps: { head: [], tail: [], reverse: [], beam: [0.55, 1.1] },
  };
}
