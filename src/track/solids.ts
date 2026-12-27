import type { BankingGeometry } from './banking';
import { CAR_HEIGHT } from './bridges';
import { type Plot, sceneryOf } from './scenery';
import {
  duneSection, GANTRY_HALF, hangarCount, type Landmark, LANDMARK_BODY, MARSHAL_HALF, SPAN_HALF, TYRE_DEPTH, TYRE_HEIGHT, TYRE_LAT,
  tracksideOf,
} from './trackside';
import type { Track } from './track';

/**
 * What a car runs into beside an OPEN circuit, made from the very plans the
 * picture is drawn from (src/track/scenery.ts, src/track/trackside.ts): what
 * is drawn there and what stops a car there cannot part. (Between the
 * barriers of a street circuit nothing of this can be reached; bridges have
 * their own rails and piers: src/track/bridges.ts.)
 *
 * Solid: grandstands, pit building, tyre walls, marshal cabins, the legs of
 * the gantry and of the footbridges, floodlight poles, the trunks of the
 * trees, the landmarks, Monza's old banking and its supports.
 * Not solid, as in reality: the marker posts and the brake and chevron boards
 * (flexible plastic, polystyrene and thin panels, made to be run over), the
 * cones of the trees above their trunk, guy wires.
 *
 * Everything is one shape: a segment on the ground with a radius (a post is a
 * segment of no length). A building is the closed line of its walls. Round
 * ends and joints have no edges for a car to snag on.
 */
export interface Solids {
  /** segment k: ends (x0, z0) and (x1, z1), radius r (m); it stands from the ground to the height top */
  readonly count: number;
  readonly x0: Float64Array;
  readonly z0: Float64Array;
  readonly x1: Float64Array;
  readonly z1: Float64Array;
  readonly r: Float64Array;
  readonly top: Float64Array;
  /** 1: gives way (tyres, sand) before it stops the car */
  readonly soft: Uint8Array;
  /**
   * which ends of the segment can be met by themselves (1: the first, 2: the second): the corners of a
   * building, the ends of a tyre wall; not where a tyre wall goes on, or the car would press on it twice
   */
  readonly round: Uint8Array;
  /**
   * where the free side is, for the wall of something closed: 1 on the side of (dz, -dx), -1 on the other
   * (dx, dz: from the first end to the second); 0: free on both sides
   */
  readonly out: Int8Array;
  /** the segments a car centred at (x, z) may touch are items[start[c]] to items[start[c + 1]], c = cellAt(x, z); -1: none */
  cellAt(x: number, z: number): number;
  readonly start: Int32Array;
  readonly items: Int32Array;
}

/** nothing solid stands closer than this to the edge of any road of an open circuit (m): tests/solids.test.ts holds the plans to it */
export const SOLID_CLEAR = 5.4;
/** a car reaches no further than this from its centre (m) */
const MAX_REACH = 4;
/**
 * Radius of a wall (m); its face is where the wall is drawn, its middle line
 * this far inside. At 400 km/h a car moves 0.11 m in a step of the physics:
 * less than this, so it is always met on the side it comes from.
 */
const WALL = 0.3;
/** radius of a leg or a pole, and of a tree trunk of 6 to 12 m (m) */
const LEG = 0.2;
const TRUNK = 0.25;
/** the banking is a wall for a car where its surface is between a step this high and a car's height over the ground (m) */
const STEP_UP = 0.35;
const CELL = 16;

const built = new WeakMap<Track, Solids>();

/** the solids of an open circuit (worked out once per track) */
export function solidsOf(track: Track): Solids {
  let s = built.get(track);
  if (!s) built.set(track, (s = index(collect(track))));
  return s;
}

/** six numbers a segment: x0, z0, x1, z1, r, top; whether it is soft, its round ends, its free side */
interface List { at: number[]; soft: number[]; round: number[]; out: number[] }

