import type { Track } from '../track/track';
import { runNow, type Steps } from '../util/steps';

/**
 * The ground has a hole where the road is.
 *
 * The landscape is a 10 m grid of heights and the road is 2 m samples: a grid
 * triangle that spans the road is a straight plane between vertices that sit
 * on either side of it (or next to another, higher stretch of the lap), and
 * that plane can pass above the asphalt even with every vertex below it.
 * Keeping the ground under the road low enough everywhere is not possible on
 * a grid (hairpins, two stretches side by side at different heights), and two
 * surfaces a few centimetres apart flicker from far away.
 *
 * So the grid triangles the road passes over are cut along its outline: what
 * is left of each one is triangulated again, with the new vertices exactly on
 * the edge of the asphalt and at its height. Nothing of the ground is left
 * above or below the road, and the ground meets it without a gap.
 */

/** the tunnel walls stand this far outside the barrier line (m): the tunnel floor reaches them */
export const TUNNEL_WALL_GAP = 0.5;
/** height of the tunnel floor relative to the asphalt (m) */
export const TUNNEL_FLOOR = -0.03;

/**
 * Convex outlines (on the map) of what covers the ground, with the height of
 * each corner: up to 4 corners each, counter-clockwise (x towards z).
 * A height that is not a number: the ground keeps its own height there.
 */
export interface Outlines {
  count: number;
  /** corners of outline k: n[k] of them, at slots 4k .. 4k + 3 */
  n: Uint8Array;
  x: Float64Array;
  z: Float64Array;
  y: Float64Array;
}

export interface CorridorOptions {
  /** the road between sample i and i + 1 has air under it (a bridge): the ground below stays whole */
  open?: (i: number) => boolean;
  /** the road between sample i and i + 1 is on a tunnel floor, wider than the road */
  tunnel?: (i: number) => boolean;
}

const ascending = (p: number, q: number): number => p - q;
const cross = (ux: number, uz: number, vx: number, vz: number): number => ux * vz - uz * vx;

/**
 * The outline of the asphalt, piece by piece as the road surface is drawn:
 * one quad per sample, out to the paved edge (two triangles where the inside
 * of a bend tighter than the road is wide folds the quad over).
 */
export function roadOutlines(track: Track, opt: CorridorOptions = {}): Outlines {
  const S = track.samples, n = S.length;
  const out: Outlines = { count: 0, n: new Uint8Array(2 * n), x: new Float64Array(8 * n), z: new Float64Array(8 * n), y: new Float64Array(8 * n) };
  const px = [0, 0, 0, 0], pz = [0, 0, 0, 0], py = [0, 0, 0, 0];
  const add = (ids: number[]): void => {
    const m = ids.length;
    let area = 0;
    for (let k = 0; k < m; k++) {
      const a = ids[k], b = ids[(k + 1) % m];
      area += cross(px[a], pz[a], px[b], pz[b]);
    }
    if (Math.abs(area) < 1e-9) return;
    const o = out.count * 4;
    for (let k = 0; k < m; k++) {
      const id = ids[area > 0 ? k : m - 1 - k];
      out.x[o + k] = px[id]; out.z[o + k] = pz[id]; out.y[o + k] = py[id];
    }
    out.n[out.count++] = m;
  };
  const open = (i: number): boolean => opt.open?.(((i % n) + n) % n) ?? false;
  for (let i = 0; i < n; i++) {
    if (open(i)) continue;
    const j = (i + 1) % n;
    const tunnel = opt.tunnel?.(i) ?? false;
    const corner = (slot: number, k: number, side: number, free: boolean): void => {
      const s = S[k];
      const lat = side * (tunnel ? track.wallOffset(k) + TUNNEL_WALL_GAP : track.pavedOffset(k));
      px[slot] = s.x + s.nx * lat; pz[slot] = s.z + s.nz * lat;
      py[slot] = free ? NaN : s.y + (tunnel ? TUNNEL_FLOOR : 0);
    };
    // where the bridge begins the ground is already well under the road:
    // it keeps its own height there instead of climbing to the asphalt
    const freeA = open(i - 1), freeB = open(i + 1);
    // the corners in the order of the road surface: aL, aR, bR, bL
    corner(0, i, 1, freeA); corner(1, i, -1, freeA); corner(2, j, -1, freeB); corner(3, j, 1, freeB);
    let pos = 0, neg = 0;
    for (let k = 0; k < 4; k++) {
      const a = k, b = (k + 1) % 4, c = (k + 2) % 4;
      const t = cross(px[b] - px[a], pz[b] - pz[a], px[c] - px[b], pz[c] - pz[b]);
      if (t > 1e-12) pos++; else if (t < -1e-12) neg++;
    }
    if (pos && neg) { add([0, 1, 2]); add([0, 2, 3]); } else add([0, 1, 2, 3]);
  }
  return out;
}

