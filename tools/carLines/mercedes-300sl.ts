import type { Rank, Tone } from '../../src/render/lineModel';
import { HandMade, type P2, type Section } from './build';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import { simplify } from './trace';
import type { V3 } from './views';

/**
 * Mercedes-Benz 300 SL "Gullwing" (W198, 1954), drawn by hand: no 3D model
 * with a clear licence exists. From its published size (4520 x 1790 x 1300 mm,
 * wheelbase 2400, tyres 6.50-15), from photographs, and from a side view on
 * Wikimedia Commons ("Mercedes benz 300sl profil.svg" by Marseille77, marked
 * public domain) for where things are along the car, read off by eye against a
 * grid and not traced. Widths are judged from the photographs. The blades over the
 * wheel arches, two long bulges on the bonnet, a wide mouth with one bar
 * across it, doors that take a piece of the roof with them and end high above
 * the ground, the vents behind the front wheels, a small round cabin, a tail
 * that falls away.
 *
 * Left out: the star, the name on the tail, number plates, mirrors, the inside,
 * and the exhaust, which is on one side only (the format is symmetrical).
 *
 * x to the left, y from the ground, z forward, axles at ±1.2.
 */
const AXLE = 1.2, HUB = 0.335, ARCH = 0.375, WELL = 0.5;

/** the body: half sections from the sill up the flank, over the wing and the bonnet to the centre */
const BODY: [number, P2[]][] = [
  [1.91, [[0.4, 0.37], [0.44, 0.42], [0.46, 0.5], [0.45, 0.585], [0.43, 0.63], [0.36, 0.65], [0.2, 0.66], [0, 0.665]]],
  [1.87, [[0.54, 0.35], [0.59, 0.42], [0.61, 0.52], [0.59, 0.62], [0.52, 0.675], [0.42, 0.678], [0.21, 0.682], [0, 0.685]]],
  [1.8, [[0.62, 0.33], [0.7, 0.42], [0.742, 0.57], [0.722, 0.695], [0.63, 0.765], [0.45, 0.7], [0.22, 0.695], [0, 0.697]]],
  [1.7, [[0.7, 0.29], [0.78, 0.42], [0.812, 0.6], [0.785, 0.735], [0.665, 0.822], [0.47, 0.765], [0.23, 0.765], [0, 0.765]]],
  [1.5, [[0.76, 0.24], [0.835, 0.42], [0.853, 0.62], [0.823, 0.775], [0.685, 0.865], [0.48, 0.822], [0.24, 0.828], [0, 0.825]]],
  [1.2, [[0.785, 0.21], [0.855, 0.42], [0.865, 0.64], [0.835, 0.805], [0.695, 0.893], [0.5, 0.865], [0.25, 0.875], [0, 0.872]]],
  [0.7, [[0.79, 0.2], [0.858, 0.42], [0.868, 0.64], [0.838, 0.8], [0.705, 0.885], [0.52, 0.892], [0.26, 0.908], [0, 0.908]]],
  [0.2, [[0.79, 0.195], [0.86, 0.42], [0.87, 0.62], [0.842, 0.77], [0.73, 0.858], [0.58, 0.9], [0.3, 0.935], [0, 0.942]]],
  [-0.4, [[0.79, 0.19], [0.86, 0.42], [0.87, 0.62], [0.842, 0.765], [0.735, 0.838], [0.6, 0.865], [0.3, 0.88], [0, 0.885]]],
  [-1.0, [[0.79, 0.195], [0.862, 0.42], [0.872, 0.64], [0.846, 0.78], [0.74, 0.855], [0.6, 0.882], [0.3, 0.9], [0, 0.905]]],
  [-1.5, [[0.78, 0.21], [0.856, 0.42], [0.868, 0.63], [0.838, 0.772], [0.728, 0.853], [0.57, 0.898], [0.3, 0.925], [0, 0.932]]],
  [-1.75, [[0.755, 0.22], [0.833, 0.42], [0.845, 0.61], [0.808, 0.738], [0.7, 0.815], [0.54, 0.86], [0.28, 0.89], [0, 0.897]]],
  [-2.0, [[0.715, 0.235], [0.79, 0.42], [0.8, 0.575], [0.762, 0.688], [0.655, 0.755], [0.5, 0.795], [0.26, 0.82], [0, 0.826]]],
  [-2.2, [[0.65, 0.255], [0.718, 0.41], [0.725, 0.525], [0.69, 0.62], [0.59, 0.682], [0.455, 0.716], [0.24, 0.736], [0, 0.742]]],
  [-2.36, [[0.55, 0.285], [0.61, 0.39], [0.615, 0.465], [0.585, 0.54], [0.5, 0.59], [0.385, 0.615], [0.2, 0.63], [0, 0.634]]],
  [-2.46, [[0.42, 0.32], [0.45, 0.37], [0.45, 0.41], [0.43, 0.455], [0.37, 0.48], [0.29, 0.495], [0.15, 0.503], [0, 0.506]]],
];

