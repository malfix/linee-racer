import { type Bridge, buildBridges, CAR_HEIGHT, INTO_BANK } from './bridges';
import { SampleGrid } from './sampleGrid';
import { TerrainField } from './terrainField';

/**
 * Track = closed centerline spline + width (+ optional elevation, walls, tunnels).
 *
 * Shared format: hand-made tracks, OSM-derived tracks, photo imports later.
 * Points are in metres: x/z on the ground plane, y = elevation.
 */
export interface TrackData {
  name: string;
  /** road width (m) — default for points without their own `w` */
  width: number;
  /** control points of a closed Catmull-Rom spline; y = elevation (m), w = local road width (m) */
  points: { x: number; z: number; y?: number; w?: number }[];
  /** barriers along both edges (street circuit) instead of run-off grass */
  walls?: boolean;
  /** covered sections [sStart, sEnd] in metres */
  tunnels?: [number, number][];
  /** which scenery set to draw */
  scenery?: 'anello' | 'monaco' | 'monza';
  /** extra scenery data (e.g. Monza: old banking lines, pit side) */
  features?: {
    /** polylines (x, z) of the old high-speed banking */
    banking?: [number, number][][];
    /** +1 pits on the left of the main straight, −1 on the right */
    pitSide?: number;
  };
  /** named reference points for scenery */
  landmarks?: Record<string, { x: number; z: number }>;
}

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  /** unit tangent (direction of travel), horizontal */
  tx: number;
  tz: number;
  /** unit left normal */
  nx: number;
  nz: number;
  /** arc length from start (m), horizontal */
  s: number;
  /** signed curvature (1/m), positive = turning left */
  k: number;
  /** longitudinal grade dy/ds */
  grade: number;
  /** half road width here (m) */
  hw: number;
}

/** surface under a wheel */
export interface Terrain {
  y: number;
  /** grip multiplier */
  mu: number;
  /** extra rolling resistance coefficient */
  roll: number;
  /** 1 on a kerb */
  kerb: number;
}

/** a place where the lap passes over itself (a bridge) */
export interface TrackCrossing {
  x: number;
  z: number;
  /** sample index of the road below */
  lower: number;
  /** sample index of the road above */
  upper: number;
}

export interface TrackQuery {
  index: number;
  /** progress along the lap (m) */
  s: number;
  /** signed distance from centerline (m), positive = left */
  lateral: number;
}

const SPACING = 2;

type P = { x: number; y: number; z: number; w: number };

/**
 * Centripetal Catmull-Rom (alpha = 0.5): no cusps or self-loops even with
 * unevenly spaced control points. Knots use horizontal distance; y follows.
 * u in [0, 1) between p1 and p2.
 */
function catmullCentripetal(p0: P, p1: P, p2: P, p3: P, u: number): P {
  const knot = (a: P, b: P) => Math.max(1e-6, Math.sqrt(Math.hypot(b.x - a.x, b.z - a.z)));
  const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const lerp = (a: P, b: P, ta: number, tb: number): P => {
    const w = (t - ta) / (tb - ta);
    return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w, w: a.w + (b.w - a.w) * w };
  };
  const A1 = lerp(p0, p1, t0, t1), A2 = lerp(p1, p2, t1, t2), A3 = lerp(p2, p3, t2, t3);
  const B1 = lerp(A1, A2, t0, t2), B2 = lerp(A2, A3, t1, t3);
  return lerp(B1, B2, t1, t2);
}

export class Track {
  readonly samples: TrackSample[] = [];
  readonly length: number;
  readonly width: number;
  readonly name: string;
  readonly data: TrackData;

