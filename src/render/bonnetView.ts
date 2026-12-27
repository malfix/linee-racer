/**
 * The bonnet view: where the camera stands on a car, and what of the car is
 * drawn from there. Worked out from the car's own drawing (or from the old
 * lofted shape when there is none), never from a table of cars.
 *
 *  - the cut: a plane across the car where the bonnet ends, at the base of
 *    the windscreen or at the rim of an open cockpit. Only what is ahead of
 *    it is drawn: no pillars, roof, mirrors or halo, and nothing within reach
 *    of the near plane
 *  - the eye: a little behind that plane (so that the plane itself is under
 *    the lower edge of the picture) and as high as it takes for the front of
 *    this car to fill the same small share of the picture; never much higher
 *    than its roof, never so low that it grazes the metal. On a car whose nose
 *    falls away steeply under the windscreen it stands further back, or there
 *    would be nothing to see but road
 *
 * Plain numbers, no three.js. Frame: that of the surface given (metres, x to
 * the left, y up from the ground, z forward).
 */
import type { P3 } from './lineModel';

/** tangent of the angle under the horizon the front of the car reaches up to: about a fifth of the picture at rest, a quarter at speed */
export const FRONT_DROP = 0.34;
/** the eye is at least this far above the metal under it (m) */
export const CLEARANCE = 0.24;
/** ...and at most this much above the roof (m) */
export const OVER_ROOF = 0.12;
/** ...nor this much above the published height, on the open cars whose drawing is taller than the car by the head of its driver (m) */
const OVER_HEIGHT = 0.14;
/** the eye is behind the cut by its height over the metal divided by this, the slope of the lower edge of the picture at its widest and a little more: the cut stays out of it... */
const EDGE_SLOPE = Math.tan((41 * Math.PI) / 180);
/** ...but never by more than this (m) */
const BACK_MAX = 0.45;
/** a nose that falls away: the eye stands back until the front of the car is up to this slope under the horizon... */
export const FRONT_DROP_MAX = 0.42;
/** ...or this far from the cut (m) */
const STAND_BACK_MAX = 0.8;
/**
 * the wings may be up to that slope and yet stand outside the picture, beside the eye: it goes back further, within the
 * same limit, until something that is in the picture is up to this slope (a low flat nose between tall wings)...
 */
const SEEN_DROP_MAX = 0.44;
/** ...where the picture is this wide: half of it for each metre ahead of the eye, on a wide screen at rest */
const SEEN_HALF = 1;
/** half the width of the nose of a single-seater: what stands beside it, over the wheels, does not raise the eye (m) */
const NOSE_HALF = 0.4;
/** the cut is this far ahead of the base of the windscreen, whose lines and lower corners stay out (m) */
const CUT_AHEAD = 0.02;

/** the first line of glass across the middle is not the base of the windscreen when the metal has already climbed this much to it: the glass is drawn only higher up, or set in behind the front of the cab (m) */
const CLIMB = 0.15;

/** the profile of a car down its middle is read every so many metres */
const STEP = 0.05;
/** the bonnet is not looked for in the first stretch of the nose: bumpers and splitters are steps too (m) */
const NOSE = 0.5;

export interface Surface { pos: ArrayLike<number>; index: ArrayLike<number> }

export interface BonnetSeat {
  /** the plane: what is ahead of it is drawn */
  cut: number;
  /** height of the metal there */
  cowl: number;
  /** where the eye is: its height, and along the car */
  y: number;
  z: number;
}

/** the highest point of a surface at (x, z); -Infinity where there is none */
export function topAt(s: Surface, x: number, z: number): number {
  const { pos: p, index } = s;
  let best = -Infinity;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const abx = p[b] - p[a], abz = p[b + 2] - p[a + 2], acx = p[c] - p[a], acz = p[c + 2] - p[a + 2];
    const d = abx * acz - abz * acx;
    if (Math.abs(d) < 1e-9) continue;
    const u = ((x - p[a]) * acz - (z - p[a + 2]) * acx) / d, v = (abx * (z - p[a + 2]) - abz * (x - p[a])) / d;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    best = Math.max(best, p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1]));
  }
  return best;
}