export interface GroundCut {
  /** triangles of the cut ground: indices of grid points (j * nx + i) and, from nx * nz on, of the new vertices */
  index: number[];
  /** the new vertices: x, y, z each */
  extra: number[];
  /** for each new vertex, the three grid points of the triangle it lies in and its weights on them */
  corners: number[];
  weights: number[];
  /**
   * Where the triangles of each grid square are in `index`: those of square
   * (i, j) from cells[j * (nx - 1) + i] to cells[j * (nx - 1) + i + 1]
   */
  cells: Int32Array;
  /** 1 for the squares the road passes over (their triangles are not the two of the grid) */
  touched: Uint8Array;
  /** grid triangles that could not be cut (left out: the ground has a hole there) */
  failed: number;
}

/** two points closer than this are one vertex (m) */
const SNAP = 1e-6;
/** how far off an edge its two sides are looked at (m) */
const SIDE = 1e-5;

/**
 * Cuts the outlines out of a grid of heights (points x0 + i * cell,
 * z0 + j * cell, height H[j * nx + i]; each square split along the diagonal
 * from (i + 1, j) to (i, j + 1)).
 */
export function cutGround(x0: number, z0: number, nx: number, nz: number, cell: number, H: ArrayLike<number>, shapes: Outlines): GroundCut {
  return runNow(cutGroundSteps(x0, z0, nx, nz, cell, H, shapes));
}

/** cutGround, a row of squares at a time (src/util/steps.ts) */
export function* cutGroundSteps(x0: number, z0: number, nx: number, nz: number, cell: number, H: ArrayLike<number>, shapes: Outlines): Steps<GroundCut> {
  const cols = nx - 1, rows = nz - 1;
  const cut: GroundCut = { index: [], extra: [], corners: [], weights: [], cells: new Int32Array(cols * rows + 1), touched: new Uint8Array(cols * rows), failed: 0 };

  // ---- which outlines are over each square ----
  const lo = new Float64Array(shapes.count * 2), hi = new Float64Array(shapes.count * 2);
  const start = new Int32Array(cols * rows + 1);
  const span = (s: number, each: (c: number) => void): void => {
    const o = s * 4, m = shapes.n[s];
    let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
    for (let k = 0; k < m; k++) {
      ax = Math.min(ax, shapes.x[o + k]); bx = Math.max(bx, shapes.x[o + k]);
      az = Math.min(az, shapes.z[o + k]); bz = Math.max(bz, shapes.z[o + k]);
    }
    lo[s * 2] = ax; lo[s * 2 + 1] = az; hi[s * 2] = bx; hi[s * 2 + 1] = bz;
    const i0 = Math.max(0, Math.floor((ax - x0) / cell - 1e-6)), i1 = Math.min(cols - 1, Math.floor((bx - x0) / cell + 1e-6));
    const j0 = Math.max(0, Math.floor((az - z0) / cell - 1e-6)), j1 = Math.min(rows - 1, Math.floor((bz - z0) / cell + 1e-6));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) each(j * cols + i);
  };
  for (let s = 0; s < shapes.count; s++) span(s, (c) => { start[c + 1]++; });
  for (let c = 0; c < cols * rows; c++) start[c + 1] += start[c];
  const items = new Int32Array(start[cols * rows]);
  const fill = start.slice(0, cols * rows);
  for (let s = 0; s < shapes.count; s++) span(s, (c) => { items[fill[c]++] = s; });

  const clipper = new TriangleClipper(shapes, cut);
  const base = nx * nz;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const c = j * cols + i;
      const a = j * nx + i, b = a + 1, cc = a + nx, d = cc + 1;
      cut.cells[c] = cut.index.length;
      if (start[c] === start[c + 1]) { cut.index.push(a, cc, b, b, cc, d); continue; }
      cut.touched[c] = 1;
      const xa = x0 + i * cell, za = z0 + j * cell, xb = xa + cell, zb = za + cell;
      clipper.cut(items, start[c], start[c + 1], a, b, cc, xa, za, xb, za, xa, zb, H, base);
      clipper.cut(items, start[c], start[c + 1], b, d, cc, xb, za, xb, zb, xa, zb, H, base);
    }
    yield;
  }
  cut.cells[cols * rows] = cut.index.length;
  return cut;
}

