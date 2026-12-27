import type { Track, TrackSample } from './track';
import { type BankingGeometry, buildBankingGeometry } from './banking';
import { findCorners } from './corners';
import { BRIDGE_CLEAR, footprints, roadGap, tracksideOf, TYRE_DEPTH } from './trackside';
import { runNow, type Steps } from '../util/steps';

/**
 * The big things beside the road, placed from the track's own data: the pit
 * building, the grandstands, the city blocks of a street circuit, the
 * floodlight poles, the trees, Monza's old banking. Where they stand and how
 * big they are, not how they look (src/render/circuitScenery.ts and
 * src/render/monzaScenery.ts draw them) and not what they do to a car
 * (src/track/solids.ts): both read this one plan. No three.js here.
 *
 * One rule for the place of everything with a body: the WHOLE of its
 * footprint, turned as it stands, keeps its distance from the edge of EVERY
 * stretch of the lap (hairpins, stretches side by side, the start straight),
 * and off everything placed before it. What does not fit as wanted is tried
 * further along, further back, in two halves (each square to its own piece of
 * road) and shorter, in this order; what still does not fit is left out.
 *
 * And one for the ground: a building is not sunk into a hillside. Its floor
 * is at the height of its road, or higher, up to where every wall shows above
 * the ground; where that would take too much, the place does not fit.
 *
 * The same track gives the same plan (seeded, no clock).
 */

/** a rectangle on the ground: its centre, the way its length runs, and half its length and depth (m) */
export interface Plot {
  x: number;
  z: number;
  /** unit vector along the length */
  ax: number;
  az: number;
  along: number;
  across: number;
}

export interface Building extends Plot {
  /** height of its floor: the road it stands beside, or more on a hillside (see floorOf); its walls reach down to the ground */
  y: number;
  /** height over the floor (m) */
  h: number;
}

/** a grandstand: `front` is the middle of its front edge, `yaw` turns its own frame (depth along +x, length along z) into the world */
export interface Stand extends Building {
  front: [number, number];
  yaw: number;
  length: number;
}

/** a pit building with the garage doors on the face towards the road (`doors`: the way that face looks, across the building) */
export interface PitBox extends Building {
  i: number;
  side: number;
}

export interface Pole {
  x: number;
  z: number;
  i: number;
  side: number;
}

export interface Tree {
  x: number;
  z: number;
  /** height of the road nearest to it: where it stands when the ground is not known */
  roadY: number;
  /** cone: height and radius; bare trunk under it (m) */
  h: number;
  r: number;
  trunk: number;
  /** turns of the corners of the cone (rad) */
  turns: number[];
}

export interface SceneryPlan {
  pits: PitBox[];
  stands: Stand[];
  blocks: Building[];
  poles: Pole[];
  trees: Tree[];
  /** Monza's old high-speed oval */
  banking: BankingGeometry | null;
}

/** depth of a grandstand, and how high its roof is (m) */
export const STAND_DEPTH = 9;
/** its steps, from the front: how deep each goes and how high it is over the floor (m) */
export const STAND_STEPS = [[3, 2], [6, 4.5], [STAND_DEPTH, 7]] as const;
const STAND_HEIGHT = 12.5;
/** pit building: length, depth, height (m) */
const PIT_LENGTH = 30, PIT_DEPTH = 14;
export const PIT_HEIGHT = 8;