/** the cabin, from the foot of the windscreen to that of the rear window: belt, side glass, roof, centre */
const CABIN: [number, P2[]][] = [
  [0.24, [[0.38, 0.87], [0.37, 0.9], [0.34, 0.915], [0.3, 0.925], [0.23, 0.932], [0.12, 0.938], [0, 0.94]]],
  [0.14, [[0.57, 0.85], [0.555, 0.89], [0.51, 0.94], [0.44, 0.98], [0.34, 1.01], [0.18, 1.03], [0, 1.035]]],
  [0.04, [[0.64, 0.84], [0.62, 0.9], [0.578, 0.975], [0.515, 1.045], [0.415, 1.09], [0.215, 1.12], [0, 1.13]]],
  [-0.06, [[0.67, 0.83], [0.647, 0.9], [0.6, 1.005], [0.54, 1.105], [0.445, 1.168], [0.235, 1.207], [0, 1.218]]],
  [-0.18, [[0.685, 0.82], [0.662, 0.9], [0.612, 1.035], [0.552, 1.152], [0.462, 1.22], [0.25, 1.26], [0, 1.273]]],
  [-0.5, [[0.69, 0.82], [0.668, 0.895], [0.615, 1.05], [0.555, 1.178], [0.47, 1.247], [0.26, 1.288], [0, 1.3]]],
  [-0.85, [[0.685, 0.82], [0.662, 0.895], [0.607, 1.045], [0.545, 1.165], [0.455, 1.228], [0.25, 1.264], [0, 1.276]]],
  [-1.15, [[0.667, 0.83], [0.643, 0.895], [0.583, 1.02], [0.517, 1.112], [0.43, 1.162], [0.235, 1.192], [0, 1.202]]],
  [-1.4, [[0.625, 0.84], [0.6, 0.89], [0.545, 0.968], [0.48, 1.03], [0.395, 1.065], [0.21, 1.087], [0, 1.094]]],
  [-1.6, [[0.55, 0.85], [0.535, 0.88], [0.49, 0.912], [0.42, 0.94], [0.335, 0.958], [0.175, 0.972], [0, 0.977]]],
  [-1.7, [[0.45, 0.83], [0.44, 0.84], [0.4, 0.85], [0.35, 0.86], [0.28, 0.87], [0.15, 0.88], [0, 0.885]]],
];

/** the section at any `z`, along smooth curves through the given ones */
function sectionAt(s: [number, P2[]][], z: number): P2[] {
  let i = 0;
  while (i < s.length - 2 && s[i + 1][0] > z) i++;
  const h = s[i + 1][0] - s[i][0], t = (z - s[i][0]) / h, at = (k: number): [number, P2[]] => s[Math.max(0, Math.min(s.length - 1, k))];
  return s[i][1].map((_, j): P2 => [0, 1].map((c) => {
    const slope = (k: number): number => { const a = at(k - 1), b = at(k + 1); return ((b[1][j][c] - a[1][j][c]) / (b[0] - a[0])) * h; };
    const p = s[i][1][j][c], q = s[i + 1][1][j][c], u = t * t * (3 - 2 * t);
    return p + (q - p) * u + slope(i) * t * (1 - t) * (1 - t) - slope(i + 1) * t * t * (1 - t);
  }) as P2);
}

/** a section without what is under `y`: the points below move up to where it is crossed */
function above(p: P2[], y: number): P2[] {
  const i = p.findIndex((q) => q[1] > y);
  if (i <= 0) return p;
  const [a, b] = [p[i - 1], p[i]], t = (y - a[1]) / (b[1] - a[1]);
  return p.map((q, j): P2 => (j < i ? [a[0] + (b[0] - a[0]) * t, y] : q));
}