/** One grid triangle minus the outlines over it, triangulated again. */
class TriangleClipper {
  // the outlines that really touch the triangle
  private near: number[] = [];
  // edges of the triangle and of those outlines: ends, and for an outline's edge the heights of its ends
  private ex0: number[] = []; private ez0: number[] = []; private ex1: number[] = []; private ez1: number[] = [];
  private ey0: number[] = []; private ey1: number[] = [];
  private eOwn: number[] = [];
  // vertices of what is left of the triangle (0, 1, 2: its corners)
  private vx: number[] = []; private vz: number[] = [];
  // boundary of what is left: from vertex, to vertex (what is left lies on the left)
  private from: number[] = []; private to: number[] = [];
  private tx = [0, 0, 0]; private tz = [0, 0, 0];
  private ts: number[] = []; private eLen: number[] = [];

  constructor(private readonly shapes: Outlines, private readonly out: GroundCut) {}

  /**
   * Triangle (a, b, c) of the grid, counter-clockwise, with the coordinates of
   * its corners; `items[from .. to)`: the outlines over its square.
   */
  cut(items: Int32Array, from: number, to: number, a: number, b: number, c: number,
    ax: number, az: number, bx: number, bz: number, cx: number, cz: number, H: ArrayLike<number>, base: number): void {
    const sh = this.shapes, tx = this.tx, tz = this.tz;
    tx[0] = ax; tz[0] = az; tx[1] = bx; tz[1] = bz; tx[2] = cx; tz[2] = cz;
    const near = this.near;
    near.length = 0;
    for (let m = from; m < to; m++) if (this.touches(items[m])) near.push(items[m]);
    // the grid winds the other way round (a, c, b)
    if (!near.length) { this.out.index.push(a, c, b); return; }

    // ---- the edges ----
    const { ex0, ez0, ex1, ez1, ey0, ey1, eOwn } = this;
    ex0.length = ez0.length = ex1.length = ez1.length = ey0.length = ey1.length = eOwn.length = 0;
    for (let k = 0; k < 3; k++) {
      const k1 = (k + 1) % 3;
      ex0.push(tx[k]); ez0.push(tz[k]); ex1.push(tx[k1]); ez1.push(tz[k1]); ey0.push(0); ey1.push(0); eOwn.push(-1);
    }
    for (const s of near) {
      const o = s * 4, m = sh.n[s];
      for (let k = 0; k < m; k++) {
        const k1 = (k + 1) % m;
        ex0.push(sh.x[o + k]); ez0.push(sh.z[o + k]); ex1.push(sh.x[o + k1]); ez1.push(sh.z[o + k1]);
        ey0.push(sh.y[o + k]); ey1.push(sh.y[o + k1]); eOwn.push(s);
      }
    }

    // ---- the pieces of those edges that have ground on one side only ----
    const vx = this.vx, vz = this.vz;
    vx.length = vz.length = 0;
    for (let k = 0; k < 3; k++) { vx.push(tx[k]); vz.push(tz[k]); }
    this.from.length = this.to.length = 0;
    const E = ex0.length;
    const ts = this.ts, eLen = this.eLen;
    eLen.length = 0;
    for (let e = 0; e < E; e++) eLen.push(Math.sqrt((ex1[e] - ex0[e]) ** 2 + (ez1[e] - ez0[e]) ** 2));
    for (let e = 0; e < E; e++) {
      const dx = ex1[e] - ex0[e], dz = ez1[e] - ez0[e];
      const len = eLen[e];
      if (len < SNAP) continue;
      ts.length = 0;
      ts.push(0, 1);
      for (let f = 0; f < E; f++) {
        // (the edges of one outline only meet at its corners)
        if (f === e || (eOwn[f] === eOwn[e] && e >= 3)) continue;
        const fx = ex1[f] - ex0[f], fz = ez1[f] - ez0[f];
        const flen = eLen[f];
        if (flen < SNAP) continue;
        const wx = ex0[f] - ex0[e], wz = ez0[f] - ez0[e];
        const den = cross(dx, dz, fx, fz);
        if (Math.abs(den) > 1e-12 * len * flen) {
          const u = cross(wx, wz, dx, dz) / den;
          if (u < -SNAP / flen || u > 1 + SNAP / flen) continue;
          const t = cross(wx, wz, fx, fz) / den;
          if (t > 0 && t < 1) ts.push(t);
        } else if (Math.abs(cross(wx, wz, dx, dz)) < SNAP * len) {
          // along the same line: the other edge's ends split this one
          const t0 = (wx * dx + wz * dz) / (len * len);
          const t1 = ((ex1[f] - ex0[e]) * dx + (ez1[f] - ez0[e]) * dz) / (len * len);
          if (t0 > 0 && t0 < 1) ts.push(t0);
          if (t1 > 0 && t1 < 1) ts.push(t1);
        }
      }
      if (ts.length > 2) ts.sort(ascending);
      const lx = (-dz / len) * SIDE, lz = (dx / len) * SIDE;
      for (let k = 0; k + 1 < ts.length; k++) {
        const t0 = ts[k], t1 = ts[k + 1];
        if ((t1 - t0) * len < SNAP) continue;
        const tm = (t0 + t1) / 2;
        const mx = ex0[e] + dx * tm, mz = ez0[e] + dz * tm;
        const left = this.ground(mx + lx, mz + lz), right = this.ground(mx - lx, mz - lz);
        if (left === right) continue;
        const p = this.vertex(ex0[e] + dx * t0, ez0[e] + dz * t0), q = this.vertex(ex0[e] + dx * t1, ez0[e] + dz * t1);
        if (p === q) continue;
        this.boundary(left ? p : q, left ? q : p);
      }
    }
    if (!this.from.length) return; // the road covers the whole triangle

    // ---- loops, then triangles ----
    const loops = this.loops();
    if (!loops) { this.out.failed++; return; }
    const outer: number[][] = [], holes: number[][] = [];
    for (const loop of loops) {
      const area = this.area(loop);
      if (area > 1e-9) outer.push(loop); else if (area < -1e-9) holes.push(loop);
    }
    for (const hole of holes) if (!this.bridge(hole, outer)) { this.out.failed++; return; }

    // heights and indices of the vertices in use
    const ids = new Array<number>(vx.length).fill(-1);
    ids[0] = a; ids[1] = b; ids[2] = c;
    const det = cross(bx - ax, bz - az, cx - ax, cz - az);
    const id = (v: number): number => {
      if (ids[v] >= 0) return ids[v];
      const x = vx[v], z = vz[v];
      const wb = cross(x - ax, z - az, cx - ax, cz - az) / det, wc = cross(bx - ax, bz - az, x - ax, z - az) / det;
      const o = this.out;
      ids[v] = base + o.extra.length / 3;
      o.extra.push(x, this.height(x, z, H[a] * (1 - wb - wc) + H[b] * wb + H[c] * wc), z);
      o.corners.push(a, b, c);
      o.weights.push(1 - wb - wc, wb, wc);
      return ids[v];
    };
    for (const loop of outer) this.triangulate(loop, id);
  }