/** where the glass crosses the middle of the car furthest forward, in its front half: the base of the windscreen */
function screenBase(glass: readonly (readonly P3[])[]): number | null {
  let z = -Infinity;
  for (const l of glass) for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i];
    if (a[0] * b[0] > 0) continue;
    const t = a[0] === b[0] ? 0.5 : a[0] / (a[0] - b[0]);
    z = Math.max(z, a[2] + t * (b[2] - a[2]));
  }
  return z > 0 ? z : null;
}

/** the front edge of an open cockpit: where the middle of the car first falls away; what stands on that edge (the pillar of a halo) is behind it */
function cockpitRim(z: readonly number[], y: readonly number[]): number | null {
  const n = Math.round(0.1 / STEP);
  for (let i = Math.round(NOSE / STEP); i + n < y.length; i++) {
    if (y[i] - y[i + n] < 0.08) continue;
    while (i > 0 && y[i] - y[i - 1] > 0.7 * STEP) i--;
    return z[i] > 0 ? z[i] : null;
  }
  return null;
}

/** where the middle of the car turns up the most, from the bonnet to the windscreen */
function kink(z: readonly number[], y: readonly number[]): number | null {
  const n = Math.round(0.3 / STEP);
  let best = 0.05, at: number | null = null;
  for (let i = Math.round(NOSE / STEP); i + n < y.length; i++) {
    const behind = (y[i + n] - y[i]) / 0.3, ahead = (y[i] - y[i - n]) / 0.3;
    if (z[i] > 0 && behind >= 0.25 && behind - ahead > best) { best = behind - ahead; at = z[i]; }
  }
  return at;
}

/**
 * The place of the bonnet camera on a car with this surface.
 * `glass`: the lines drawn on its windows; `open`: a single-seater, whose
 * windscreen, if any, is a deflector on the nose; `screen`: the base of the
 * windscreen, where the shape itself says it; `height`: the published height
 * of the car (m).
 */
export function bonnetSeat(s: Surface, how: { glass?: readonly (readonly P3[])[]; open?: boolean; screen?: number; height?: number } = {}): BonnetSeat {
  let front = -Infinity, roof = -Infinity;
  for (let i = 0; i < s.pos.length; i += 3) { roof = Math.max(roof, s.pos[i + 1]); front = Math.max(front, s.pos[i + 2]); }
  const z: number[] = [], y: number[] = [];
  // (a hair off the middle, where the two halves of a mirrored surface meet)
  for (let at = front - STEP; at > front - 3.2; at -= STEP) { z.push(at); y.push(topAt(s, 1e-4, at)); }

  const rim = cockpitRim(z, y), turn = kink(z, y);
  let screen = how.screen ?? screenBase(how.glass ?? []);
  if (!how.open && screen !== null && turn !== null && turn > screen && topAt(s, 1e-4, screen) - topAt(s, 1e-4, turn) > CLIMB) screen = turn;
  const base = (how.open ? rim ?? screen ?? turn : screen ?? turn ?? rim) ?? front - 1.4;
  const cut = base + CUT_AHEAD;
  const cowl = Math.max(topAt(s, 1e-4, cut), 0.3);

  /** what is ahead of the cut, as [height, place along the car] */
  const ahead: [number, number][] = [];
  for (let i = 0; i < s.pos.length; i += 3) if (s.pos[i + 2] > cut && !(how.open && Math.abs(s.pos[i]) > NOSE_HALF)) ahead.push([s.pos[i + 1], s.pos[i + 2]]);

  const tall = (how.height ?? Infinity) + OVER_HEIGHT;
  // (the plain shape of a single-seater has no driver and no roll bar: how high it is does not say how tall the car is)
  const most = how.open && how.height ? tall : Math.min(roof + OVER_ROOF, tall);
  let eye = cowl + CLEARANCE, back = 0;
  // the eye moves back as it goes up, and up as it moves back: a few rounds settle it
  for (let k = 0; k < 6; k++) {
    back = Math.min(BACK_MAX, (eye - cowl) / EDGE_SLOPE);
    const up = ahead.reduce((m, [h, at]) => Math.max(m, h + FRONT_DROP * (at - cut + back)), 0);
    eye = Math.max(cowl + CLEARANCE, Math.min(most, up));
  }
  const need = ahead.reduce((m, [h, at]) => Math.min(m, (eye - h) / FRONT_DROP_MAX - (at - cut)), STAND_BACK_MAX);
  back = Math.max(back, need);
  /** the least slope down to what is ahead of the cut and in the picture, with the eye this far behind it */
  const seen = (b: number): number => {
    let least = Infinity;
    for (let i = 0; i < s.pos.length; i += 3) {
      const far = s.pos[i + 2] - cut + b;
      if (s.pos[i + 2] > cut && Math.abs(s.pos[i]) < SEEN_HALF * far) least = Math.min(least, (eye - s.pos[i + 1]) / far);
    }
    return least;
  };
  while (back + 0.02 <= STAND_BACK_MAX && seen(back) > SEEN_DROP_MAX) back += 0.02;
  return { cut, cowl, y: eye, z: cut - back };
}