/** the farthest point of the surfaces along axis `k`, one way or the other, over a point given in the other two axes */
function farthest(on: Mesh[], k: 0 | 1 | 2, way: 1 | -1, a: number, b: number): number | null {
  const [i, j] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1];
  let best: number | null = null;
  for (const m of on) for (const t of m.t) {
    const [p, q, r] = t.map((n) => m.v[n]);
    const d = (q[i] - p[i]) * (r[j] - p[j]) - (r[i] - p[i]) * (q[j] - p[j]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((a - p[i]) * (r[j] - p[j]) - (r[i] - p[i]) * (b - p[j])) / d, v = ((q[i] - p[i]) * (b - p[j]) - (a - p[i]) * (q[j] - p[j])) / d;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const at = p[k] + u * (q[k] - p[k]) + v * (r[k] - p[k]);
    if (best === null || at * way > best * way) best = at;
  }
  return best;
}

/** more points along a polyline, through a smooth curve if `round` */
function along(p: P2[], round: boolean, step = 0.035): P2[] {
  const out: P2[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const at = (k: number): P2 => p[Math.max(0, Math.min(p.length - 1, k))];
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let s = 0; s < n; s++) {
      const t = s / n;
      out.push([0, 1].map((k) => (round
        ? 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)
        : b[k] + (c[k] - b[k]) * t)) as P2);
    }
  }
  return [...out, p[p.length - 1]];
}

const ring = (x: number, y: number, r: number, n = 12): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);

