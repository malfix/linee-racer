import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2, type Section } from './build';
import type { CarDrawing } from './encode';
import { circle, Panels } from './land-rover-defender-90';
import { ring, solid } from './lotus-seven';
import type { V3 } from './views';

/**
 * Willys MB of the Second World War, drawn by hand on the measurements of the
 * 3D model "Willy Jeep" by Ranger_08 (CC BY 4.0). A car of flat sheets with
 * wheels, wings, bumpers and spare in the open: a few planes are truer to it,
 * and lighter, than the surface fromModel.ts would melt together.
 *
 * The model, scaled by one factor to the published wheelbase of 80 inches, is
 * 1% short; its windscreen stops at 1.51 m, 9 cm under the 63 inches Motor
 * Sport published in 1945: raised here. It is the MB, not the civil CJ-2A:
 * small lamps inside the panel of the grille, no tailgate, the spare and the
 * fuel can on the back. From photographs: the nine slots of the grille (the
 * model has eight, a CJ seven), the slope of the bonnet, the wider bumper.
 * Left out: star, numbers and lettering, tools, blackout lamps, mirrors,
 * exhaust, axles and springs. Added: the driver.
 *
 * x to the left, y from the ground, z forward, axles at ±1.016. The spare is
 * on the right of the tail and the can on the left, as on the car.
 */
type Row = [z: number, w: number, bottom: number, side: number, inside: number, floor: number];

