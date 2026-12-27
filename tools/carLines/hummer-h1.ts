import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade } from './build';
import type { CarDrawing } from './encode';
import { circle, minus, Panels } from './land-rover-defender-90';
import type { V3 } from './views';

/**
 * Hummer H1 (2000), the civil four-door Slant Back, made again of flat faces on the measures of the model by Voxel_CG: the car
 * is flat panels, and few large faces keep its edges whole where the tool's surface would break them. The model was fitted to the
 * published wheelbase, width and height (its proportions are within 1% of them; its wheelbase was 2.8% short) and read off
 * views with a ruler.
 *
 * The model is the military HMMWV with the same body. Left out: the doors with a cross, the brush guard, the aerials,
 * the tow hooks and the rivets. From photographs of civil cars (one of them a Slant Back): the flat doors with their pressed panel,
 * the windows in the slanted quarters, the round headlamps beside the grille, the square tail lamps, the block mirrors, the plain
 * bumpers, and the cab that leans in above the waist. The intake cap, on the right of the bonnet only, is left out.
 *
 * x to the left, y from the ground, z forward; axles at 1.651 and -1.651.
 */
type P = [number, number];

const LEFT: V3 = [1, 0, 0], UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], AHEAD: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
/** half width of the flank; the waist, over which the cab leans in; where the roof starts to round off; the roof; the sill */
const W = 1.092, WAIST = 1.35, BEND = 1.8, ROOF = 1.905, SILL = 0.546;
const NOSE = 2.1, TAIL = -2.387, FRONT = 2.19, END = -2.496;

const side = (y: number): number => (y <= WAIST ? W : W - ((y - WAIST) * 0.07) / (BEND - WAIST));
/** the flat windscreen: how far forward at a height */
const screen = (y: number): number => 0.777 - ((y - 1.425) * 0.049) / 0.477;
/** the sloping tail: height of its top, and where it leaves the flank */
const slope = (z: number): number => 1.584 + ((z - TAIL) * (ROOF - 1.584)) / (-1.217 - TAIL);

/** lower edge of the flank, front to back */
const FOOT: P[] = [[2.08, 0.95], [2.045, 0.96], [1.92, 1.09], [1.514, 1.124], [1.37, 1.087], [1.066, SILL], [-0.725, SILL], [-1.03, 0.607], [-1.275, 1.017], [-1.36, 1.064], [-1.65, 1.092], [-1.954, 1.072], [-2.0, 1.052], [-2.17, 0.879], [TAIL, 0.879]];
/** outer edge of the wing, from the nose to the cab; the crease between wing and bonnet goes from CORNER to its end */
const WING: P[] = [[2.08, 1.19], [1.86, 1.234], [1.34, 1.335], [1.14, 1.41], [0.777, 1.425]];
const CORNER: V3 = [0.643, 1.207, 2.09];

const between = (p: P[], z: number): number => {
  for (let i = 1; i < p.length; i++) if (z <= p[i - 1][0] && z >= p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (z - p[i - 1][0])) / (p[i][0] - p[i - 1][0]);
  return p[p.length - 1][1];
};