/** front of a grandstand: wanted this far from the edge of its road, and its nearest corner never closer than this to any road (m) */
const STAND_BACK = 22;
export const STAND_CLEAR = 15;
/** between a tyre wall and the stand behind it: the service road, where a car that ended up there has room to turn (m) */
const BEHIND_TYRES = 6.2;
/** the same for the pit building: a pit lane fits in between */
const PIT_BACK = 12;
export const PIT_CLEAR = 10;
/** city blocks: behind the barrier, its fence and a pavement (m from the edge of any road) */
export const BLOCK_CLEAR = 5;
/** floodlight poles: from the edge of their road, and from any other (m) */
const POLE_LAT = 9;
export const POLE_CLEAR = 6;
/** trees: none nearer than this to a road (m) */
export const TREE_CLEAR = 15;
/** a grandstand shorter than this is not worth building (m) */
const STAND_MIN = 24;
/** every wall of a building shows at least this much above the ground, all along: the height of the nose of a car and more (m) */
export const WALL_SHOWS = 1.2;
/** a building may stand this much higher than its road, not more (m): its foot is a black wall down to the ground */
const LIFT_MAX = 3;
/** the ground in front of the pits comes no higher than this over the floor of the garages (m) */
const DOOR_SUNK = 1;
/** kept between two things that are not one building (m) */
const APART = 1.5;

/** races held at night under floodlights */
const NIGHT_RACES = new Set(['Sakhir', 'Jeddah', 'Singapore', 'Las Vegas', 'Lusail', 'Yas Marina']);
/** no trees in the desert */
const DESERT = new Set(['Sakhir', 'Jeddah', 'Lusail', 'Yas Marina', 'Las Vegas']);

/** how far (x, z) is outside a plot (m, 0 inside it) */
export function offPlot(p: Plot, x: number, z: number): number {
  const dx = x - p.x, dz = z - p.z;
  const u = Math.abs(dx * p.ax + dz * p.az) - p.along, v = Math.abs(dx * p.az - dz * p.ax) - p.across;
  return Math.hypot(Math.max(0, u), Math.max(0, v));
}

/** true when two plots come within `gap` metres of each other (separating axes: `gap` is taken along the sides) */
export function plotsMeet(a: Plot, b: Plot, gap: number): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [p, q] of [[a, b], [b, a]]) {
    // the length and the depth of p as axes: how far q reaches along each
    const c = Math.abs(p.ax * q.ax + p.az * q.az), s = Math.abs(p.ax * q.az - p.az * q.ax);
    if (Math.abs(dx * p.ax + dz * p.az) > p.along + q.along * c + q.across * s + gap) return false;
    if (Math.abs(dx * p.az - dz * p.ax) > p.across + q.along * s + q.across * c + gap) return false;
  }
  return true;
}

/** how near a plot comes to the edge of the nearest road, whichever part of the lap that is (m; no further than `reach`) */
export function plotGap(track: Track, p: Plot, reach = 24): number {
  let best = reach;
  // round its outline, a metre at a time: a road that crosses the plot crosses its outline
  const look = (u: number, v: number): void => {
    const g = roadGap(track, p.x + p.ax * u + p.az * v, p.z + p.az * u - p.ax * v, best);
    if (g < best) best = g;
  };
  const nu = Math.ceil(p.along * 2), nv = Math.ceil(p.across * 2);
  for (const v of [-p.across, p.across]) for (let k = 0; k <= nu; k++) look(-p.along + (2 * p.along * k) / nu, v);
  for (const u of [-p.along, p.along]) for (let k = 0; k <= nv; k++) look(u, -p.across + (2 * p.across * k) / nv);
  return best;
}

/** how high a grandstand is over its floor, `d` metres behind its front (without the roof, which is on posts) */
export const standTop = (d: number): number => STAND_STEPS.find(([deep]) => d < deep)?.[1] ?? STAND_STEPS[STAND_STEPS.length - 1][1];

/**
 * The height for the floor of a building: `y`, or as much higher as it takes
 * for its walls to show above the ground all the way round. `allowed` is how
 * high the ground may come over the floor, at v metres across from its middle
 * (as in Plot). NaN when it would have to stand too high.
 */