function collect(track: Track): List {
  const S = track.samples, n = S.length;
  const list: List = { at: [], soft: [], round: [], out: [] };
  const add: Add = (x0, z0, x1, z1, r, top = Infinity, soft = 0, round = 3, out = 0) => {
    list.at.push(x0, z0, x1, z1, r, top);
    list.soft.push(soft);
    list.round.push(round);
    list.out.push(out);
  };
  const post = (x: number, z: number, r: number): void => add(x, z, x, z, r);
  /** the walls of a building: their outer face is its outline */
  const walls = (p: Plot, top = Infinity): void => {
    const A = p.along - WALL, C = p.across - WALL;
    const at = (u: number, v: number): [number, number] => [p.x + p.ax * u + p.az * v, p.z + p.az * u - p.ax * v];
    const c = [at(-A, -C), at(A, -C), at(A, C), at(-A, C)];
    for (let k = 0; k < 4; k++) add(...c[k], ...c[(k + 1) % 4], WALL, top, 0, 3, -1);
  };
  const ground = (x: number, z: number): number => track.terrain.heightAt(x, z);

  // ---- the furniture (src/render/trackside.ts) ----
  const plan = tracksideOf(track);
  const leg = (i: number, lat: number, half: number): void => {
    const s = S[i], x = s.x + s.nx * lat, z = s.z + s.nz * lat;
    add(x - s.tx * half, z - s.tz * half, x + s.tx * half, z + s.tz * half, LEG);
  };
  for (const lat of plan.gantry?.legs ?? []) leg(0, lat, GANTRY_HALF);
  for (const sp of plan.spans) for (const side of [1, -1]) leg(sp.i, side * sp.lat, SPAN_HALF);
  for (const m of plan.marshals) {
    const s = S[m.i], lat = m.side * m.lat;
    walls({ x: s.x + s.nx * lat, z: s.z + s.nz * lat, ax: s.tx, az: s.tz, along: MARSHAL_HALF[0], across: MARSHAL_HALF[1] });
  }
  for (const run of plan.tyres) {
    let px = 0, pz = 0, ptop = 0;
    for (let k = 0; k < run.count; k++) {
      const s = S[(run.from + k * run.step) % n];
      const lat = run.side * (s.hw + TYRE_LAT + TYRE_DEPTH / 2);
      const x = s.x + s.nx * lat, z = s.z + s.nz * lat, top = ground(x, z) + TYRE_HEIGHT;
      if (k > 0) add(px, pz, x, z, TYRE_DEPTH / 2, Math.max(ptop, top), 1, (k === 1 ? 1 : 0) + (k === run.count - 1 ? 2 : 0));
      px = x; pz = z; ptop = top;
    }
  }
  for (const l of plan.landmarks) landmark(l, add, walls, post);

  // ---- the big things (src/render/circuitScenery.ts, src/render/monzaScenery.ts) ----
  const scenery = sceneryOf(track);
  for (const b of [...scenery.pits, ...scenery.stands, ...scenery.blocks]) walls(b, b.y + b.h);
  for (const p of scenery.poles) post(p.x, p.z, LEG);
  for (const t of scenery.trees) post(t.x, t.z, TRUNK);
  if (scenery.banking) banking(scenery.banking, ground, add, post);
  return list;
}

type Add = (x0: number, z0: number, x1: number, z1: number, r: number, top?: number, soft?: number, round?: number, out?: number) => void;