/** the part of a surface ahead of the cut; `tint` is a colour per vertex, carried along. `rim`: the segments where it is cut, two points each */
export function clipSurface(s: Surface, cut: number, tint: ArrayLike<number> | null = null): { pos: number[]; index: number[]; tint: number[]; rim: number[] } {
  const pos: number[] = [], index: number[] = [], col: number[] = [], rim: number[] = [];
  const kept = new Map<number, number>();
  const put = (x: number, y: number, z: number, of: number): number => {
    pos.push(x, y, z);
    if (tint) col.push(tint[of * 3], tint[of * 3 + 1], tint[of * 3 + 2]);
    return pos.length / 3 - 1;
  };
  const whole = (v: number): number => {
    let n = kept.get(v);
    if (n === undefined) kept.set(v, (n = put(s.pos[v * 3], s.pos[v * 3 + 1], s.pos[v * 3 + 2], v)));
    return n;
  };
  /** where the edge from `a`, ahead of the cut, to `b`, behind it, meets it: worked out the same way by both faces that share it */
  const meet = (a: number, b: number): number => {
    const t = (s.pos[a * 3 + 2] - cut) / (s.pos[a * 3 + 2] - s.pos[b * 3 + 2]);
    return put(s.pos[a * 3] + t * (s.pos[b * 3] - s.pos[a * 3]), s.pos[a * 3 + 1] + t * (s.pos[b * 3 + 1] - s.pos[a * 3 + 1]), cut, a);
  };
  for (let i = 0; i < s.index.length; i += 3) {
    const face: number[] = [], crossed: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = s.index[i + k], b = s.index[i + ((k + 1) % 3)];
      const ina = s.pos[a * 3 + 2] >= cut, inb = s.pos[b * 3 + 2] >= cut;
      if (ina) face.push(whole(a));
      if (ina !== inb) { crossed.push(ina ? meet(a, b) : meet(b, a)); face.push(crossed[crossed.length - 1]); }
    }
    for (let k = 2; k < face.length; k++) index.push(face[0], face[k - 1], face[k]);
    if (crossed.length === 2) for (const v of crossed) rim.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
  }
  return { pos, index, tint: col, rim };
}

/** the part of a set of segments (two points each) ahead of the cut; `color` is a colour per point, carried along */
export function clipSegments(p: ArrayLike<number>, cut: number, color: ArrayLike<number> | null = null): { pos: number[]; color: number[] } {
  const pos: number[] = [], col: number[] = [];
  for (let i = 0; i + 5 < p.length; i += 6) {
    const za = p[i + 2], zb = p[i + 5];
    if (za < cut && zb < cut) continue;
    const ta = za < cut ? (cut - za) / (zb - za) : 0, tb = zb < cut ? (cut - za) / (zb - za) : 1;
    for (const t of [ta, tb]) pos.push(p[i] + t * (p[i + 3] - p[i]), p[i + 1] + t * (p[i + 4] - p[i + 1]), za + t * (zb - za));
    if (color) for (let n = 0; n < 2; n++) col.push(color[i], color[i + 1], color[i + 2]);
  }
  return { pos, color: col };
}