  /** the outline overlaps the triangle (separating axis test; touching counts) */
  private touches(s: number): boolean {
    const sh = this.shapes, o = s * 4, m = sh.n[s], tx = this.tx, tz = this.tz;
    for (let k = 0; k < 3; k++) {
      const k1 = (k + 1) % 3;
      const dx = tx[k1] - tx[k], dz = tz[k1] - tz[k];
      let all = true;
      for (let v = 0; v < m && all; v++) if (cross(dx, dz, sh.x[o + v] - tx[k], sh.z[o + v] - tz[k]) > -SNAP) all = false;
      if (all) return false;
    }
    for (let k = 0; k < m; k++) {
      const k1 = (k + 1) % m;
      const dx = sh.x[o + k1] - sh.x[o + k], dz = sh.z[o + k1] - sh.z[o + k];
      let all = true;
      for (let v = 0; v < 3 && all; v++) if (cross(dx, dz, tx[v] - sh.x[o + k], tz[v] - sh.z[o + k]) > -SNAP) all = false;
      if (all) return false;
    }
    return true;
  }

  /** (x, z) is ground: in the triangle and under no outline */
  private ground(x: number, z: number): boolean {
    const tx = this.tx, tz = this.tz;
    for (let k = 0; k < 3; k++) {
      const k1 = (k + 1) % 3;
      if (cross(tx[k1] - tx[k], tz[k1] - tz[k], x - tx[k], z - tz[k]) < 0) return false;
    }
    const sh = this.shapes;
    for (const s of this.near) {
      const o = s * 4, m = sh.n[s];
      let inside = true;
      for (let k = 0; k < m && inside; k++) {
        const k1 = (k + 1) % m;
        if (cross(sh.x[o + k1] - sh.x[o + k], sh.z[o + k1] - sh.z[o + k], x - sh.x[o + k], z - sh.z[o + k]) < 0) inside = false;
      }
      if (inside) return false;
    }
    return true;
  }