  constructor(data: TrackData) {
    this.data = data;
    this.width = data.width;
    this.name = data.name;
    const pts: P[] = data.points.map((p) => ({ x: p.x, y: p.y ?? 0, z: p.z, w: p.w ?? data.width }));
    const n = pts.length;

    // 1. dense sampling of the spline
    const dense: P[] = [];
    const SUB = 64;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let j = 0; j < SUB; j++) dense.push(catmullCentripetal(p0, p1, p2, p3, j / SUB));
    }

    // 2. cumulative (horizontal) length
    const cum = [0];
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1], b = dense[i % dense.length];
      cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    const total = cum[dense.length];

    // 3. resample at even arc length
    const count = Math.round(total / SPACING);
    const step = total / count;
    let j = 0;
    const raw: (P & { s: number })[] = [];
    for (let i = 0; i < count; i++) {
      const s = i * step;
      while (cum[j + 1] < s) j++;
      const a = dense[j], b = dense[(j + 1) % dense.length];
      const u = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
      raw.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u, w: a.w + (b.w - a.w) * u, s });
    }

    // 4. tangents, normals, curvature, grade
    for (let i = 0; i < count; i++) {
      const prev = raw[(i - 1 + count) % count], next = raw[(i + 1) % count];
      let tx = next.x - prev.x, tz = next.z - prev.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      // left of forward (sin h, cos h) is (cos h, -sin h) → left = (tz, -tx)
      this.samples.push({
        x: raw[i].x, y: raw[i].y, z: raw[i].z, tx, tz, nx: tz, nz: -tx, s: raw[i].s, k: 0,
        grade: (next.y - prev.y) / (2 * step), hw: raw[i].w / 2,
      });
    }
    for (let i = 0; i < count; i++) {
      const a = this.samples[(i - 1 + count) % count], b = this.samples[(i + 1) % count];
      const ha = Math.atan2(a.tx, a.tz), hb = Math.atan2(b.tx, b.tz);
      let dh = hb - ha;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      this.samples[i].k = dh / (2 * step);
    }
    this.length = total;
  }

  // ---- spatial index (40 m cells) for fast nearest-sample queries over large areas ----
  private static CELL = 40;
  private buckets: Map<number, number[]> | null = null;
  /** distance of the last closestFar result — a good radius hint for a neighbouring point */
  lastFarDistance = 0;

  private static key(i: number, j: number): number {
    return (i + 50000) * 100000 + (j + 50000);
  }

  private index(): Map<number, number[]> {
    if (this.buckets) return this.buckets;
    const m = new Map<number, number[]>();
    this.samples.forEach((s, i) => {
      const k = Track.key(Math.floor(s.x / Track.CELL), Math.floor(s.z / Track.CELL));
      (m.get(k) ?? m.set(k, []).get(k)!).push(i);
    });
    return (this.buckets = m);
  }

  private flat: SampleGrid | null = null;

  /**
   * The flat index of the samples (src/track/sampleGrid.ts): the same cells
   * and answers as the Map above, much sooner. One per track: whoever sweeps
   * an area (the landscape, the terrain mesh, the scenery) shares it.
   */
  get grid(): SampleGrid {
    return (this.flat ??= new SampleGrid(this));
  }

  /** call fn(sampleIndex) for samples in cells covering `radius` around (x, z) — no allocations */
  forEachNear(x: number, z: number, radius: number, fn: (i: number) => void): void {
    this.grid.forEachNear(x, z, radius, fn);
  }

  /** forEachNear on the Map index: what the flat grid falls back to on a track too spread out for it */
  forEachNearMap(x: number, z: number, radius: number, fn: (i: number) => void): void {
    const m = this.index();
    const C = Track.CELL;
    const r = Math.ceil(radius / C);
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    for (let i = cx - r; i <= cx + r; i++) {
      for (let j = cz - r; j <= cz + r; j++) {
        const b = m.get(Track.key(i, j));
        if (b) for (let k = 0; k < b.length; k++) fn(b[k]);
      }
    }
  }

  /**
   * Nearest centerline point anywhere (spatial index). `radiusHint`: expected
   * distance (e.g. the previous grid point's + grid step) → usually one pass.
   */
  closestFar(x: number, z: number, radiusHint = Track.CELL): TrackQuery {
    const grid = this.grid;
    const q = grid.closest(x, z, radiusHint);
    this.lastFarDistance = grid.lastDistance;
    return q;
  }

  /** closestFar on the Map index (see forEachNearMap); it leaves its distance in lastFarDistance too */
  closestFarMap(x: number, z: number, radiusHint = Track.CELL): TrackQuery {
    let radius = Math.max(Track.CELL, radiusHint);
    let best = -1, bestD = Infinity;
    const visit = (i: number) => {
      const s = this.samples[i];
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    };
    // cells cover at least `radius` around the point → done once best is within it
    for (;;) {
      this.forEachNearMap(x, z, radius, visit);
      if (best >= 0 && bestD <= radius * radius) break;
      if (radius > 20000) break;
      radius *= 2;
    }
    this.lastFarDistance = Math.sqrt(bestD);
    const smp = this.samples[best];
    const dx = x - smp.x, dz = z - smp.z;
    const s = (smp.s + dx * smp.tx + dz * smp.tz + this.length) % this.length;
    return { index: best, s, lateral: dx * smp.nx + dz * smp.nz };
  }

  get hasWalls(): boolean {
    return !!this.data.walls;
  }

  /** half road width at sample i (m) */
  halfWidth(i: number): number {
    const n = this.samples.length;
    return this.samples[((i % n) + n) % n].hw;
  }

  /** distance from centerline to the wall face at sample i (m) */
  wallOffset(i: number): number {
    return this.halfWidth(i) + 0.6;
  }

  /** outer edge of the paved area at sample i: barriers on street circuits, past the kerbs otherwise */
  pavedOffset(i: number): number {
    return this.hasWalls ? this.wallOffset(i) : this.halfWidth(i) + 1.5;
  }

  inTunnel(s: number): boolean {
    return (this.data.tunnels ?? []).some(([a, b]) => s >= a && s <= b);
  }

  /** heading (rad) of the track direction at sample i, in Car convention */
  headingAt(i: number): number {
    const s = this.samples[i];
    return Math.atan2(s.tx, s.tz);
  }

  indexAtS(s: number): number {
    const n = this.samples.length;
    return ((Math.round(s / (this.length / n)) % n) + n) % n;
  }

  /** squared distance of the sample found by the last nearestLocal() */
  private localD2 = Infinity;

  /** nearest sample within `window` samples of the hint; −1 without a hint */
  private nearestLocal(x: number, z: number, hint: number, window: number): number {
    const S = this.samples, n = S.length;
    let best = -1, bestD = Infinity;
    if (hint >= 0) {
      for (let k = hint - window; k <= hint + window; k++) {
        const i = ((k % n) + n) % n;
        const smp = S[i];
        const d = (smp.x - x) ** 2 + (smp.z - z) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
      // Nearest at an end of the window: the point moved more than the window
      // since the last call (put back on the track, a long frame). Keep going
      // that way while it gets closer, instead of answering with a stale sample.
      const first = (((hint - window) % n) + n) % n, last = (hint + window) % n;
      const dir = best === last ? 1 : best === first ? -1 : 0;
      for (let k = 0; dir !== 0 && k < n; k++) {
        const i = (best + dir + n) % n;
        const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2;
        if (d >= bestD) break;
        bestD = d; best = i;
      }
    }
    this.localD2 = bestD;
    return best;
  }

  /**
   * Index of the nearest sample. With a hint, searches locally (cheap, every
   * frame); looks everywhere if the result is far away.
   */
  private nearest(x: number, z: number, hint: number, window: number): number {
    const best = this.nearestLocal(x, z, hint, window);
    if (best < 0 || this.localD2 > 40 * 40) return this.nearestFar(x, z, best < 0 ? Track.CELL : Math.sqrt(this.localD2));
    return best;
  }

  /** nearest sample anywhere; `radius`: a distance known to contain one, or a guess */
  private nearestFar(x: number, z: number, radius: number): number {
    const S = this.samples;
    let best = -1, bestD = Infinity;
    const C = Track.CELL;
    if (!(radius <= 4 * C)) {
      // far from every road (or lost): going through all the samples costs
      // less than walking hundreds of empty cells of the index
      for (let k = 0; k < S.length; k++) {
        const s = S[k];
        const d = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (d < bestD) { bestD = d; best = k; }
      }
      return best < 0 ? 0 : best;
    }
    const m = this.index();
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    radius = Math.max(C, radius);
    for (;;) {
      if (radius > 4 * C) return this.nearestFar(x, z, radius);
      const r = Math.ceil(radius / C);
      for (let i = cx - r; i <= cx + r; i++) {
        for (let j = cz - r; j <= cz + r; j++) {
          const b = m.get(Track.key(i, j));
          if (!b) continue;
          for (let k = 0; k < b.length; k++) {
            const s = S[b[k]];
            const d = (s.x - x) ** 2 + (s.z - z) ** 2;
            if (d < bestD) { bestD = d; best = b[k]; }
          }
        }
      }
      // the cells cover at least `radius` around the point: done once the best is within it
      if (best >= 0 && bestD <= radius * radius) break;
      radius *= 2;
    }
    return best < 0 ? 0 : best;
  }

  // ---- wedge projection: result of the last project() call (no allocations) ----
  /** samples at the two ends of the wedge the point is in */
  private pA = 0;
  private pB = 0;
  /** position inside the wedge, 0 at pA .. 1 at pB */
  private pU = 0;
  /** signed distance from the centreline (m), positive = left */
  private pLat = 0;

  /**
   * Where (x, z) is relative to the centreline, given its nearest sample `i`.
   *
   * The point lies in the wedge between the normal lines of two consecutive
   * samples: the one where its projection on the tangent changes sign. Its
   * position inside the wedge is the zero of that projection (one secant
   * step). Everything read from the track (height, width, progress, normal)
   * is interpolated with it, so the answers are continuous along a bend:
   * projecting on the nearest sample alone makes them jump at every sample,
   * by (lateral offset x 2 m / radius).
   */
  private project(x: number, z: number, i: number): void {
    const S = this.samples, n = S.length;
    let a = S[i];
    let g0 = (x - a.x) * a.tx + (z - a.z) * a.tz;
    if (g0 < 0) {
      i = i === 0 ? n - 1 : i - 1;
      a = S[i];
      g0 = (x - a.x) * a.tx + (z - a.z) * a.tz;
    }
    const j = i + 1 === n ? 0 : i + 1;
    const b = S[j];
    const g1 = (x - b.x) * b.tx + (z - b.z) * b.tz;
    const u = Math.max(0, Math.min(1, g0 / (g0 - g1 || 1)));
    const cx = a.x + (b.x - a.x) * u, cz = a.z + (b.z - a.z) * u;
    let nx = a.nx + (b.nx - a.nx) * u, nz = a.nz + (b.nz - a.nz) * u;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    this.pA = i; this.pB = j; this.pU = u;
    this.pLat = (x - cx) * nx + (z - cz) * nz;
  }

  /** progress (m) of the last projected point */
  private projectedS(): number {
    const s = this.samples[this.pA].s + (this.length / this.samples.length) * this.pU;
    return s >= this.length ? s - this.length : s;
  }

  /**
   * Closest centerline point. With a hint, searches locally (cheap, every frame);
   * falls back to a search everywhere if the result is far away.
   * `index` is the nearest sample (the hint for the next call); `s` and
   * `lateral` are continuous along the road (see project()).
   */
  closest(x: number, z: number, hint = -1, window = 25): TrackQuery {
    const best = this.nearest(x, z, hint, window);
    this.project(x, z, best);
    return { index: best, s: this.projectedS(), lateral: this.pLat };
  }

  /** kerb width (m) outside the road edge in corners */
  get kerbWidth(): number {
    return this.hasWalls ? 0.8 : 1.2;
  }

  /** corners get kerbs (same rule as the drawing) */
  hasKerb(i: number): boolean {
    const n = this.samples.length;
    return Math.abs(this.samples[((i % n) + n) % n].k) > 1 / 90;
  }

  /**
   * What is under a wheel: height (with kerb ribs), grip and rolling resistance.
   * - asphalt: mu 1
   * - kerb (corners, from the road edge outwards): ribs 2.5 cm every 1.2 m, mu 0.9
   * - grass (open tracks, off the road): mu 0.6, extra rolling resistance
   * Street circuits: asphalt up to the barriers. A bridge: asphalt up to the parapets.
   * The surface is the one of the part of the lap the point is on (see heightAt).
   */
  terrainAt(x: number, z: number, hint: number[], level = NaN): Terrain {
    const y = this.heightAt(x, z, hint, level);
    // heightAt left the projection of this point behind
    const a = this.samples[this.pA], b = this.samples[this.pB];
    const lat = Math.abs(this.pLat);
    const hw = a.hw + (b.hw - a.hw) * this.pU;
    if (lat > hw && lat < hw + this.kerbWidth && this.hasKerb(hint[0])) {
      const along = a.s + (this.length / this.samples.length) * this.pU;
      const rib = 0.5 + 0.5 * Math.cos((along * 2 * Math.PI) / 1.2);
      const edge = Math.min(1, (lat - hw) / 0.15); // 15 cm ramp up from the asphalt
      return { y: y + edge * (0.01 + 0.025 * rib), mu: 0.9, roll: 0.01, kerb: 1 };
    }
    if (!this.hasWalls && lat > hw + 0.5 && !(lat <= this.bandHere() && this.deckHere() >= 1)) return { y, mu: 0.6, roll: 0.06, kerb: 0 };
    return { y, mu: 1, roll: 0, kerb: 0 };
  }

  // ---- ground away from the road ----
  private field: TerrainField | null = null;
  /** per sample, left then right: see clearance() (NaN = not computed yet) */
  private clear: Float32Array | null = null;
  /** the clearance is not looked for beyond this (m): the ground is all landscape well before */
  private static CLEAR_MAX = 64;

  /**
   * The landscape around the track: one height function for the physics and
   * for the terrain mesh (10 m grid, computed on demand).
   */
  get terrain(): TerrainField {
    return (this.field ??= new TerrainField(this));
  }

  /**
   * How far one can go sideways from sample i (side +1 left, -1 right) with
   * that sample still being the nearest part of the lap: the radius of the
   * largest disc touching the centreline at i that holds no other sample.
   * It is the bend radius on the inside of a bend, half the gap where another
   * part of the lap runs alongside. Capped at 64 m.
   */
  clearance(i: number, side: number): number {
    const S = this.samples, n = S.length;
    const c = (this.clear ??= new Float32Array(2 * n).fill(NaN));
    const slot = 2 * i + (side > 0 ? 0 : 1);
    if (c[slot] === c[slot]) return c[slot];
    const a = S[i];
    const nx = side > 0 ? a.nx : -a.nx, nz = side > 0 ? a.nz : -a.nz;
    let best = Track.CLEAR_MAX;
    // a disc of radius r touching at `a` can only hold samples within 2 r
    this.forEachNear(a.x, a.z, 2 * Track.CLEAR_MAX, (k) => {
      const dx = S[k].x - a.x, dz = S[k].z - a.z;
      const across = dx * nx + dz * nz;
      if (across <= 1e-3) return;
      const r = (dx * dx + dz * dz) / (2 * across);
      if (r < best) best = r;
    });
    return (c[slot] = best);
  }

  /**
   * Ground height at (x, z).
   * - On the paved band it is the road, interpolated along the track.
   * - On a street circuit the road height simply extends sideways (the walls
   *   keep the cars in).
   * - On an open circuit, beyond the paved band the road height blends into
   *   the landscape (`terrain`, the surface the renderer draws) over the 4 m
   *   of the shoulder, where the landscape still sits just under the road;
   *   further out the car is on the drawn ground. The blend is shorter where
   *   another part of the lap (or the centre of a tight bend) is closer: the
   *   ground is pure landscape by the time the nearest part changes, so
   *   switching part never moves it.
   * `hint` is a 1-element array updated in place (cheap repeated queries): it
   * follows the part of the lap the point is on. On the paved band that is
   * the part it was on (so a road passing under another one keeps its own
   * level); off it, the nearest one.
   * `level`: the height the thing asking is at (a car: the ground under it a
   * moment ago), when it knows. A bridge then has two sides: well under the
   * asphalt of a deck the ground is the one below it (the cutting and its
   * road), wherever the hint was. Beside a deck there is no shoulder in any
   * case: the ground there is the landscape, as drawn.
   */
  heightAt(x: number, z: number, hint: number[], level = NaN): number {
    if (this.hasWalls) {
      const w = this.nearest(x, z, hint[0], 4);
      this.project(x, z, w);
      hint[0] = w;
      const a = this.samples[this.pA], b = this.samples[this.pB];
      return a.y + (b.y - a.y) * this.pU;
    }
    let i = this.nearestLocal(x, z, hint[0], 4);
    const lookedFar = i < 0 || this.localD2 > 40 * 40;
    if (lookedFar) {
      // (a first query, without a hint, goes on to find its sample: on the road it never needs the landscape)
      if (i >= 0 && this.terrain.farFromRoad(x, z, Track.CLEAR_MAX)) {
        // nowhere near any part of the lap: landscape, no search (the hint stays where it was)
        this.pA = this.pB = i;
        this.pU = 0;
        this.pLat = Infinity;
        return this.terrain.heightAt(x, z);
      }
      i = this.nearestFar(x, z, i < 0 ? Track.CELL : Math.sqrt(this.localD2));
    }
    if (level === level) i = this.belowDeck(x, z, i, level);
    this.project(x, z, i);
    let lat = Math.abs(this.pLat);
    let band = this.bandHere();
    let reach = lat > band ? this.reachHere() : 0;
    // a road of another part right here that the wheel is not on (see below): its height, and how far onto it
    let deck = NaN, climb = 0;
    if (lat > band && lat > reach && !lookedFar) {
      // past the point where another part of the lap may be nearer: look everywhere
      const far = this.nearestFar(x, z, lat);
      if (far !== i) {
        this.project(x, z, far);
        const farLat = Math.abs(this.pLat), farBand = this.bandHere();
        if (farLat <= farBand) {
          // Straight onto the paved band of another part, without coming up
          // its verge: that road is a deck overhead (a bridge) or runs right
          // alongside. Well above the landscape it is out of reach: the
          // ground is what lies below it. Where it comes down to the
          // landscape (the end of the bridge) the wheel climbs onto it over
          // the first half metre of the band.
          const fa = this.samples[this.pA], fb = this.samples[this.pB];
          const land = this.terrain.heightAt(x, z);
          const gap = fa.y + (fb.y - fa.y) * this.pU - land;
          const depth = farBand - farLat;
          if (gap > 0.3 || depth < 0.5) {
            const g = Math.max(0, Math.min(1, (gap - 0.3) / 0.7));
            const onto = (1 - g * g * (3 - 2 * g)) * Math.min(1, depth / 0.5);
            // the wheel stays with the part it came from (and its surface)
            this.project(x, z, i);
            deck = land + gap;
            climb = onto;
          }
        }
        if (deck !== deck) {
          i = far;
          lat = farLat;
          band = farBand;
          reach = lat > band ? this.reachHere() : 0;
        }
      }
    }
    hint[0] = i;
    const a = this.samples[this.pA], b = this.samples[this.pB];
    const road = a.y + (b.y - a.y) * this.pU;
    if (lat <= band) return road;
    // over the shoulder, where the landscape still follows the road; in any
    // case done a little before `reach`, where the search above starts
    const end = Math.max(band + 0.5, Math.min(band + TerrainField.SHOULDER, reach - 0.25));
    const t = Math.min(1, (lat - band) / (end - band));
    let w = t * t * (3 - 2 * t);
    // beside a deck there is air, not a shoulder
    const air = this.deckHere();
    if (air > 0) w += (1 - w) * air;
    const y = road + (this.terrain.heightAt(x, z) - road) * w;
    return climb > 0 ? y + (deck - y) * climb : y;
  }

  /** paved half-width at the last projected point */
  private bandHere(): number {
    const a = this.pavedOffset(this.pA), b = this.pavedOffset(this.pB);
    return a + (b - a) * this.pU;
  }

  /** how far sideways the road height still counts at the last projected point (see heightAt) */
  private reachHere(): number {
    const side = this.pLat >= 0 ? 1 : -1;
    const a = this.clearance(this.pA, side), b = this.clearance(this.pB, side);
    return Math.min(this.bandHere() + TerrainField.BLEND, a + (b - a) * this.pU - 0.25);
  }

  /**
   * Per sample, for the tracks that have bridges (null otherwise): how much
   * of a deck the road is there (1 where it has air under it, easing to 0 over
   * the few metres where its ends go into the bank), and which bridge (-1: none).
   */
  private decks: { air: Float32Array; of: Int16Array } | null | undefined;

  private deckMap(): { air: Float32Array; of: Int16Array } | null {
    if (this.decks !== undefined) return this.decks;
    const n = this.samples.length;
    if (!this.bridges.length) return (this.decks = null);
    const air = new Float32Array(n), of = new Int16Array(n).fill(-1);
    const EASE = 3;
    this.bridges.forEach((b, which) => {
      const first = INTO_BANK, last = b.span.count - 1 - INTO_BANK;
      for (let k = first - EASE; k <= last + EASE; k++) {
        const i = (((b.span.first + k) % n) + n) % n;
        const out = k < first ? first - k : k > last ? k - last : 0;
        air[i] = Math.max(air[i], 1 - out / EASE);
        if (out === 0) of[i] = which;
      }
    });
    return (this.decks = { air, of });
  }

  /** true when the road at sample i is the deck of a bridge: paved from parapet to parapet, air beside it */
  isDeck(i: number): boolean {
    const d = this.deckMap();
    return d !== null && d.of[i] >= 0;
  }

  /** how much of a deck the road is at the last projected point (0..1) */
  private deckHere(): number {
    const d = this.deckMap();
    if (!d) return 0;
    return d.air[this.pA] + (d.air[this.pB] - d.air[this.pA]) * this.pU;
  }

  /**
   * The part of the lap a point at height `level` is on, when the one found
   * (sample i) is a deck and the point is well under it: the road that deck
   * passes over.
   */
  private belowDeck(x: number, z: number, i: number, level: number): number {
    const d = this.deckMap();
    if (!d || d.of[i] < 0) return i;
    const S = this.samples, n = S.length;
    // under a deck a car is at least the deck and its own height below the asphalt; on it, at the asphalt
    if (level > S[i].y - CAR_HEIGHT) return i;
    const lower = this.bridges[d.of[i]].span.over.lower;
    let best = i, bestD = Infinity;
    for (let k = lower - 60; k <= lower + 60; k++) {
      const j = ((k % n) + n) % n;
      const dd = (S[j].x - x) ** 2 + (S[j].z - z) ** 2;
      if (dd < bestD) { bestD = dd; best = j; }
    }
    return best;
  }

  private cross: TrackCrossing[] | null = null;

  /**
   * Places where the lap passes over itself (a bridge): two parts of the lap
   * at the same spot on the map, 3 m or more apart in height.
   */
  get crossings(): TrackCrossing[] {
    if (this.cross) return this.cross;
    const S = this.samples, n = S.length;
    const out: TrackCrossing[] = [];
    const apart = Math.ceil(60 / SPACING); // closer than this along the lap is the same road
    for (let i = 0; i < n; i++) {
      const a = S[i];
      let best = -1, bestD = (SPACING * 0.75) ** 2;
      this.forEachNear(a.x, a.z, SPACING, (k) => {
        if (k <= i) return;
        const gap = Math.min(k - i, n - (k - i));
        if (gap < apart || Math.abs(S[k].y - a.y) < 3) return;
        const d = (S[k].x - a.x) ** 2 + (S[k].z - a.z) ** 2;
        if (d < bestD) { bestD = d; best = k; }
      });
      if (best < 0) continue;
      // one entry per crossing: skip samples next to one already found
      if (out.some((c) => (c.x - a.x) ** 2 + (c.z - a.z) ** 2 < 30 * 30)) continue;
      const low = a.y < S[best].y;
      out.push({ x: a.x, z: a.z, lower: low ? i : best, upper: low ? best : i });
    }
    return (this.cross = out);
  }

  private spans: Bridge[] | null = null;

  /**
   * The bridges: the crossings where the upper road has air under it, with
   * their parapets and piers (see bridges.ts). None on a street circuit: its
   * barriers already line both roads.
   */
  get bridges(): Bridge[] {
    return (this.spans ??= this.hasWalls ? [] : buildBridges(this));
  }
}

/**
 * First hand-made circuit (~1.8 km, flat), start/finish at the first point.
 * Not offered in the game any more: kept as a simple fixture for the physics
 * tests and the precomputed car data.
 */
export const TRACK_ANELLO: TrackData = {
  name: 'Anello',
  width: 12,
  scenery: 'anello',
  points: [
    { x: 0, z: 0 }, { x: 0, z: 300 }, { x: 30, z: 380 }, { x: 110, z: 400 },
    { x: 180, z: 350 }, { x: 200, z: 260 }, { x: 260, z: 220 }, { x: 350, z: 240 },
    { x: 420, z: 300 }, { x: 500, z: 280 }, { x: 520, z: 180 }, { x: 460, z: 100 },
    { x: 380, z: 80 }, { x: 300, z: 40 }, { x: 260, z: -60 }, { x: 180, z: -120 },
    { x: 80, z: -110 }, { x: 20, z: -60 },
  ],
};
