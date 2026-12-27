import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2 } from './build';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import type { V3 } from './views';

/**
 * Ford Mustang Boss 302, model year 1969, drawn by hand: no 3D model with a
 * clear licence exists. Length, width, height and wheelbase are those of the
 * car's own homologation form (FIA 1562: 187.4 x 71.7 x 50.4 in, 108 in);
 * the shape was measured by eye on a side view (a Boss 429, the same body
 * but for its scoops) and checked against photographs of
 * several 1969 cars.
 *
 * What makes it a 1969 and not a 1970: four headlamps, the outer pair in the
 * wings; the C-shaped stripe on the flank (the "hockey stick" came a year
 * later), here in outline; tail lamps on a hollow panel. No scoops behind
 * the doors, which the Boss 302 did not have. The front spoiler was standard;
 * the rear wing and the slats over the window were options of that year, and
 * the car of the game is described with them. No lettering, no badges.
 *
 * x to the left, y from the ground, z forward, axles at ±1.3715.
 */
const AXLE = 1.3715, NOSE = 2.325, TAIL = NOSE - 4.76;

/** a value along a line of points */
const along = (p: P2[]) => (v: number): number => {
  const i = Math.max(1, Math.min(p.length - 1, p.findIndex((q) => q[0] >= v) < 0 ? p.length - 1 : p.findIndex((q) => q[0] >= v)));
  const [a, b] = [p[i - 1], p[i]], t = Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * t;
};

/** half width of the flank along the car, at the height where it is widest */
const wide = along([[-2.38, 0.83], [-2.1, 0.868], [-1.75, 0.898], [-1.3, 0.91], [-0.7, 0.9], [0.6, 0.89], [1.3, 0.892], [1.75, 0.868], [2.085, 0.79]]);
const BELT = 0.7, CREASE = 0.77;
/** the top of the wings, the doors and the quarters: how high, and how far in from the flank */
const crown = along([[-2.38, 0.885], [-2, 0.912], [-1.5, 0.94], [-0.95, 0.935], [-0.5, 0.905], [0.6, 0.895], [1.2, 0.872], [1.7, 0.838], [2.085, 0.79]]);
const inset = along([[-2.38, 0.075], [-1.4, 0.1], [-0.8, 0.075], [0.6, 0.07], [1.4, 0.09], [2.085, 0.03]]);
/** half width of the flank at a place and a height: straight from the sill to the belt, then in towards the crown */
const side = (z: number, y: number): number => {
  if (y <= BELT) return wide(z) - ((BELT - y) / 0.45) * 0.04;
  if (y <= CREASE) return wide(z);
  return wide(z) - inset(z) * Math.min(1, (y - CREASE) / (crown(z) - CREASE));
};

/** the front is an arrow seen from above: how far forward its upper lip is, and its face under it */
const lip = along([[0, 2.31], [0.3, 2.268], [0.62, 2.16], [0.79, 2.085]]);
const face = (x: number, y: number): number => lip(x) - (0.79 - y) * LEAN(x);
/** the wings lean back more than the grille, and carry the outer lamps behind it */
const LEAN = along([[0.3, 0.2], [0.62, 0.26], [0.79, 0.36]]);
/** the tail panel, a little hollow and leaning in */
const back = (x: number, y: number): number => -2.385 + x * x * 0.05 + (0.83 - y) * 0.16;

const circle = (x: number, y: number, r: number, z: (x: number, y: number) => number, n = 12): V3[] =>
  Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * 2 * Math.PI, px = x + r * Math.cos(a), py = y + r * Math.sin(a); return [px, py, z(px, py)]; });
/** a surface through rows of as many points each */
const skin = (rows: V3[][]): Mesh => {
  const n = rows[0].length, t: Mesh['t'] = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) {
    const a = i * n + j, c = a + n;
    t.push([a, c, a + 1], [a + 1, c, c + 1]);
  }
  return { v: rows.flat(), t };
};