  private vertex(x: number, z: number): number {
    const vx = this.vx, vz = this.vz;
    for (let k = 0; k < vx.length; k++) if (Math.abs(vx[k] - x) < SNAP && Math.abs(vz[k] - z) < SNAP) return k;
    vx.push(x); vz.push(z);
    return vx.length - 1;
  }

  private boundary(p: number, q: number): void {
    const from = this.from, to = this.to;
    for (let k = 0; k < from.length; k++) if (from[k] === p && to[k] === q) return;
    from.push(p); to.push(q);
  }

  /**
   * Height of a new vertex: it lies on the edge of an outline, at the height
   * that edge has there (the highest one where two outlines meet); `fallback`
   * if it is on none.
   */
  private height(x: number, z: number, fallback: number): number {
    const { ex0, ez0, ex1, ez1, ey0, ey1 } = this;
    let best = -Infinity;
    for (let e = 3; e < ex0.length; e++) {
      const dx = ex1[e] - ex0[e], dz = ez1[e] - ez0[e];
      const len2 = dx * dx + dz * dz;
      if (len2 < SNAP * SNAP) continue;
      const t = Math.max(0, Math.min(1, ((x - ex0[e]) * dx + (z - ez0[e]) * dz) / len2));
      const px = ex0[e] + dx * t - x, pz = ez0[e] + dz * t - z;
      if (px * px + pz * pz > 100 * SNAP * SNAP) continue;
      const y = t <= 0 ? ey0[e] : t >= 1 ? ey1[e] : ey0[e] + (ey1[e] - ey0[e]) * t;
      if (y > best) best = y; // (not a number: a corner that leaves the ground as it is)
    }
    return best === -Infinity ? fallback : best;
  }

  /** the boundary pieces joined into closed loops; null if they do not close */
  private loops(): number[][] | null {
    const from = this.from, to = this.to, vx = this.vx, vz = this.vz;
    const used = new Uint8Array(from.length);
    const loops: number[][] = [];
    for (let first = 0; first < from.length; first++) {
      if (used[first]) continue;
      const loop: number[] = [];
      let e = first;
      for (let guard = 0; guard <= from.length; guard++) {
        used[e] = 1;
        loop.push(from[e]);
        const u = from[e], v = to[e];
        if (v === from[first]) { e = -1; break; }
        // onwards from v: where several pieces leave (two parts of the ground
        // touching at a point), the first one clockwise from the way back
        let next = -1, several = false;
        for (let k = 0; k < from.length; k++) {
          if (used[k] || from[k] !== v) continue;
          if (next >= 0) { several = true; break; }
          next = k;
        }
        if (several) {
          const back = Math.atan2(vz[u] - vz[v], vx[u] - vx[v]);
          let bestTurn = Infinity;
          for (let k = 0; k < from.length; k++) {
            if (used[k] || from[k] !== v) continue;
            let turn = back - Math.atan2(vz[to[k]] - vz[v], vx[to[k]] - vx[v]);
            while (turn <= 1e-9) turn += 2 * Math.PI;
            if (turn < bestTurn) { bestTurn = turn; next = k; }
          }
        }
        if (next < 0) return null;
        e = next;
      }
      if (e !== -1) return null;
      if (loop.length >= 3) loops.push(loop);
    }
    return loops;
  }