function landmark(l: Landmark, add: Add, walls: (p: Plot) => void, post: (x: number, z: number, r: number) => void): void {
  const fx = Math.sin(l.yaw), fz = Math.cos(l.yaw);
  const at = (u: number, w: number): [number, number] => [l.x + fz * u + fx * w, l.z - fx * u + fz * w];
  const box = (u: number, w: number, hu: number, hw: number): void => {
    const [x, z] = at(u, w);
    walls({ x, z, ax: fz, az: -fx, along: hu, across: hw });
  };
  const B = LANDMARK_BODY;
  switch (l.kind) {
    case 'tower': box(0, 0, B.tower, B.tower); break;
    case 'hotel': box(0, 0, B.hotel[0], B.hotel[1]); break;
    case 'hangar': {
      const count = hangarCount(l.vary);
      box(0, 0, B.hangar.half + ((count - 1) / 2) * B.hangar.pitch, B.hangar.depth);
      break;
    }
    case 'dome': {
      // the drum is drawn with twelve sides: its walls are those, their face at the drawn one
      const r = B.dome - WALL / Math.cos(Math.PI / 12);
      const p = (m: number): [number, number] => at(Math.cos((m / 12) * Math.PI * 2) * r, Math.sin((m / 12) * Math.PI * 2) * r);
      for (let m = 0; m < 12; m++) add(...p(m), ...p(m + 1), WALL, Infinity, 0, 3, 1);
      break;
    }
    case 'wheel': for (const u of [-1, 1]) for (const w of [-1, 1]) post(...at(u * B.wheel[0], w * B.wheel[1]), LEG); break;
    case 'cranes':
      for (const cu of B.cranes.at) for (const u of [-1, 1]) for (const w of [-1, 1]) post(...at(cu + u * B.cranes.half, w * B.cranes.depth), LEG);
      break;
    case 'mast': post(l.x, l.z, B.mast); break;
    case 'turbines': for (const [u, w] of B.turbines.at) post(...at(u, w), B.turbines.half); break;
    case 'dunes':
      // the bank of sand of each dune, front and back, from where it has become a step: its foot is level with the ground
      for (const [cu, cw, half, high] of B.dunes) {
        const N = 10, foot: [number, number][] = [];
        const put = (k: number, near: boolean): void => {
          const { bell, crest, front, back } = duneSection(k / N), edge = near ? front : back;
          const up = Math.min(1, STEP_UP / Math.max(STEP_UP, bell * high));
          foot.push(at(cu + ((2 * k) / N - 1) * half, cw + edge + (crest - edge) * up + ((near ? -1 : 1) * TYRE_DEPTH) / 2));
        };
        // (its two tips are nowhere a step)
        for (let k = 1; k < N; k++) put(k, true);
        for (let k = N - 1; k > 0; k--) put(k, false);
        for (let k = 0; k < foot.length; k++) add(...foot[k], ...foot[(k + 1) % foot.length], TYRE_DEPTH / 2, Infinity, 1, k % (N - 1) === N - 2 ? 3 : 0, -1);
      }
      break;
  }
}

/**
 * Monza's old banking is a sheet of concrete that rises outwards from the
 * ground, or from a ramp and a bridge. A car can go under it where it is
 * higher than a car. So it has two walls: from the inside, where the sheet
 * has become a step; from the outside, where a car no longer fits under it.
 */
function banking(b: BankingGeometry, ground: (x: number, z: number) => number, add: Add, post: (x: number, z: number, r: number) => void): void {
  for (const { base } of b.pillars) post(base[0], base[2], LEG);
  type Line = { x0: number; z0: number; x1: number; z1: number; top: number } | null;
  const cross = (inner: readonly number[], outer: readonly number[]): Line => {
    const w = Math.hypot(outer[0] - inner[0], outer[2] - inner[2]);
    const steps = Math.max(1, Math.ceil(w * 4));
    const at = (k: number): [number, number, number] => {
      const t = k / steps;
      return [inner[0] + (outer[0] - inner[0]) * t, inner[1] + (outer[1] - inner[1]) * t, inner[2] + (outer[2] - inner[2]) * t];
    };
    let from = -1, to = -1;
    for (let k = 0; k <= steps; k++) {
      const [x, y, z] = at(k);
      const over = y - ground(x, z);
      if (over >= CAR_HEIGHT) break;
      if (from < 0 && over >= STEP_UP) from = k;
      to = k;
    }
    if (from < 0) return null;
    // the middle lines of the two walls, their radius inside their faces
    const ends = [from + 4 * WALL, to - 4 * WALL];
    if (ends[0] > ends[1]) ends[0] = ends[1] = (ends[0] + ends[1]) / 2;
    const p = at(ends[0]), q = at(ends[1]);
    return { x0: p[0], z0: p[2], x1: q[0], z1: q[2], top: outer[1] };
  };
  const across = (l: NonNullable<Line>): void => add(l.x0, l.z0, l.x1, l.z1, WALL, l.top);
  let prev: Line = null;
  let end: readonly number[] | null = null;
  for (const q of b.quads) {
    const a = cross(q.a0, q.a1), c = cross(q.b0, q.b1);
    // the ends of a run are closed
    if (end !== q.a0 && prev) across(prev);
    if (a && (end !== q.a0 || !prev)) across(a);
    if (a && c) {
      const top = Math.max(a.top, c.top);
      add(a.x0, a.z0, c.x0, c.z0, WALL, top);
      add(a.x1, a.z1, c.x1, c.z1, WALL, top);
    } else if (a) across(a);
    prev = c;
    end = q.b0;
  }
  if (prev) across(prev);
}