export function hummerH1(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  /** a line on the flank: with a point where it crosses the waist, or it would cut through the bend */
  const flank = (p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.flatMap((q, i): P[] => {
    const a = p[i - 1];
    return a && (a[1] - WAIST) * (q[1] - WAIST) < 0 ? [[a[0] + ((q[0] - a[0]) * (WAIST - a[1])) / (q[1] - a[1]), WAIST], q] : [q];
  }).map(([z, y]): V3 => [side(y) + 0.006, y, z]), rank, tone, closed);
  const facing = (z: number, p: P[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([x, y]): V3 => [x, y, z]), rank, tone, closed);

  // ---- the body
  const b = new Panels();
  const at = (p: P[], x = W): V3[] => p.map(([z, y]): V3 => [x, y, z]);
  const top = (z: number): number => (z > 0.777 ? between(WING, z) : WAIST);
  // the flank, cut at every corner of either edge
  const cuts = [...new Set([...FOOT, ...WING].map(([z]) => z))].sort((p, q) => q - p);
  for (let i = 1; i < cuts.length; i++) {
    const [z0, z1] = [cuts[i - 1], cuts[i]];
    const t0 = z0 <= 0.777 ? WAIST : top(z0), t1 = z0 <= 0.777 ? WAIST : top(z1);
    b.face([[W, between(FOOT, z0), z0], [W, between(FOOT, z1), z1], [W, t1, z1], [W, t0, z0]], LEFT);
  }
  // the cab over the waist, and the slanted quarter behind it
  const LOW = [0.777, -1.23, TAIL], bendTail = slope(TAIL) - 0.105;
  const waist: V3[] = LOW.map((z): V3 => [W, WAIST, z]);
  const bend: V3[] = [[side(BEND), BEND, screen(BEND)], [side(BEND), BEND, -1.217], [side(bendTail), bendTail, TAIL]];
  const edge: V3[] = [[0.93, ROOF - 0.012, screen(ROOF)], [0.93, ROOF - 0.012, -1.217], [0.93, slope(TAIL) - 0.008, TAIL]];
  const mid: V3[] = edge.map((p): V3 => [0, p[1] + 0.012, p[2]]);
  b.strip(waist, bend, LEFT).strip(bend, edge, [1, 1, 0]).strip(edge, mid, UP);
  b.face([[W, 1.425, 0.777], waist[0], bend[0]], LEFT);
  b.face([[0, 1.42, 0.777], [W, 1.42, 0.777], bend[0], edge[0], mid[0]], AHEAD);
  // the tail
  b.face([[0, 0.879, TAIL], [W, 0.879, TAIL], waist[2], bend[2], edge[2], mid[2]], BACK);
  // bonnet, wings, nose
  const RIDGE: P[] = [[2.09, 1.225], [1.543, 1.405], [1.14, 1.425], [0.777, 1.43]];
  const crease: V3[] = [CORNER, [0.9, 1.33, 1.543], [W, 1.41, 1.14], [W, 1.425, 0.777]];
  b.strip(RIDGE.map(([z, y]): V3 => [0, y, z]), crease, UP);
  const wing = at(WING);
  b.face([crease[0], wing[0], wing[1], crease[1]], UP).face([crease[1], wing[1], wing[2]], UP).face([crease[1], wing[2], wing[3]], UP);
  b.face([[0, 1.225, 2.09], CORNER, [0.643, 0.926, NOSE], [0, 0.926, NOSE]], AHEAD);
  b.face([CORNER, wing[0], [W, 0.95, 2.08], [0.643, 0.926, NOSE]], AHEAD);
  c.shell({ v: b.v, t: b.t }, 'body');

  // ---- wells, floor, frame, suspension: dark
  const u = new Panels(), IN = 0.6;
  for (const [from, to, hub] of [[0, 5, 1.55], [7, 13, -1.65]] as const) {
    const o = at(FOOT.slice(from, to + 1)), i = at(FOOT.slice(from, to + 1), IN);
    for (let k = 1; k < o.length; k++) u.face([o[k - 1], o[k], i[k], i[k - 1]], minus([W, 0.5, hub], o[k]));
  }
  u.face([[IN, 0.58, 2.06], [IN, 0.58, 0.9], [IN, 1.125, 0.9], [IN, 1.125, 2.06]], LEFT);
  u.face([[IN, 0.6, -0.9], [IN, 0.6, TAIL], [IN, 1.093, TAIL], [IN, 1.093, -0.9]], LEFT);
  u.face([[0, 0.58, 2.06], [IN, 0.58, 2.06], [IN, 0.58, 1.0], [0, 0.58, 1.0]], DOWN);
  u.face([[0, SILL, 1.066], [W, SILL, 1.066], [W, SILL, -0.725], [0, SILL, -0.725]], DOWN);
  u.face([[0, SILL, -0.725], [W, SILL, -0.725], [W, 0.607, -1.03], [0, 0.607, -1.03]], DOWN);
  u.face([[0, 0.6, -0.95], [IN, 0.6, -0.95], [IN, 0.6, TAIL], [0, 0.6, TAIL]], DOWN);
  u.face([[0, 0.58, 2.06], [IN, 0.58, 2.06], [IN, 0.94, 2.06], [0, 0.94, 2.06]], AHEAD);
  u.face([[0, 0.6, TAIL + 0.02], [IN, 0.6, TAIL + 0.02], [IN, 0.9, TAIL + 0.02], [0, 0.9, TAIL + 0.02]], BACK);
  u.face([[IN, 0.879, TAIL], [W, 0.879, TAIL], [W, 0.879, -2.17], [IN, 0.879, -2.17]], DOWN);
  c.shell({ v: u.v, t: u.t }, 'trim');
  // the half shafts come out high, at the geared hubs; the arms under them
  for (const [z, s] of [[1.651, 1], [-1.651, -1]] as const) {
    draw([[IN, 0.74, z + 0.3 * s], [0.76, 0.66, z + 0.12 * s]], 2, 'trim');
    draw([[IN - 0.2, 0.578, z + 0.3 * s], [0.76, 0.42, z + 0.12 * s]], 1, 'trim');
  }

  // ---- edges of the body
  flank(FOOT.slice(0, -1), 1);
  flank([[TAIL, 0.879], [-2.17, 0.879]], 1);
  draw(at(WING, W + 0.005).map(([x, y, z]): V3 => [x, y + 0.003, z]), 1);
  draw(crease.slice(0, 3).map(([x, y, z]): V3 => [x, y + 0.005, z]), 1);
  flank([[-1.11, WAIST], [TAIL, WAIST]], 1);
  // edge of the roof, down the windscreen pillar and down the slope
  draw([[W + 0.004, 1.425, 0.785], [bend[0][0] + 0.005, BEND, bend[0][2] + 0.005], ...edge.map(([x, y, z]): V3 => [x + 0.01, y + 0.004, z]), [bend[2][0] + 0.003, bendTail, TAIL - 0.004], [W + 0.004, WAIST, TAIL - 0.004], [W + 0.004, 0.879, TAIL - 0.004]], 1);
  draw([[0, ROOF + 0.004, screen(ROOF) + 0.004], edge[0].map((v, i) => v + [0, 0.004, 0.004][i]) as V3, [bend[0][0], BEND, bend[0][2] + 0.006]], 1);
  draw([[0, 1.43, 0.79], [W, 1.43, 0.79]], 1);
  // the joint between cab and slanted cover, over the roof
  draw([[0, ROOF + 0.004, -1.217], [0.93, ROOF - 0.006, -1.217], [bend[1][0] + 0.005, BEND + 0.003, -1.217], [W + 0.005, WAIST, -1.23]], 1);
  draw([[0, slope(TAIL) + 0.004, TAIL - 0.003], [0.93, slope(TAIL) - 0.004, TAIL - 0.003]], 1);

  // the flares over the wheels, black
  flank([[2.0, 1.07], [1.93, 1.135], [1.514, 1.168], [1.35, 1.125], [1.23, 0.91]], 2, 'trim');
  flank([[-1.13, 0.86], [-1.24, 1.045], [-1.345, 1.107], [-1.65, 1.136], [-1.965, 1.115], [-2.03, 1.09], [-2.15, 0.965]], 2, 'trim');

  // ---- glass
  const pane = ([x, y]: P): V3 => [x, y, screen(y) + 0.008];
  draw(([[0.055, 1.48], [0.965, 1.48], [0.985, 1.5], [0.94, 1.8], [0.055, 1.8]] as P[]).map(pane), 1, 'glass', true);
  flank([[0.58, 1.385], [-0.032, 1.385], [-0.032, 1.74], [0.55, 1.74], [0.58, 1.71]], 1, 'glass', true);
  flank([[-0.277, 1.385], [-0.887, 1.385], [-0.887, 1.74], [-0.277, 1.74]], 1, 'glass', true);
  // the window of the slanted quarter
  flank([[-1.32, 1.43], [-1.86, 1.43], [-1.93, 1.46], [-1.9, 1.525], [-1.44, 1.655], [-1.34, 1.67], [-1.3, 1.63], [-1.3, 1.45]], 1, 'glass', true);

  // ---- doors: flat, with a pressed panel and black handles
  flank([[0.745, 1.4], [0.745, 0.76], [0.715, 0.731], [-0.147, 0.731]], 1);
  flank([[-0.155, 1.775], [-0.155, 0.731]], 1);
  flank([[0.7, 1.775], [-0.98, 1.775], [-1.11, WAIST], [-1.014, 1.04], [-0.83, 0.766], [-0.74, 0.731], [-0.155, 0.731]], 1);
  for (const [z0, z1] of [[-0.06, 0.65], [-0.84, -0.25]]) {
    const back = z0 < -0.5 ? 0.17 : 0.08;
    flank([[z0, 0.99], [z0 + 0.17, 1.17], [z1, 1.17], [z1, 0.82], [z0 + back, 0.82], [z0, 0.82 + back]], 2, 'body', true);
  }
  for (const z of [-0.13, -0.98]) flank([[z, 1.29], [z + 0.085, 1.29], [z + 0.085, 1.13], [z, 1.13]], 2, 'trim', true);
  // the strap that holds the bonnet, black and slanting; the fuel cap
  flank([[1.081, 1.162], [1.173, 1.095], [1.345, 1.31], [1.27, 1.35]], 1, 'trim', true);
  draw(circle(0, 0, 0, 0.055, 10).map(([p, q]): V3 => [W + 0.006, 1.19 + q * 1.6, -1.19 + p]), 2, 'trim', true);
  flank([[-2.32, 0.98], [-2.22, 0.98], [-2.22, 0.93], [-2.32, 0.93]], 3, 'trim', true);

  // ---- bonnet: the grid of the radiator, on a raised middle
  const lid = (x: number, z: number): V3 => [x, between(RIDGE, z) + 0.006 - x * 0.02, z];
  draw([lid(0, 1.475), lid(0.36, 1.475), lid(0.36, 1.543), lid(0.36, 2.085)], 2);
  draw([lid(0, 1.58), lid(0.29, 1.58), lid(0.29, 2.0), lid(0, 2.0)], 1, 'trim');
  for (const z of [1.65, 1.72, 1.79, 1.86, 1.93]) draw([lid(0, z), lid(0.29, z)], 2, 'trim');

  // ---- the face: seven slots, a round lamp in a square on either side, indicators in the wings
  const face = ([x, y]: P): V3 => [x, y, 2.09 + ((1.207 - y) * 0.01) / 0.28 + 0.006];
  draw(([[0, 1.225], [0.643, 1.207], [0.643, 0.926], [0, 0.926]] as P[]).map(face), 1);
  facing(2.092, [[0.65, 1.205], [W, 1.19], [W, 0.95], [0.65, 0.926]], 1);
  for (const x of [0, 0.109, 0.218, 0.327]) {
    const slot: P[] = x ? [[x - 0.03, 0.985], [x, 0.962], [x + 0.03, 0.985], [x + 0.03, 1.16], [x, 1.183], [x - 0.03, 1.16]] : [[0, 1.183], [0.03, 1.16], [0.03, 0.985], [0, 0.962]];
    draw(slot.map(face), 1, 'chrome', x > 0);
  }
  draw(([[0.41, 1.18], [0.625, 1.175], [0.625, 0.95], [0.41, 0.95]] as P[]).map(face), 2, 'trim', true);
  facing(2.093, [[0.84, 1.165], [1.0, 1.16], [1.0, 1.09], [0.84, 1.09]], 1, 'chrome', true);

  // ---- tail: gate and slanted lid, square lamps
  draw([[0.696, 0.96, TAIL - 0.005], [0.696, 1.313, TAIL - 0.005], [0.696, slope(TAIL) - 0.002, TAIL - 0.005], [0.696, slope(-1.36) + 0.003, -1.36], [0, slope(-1.36) + 0.006, -1.36]], 1);
  facing(TAIL - 0.005, [[0, 1.313], [0.696, 1.313]], 1);
  facing(TAIL - 0.005, [[0, 0.96], [0.696, 0.96]], 1);
  facing(TAIL - 0.005, [[0, 0.879], [W, 0.879]], 1);
  facing(TAIL - 0.005, [[0, 1.265], [0.45, 1.265], [0.45, 1.05], [0, 1.05]], 2);

  // ---- bumpers: a black beam each
  const beam = (plan: P[], y0: number, y1: number, inner: number, out: V3): void => {
    const m = new Panels(), lo = plan.map(([x, z]): V3 => [x, y0, z]), hi = plan.map(([x, z]): V3 => [x, y1, z]), last = plan[plan.length - 1][0];
    for (let i = 1; i < plan.length; i++) m.face([lo[i - 1], lo[i], hi[i], hi[i - 1]], i === 1 ? out : LEFT);
    m.face([...hi, [last, y1, inner], [0, y1, inner]], UP).face([...lo, [last, y0, inner], [0, y0, inner]], DOWN);
    c.shell({ v: m.v, t: m.t }, 'trim');
    const off = (p: V3[]): V3[] => p.map(([x, y, z]): V3 => [x, y, z + out[2] * 0.004]);
    draw(off(hi), 1, 'chrome');
    draw(off(lo), 1, 'chrome');
    draw(off([lo[1], hi[1]]), 1, 'chrome');
  };
  beam([[0, FRONT], [0.68, FRONT], [0.74, 2.06]], 0.74, 0.9, 2.06, AHEAD);
  beam([[0, END], [0.94, END], [0.96, TAIL + 0.02]], 0.7, 0.86, TAIL + 0.02, BACK);

  // ---- mirrors: a tall black block on an arm
  const m = new Panels();
  const [behind, before] = [0.6, 0.7].map((z): V3[] => [[1.13, 1.4, z], [1.275, 1.4, z], [1.275, 1.64, z], [1.13, 1.64, z]]);
  m.face(before, AHEAD).face(behind, BACK);
  ([[0, DOWN], [1, LEFT], [2, UP], [3, [-1, 0, 0]]] as [number, V3][]).forEach(([i, out]) => m.face([behind[i], behind[(i + 1) % 4], before[(i + 1) % 4], before[i]], out));
  c.shell({ v: m.v, t: m.t }, 'trim');
  draw(behind, 1, 'chrome', true);
  draw(before, 2, 'chrome', true);
  draw([[1.13, 1.44, 0.66], [W, 1.38, 0.69]], 2, 'trim');

  const eye = 1.062;
  return {
    id: 'hummer-h1',
    credit: {
      title: 'Hummer H1 (Retry School)', author: 'Voxel_CG',
      source: 'https://sketchfab.com/3d-models/hummer-h1-retry-school-580511d3b2df43f2bd2edda79655428c',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    wheel: { rim: 0.47, spokes: 8, grooves: 2 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [circle(0.518, eye, 2.108, 0.088)],
      tail: [[[0.775, 1.07, TAIL - 0.007], [0.945, 1.07, TAIL - 0.007], [0.96, 1.1, TAIL - 0.007], [0.96, 1.23, TAIL - 0.007], [0.945, 1.26, TAIL - 0.007], [0.775, 1.26, TAIL - 0.007], [0.76, 1.23, TAIL - 0.007], [0.76, 1.1, TAIL - 0.007]]],
      reverse: [[[0.79, 1.0, TAIL - 0.007], [0.93, 1.0, TAIL - 0.007], [0.93, 0.94, TAIL - 0.007], [0.79, 0.94, TAIL - 0.007]]],
      beam: [eye, NOSE],
    },
  };
}