export function mercedes300SL(): CarDrawing {
  const c = new HandMade();

  // ---- the body: a loft with the arches cut out of its flanks
  const arch = (z: number): number => { const d = Math.min(Math.abs(z - AXLE), Math.abs(z + AXLE)); return d < ARCH ? HUB + Math.sqrt(ARCH * ARCH - d * d) : 0; };
  const cuts = [-1, -0.9, -0.58, -0.2, 0.2, 0.58, 0.9, 1].map((k) => k * ARCH);
  const plain = [1.91, 1.87, 1.8, 1.7, 0.55, 0.2, -1.75, -2, -2.2, -2.36, -2.46];
  const body: Section[] = [...plain, ...cuts.map((d) => d + AXLE), ...cuts.map((d) => d - AXLE)].sort((a, b) => b - a).flatMap((z): Section[] => {
    const p = sectionAt(BODY, z), end = [AXLE, -AXLE].find((a) => Math.abs(Math.abs(z - a) - ARCH) < 1e-6);
    // at the ends of an arch the flank stops at once: two sections in one place
    if (end !== undefined) return z > end ? [{ z, p }, { z, p: above(p, HUB) }] : [{ z, p: above(p, HUB) }, { z, p }];
    return [{ z, p: above(p, arch(z)) }];
  });
  const cabin: Section[] = CABIN.map(([z, p]) => ({ z, p }));
  c.loft(body, 'body');
  // the ends of the loft are closed only down to a slanted line: the rest of them
  for (const { z, p } of [body[0], body[body.length - 1]]) c.shell({ v: [[p[0][0], p[0][1], z], [0, p[7][1], z], [0, p[0][1], z]], t: [z > 0 ? [0, 1, 2] : [0, 2, 1]] }, 'body');
  c.loft(cabin, 'body', false, 'none');
  const skin = c.shells.map((s) => s.mesh);

  /** the lower edge of the flank, or the point of it at height `y` */
  const edge = (z: number, y: number): V3 => {
    const p = sectionAt(BODY, z), q = above(p, y)[0];
    return [q[0] + 0.002, q[1], z];
  };

  // the wells and the floor, dark
  const lower = body.map((s): V3 => [s.p[0][0], s.p[0][1], s.z]);
  for (const a of [AXLE, -AXLE]) {
    const rim = lower.filter((p) => Math.abs(p[2] - a) < ARCH + 1e-6);
    c.strip(rim, rim.map(([, y, z]): V3 => [WELL, y, z]), 3, 'trim', false);
  }
  c.strip([edge(AXLE - ARCH, 0), edge(0, 0), edge(ARCH - AXLE, 0)], [[WELL, 0.2, AXLE - ARCH], [WELL, 0.2, 0], [WELL, 0.2, ARCH - AXLE]], 3, 'trim', false);
  c.strip([[WELL, 0.72, 1.7], [WELL, 0.72, -1.7]], [[WELL, 0.22, 1.7], [WELL, 0.22, -1.7]], 3, 'trim', false);
  c.strip([[0, 0.33, 1.84], [0, 0.22, 1.6], [0, 0.2, -1.7], [0, 0.3, -2.42]], [[WELL, 0.33, 1.84], [WELL, 0.22, 1.6], [WELL, 0.2, -1.7], [WELL, 0.3, -2.42]], 3, 'trim', false);

  /** a line laid on the skin, [z, y] as seen from the side or [x, z] from above */
  const lay = (from: 'side' | 'top', p: P2[], rank: Rank, tone: Tone = 'body', how: { round?: boolean; closed?: boolean } = {}): void => {
    const pts = along(how.closed && !how.round ? [...p, p[0]] : p, !!how.round), LIFT = 0.005, SIDE = from === 'side';
    const height = (a: number, b: number): number | null => farthest(skin, SIDE ? 0 : 1, 1, a, b);
    const put = (h: number, a: number, b: number): V3 => (SIDE ? [h, b, a] : [a, h, b]);
    /** the way out of the skin at a point */
    const normal = (a: number, b: number, h: number): V3 => {
      const E = 0.012, da = ((height(a + E, b) ?? h) - (height(a - E, b) ?? h)) / (2 * E), db = ((height(a, b + E) ?? h) - (height(a, b - E) ?? h)) / (2 * E);
      const k = 1 / Math.hypot(1, da, db);
      return put(k, -da * k, -db * k);
    };
    const on = simplify(pts.flatMap(([a, b]): V3[] => { const h = height(a, b); return h === null ? [] : [put(h, a, b)]; }), 0.008);
    const out = on.map((q) => (SIDE ? normal(q[2], q[1], q[0]) : normal(q[0], q[2], q[1])));
    // a straight piece cuts under a skin that bulges between its ends: both ends go up by what it would sink
    const up = on.map(() => LIFT);
    for (let i = 0; i + 1 < on.length; i++) {
      for (let s = 1; s < 10; s++) {
        const [x, y, z] = [0, 1, 2].map((k) => on[i][k] + (on[i + 1][k] - on[i][k]) * (s / 10));
        const [a, b, h] = SIDE ? [z, y, x] : [x, z, y], skinAt = height(a, b);
        if (skinAt === null) continue;
        const sunk = Math.min(0.01, (skinAt - h) * Math.abs(normal(a, b, skinAt)[SIDE ? 0 : 1])) + LIFT;
        up[i] = Math.max(up[i], sunk);
        up[i + 1] = Math.max(up[i + 1], sunk);
      }
    }
    // a point on the centre line stays there
    c.line(on.map((q, i): V3 => [q[0] === 0 ? 0 : q[0] + out[i][0] * up[i], q[1] + out[i][1] * up[i], q[2] + out[i][2] * up[i]]), rank, tone);
  };

  // ---- flank: arches, sill, the chrome strip above it
  const opening = (z: number): P2[] => Array.from({ length: 11 }, (_, i): P2 => { const a = (i / 10) * Math.PI; return [z + Math.cos(a) * ARCH, HUB + Math.sin(a) * ARCH]; });
  for (const z of [AXLE, -AXLE]) c.line([edge(z + ARCH, 0), ...opening(z).map(([a, b]) => edge(a, b)), edge(z - ARCH, 0)], 1);
  c.line([edge(AXLE - ARCH, 0), edge(0, 0), edge(ARCH - AXLE, 0)], 1);
  c.line([1.575, 1.7, 1.8, 1.87, 1.91].map((z) => edge(z, 0)).concat([[0, 0.37, 1.914]]), 2);
  c.line([-1.575, -1.8, -2.05, -2.25, -2.4, -2.46].map((z) => edge(z, 0)).concat([[0, 0.32, -2.464]]), 1);
  lay('side', [[AXLE - ARCH, 0.365], [ARCH - AXLE, 0.365]], 1, 'chrome');

  // ---- the blades over the arches: they stand out of the flank, flat underneath
  const blade = (top: P2[], foot: P2[]): void => {
    const n = 7, on = (p: P2[], t: number): P2 => { const q = along(p, true, 0.01); return q[Math.round(t * (q.length - 1))]; };
    const at = (t: number, p: P2[], out: number): V3 => { const [z, y] = on(p, t); return [(farthest(skin, 0, 1, z, y) ?? 0.85) + out, y, z]; };
    const T = Array.from({ length: n }, (_, i) => i / (n - 1));
    const high = T.map((t) => at(t, top, 0.007)), low = T.map((t) => at(t, foot, 0.002 + 0.03 * Math.sin(Math.PI * t) ** 0.6));
    c.strip(high, low, 1, 'body', false);
    c.strip(low, low.map(([x, y, z]): V3 => [x - 0.05, y, z]), 1, 'body', false);
    c.line(high, 1);
    c.line(low, 1);
  };
  blade([[1.68, 0.665], [1.45, 0.74], [1.15, 0.768], [0.8, 0.745], [0.34, 0.675]], [[1.68, 0.66], [1.45, 0.688], [1.15, 0.7], [0.8, 0.69], [0.34, 0.672]]);
  blade([[-0.83, 0.67], [-1.05, 0.715], [-1.27, 0.727], [-1.55, 0.693], [-1.9, 0.61]], [[-0.83, 0.655], [-1.05, 0.68], [-1.27, 0.687], [-1.55, 0.655], [-1.9, 0.602]]);

  // ---- the door: high above the ground, and up into the roof
  const front: P2[] = [[-0.2, 1.24], [-0.15, 1.14], [-0.06, 1.02], [0.04, 0.9], [0.1, 0.8], [0.118, 0.7], [0.08, 0.62], [0, 0.585], [-0.1, 0.575]];
  lay('side', [...front, [-0.66, 0.575], [-0.745, 0.6], [-0.79, 0.68], [-0.825, 0.8], [-0.86, 0.94], [-0.895, 1.1], [-0.92, 1.225]], 1, 'body', { round: true });
  lay('top', [[0.46, -0.2], [0.3, -0.215], [0.1, -0.23], [0.1, -0.91], [0.3, -0.925], [0.455, -0.92]], 1);
  lay('side', [[-0.53, 0.715], [-0.67, 0.715]], 3, 'chrome');

  // ---- side glass
  lay('side', [[-0.08, 0.9], [-0.12, 0.965], [-0.22, 1.1], [-0.32, 1.158], [-0.5, 1.163], [-0.76, 1.15], [-0.825, 1.115], [-0.83, 1.05], [-0.8, 0.92], [-0.74, 0.882], [-0.3, 0.89], [-0.1, 0.892], [-0.08, 0.9]], 1, 'glass', { round: true });
  lay('side', [[-0.375, 1.155], [-0.335, 0.892]], 3, 'chrome');
  lay('side', [[-0.885, 0.895], [-0.9, 1.0], [-0.935, 1.105], [-1.0, 1.12], [-1.13, 1.07], [-1.25, 0.985], [-1.32, 0.905], [-1.28, 0.88], [-0.92, 0.878], [-0.885, 0.895]], 1, 'glass', { round: true });

  // ---- the vents behind the front wheel
  lay('side', [[0.61, 0.63], [0.29, 0.63], [0.225, 0.41], [0.53, 0.41]], 1, 'body', { closed: true });
  for (const y of [0.575, 0.49]) lay('side', [[0.61 - (0.63 - y) * 0.36, y], [0.29 - (0.63 - y) * 0.3, y]], 2, 'chrome');

  // ---- windscreen, rear window, the two slots over it
  lay('top', [[0, 0.215], [0.25, 0.2], [0.44, 0.15], [0.545, 0.06], [0.565, -0.02], [0.53, -0.085], [0.44, -0.1], [0.24, -0.085], [0, -0.08]], 1, 'glass', { round: true });
  lay('top', [[0, -1.2], [0.25, -1.2], [0.4, -1.185], [0.465, -1.22], [0.505, -1.35], [0.52, -1.46], [0.46, -1.55], [0.25, -1.605], [0, -1.62]], 1, 'glass', { round: true });
  lay('top', [[0.06, -1.1], [0.2, -1.095], [0.215, -1.13], [0.06, -1.135]], 2, 'trim', { closed: true });

  // ---- bonnet, its two bulges, the wings beside it
  lay('top', [[0, 1.72], [0.3, 1.71], [0.395, 1.665], [0.42, 1.5], [0.47, 0.9], [0.52, 0.36], [0.46, 0.3], [0, 0.335]], 1);
  const bulge: [number, number, number][] = [[1.45, 0.215, 0], [1.25, 0.05, 0.016], [1, 0.062, 0.026], [0.7, 0.064, 0.03], [0.45, 0.05, 0.026], [0.33, 0.04, 0.012]];
  const hump = bulge.map(([z, w, h]): Section => {
    const mid = 0.215 + (1.45 - z) * 0.02, half = h ? w : 0.002, y = (x: number): number => farthest(skin, 1, 1, x, z) ?? 0.9;
    return { z, p: [[mid + half, y(mid + half) + 0.002], [mid + half * 0.35, y(mid) + h + 0.003], [mid - half * 0.35, y(mid) + h + 0.003], [mid - half, y(mid - half) + 0.002]] };
  });
  const hood = c.loft(hump, 'body', true);
  hood.along(0, 1).along(3, 1);

  // ---- boot lid
  lay('top', [[0, -1.72], [0.3, -1.715], [0.46, -1.76], [0.53, -1.9], [0.5, -2.1], [0.43, -2.28], [0.35, -2.37], [0.2, -2.405], [0, -2.412]], 1, 'body', { round: true });

  // ---- the mouth with its bar
  c.line(along([[0, 0.627], [0.2, 0.623], [0.35, 0.607], [0.412, 0.57], [0.425, 0.515], [0.4, 0.455], [0.34, 0.428], [0.15, 0.415], [0, 0.413]], true)
    .map(([x, y]): V3 => [x, y, 1.919 - 0.02 * x * x]), 1, 'chrome');
  c.line([[0, 0.546, 1.93], [0.2, 0.542, 1.928], [0.43, 0.53, 1.912], [0.43, 0.512, 1.912], [0.2, 0.506, 1.928], [0, 0.503, 1.93]], 1, 'chrome');

  // ---- bumpers: a blade round each end, with two uprights
  const bumper = (path: P2[], y0: number, y1: number, post: number, way: 1 | -1): void => {
    const p = along(path, true, 0.2), row = (y: number, inward: number): V3[] => p.map(([x, z]): V3 => [Math.max(0, x - inward * (x > 0.6 ? 1 : 0)), y, z - way * inward]);
    const [a, b] = [row(y0, 0), row(y1, 0)];
    c.strip(a, b, 1, 'chrome', false);
    c.strip(b, row(y1 - 0.01, 0.06), 1, 'chrome', false);
    c.line([...b, ...[...a].reverse()], 1, 'chrome');
    const z = path[1][1] + way * 0.045, w = 0.032;
    c.plate([[post - w, y0 - 0.05, z - way * 0.02], [post + w, y0 - 0.05, z - way * 0.02], [post + w, y1 + 0.02, z], [post + w * 0.6, y1 + 0.085, z - way * 0.05], [post - w * 0.6, y1 + 0.085, z - way * 0.05], [post - w, y1 + 0.02, z]], 1, 'chrome');
  };
  bumper([[0, 1.93], [0.36, 1.935], [0.58, 1.885], [0.75, 1.76], [0.835, 1.6]], 0.285, 0.355, 0.4, 1);
  bumper([[0, -2.505], [0.32, -2.5], [0.57, -2.42], [0.73, -2.25], [0.815, -2.02]], 0.335, 0.415, 0.33, -1);

  // ---- lamps
  const EYE: P2 = [0.625, 0.632];
  // the glass stands up straight in its ring, a little ahead of the wing
  const flat = (r: number, z: number, n: number): V3[] => ring(EYE[0], EYE[1], r, n).map(([x, y]): V3 => [x, y, z - (y - EYE[1]) * 0.12 - (x - EYE[0]) * 0.25]);
  const RINGS: V3[][] = [flat(0.118, 1.79, 12), flat(0.112, 1.865, 12)];
  c.strip(RINGS[0], RINGS[1], 1, 'chrome', false);
  c.shell({ v: RINGS[1].slice(0, 12), t: Array.from({ length: 10 }, (_, k): [number, number, number] => [0, k + 1, k + 2]) }, 'chrome');
  c.line(RINGS[1], 1, 'chrome');
  c.line(ring(0.6, 0.468, 0.036, 6).map(([x, y]): V3 => [x, y, (farthest(skin, 2, 1, x, y) ?? 1.85) + 0.006]), 2, 'chrome');
  // the tail lamps wrap round the corners of the tail, on a plate of their own a little proud of it
  const across = [0.46, 0.52, 0.58, 0.64], onTail = (y: number): V3[] => across.map((x): V3 => [x, y, (farthest(skin, 2, -1, x, 0.47) ?? -2.3) - 0.03]);
  const [under, over] = [onTail(0.445), onTail(0.505)], tail = [...under, ...[...over].reverse()];
  c.strip(under, over, 2, 'body', false);

  return {
    id: 'mercedes-300sl',
    wheel: { rim: 0.6, spokes: 0, grooves: 2 },
    shells: c.shells, lines: c.lines,
    lamps: { head: [flat(0.094, 1.872, 12).slice(0, 12)], tail: [tail.map(([x, y, z]): V3 => [x, y, z - 0.004])], reverse: [], beam: [EYE[1], 1.87] },
  };
}