const LEFT: V3 = [1, 0, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
const NOSE = 1.212, TAIL = -1.575, W = 0.71, SILL = 0.47;
/** the rear arch: centre and radius of the opening */
const AZ = -1.016, AY = 0.36, AR = 0.415;

/** upper edge of the flank, from the foot of the windscreen back: the way in, the curve up to the rear wing */
const EDGE: P2[] = [[0.15, 0.71], [-0.389, 0.71], [-0.432, 0.735], [-0.472, 0.812], [-0.553, 0.894], [-0.662, 0.958], [-0.758, 0.976], [-1.54, 0.976]];
const edgeAt = (z: number): number => {
  const i = Math.max(1, EDGE.findIndex((p) => p[0] <= z + 1e-9)), [z0, y0] = EDGE[i - 1], [z1, y1] = EDGE[i];
  return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
};
/** half width of the tub: it draws in towards the bonnet */
const wide = (z: number): number => (z > -0.389 ? W - 0.06 * ((z + 0.389) / 0.539) ** 2 : W);

export function jeepWillys(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a closed box between two opposite faces, given with their corners in the same order */
  const box = (a: V3[], b: V3[], out: V3, tone: Tone, mirror = true): void => {
    const p = new Panels(), n = a.length, mid = [0, 1, 2].map((k) => [...a, ...b].reduce((s, q) => s + q[k], 0) / (2 * n));
    p.face(a, out).face(b, [-out[0], -out[1], -out[2]]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (mirror && !a[i][0] && !a[j][0]) continue; // its other half goes on from here
      p.face([a[i], a[j], b[j], b[i]], [0, 1, 2].map((k) => (a[i][k] + a[j][k]) / 2 - mid[k]) as V3);
    }
    c.shell({ v: p.v, t: p.t }, tone, mirror);
  };
  const slab = (x0: number, x1: number, y0: number, y1: number, z: number): V3[] => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];

  // ---- bonnet and scuttle: one box from the grille to the foot of the windscreen
  const hood = (z: number, w: number, foot: number, top: number): Section =>
    ({ z, p: [[0, foot], [w, foot], [w, top - 0.1], [w - 0.022, top - 0.045], [w - 0.075, top - 0.012], [0, top]] });
  const h = c.loft([hood(NOSE, 0.47, 0.6, 1.025), hood(0.55, 0.548, 0.54, 1.042), hood(0.35, 0.572, SILL, 1.045), hood(0.15, 0.61, SILL, 1.045)], 'body');
  h.across(NOSE, 1).across(0.55, 2, 2).across(0.15, 1, 2);
  draw(h.s.map(({ p, z }): V3 => [p[3][0] + 0.004, p[3][1] + 0.007, z]), 1);
  // the lower edge of the bonnet's side, above the wing
  draw([[0.48, 0.845, NOSE - 0.03], [0.552, 0.845, 0.53]], 2);

  // ---- grille: nine slots, the lamps inside the panel
  for (let i = 0; i <= 4; i++) {
    const x = i * 0.0585, w = 0.014, z = NOSE + 0.005;
    // (the outer edge alone from afar: with both, a small drawing is a white patch here)
    draw([[x + w, 0.64, z], [x + w, 0.965, z]], 1);
    c.line(i ? [[x + w, 0.965, z], [x - w, 0.965, z], [x - w, 0.64, z], [x + w, 0.64, z]] : [[-w, 0.965, z], [w, 0.965, z]], 3, 'body', i > 0);
  }
  draw(circle(0.366, 0.9, NOSE + 0.005, 0.092, 14), 1, 'chrome', true);
  draw(circle(0.39, 0.752, NOSE + 0.005, 0.028, 6), 2, 'chrome', true);

  // ---- front wing: a flat sheet with a lip, its front corner cut, and the skirt down to the step
  const OUT = 0.695, over: P2[] = [[1.225, 0.835], [0.52, 0.845], [0.345, 0.492], [0.13, 0.492]], under: P2[] = [[1.225, 0.79], [0.545, 0.795], [0.375, 0.452], [0.13, 0.452]];
  const at = (x: number, p: P2[], cut: number): V3[] => [[x - cut, p[0][1], p[0][0]], [x, p[0][1], p[0][0] - 0.07], ...p.slice(1).map(([z, y]): V3 => [x, y, z])];
  const wing = new Panels(), oT = at(OUT, over, 0.07), oB = at(OUT, under, 0.07), iT = at(0.44, over, 0), iB = at(0.44, under, 0);
  wing.strip(oT, iT, [0, 1, 0.3]).strip(oB, iB, [0, -1, -0.3]);
  wing.strip(oT.slice(1), oB.slice(1), LEFT).strip(oT.slice(0, 2), oB.slice(0, 2), [1, 0, 1]);
  wing.face([oT[0], iT[0], iB[0], oB[0]], AHEAD).face([oT[4], iT[4], iB[4], oB[4]], BACK);
  c.shell({ v: wing.v, t: wing.t }, 'body');
  draw([[0.475, 0.838, 1.228], ...oT.map(([x, y, z]): V3 => [x + 0.003, y + 0.003, z])], 1);
  draw([[0.475, 0.79, 1.228], ...oB], 1);
  draw([[0.555, 0.849, 0.52], oT[2]], 2);

  // ---- the tub: open, with the wheel boxes inside it
  const section = ([z, w, bottom, side, inside, floor]: Row): Section =>
    ({ z, p: [[0, z < -1.45 ? 0.49 : 0.46], [0.53, z < -1.45 ? 0.49 : 0.46], [0.53, bottom], [w, bottom], [w, side], [w - 0.03, side], [w - 0.03, inside], [0.5, inside], [0.5, floor], [0, floor]] });
  const FLOOR = 0.52, BOXES = 0.83;
  const rows: Row[] = [[0.15, wide(0.15), SILL, 0.71, 0.711, 0.712], [0.144, wide(0.144), SILL, 0.71, FLOOR + 0.004, FLOOR]];
  for (const z of [-0.03, -0.2, -0.389, -0.432, -0.472, -0.553]) rows.push([z, wide(z), SILL, edgeAt(z), FLOOR + 0.004, FLOOR]);
  const a0 = Math.asin((SILL + 0.03 - AY) / AR), N = 10;
  const arch = Array.from({ length: N + 1 }, (_, i): P2 => { const a = a0 + ((Math.PI - 2 * a0) * i) / N; return [AZ + AR * Math.cos(a), AY + AR * Math.sin(a)]; });
  rows.push([arch[0][0] + 0.006, W, SILL, edgeAt(arch[0][0] + 0.006), FLOOR + 0.004, FLOOR]);
  for (const [z, y] of arch) rows.push([z, W, y, edgeAt(z), BOXES, FLOOR]);
  rows.push([-1.5, W, 0.5, 0.976, BOXES, FLOOR], [-1.535, W, 0.5, 0.976, BOXES, FLOOR], [-1.541, W, 0.5, 0.976, 0.977, 0.978], [TAIL, W - 0.045, 0.5, 0.976, 0.977, 0.978]);
  c.loft(rows.map(section), 'body');
  // the edge one knows the car by, from the windscreen round the tail; the sill; the arch
  const rim = EDGE.map(([z, y]): V3 => [wide(z) + 0.003, y + 0.003, z]);
  draw([[0.613, 1, 0.146], ...rim, [W - 0.045, 0.979, TAIL - 0.003], [0, 0.979, TAIL - 0.003]], 1);
  draw([[0.655, SILL, 0.13], [0.695, SILL, -0.1], [W + 0.003, SILL, -0.389], [W + 0.003, SILL, arch[0][0]], ...arch.map(([z, y]): V3 => [W + 0.004, y, z]), [W + 0.003, 0.5, -1.52], [W - 0.045, 0.5, TAIL - 0.004], [0, 0.5, TAIL - 0.004]], 1);
  draw([[W - 0.043, 0.5, TAIL - 0.004], [W - 0.043, 0.976, TAIL - 0.004]], 1);
  // handles on the flank and round the corners of the tail
  draw([[W, 0.83, -0.51], [0.772, 0.83, -0.525], [0.772, 0.83, -0.685], [W, 0.83, -0.7]], 2);
  draw([[W, 0.83, -1.44], [0.772, 0.83, -1.455], [0.772, 0.83, -1.59], [0.72, 0.83, -1.625], [0.62, 0.83, -1.625], [0.61, 0.83, TAIL]], 2);

  // ---- the bows of the hood, folded along the tub
  draw([[0.7, 0.976, -0.69], [0.715, 1.06, -0.715], [0.728, 1.062, -1.5], [0.68, 1.062, -1.585], [0, 1.062, -1.585]], 1, 'trim');
  draw([[0.715, 1.025, -0.71], [0.728, 1.025, -1.5], [0.68, 1.025, -1.585], [0, 1.025, -1.585]], 2, 'trim');

  // ---- windscreen: the panel below, and only the frame of the two panes
  const FOOT = 1.04, TOP = 1.6, S = 0.565;
  const pane = (x: number, y: number, d = 0): V3 => [x, y, 0.185 - (y - FOOT) * 0.36 + d];
  c.plate([pane(0, FOOT + 0.018), pane(S, FOOT + 0.018), pane(S, 1.165), pane(0, 1.165)], 1, 'body', false);
  draw([pane(0, FOOT + 0.01), pane(S, FOOT + 0.01), pane(S, TOP - 0.015), pane(S - 0.015, TOP), pane(0, TOP)], 1);
  draw([pane(0.018, 1.18), pane(S - 0.035, 1.18), pane(S - 0.035, TOP - 0.035), pane(0.018, TOP - 0.035)], 1, 'glass', true);

  // ---- frame, and the bumper on its two horns
  const rail = (z: number, y0: number): V3[] => slab(0.31, 0.38, y0, y0 + 0.085, z);
  box(rail(1.49, 0.475), rail(0.9, 0.475), AHEAD, 'trim');
  draw([[0.383, 0.562, 1.49], [0.383, 0.562, NOSE]], 2, 'trim');
  draw([[0.383, 0.474, 1.49], [0.383, 0.474, 1]], 2, 'trim');
  box(slab(0, 0.6, 0.435, 0.58, 1.545), slab(0, 0.6, 0.435, 0.58, 1.49), AHEAD, 'body');
  for (const y of [0.435, 0.58]) draw([[0, y, 1.548], [0.602, y, 1.548], [0.602, y, 1.49]], 1);
  draw([[0.602, 0.435, 1.548], [0.602, 0.58, 1.548]], 1);
  // behind, two short ones
  box(slab(0.31, 0.6, 0.43, 0.545, -1.76), slab(0.31, 0.6, 0.43, 0.545, TAIL), BACK, 'body');
  draw(slab(0.31, 0.6, 0.43, 0.545, -1.763), 1, 'body', true);
  draw([[0.603, 0.545, -1.76], [0.603, 0.545, TAIL]], 2);

  // ---- spare wheel on the right
  const X = -0.3, Y = 0.96;
  solid(c, ([[-1.6, 0.31], [-1.625, 0.36], [-1.765, 0.36], [-1.795, 0.325]] as P2[]).map(([z, r]): Section => ({ z, p: ring(X, Y, r, 16).slice(0, -1) })), 'trim');
  const hoop = (r: number, z: number, n: number, rank: Rank, tone: Tone): void => { c.line(ring(X, Y, r, n).map(([x, y]): V3 => [x, y, z]), rank, tone, false); };
  hoop(0.33, -1.798, 16, 1, 'trim');
  hoop(0.22, -1.798, 14, 1, 'body');
  hoop(0.1, -1.8, 10, 2, 'body');

  // ---- fuel can on the left, with the cross pressed in its side
  const CX = [0.17, 0.515], CY = [0.72, 1.185];
  const can = (z: number): V3[] => [[CX[0], CY[0], z], [CX[1], CY[0], z], [CX[1], CY[1] - 0.07, z], [CX[1] - 0.09, CY[1], z], [CX[0], CY[1], z]];
  box(can(-1.76), can(-1.6), BACK, 'body', false);
  c.line([...can(-1.764), can(-1.764)[0]], 1, 'body', false);
  c.line([[CX[0] + 0.05, CY[0] + 0.05, -1.764], [CX[1] - 0.05, CY[1] - 0.12, -1.764]], 2, 'body', false);
  c.line([[CX[1] - 0.05, CY[0] + 0.05, -1.764], [CX[0] + 0.05, CY[1] - 0.12, -1.764]], 2, 'body', false);

  // ---- seats: two in front, a bench behind
  const seat = (x0: number, x1: number, z: number, low: number, top: number): void => {
    const in0 = x0 ? 0.04 : 0;
    const back = (d: number): V3[] => [[x0, low, z + 0.09 + d], [x1, low, z + 0.09 + d], [x1, top - 0.04, z + 0.005 + d], [x1 - 0.04, top, z + d], [x0 + in0, top, z + d], [x0, top - in0, z + 0.005 + d]];
    box(back(0), back(0.05), BACK, 'trim');
    draw(back(-0.004), 2, 'trim', !!x0);
  };
  seat(0.09, 0.49, -0.62, 0.72, 1.075);
  seat(0, 0.36, -1.44, 0.83, 1.14);
  box(slab(0.09, 0.49, 0.6, 0.735, -0.13), slab(0.09, 0.49, 0.6, 0.7, -0.52), AHEAD, 'trim');

  // ---- the driver, on the left: helmet, shoulders, arms, steering wheel
  const D = 0.29;
  solid(c, Array.from({ length: 5 }, (_, i): Section => {
    const a = (i / 4) * Math.PI, q = Math.max(0.12, Math.sin(a));
    return { z: -0.44 + 0.132 * Math.cos(a), p: ring(0, 0, q, 9).slice(0, -1).map(([x, y]): P2 => [D + x * 0.108, 1.39 + y * 0.12]) };
  }), 'second');
  c.line([[D - 0.096, 1.417, -0.39], [D - 0.05, 1.423, -0.32], [D + 0.05, 1.423, -0.32], [D + 0.096, 1.417, -0.39]], 2, 'second', false);
  const chest = (z: number, w: number, top: number): Section => ({ z, p: [[D + w, 0.75], [D + w, top - 0.1], [D + w * 0.75, top - 0.03], [D + 0.05, top], [D - 0.05, top], [D - w * 0.75, top - 0.03], [D - w, top - 0.1], [D - w, 0.75]] });
  solid(c, [chest(-0.36, 0.16, 1.22), chest(-0.47, 0.2, 1.272), chest(-0.57, 0.18, 1.26)], 'trim');
  c.line(ring(D, 0, 0.195, 12).map(([x, u]): V3 => [x, 1.125 + u * 0.72, -0.11 + u * 0.69]), 1, 'trim', false);
  c.line([[D, 1.125, -0.11], [D, 1, 0.02]], 2, 'trim', false);
  for (const s of [-1, 1]) c.line([[D + s * 0.19, 1.17, -0.46], [D + s * 0.21, 1.03, -0.3], [D + s * 0.18, 1.12, -0.12]], 2, 'trim', false);

  return {
    id: 'jeep-willys',
    credit: {
      title: 'Willy Jeep', author: 'Ranger_08',
      source: 'https://sketchfab.com/3d-models/willy-jeep-b635f6d5a7a045cf9bae3cc71952cd23',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.6, spokes: 0, grooves: 3 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [circle(0.366, 0.9, NOSE + 0.008, 0.075, 12)],
      tail: [circle(0.625, 0.605, TAIL - 0.008, 0.038, 8)],
      reverse: [],
      beam: [0.9, NOSE],
    },
  };
}