function floorOf(track: Track, p: Plot, y: number, allowed: (v: number) => number): number {
  let floor = y;
  const look = (u: number, v: number): void => {
    const ground = track.terrain.heightAt(p.x + p.ax * u + p.az * v, p.z + p.az * u - p.ax * v);
    floor = Math.max(floor, ground - allowed(v));
  };
  const nu = Math.ceil(p.along), nv = Math.ceil(p.across * 2);
  for (const v of [-p.across, p.across]) for (let k = 0; k <= nu; k++) look(-p.along + (2 * p.along * k) / nu, v);
  for (const u of [-p.along, p.along]) for (let k = 0; k <= nv; k++) look(u, -p.across + (2 * p.across * k) / nv);
  return floor - y > LIFT_MAX ? NaN : floor;
}

const plans = new WeakMap<Track, SceneryPlan>();

/** the scenery of a track (worked out once per track) */
export function sceneryOf(track: Track): SceneryPlan {
  return runNow(scenerySteps(track));
}

/** sceneryOf a piece at a time (src/util/steps.ts) */
export function* scenerySteps(track: Track): Steps<SceneryPlan> {
  let plan = plans.get(track);
  if (!plan) {
    const kind = track.data.scenery;
    // Monaco has its own few buildings, all behind its barriers; the drawn tracks have none
    plan = kind === 'monaco' || kind === 'anello' ? { pits: [], stands: [], blocks: [], poles: [], trees: [], banking: null } : yield* build(track, kind === 'monza');
    plans.set(track, plan);
  }
  return plan;
}