/** the list as flat arrays, on a grid: for each cell, every segment that a car centred in it could touch */
function index({ at, soft, round, out }: List): Solids {
  const count = soft.length;
  const field = (f: number): Float64Array => Float64Array.from({ length: count }, (_, k) => at[6 * k + f]);
  const x0 = field(0), z0 = field(1), x1 = field(2), z1 = field(3), r = field(4);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let k = 0; k < count; k++) {
    const e = r[k] + MAX_REACH;
    minX = Math.min(minX, x0[k] - e, x1[k] - e); maxX = Math.max(maxX, x0[k] + e, x1[k] + e);
    minZ = Math.min(minZ, z0[k] - e, z1[k] - e); maxZ = Math.max(maxZ, z0[k] + e, z1[k] + e);
  }
  // (a track with absurd coordinates gets larger cells, not more of them)
  const size = Math.max(CELL, Math.sqrt(((maxX - minX) * (maxZ - minZ)) / 1e6) || 0);
  const ni = count ? Math.floor((maxX - minX) / size) + 1 : 0, nj = count ? Math.floor((maxZ - minZ) / size) + 1 : 0;
  const start = new Int32Array(ni * nj + 1);
  /** the cells whose square comes within reach of segment k */
  const each = (k: number, fn: (c: number) => void): void => {
    const e = r[k] + MAX_REACH;
    const dx = x1[k] - x0[k], dz = z1[k] - z0[k], len2 = dx * dx + dz * dz;
    const i1 = Math.floor((Math.max(x0[k], x1[k]) + e - minX) / size), j1 = Math.floor((Math.max(z0[k], z1[k]) + e - minZ) / size);
    for (let i = Math.floor((Math.min(x0[k], x1[k]) - e - minX) / size); i <= i1; i++) {
      for (let j = Math.floor((Math.min(z0[k], z1[k]) - e - minZ) / size); j <= j1; j++) {
        // (the cell as the circle round it)
        const cx = minX + (i + 0.5) * size, cz = minZ + (j + 0.5) * size;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((cx - x0[k]) * dx + (cz - z0[k]) * dz) / len2)) : 0;
        if (Math.hypot(x0[k] + dx * t - cx, z0[k] + dz * t - cz) > e + size * Math.SQRT1_2) continue;
        fn(i * nj + j);
      }
    }
  };
  for (let k = 0; k < count; k++) each(k, (c) => { start[c + 1]++; });
  for (let c = 0; c < ni * nj; c++) start[c + 1] += start[c];
  const fill = start.slice(0, ni * nj);
  const items = new Int32Array(start[ni * nj]);
  for (let k = 0; k < count; k++) each(k, (c) => { items[fill[c]++] = k; });
  return {
    count, x0, z0, x1, z1, r, top: field(5), soft: Uint8Array.from(soft), round: Uint8Array.from(round), out: Int8Array.from(out), start, items,
    cellAt(x, z) {
      const i = Math.floor((x - minX) / size), j = Math.floor((z - minZ) / size);
      return i >= 0 && i < ni && j >= 0 && j < nj ? i * nj + j : -1;
    },
  };
}