export function mustangBoss302(): CarDrawing {
  const c = new HandMade();
  const draw = (p: V3[], rank: Rank, tone: Tone = 'body', closed = false): void => { c.line(closed ? [...p, p[0]] : p, rank, tone); };
  const flank = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([z, y]): V3 => [side(z, y) + 0.008, y, z]), rank, tone, closed);
  /** on the nose: with a point more where the surface under the line bends */
  const front = (p: P2[], rank: Rank, tone: Tone): void => draw(p.flatMap(([x, y], i): P2[] => {
    const [u, v] = p[Math.max(0, i - 1)], bend = [0.3, 0.62].filter((b) => (b - u) * (b - x) < 0).map((b): P2 => [b, v + ((y - v) * (b - u)) / (x - u)]);
    return [...(x < u ? bend.reverse() : bend), [x, y]];
  }).map(([x, y]): V3 => [x, y, face(x, y) + 0.006]), rank, tone);
  const rear = (p: P2[], rank: Rank, tone: Tone = 'body', closed = false): void => draw(p.map(([x, y]): V3 => [x, y, back(x, y) - 0.005]), rank, tone, closed);

  // ---- the flank: from its lower edge, with the two arches, to the belt
  const arch = (z: number, from: number, to: number): P2[] => Array.from({ length: 11 }, (_, i): P2 => {
    const a = from + ((to - from) * i) / 10;
    return [z - 0.372 * Math.cos(a), 0.33 + 0.358 * Math.sin(a)];
  });
  const REAR: P2[] = [...arch(-AXLE, 0.08, Math.PI), [-0.988, 0.25]], FRONT: P2[] = [[0.988, 0.25], ...arch(AXLE, 0, Math.PI - 0.08)];
  const foot: P2[] = [[-2.34, 0.46], [-2.1, 0.36], ...REAR, [-0.6, 0.25], [0, 0.25], [0.6, 0.25], ...FRONT, [1.92, 0.375], [2.0, 0.46]];
  const low = foot.map(([z, y]): V3 => [side(z, y), y, z]);
  c.shell(skin([low, foot.map(([z]): V3 => [side(z, BELT), BELT, z])]), 'body');
  // the wells and the floor
  const IN = 0.58;
  for (const a of [REAR, FRONT]) c.shell(skin([a.map(([z, y]): V3 => [side(z, y), y, z]), a.map(([z, y]): V3 => [IN, y, z])]), 'trim');
  const UNDER: P2[] = [[-2.2, 0.37], [-1.75, 0.37], [-1, 0.25], [1, 0.25], [1.75, 0.38], [1.9, 0.42]];
  c.shell(skin([UNDER.map(([z, y]): V3 => [0, y, z]), UNDER.map(([z, y]): V3 => [IN, y, z]), UNDER.map(([z]): V3 => [IN, 0.75, z])]), 'trim');
  c.shell(skin([[[0.85, 0.25, -1], [0.85, 0.25, 1]], [[IN, 0.25, -1], [IN, 0.25, 1]]]), 'trim');

  // ---- from the belt up over the wings and the bonnet; behind the windscreen the cabin stands on it
  const EDGE = along([[0.6, 0.665], [2.16, 0.615]]);
  const hood = (x: number, z: number): number => along([[0.6, 0.935], [1.2, 0.905], [1.7, 0.862], [2.31, 0.79]])(z) - (x > 0.5 ? 0.012 : 0) - x * x * 0.03 + 0.015 * Math.max(0, 1 - x / 0.31);
  const flankRow = (z: number): V3[] => [[side(z, BELT), BELT, z], [side(z, CREASE), CREASE, z], [side(z, 9), crown(z), z]];
  const nose = (k: number): V3[] => {
    // stations that bend, little by little, from square across to the arrow of the nose
    const at = (x: number): number => 0.62 + (lip(x) - 0.62) * k;
    const s = at(0.79);
    return [...flankRow(s), ...[EDGE(at(0.62)), 0.31, 0].map((x): V3 => [x, hood(x, at(x)), at(x)])];
  };
  const NOSES = [1, 0.9, 0.72, 0.5, 0.25, 0].map(nose);
  c.shell(skin(NOSES), 'body');
  const BACKS = [0.62, 0, -0.5, -0.95, -1.5, -2, -2.38];
  c.shell(skin(BACKS.map((z): V3[] => [...flankRow(z), [0.6, crown(z) + 0.004, z], [0, crown(z) + 0.004, z]])), 'body');

  // ---- the front under the lip, the chin and the spoiler
  const xs = [0, 0.3, 0.62, 0.79];
  c.shell(skin([[0.79, 0.4]].flatMap(([a, b]) => [a, b].map((y) => xs.map((x): V3 => [x, y, face(x, y)])))), 'body');
  draw(NOSES[0].slice(2).map((p): V3 => [p[0], p[1] + 0.002, p[2] + 0.003]), 1);
  draw([[side(2.085, 0.79), 0.79, 2.088], [0.79, 0.62, face(0.79, 0.62)], [0.785, 0.5, face(0.785, 0.5)]], 1);
  // the mouth: one frame round the grille and the inner lamps; the outer lamps alone in the wings, with paint between
  front([[0, 0.755], [0.3, 0.755], [0.51, 0.748], [0.566, 0.705], [0.574, 0.645], [0.545, 0.58], [0.48, 0.545], [0, 0.54]], 1, 'chrome');
  for (const y of [0.71, 0.675, 0.64, 0.605, 0.57]) front([[0, y], [0.35, y]], 2, 'trim');
  // chin and spoiler
  const chin = (y: number, z: number): V3[] => xs.map((x): V3 => [x * 0.97, y, face(x, 0.4) + z]);
  c.shell(skin([chin(0.4, 0), chin(0.33, -0.05)]), 'body');
  const blade = (y: number, z: number, w: number): V3[] => [[0, y, 2.16 + z], [0.35, y, 2.12 + z], [w, y + 0.012, 1.98 + z]];
  const top = blade(0.325, 0, 0.74), tip = blade(0.2, 0.09, 0.66);
  c.shell(skin([top, tip]), 'trim');
  draw([...tip, top[2]], 1, 'trim');

  // ---- bumpers: bright blades that turn round the corners
  const bumper = (p: V3[], y0: number, y1: number, in0: number): void => {
    const hi = p.map((q): V3 => [q[0], y1, q[2]]), lo = p.map((q): V3 => [q[0], y0, q[2]]);
    const inner = (y: number): V3[] => p.map((q, i): V3 => [Math.max(0, q[0] - (i > 1 ? 0.05 : 0)), y, q[2] + in0 * (i === p.length - 1 ? 0 : 1)]);
    c.shell(skin([inner(y1), hi, lo, inner(y0)]), 'chrome');
    draw(hi, 1, 'chrome');
    draw(lo, 1, 'chrome');
    // the end of the blade, a little out of it: from behind it is the outline
    draw([lo, hi].map((q): V3 => { const e = q[q.length - 1]; return [e[0] + 0.008, e[1], e[2]]; }), 1, 'chrome');
  };
  bumper([[0, 0, NOSE], [0.32, 0, 2.28], [0.64, 0, 2.17], [0.81, 0, 2.085], [0.872, 0, 1.94]], 0.432, 0.525, -0.09);
  bumper([[0, 0, TAIL], [0.45, 0, TAIL + 0.008], [0.76, 0, TAIL + 0.035], [0.85, 0, TAIL + 0.085], [0.886, 0, -2.18]], 0.475, 0.592, 0.09);

  // ---- bonnet: its shut lines, and the long flat rise in the middle
  const up = (p: V3): V3 => [p[0], p[1] + 0.004, p[2]];
  draw(NOSES.map((r) => up(r[3])), 1);
  draw(NOSES.slice(1).map((r) => up(r[4])), 3);
  // the crown of the wing, on to the door
  draw([...NOSES.map((r) => up(r[2])), ...BACKS.slice(1, 3).map((z) => up(flankRow(z)[2]))], 1);

  // ---- cabin: roof, sails and deck in one sweep down to the tail
  const roof = along([[-2.4, 0.905], [-1.95, 0.965], [-1.5, 1.066], [-1.1, 1.172], [-0.75, 1.246], [-0.4, 1.28], [-0.1, 1.274], [0.13, 1.25]]);
  const brow = along([[-2.4, 0.625], [-1.5, 0.612], [-0.9, 0.585], [-0.3, 0.57], [0.13, 0.55]]);
  const drop = along([[-2.4, 0.004], [-1.9, 0.012], [-1.2, 0.03], [0.13, 0.034]]);
  const base = along([[-2.4, 0.66], [-2, 0.7], [-1.5, 0.765], [-0.95, 0.812], [0.05, 0.805], [0.13, 0.805]]);
  const ZS = [0.06, -0.1, -0.4, -0.75, -1.1, -1.5, -1.95, -2.38];
  const cabin = (z: number): V3[] => [[base(z), crown(z), z], [brow(z), roof(z) - drop(z), z], [brow(z) * 0.55, roof(z) - drop(z) * 0.2, z], [0, roof(z), z]];
  const CAB = ZS.map(cabin);
  CAB[0][2][2] = 0.11; CAB[0][3][2] = 0.13;
  c.shell(skin(CAB), 'body');
  // the windscreen, curved both ways
  const HEAD = CAB[0].slice(1).reverse(), SCUTTLE: V3[] = [[0, 0.93, 0.76], [0.4, 0.927, 0.71], [0.755, 0.9, 0.5]];
  c.shell(skin([HEAD, SCUTTLE]), 'glass');
  c.shell({ v: [HEAD[2], SCUTTLE[2], CAB[0][0]], t: [[0, 1, 2]] }, 'glass');
  const ahead = (p: V3): V3 => [p[0], p[1] + 0.004, p[2] + 0.004];
  draw(HEAD.map(ahead), 1, 'glass');
  draw([...SCUTTLE.map(ahead), ahead(HEAD[2])], 1, 'glass');
  // the roof's edge, on along the sail to the tail; and the foot of the sail, that dies in the quarter
  draw(CAB.map((r) => up(r[1])), 1);
  draw([-0.95, -1.5, -2, -2.38].map((z): V3 => [base(z) + 0.004, crown(z) + 0.006, z]), 2);

  // ---- side glass: door and the small quarter window behind it, on the leaning side of the cabin
  const lean = (z: number, y: number): V3 => {
    const q = Math.min(z, 0.06), y0 = crown(q), y1 = roof(q) - drop(q), t = (y - y0) / (y1 - y0);
    return [base(q) + (brow(q) - base(q)) * t + 0.006, y, z];
  };
  const pane = (p: P2[], rank: Rank, closed = false): void => draw(p.map(([z, y]) => lean(z, y)), rank, 'glass', closed);
  pane([[0.385, 0.925], [0.2, 1.09], [0.02, 1.205], [-0.2, 1.222], [-0.52, 1.212], [-0.68, 1.165], [-0.8, 1.08], [-0.9, 0.97], [-0.84, 0.945], [-0.5, 0.926]], 1, true);
  pane([[-0.6, 0.935], [-0.6, 1.19]], 1);

  // ---- slats over the rear window: long black blades between the sails
  const deck = (x: number, z: number, h = 0): V3 => [x, roof(z) + h - (x > 0.4 ? drop(z) * 0.5 : 0), z];
  const SLATS = 6, first = -0.8, last = -1.56;
  for (let i = 0; i < SLATS; i++) {
    const z = first + ((last - first) * i) / (SLATS - 1), w = 0.5 + 0.055 * (i / (SLATS - 1));
    draw([deck(0, z - 0.03, 0.035), deck(w, z, 0.03), deck(w, z + 0.07, 0.012)], 1, 'trim');
    c.shell(skin([[deck(0, z - 0.03, 0.035), deck(w, z, 0.03)], [deck(0, z + 0.05, 0.01), deck(w, z + 0.07, 0.01)]]), 'trim');
  }
  draw([deck(0, -0.72, 0.004), deck(0.51, -0.72, 0.004), deck(0.575, -1.62, 0.004), deck(0, -1.66, 0.004)], 1, 'glass');

  // ---- the wing on its two feet
  c.foil([[0, -1.83, 1.052, -2.075, 1.092], [0.6, -1.86, 1.05, -2.085, 1.09], [0.73, -1.95, 1.05, -2.1, 1.082]].map(([x, z0, y0, z1, y1]) => ({ x, le: [z0, y0] as P2, te: [z1, y1] as P2, thick: 0.03 })), 1, 'trim');
  c.plate([[0.46, 1.05, -1.9], [0.46, 1.07, -2.03], [0.46, roof(-2.1), -2.1], [0.46, roof(-1.93), -1.93]], 2, 'trim');

  // ---- the tail
  const col = [0, 0.4, 0.66, 0.83];
  c.shell(skin([0.89, 0.83, 0.46, 0.35].map((y, i) => col.map((x): V3 => [x, y, i === 3 ? (x > 0.7 ? -2.1 : -2.27) : back(x, y)]))), 'body');
  draw([[0, 0.906, -2.39], [0.625, 0.9, -2.385], [0.755, 0.888, -2.372], [0.825, 0.83, back(0.825, 0.83)], [0.835, 0.6, back(0.835, 0.6)]], 1);
  // the hollow panel, the lid over it, the filler cap in the middle
  rear([[0, 0.808], [0.76, 0.808], [0.8, 0.775], [0.8, 0.612]], 1, 'trim');
  rear([[0.625, 0.898], [0.625, 0.808]], 2);
  draw([[0.625, 0.905, -2.385], [0.6, roof(-1.7), -1.7]].map((p) => up(p as V3)), 3);
  draw(circle(0, 0.705, 0.062, back, 12).filter((p) => p[0] >= -1e-9).map((p): V3 => [Math.abs(p[0]) < 1e-6 ? 0 : p[0], p[1], p[2] - 0.02]).sort((a, b) => a[1] - b[1]), 1, 'chrome');
  // under the bumper
  draw([[0, 0.35, -2.275], [0.7, 0.35, -2.275], [0.835, 0.36, -2.1]], 1);

  // ---- the flank
  draw(low.slice(1).map((p): V3 => [p[0] + 0.003, p[1], p[2]]), 1);
  draw([[-2.36, 0.8], [-1.9, 0.828], [-1.37, 0.846], [-1.05, 0.835], [-0.82, 0.79]].map(([z, y]): V3 => [side(z, y) + 0.005, y, z]), 1);
  flank([[-0.7, 0.92], [-0.715, CREASE], [-0.715, BELT], [-0.71, 0.4], [-0.68, 0.32], [0.6, 0.32], [0.615, 0.45], [0.62, BELT], [0.617, CREASE], [0.61, 0.893]], 1);
  // the stripe: a C lying open to the back, one plain line, with a second edge where it is broad, ahead of the door
  flank([[-0.74, 0.738], [0.945, 0.79], [0.94, CREASE], [0.93, BELT], [0.915, 0.57], [0.94, 0.355], [-0.98, 0.355]], 1, 'second');
  flank([[0.64, 0.777], [0.79, BELT], [0.775, 0.45], [0.66, 0.36]], 2, 'second');
  flank([[-1.76, 0.41], [-2.22, 0.47]], 2, 'second');
  flank([[-0.52, 0.8], [-0.52, 0.825], [-0.67, 0.825], [-0.67, 0.8]], 2, 'chrome', true);
  flank([[-2.13, 0.61], [-2.13, 0.65], [-2.25, 0.65], [-2.25, 0.61]], 3, 'chrome', true);

  // ---- mirror on the door
  const glass: V3[] = [[0.835, 0.935, 0.36], [0.93, 0.945, 0.35], [0.93, 1.02, 0.35], [0.835, 1.015, 0.36]];
  c.plate(glass, 1, 'body');
  draw([glass[3], [0.86, 0.985, 0.45], glass[1]], 3);

  /** a tail lamp: straight on the inside, bowed on the outside */
  const lamp = (x: number): V3[] => ([[x, 0.625], [x + 0.075, 0.625], [x + 0.095, 0.7], [x + 0.09, 0.79], [x, 0.79]] as P2[]).map(([px, py]): V3 => [px, py, back(px, py) - 0.012]);
  const lens = (x: number, y: number, r: number): V3[] => circle(x, y, r, (px, py) => face(px, py) + 0.008);
  return {
    id: 'mustang-boss-302',
    wheel: { rim: 0.58, spokes: 5, grooves: 3 },
    shells: c.shells, lines: c.lines,
    lamps: {
      head: [lens(0.703, 0.65, 0.07), lens(0.447, 0.65, 0.07)],
      tail: [lamp(0.482), lamp(0.587), lamp(0.692)],
      reverse: [([[0.42, 0.44], [0.52, 0.44], [0.52, 0.405], [0.42, 0.405]] as P2[]).map(([x, y]): V3 => [x, y, -2.33])],
      beam: [0.65, 2.16],
    },
  };
}