  private area(loop: number[]): number {
    const vx = this.vx, vz = this.vz;
    let area = 0;
    for (let k = 0; k < loop.length; k++) {
      const p = loop[k], q = loop[(k + 1) % loop.length];
      area += cross(vx[p], vz[p], vx[q], vz[q]);
    }
    return area / 2;
  }

  /** joins a hole to the loop around it with a cut there and back, so that one loop is left */
  private bridge(hole: number[], outer: number[][]): boolean {
    const vx = this.vx, vz = this.vz, from = this.from, to = this.to;
    for (const loop of outer) {
      for (let hi = 0; hi < hole.length; hi++) {
        for (let oi = 0; oi < loop.length; oi++) {
          const p = hole[hi], q = loop[oi];
          let free = true;
          for (let k = 0; k < from.length && free; k++) {
            const r = from[k], s = to[k];
            if (r === p || r === q || s === p || s === q) continue;
            const d1 = cross(vx[q] - vx[p], vz[q] - vz[p], vx[r] - vx[p], vz[r] - vz[p]);
            const d2 = cross(vx[q] - vx[p], vz[q] - vz[p], vx[s] - vx[p], vz[s] - vz[p]);
            const d3 = cross(vx[s] - vx[r], vz[s] - vz[r], vx[p] - vx[r], vz[p] - vz[r]);
            const d4 = cross(vx[s] - vx[r], vz[s] - vz[r], vx[q] - vx[r], vz[q] - vz[r]);
            if (d1 * d2 <= 0 && d3 * d4 <= 0) free = false;
          }
          if (!free) continue;
          loop.splice(oi + 1, 0, ...hole.slice(hi), ...hole.slice(0, hi), p, q);
          return true;
        }
      }
    }
    return false;
  }

  /** ear clipping; a vertex on the side of an ear is kept as a corner of a triangle, never skipped */
  private triangulate(loop: number[], id: (v: number) => number): void {
    const vx = this.vx, vz = this.vz, index = this.out.index;
    const p = loop.slice();
    while (p.length > 3) {
      let ear = -1, flattest = -1, flat = Infinity;
      for (let k = 0; k < p.length && ear < 0; k++) {
        const a = p[(k + p.length - 1) % p.length], b = p[k], c = p[(k + 1) % p.length];
        const turn = cross(vx[b] - vx[a], vz[b] - vz[a], vx[c] - vx[b], vz[c] - vz[b]);
        if (Math.abs(turn) < flat) { flat = Math.abs(turn); flattest = k; }
        if (turn <= 1e-10) continue;
        let empty = true;
        for (let m = 0; m < p.length && empty; m++) {
          const v = p[m];
          if (v === a || v === b || v === c) continue;
          const e = -1e-9;
          if (cross(vx[b] - vx[a], vz[b] - vz[a], vx[v] - vx[a], vz[v] - vz[a]) >= e
            && cross(vx[c] - vx[b], vz[c] - vz[b], vx[v] - vx[b], vz[v] - vz[b]) >= e
            && cross(vx[a] - vx[c], vz[a] - vz[c], vx[v] - vx[c], vz[v] - vz[c]) >= e) empty = false;
        }
        if (empty) ear = k;
      }
      if (ear < 0) {
        // no ear (numbers too close to call): drop the vertex that turns least
        p.splice(flattest, 1);
        continue;
      }
      const a = p[(ear + p.length - 1) % p.length], b = p[ear], c = p[(ear + 1) % p.length];
      index.push(id(a), id(c), id(b));
      p.splice(ear, 1);
    }
    if (p.length === 3 && Math.abs(cross(vx[p[1]] - vx[p[0]], vz[p[1]] - vz[p[0]], vx[p[2]] - vx[p[1]], vz[p[2]] - vz[p[1]])) > 1e-10) {
      index.push(id(p[0]), id(p[2]), id(p[1]));
    }
  }
}