function* build(track: Track, monza: boolean): Steps<SceneryPlan> {
  const S = track.samples;
  const L = track.length;
  const name = track.data.name;
  const plan: SceneryPlan = { pits: [], stands: [], blocks: [], poles: [], trees: [], banking: null };
  const lines = track.data.features?.banking ?? [];
  if (monza) {
    plan.banking = buildBankingGeometry(track, lines);
    yield;
  }

  // ---- what is there already: the trackside furniture, the bridges, the banking ----
  const furniture = footprints(track, tracksideOf(track));
  const discs = furniture.map(({ x, z, r }) => ({ x, z, r }));
  const tyres = furniture.filter((f) => f.what === 'tyres');
  for (const c of track.crossings) discs.push({ x: c.x, z: c.z, r: BRIDGE_CLEAR });
  for (const q of plan.banking?.quads ?? []) for (const [a, b] of [[q.a0, q.a1], [q.b0, q.b1]]) {
    discs.push({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, r: Math.hypot(a[0] - b[0], a[2] - b[2]) / 2 + 1 });
  }
  const plots: Plot[] = [];
  const clash = (p: Plot, others: Plot[]): boolean =>
    others.some((o) => plotsMeet(p, o, APART)) || discs.some((d) => offPlot(p, d.x, d.z) < d.r + APART);
  const sampleAt = (s: number): TrackSample => S[track.indexAtS(((s % L) + L) % L)];

  /** a rectangle beside sample `m`, its near face `back` m from the edge of the road, square to it */
  const beside = (m: TrackSample, side: number, back: number, length: number, depth: number): Plot => {
    const lat = side * (m.hw + back + depth / 2);
    return { x: m.x + m.nx * lat, z: m.z + m.nz * lat, ax: m.tx, az: m.tz, along: length / 2, across: depth / 2 };
  };

  // the inside of the lap: the side the track turns to overall
  let turn = 0;
  for (const s of S) turn += s.k;
  const inside = turn >= 0 ? 1 : -1;

  // ---- pit building: before the line, on the inside, one box of garages after the other ----
  if (!monza) {
    for (let s = -320; s < -20; s += PIT_LENGTH) {
      const i = track.indexAtS((s + L) % L), m = S[i];
      for (const [back, length] of [[PIT_BACK, PIT_LENGTH], [PIT_BACK + 6, PIT_LENGTH], [PIT_BACK, PIT_LENGTH * 0.6]]) {
        const p = beside(m, inside, back, length, PIT_DEPTH);
        if (plotGap(track, p) < PIT_CLEAR || clash(p, plots)) continue;
        // (`across` runs to the left of the road, as the normal does: the doors are at -inside)
        const y = floorOf(track, p, m.y, (v) => (v * inside < 0.1 - p.across ? DOOR_SUNK : PIT_HEIGHT - WALL_SHOWS));
        if (isNaN(y)) continue;
        plan.pits.push({ ...p, y, h: PIT_HEIGHT, i, side: inside });
        break;
      }
    }
    plots.push(...plan.pits);
  }

  // ---- grandstands ----
  const standAt = (s: number, side: number, length: number, back: number): Stand | null => {
    const m = sampleAt(s);
    const p = beside(m, side, back, length, STAND_DEPTH);
    if (plotGap(track, p) < STAND_CLEAR || clash(p, plots)) return null;
    if (tyres.some((d) => offPlot(p, d.x, d.z) < TYRE_DEPTH / 2 + BEHIND_TYRES)) return null;
    const y = floorOf(track, p, m.y, (v) => standTop(p.across + v * side) - WALL_SHOWS);
    if (isNaN(y)) return null;
    const lat = side * (m.hw + back);
    return {
      ...p, y, h: STAND_HEIGHT, length,
      front: [m.x + m.nx * lat, m.z + m.nz * lat],
      yaw: Math.atan2(m.tx, m.tz) + (side > 0 ? 0 : Math.PI),
    };
  };
  const stand = (s: number, side: number, length: number): void => {
    const tryAt = (at: number, len: number): Stand | null => {
      for (const back of [STAND_BACK, STAND_BACK + 2.5, STAND_BACK + 8]) {
        for (const off of [0, 15, -15, 30, -30]) {
          const st = standAt(at + off, side, len, back);
          if (st) return st;
        }
      }
      return null;
    };
    const keep = (st: Stand): void => { plan.stands.push(st); plots.push(st); };
    const whole = tryAt(s, length);
    if (whole) { keep(whole); return; }
    // in two halves, each square to its own piece of road; then ever shorter, one alone
    let any = false;
    if (length / 2 >= STAND_MIN) for (const q of [-1, 1]) {
      const half = tryAt(s + (q * length) / 4, length / 2 - APART);
      if (half) { keep(half); any = true; }
    }
    for (let len = length * 0.7; !any && len >= STAND_MIN; len *= 0.7) {
      const st = tryAt(s, len);
      if (st) { keep(st); any = true; }
    }
  };
  if (monza) {
    // on the main straight, opposite the pits
    const side = -(track.data.features?.pitSide ?? -1);
    for (const s of [120, 300, 480]) stand(s, side, 110);
  } else {
    // opposite the pits, and outside the three biggest corners
    stand(-180, -inside, 120);
    const corners = findCorners(track).sort((a, b) => b.angle - a.angle).slice(0, 3);
    for (const c of corners) {
      const arc = (((c.endS - c.startS) % L) + L) % L;
      stand(c.startS + arc / 2, -c.dir, Math.min(110, Math.max(50, arc)));
    }
  }
  yield;

  let seed = monza ? 11 : 7;
  if (!monza) for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- street circuit: city blocks beyond the walls ----
  if (track.hasWalls) {
    for (let s = 0; s < L; s += 34) {
      const m = sampleAt(s);
      for (const side of [1, -1]) {
        if (rnd() < 0.25) continue;
        const w = 12 + rnd() * 14, d = 12 + rnd() * 10, h = 10 + rnd() ** 2 * 50;
        const back = 10 + rnd() * 18;
        for (const more of [0, 5, 10]) {
          const p = beside(m, side, back + more, w, d);
          if (plotGap(track, p, 12) < BLOCK_CLEAR || clash(p, plots)) continue;
          const y = floorOf(track, p, m.y - 0.5, () => h - WALL_SHOWS);
          if (isNaN(y)) continue;
          const b: Building = { ...p, y, h };
          plan.blocks.push(b);
          plots.push(b);
          break;
        }
      }
    }
  }
  yield;

  // ---- night races: floodlight poles, alternating sides ----
  if (NIGHT_RACES.has(name)) {
    let k = 0;
    for (let s = 0; s < L; s += 55, k++) {
      const i = track.indexAtS(s), m = S[i];
      const side = k % 2 ? 1 : -1;
      const lat = side * (m.hw + POLE_LAT);
      const x = m.x + m.nx * lat, z = m.z + m.nz * lat;
      if (roadGap(track, x, z) < POLE_CLEAR) continue;
      if (plots.some((p) => offPlot(p, x, z) < 1) || discs.some((d) => Math.hypot(d.x - x, d.z - z) < d.r + 0.5)) continue;
      plan.poles.push({ x, z, i, side });
    }
  }

  // ---- trees: away from the road (not in the desert, not in town) ----
  if (track.hasWalls || DESERT.has(name)) return plan;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of S) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
  }
  /** no tree grows here: in or against a building, a landmark, a post, the banking, on a run-off */
  const taken = (x: number, z: number): boolean => {
    for (const p of plots) if (offPlot(p, x, z) < 2) return true;
    for (const d of discs) if ((d.x - x) ** 2 + (d.z - z) ** 2 < (d.r + 1) ** 2) return true;
    return roadGap(track, x, z, TREE_CLEAR) < TREE_CLEAR;
  };
  const turns = (): number[] => Array.from({ length: 6 }, rnd);
  let hint = 40;
  if (monza) {
    // the park
    const grid = 26, margin = 250;
    for (let x = minX - margin; x <= maxX + margin; x += grid) {
      yield;
      for (let z = minZ - margin; z <= maxZ + margin; z += grid) {
        if (rnd() > 0.22) continue;
        const tx = x + (rnd() - 0.5) * grid, tz = z + (rnd() - 0.5) * grid;
        const q = track.closestFar(tx, tz, hint);
        hint = track.lastFarDistance + 30;
        if (Math.abs(q.lateral) < track.halfWidth(q.index) + 22) continue;
        if (nearLines(lines, tx, tz, 40)) continue;
        const h = 6 + rnd() * 5, r = 3.5 + rnd() * 2.5, trunk = 2.5 + rnd() * 1.5;
        const tree = { x: tx, z: tz, roadY: S[q.index].y, h, r, trunk, turns: turns() };
        if (!taken(tx, tz)) plan.trees.push(tree);
      }
    }
    return plan;
  }
  // clumps
  const grid = 34, margin = 260;
  for (let x = minX - margin; x <= maxX + margin; x += grid) {
    yield;
    for (let z = minZ - margin; z <= maxZ + margin; z += grid) {
      if (rnd() > 0.16) continue;
      const cx = x + (rnd() - 0.5) * grid, cz = z + (rnd() - 0.5) * grid;
      const q = track.closestFar(cx, cz, hint);
      hint = track.lastFarDistance + 30;
      const off = Math.abs(q.lateral) - track.halfWidth(q.index);
      if (off < 24 || off > 320) continue;
      const count = 1 + Math.floor(rnd() * 4);
      for (let t = 0; t < count; t++) {
        const tx = cx + (rnd() - 0.5) * 14, tz = cz + (rnd() - 0.5) * 14;
        const h = 6 + rnd() * 6, r = 2.5 + rnd() * 2.5, trunk = 2 + rnd() * 1.5;
        const tree = { x: tx, z: tz, roadY: S[q.index].y, h, r, trunk, turns: turns() };
        if (!taken(tx, tz)) plan.trees.push(tree);
      }
    }
  }
  return plan;
}

function nearLines(lines: [number, number][][], x: number, z: number, d: number): boolean {
  for (const line of lines) for (const [px, pz] of line) if ((px - x) ** 2 + (pz - z) ** 2 < d * d) return true;
  return false;
}
