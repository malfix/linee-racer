import type { V3 } from './views';

/** an indexed triangle mesh (metres) */
export interface Mesh { v: V3[]; t: [number, number, number][] }

/**
 * The surface where `f` crosses zero (positive inside), as a mesh: one vertex
 * per cell the surface goes through, placed by the crossings on its edges
 * (surface nets). The grid starts at x = 0 and the mesh is open there: the
 * other half of the car is its mirror image.
 */
export function surfaceOf(f: (x: number, y: number, z: number) => number, lo: V3, hi: V3, step: number): Mesh {
  const n = lo.map((v, k) => Math.ceil((hi[k] - v) / step) + 2);
  const [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number): number => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    F[at(i, j, k)] = Math.max(-3 * step, Math.min(3 * step, f(lo[0] + i * step, lo[1] + (j - 0.5) * step, lo[2] + (k - 0.5) * step)));
  }
  const cell = new Int32Array(F.length).fill(-1);
  const v: V3[] = [], t: Mesh['t'] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0, onCentre = false;
    for (const [axis, da, db] of [[0, 1, 2], [1, 0, 2], [2, 0, 1]] as const) {
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const p = [i, j, k];
        p[da] += a; p[db] += b;
        const f0 = F[at(p[0], p[1], p[2])];
        const q = [...p];
        q[axis]++;
        const f1 = F[at(q[0], q[1], q[2])];
        if (f0 > 0 === f1 > 0) continue;
        p[axis] += f0 / (f0 - f1);
        if (i === 0 && p[0] < 1e-6) onCentre = true;
        sx += p[0]; sy += p[1]; sz += p[2]; c++;
      }
    }
    if (!c) continue;
    cell[at(i, j, k)] = v.length;
    v.push([onCentre ? lo[0] : lo[0] + (sx / c) * step, lo[1] + (sy / c - 0.5) * step, lo[2] + (sz / c - 0.5) * step]);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) t.push([a, c, b], [a, d, c]); else t.push([a, b, c], [a, c, d]);
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s = F[at(i, j, k)] > 0;
    if (j && k && s !== F[at(i + 1, j, k)] > 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !s);
    if (i && k && s !== F[at(i, j + 1, k)] > 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !s);
    if (i && j && s !== F[at(i, j, k + 1)] > 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !s);
  }
  return { v, t };
}

/** one mesh out of loose triangles: corners closer than `tol` are the same vertex */
export function weld(pos: ArrayLike<number>, tol: number): Mesh {
  const ids = new Map<string, number>();
  const v: V3[] = [], t: Mesh['t'] = [];
  for (let i = 0; i + 8 < pos.length; i += 9) {
    const c = [0, 3, 6].map((o) => {
      const p: V3 = [pos[i + o], pos[i + o + 1], pos[i + o + 2]];
      const key = p.map((x) => Math.round(x / tol)).join();
      let id = ids.get(key);
      if (id === undefined) { id = v.push(p) - 1; ids.set(key, id); }
      return id;
    });
    if (c[0] !== c[1] && c[1] !== c[2] && c[2] !== c[0]) t.push([c[0], c[1], c[2]]);
  }
  return { v, t };
}

/** cut a mesh on the centre plane and keep the car's left half (x ≥ 0) */
export function leftOf(m: Mesh): Mesh {
  const pos: number[] = [];
  for (const tri of m.t) {
    const poly: V3[] = [];
    for (let k = 0; k < 3; k++) {
      const a = m.v[tri[k]], b = m.v[tri[(k + 1) % 3]];
      if (a[0] >= 0) poly.push(a);
      if ((a[0] > 0 && b[0] < 0) || (a[0] < 0 && b[0] > 0)) { const s = a[0] / (a[0] - b[0]); poly.push([0, a[1] + s * (b[1] - a[1]), a[2] + s * (b[2] - a[2])]); }
    }
    for (let k = 1; k + 1 < poly.length; k++) pos.push(...poly[0], ...poly[k], ...poly[k + 1]);
  }
  return weld(pos, 1e-5);
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** take the ripple of the pictures' pixels out of a surface without shrinking it (Taubin); the centre plane stays flat */
export function polish(m: Mesh, passes: number): Mesh {
  const next: Set<number>[] = m.v.map(() => new Set());
  for (const t of m.t) t.forEach((a, k) => { next[a].add(t[(k + 1) % 3]); next[t[(k + 1) % 3]].add(a); });
  let v = m.v;
  for (let i = 0; i < passes * 2; i++) {
    const s = i % 2 ? -0.53 : 0.5;
    v = v.map((p, a) => {
      const mean: V3 = [0, 0, 0];
      for (const b of next[a]) for (let c = 0; c < 3; c++) mean[c] += v[b][c] / next[a].size;
      return p.map((x, c) => (c === 0 && x === 0 ? 0 : x + s * (mean[c] - x))) as V3;
    });
  }
  return { v, t: m.t };
}

/**
 * Fewer triangles, same shape: edges are collapsed cheapest first by the
 * quadric error (Garland and Heckbert). Open borders hold their shape, and
 * vertices on the centre plane (x = 0) stay on it, so the mirrored halves
 * still meet.
 */
export function decimate(m: Mesh, target: number, needle = 0.06): Mesh {
  const v = m.v.map((p) => [...p] as V3);
  const Q = v.map(() => new Float64Array(10));
  const faces = m.t.map((t) => [...t] as [number, number, number]);
  const alive = new Uint8Array(faces.length).fill(1);
  const around: Set<number>[] = v.map(() => new Set());
  const plane = (q: Float64Array, n: V3, d: number, w: number): void => {
    const p = [n[0], n[1], n[2], d];
    let k = 0;
    for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) q[k++] += w * p[i] * p[j];
  };
  const borders = new Map<string, number>();
  faces.forEach((t, f) => {
    const n = cross(sub(v[t[1]], v[t[0]]), sub(v[t[2]], v[t[0]]));
    const len = Math.hypot(...n);
    if (len > 0) for (const c of t) plane(Q[c], n.map((x) => x / len) as V3, -dot(n, v[t[0]]) / len, len / 2);
    t.forEach((c, k) => {
      around[c].add(f);
      const d = t[(k + 1) % 3], key = c < d ? `${c},${d}` : `${d},${c}`;
      borders.set(key, borders.has(key) ? -1 : f);
    });
  });
  for (const [key, f] of borders) {
    if (f < 0) continue;
    const [a, b] = key.split(',').map(Number);
    const t = faces[f], e = sub(v[b], v[a]);
    const n = cross(e, cross(sub(v[t[1]], v[t[0]]), sub(v[t[2]], v[t[0]])));
    const len = Math.hypot(...n);
    if (!len) continue;
    const u = n.map((x) => x / len) as V3;
    for (const c of [a, b]) plane(Q[c], u, -dot(u, v[a]), 8 * dot(e, e));
  }
  const err = (q: Float64Array, p: V3): number => q[0] * p[0] * p[0] + 2 * q[1] * p[0] * p[1] + 2 * q[2] * p[0] * p[2] + 2 * q[3] * p[0]
    + q[4] * p[1] * p[1] + 2 * q[5] * p[1] * p[2] + 2 * q[6] * p[1] + q[7] * p[2] * p[2] + 2 * q[8] * p[2] + q[9];
  const best = (a: number, b: number): { p: V3; e: number } => {
    const q = Q[a].map((x, i) => x + Q[b][i]);
    const mid = v[a].map((x, i) => (x + v[b][i]) / 2) as V3;
    const options: V3[] = [v[a], v[b], mid];
    // the point of least error, when the quadric has one
    const [q0, q1, q2, q3, q4, q5, q6, q7, q8] = q;
    const det = q0 * (q4 * q7 - q5 * q5) - q1 * (q1 * q7 - q5 * q2) + q2 * (q1 * q5 - q4 * q2);
    if (Math.abs(det) > 1e-14) {
      const p: V3 = [
        -(q3 * (q4 * q7 - q5 * q5) - q1 * (q6 * q7 - q5 * q8) + q2 * (q6 * q5 - q4 * q8)) / det,
        -(q0 * (q6 * q7 - q8 * q5) - q3 * (q1 * q7 - q5 * q2) + q2 * (q1 * q8 - q6 * q2)) / det,
        -(q0 * (q4 * q8 - q5 * q6) - q1 * (q1 * q8 - q6 * q2) + q3 * (q1 * q5 - q4 * q2)) / det,
      ];
      if (Math.hypot(...sub(p, mid)) < 2 * Math.hypot(...sub(v[a], v[b]))) options.push(p);
    }
    const ca = v[a][0] === 0, cb = v[b][0] === 0;
    let out = { p: mid, e: Infinity };
    for (const o of options) {
      const p: V3 = ca || cb ? [0, o[1], o[2]] : [Math.max(0, o[0]), o[1], o[2]];
      // a vertex off the centre may be drawn to it only along the surface
      const e = err(q, p) + 1e-9 * dot(sub(v[a], v[b]), sub(v[a], v[b]));
      if (e < out.e) out = { p, e };
    }
    return out;
  };
  const stamp = new Int32Array(v.length);
  const heap: { a: number; b: number; e: number; p: V3; sa: number; sb: number }[] = [];
  const up = (i: number): void => { while (i > 0) { const p = (i - 1) >> 1; if (heap[p].e <= heap[i].e) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const offer = (a: number, b: number): void => { const o = best(a, b); heap.push({ a, b, e: o.e, p: o.p, sa: stamp[a], sb: stamp[b] }); up(heap.length - 1); };
  const take = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1].e < heap[c].e) c++;
        if (heap[c].e >= heap[i].e) break;
        [heap[c], heap[i]] = [heap[i], heap[c]];
        i = c;
      }
    }
    return top;
  };
  for (const key of borders.keys()) { const [a, b] = key.split(',').map(Number); offer(a, b); }
  const gone = new Uint8Array(v.length);
  let count = faces.length;
  while (count > target && heap.length) {
    const { a, b, p, sa, sb } = take();
    if (gone[a] || gone[b] || stamp[a] !== sa || stamp[b] !== sb) continue;
    const ringOf = (x: number): Set<number> => { const s = new Set<number>(); for (const f of around[x]) for (const c of faces[f]) if (c !== x) s.add(c); return s; };
    const ra = ringOf(a), rb = ringOf(b);
    let shared = 0, sharedFaces = 0;
    for (const x of ra) if (rb.has(x)) shared++;
    for (const f of around[a]) if (around[b].has(f)) sharedFaces++;
    if (shared !== sharedFaces) continue; // it would pinch the surface
    let ok = true;
    for (const [x, y] of [[a, b], [b, a]]) for (const f of around[x]) {
      const t = faces[f];
      if (t.includes(y)) continue;
      const was = cross(sub(v[t[1]], v[t[0]]), sub(v[t[2]], v[t[0]]));
      const c = t.map((k) => (k === x ? p : v[k])) as [V3, V3, V3];
      const now = cross(sub(c[1], c[0]), sub(c[2], c[0]));
      const l1 = Math.hypot(...was), l2 = Math.hypot(...now);
      const longest = Math.max(...[[0, 1], [1, 2], [2, 0]].map(([i, j]) => dot(sub(c[i], c[j]), sub(c[i], c[j]))));
      // no flips, and no needles: they would throw stray outlines
      if (l2 < needle * longest || dot(was, now) < 0.6 * l1 * l2) { ok = false; break; }
    }
    if (!ok) continue;
    v[a] = p;
    for (let i = 0; i < 10; i++) Q[a][i] += Q[b][i];
    gone[b] = 1;
    stamp[a]++;
    for (const f of around[b]) {
      const t = faces[f];
      if (t.includes(a)) { alive[f] = 0; count--; for (const c of t) if (c !== b) around[c].delete(f); } else { t[t.indexOf(b)] = a; around[a].add(f); }
    }
    // only a moved: the edges between its neighbours keep their price
    for (const x of ringOf(a)) offer(a, x);
  }
  const used = new Map<number, number>();
  const out: Mesh = { v: [], t: [] };
  faces.forEach((t, f) => {
    if (!alive[f]) return;
    out.t.push(t.map((c) => { let id = used.get(c); if (id === undefined) { id = out.v.push(v[c]) - 1; used.set(c, id); } return id; }) as [number, number, number]);
  });
  return out;
}

/** nearest point of a mesh: how far outside the surface `p` is (negative inside) and the normal there */
export function distance(m: Mesh, p: V3): { d: number; n: V3 } {
  let best = Infinity, d = 0, n: V3 = [0, 1, 0];
  for (const t of m.t) {
    const a = m.v[t[0]], b = m.v[t[1]], c = m.v[t[2]];
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
    const N = cross(ab, ac), nn = dot(N, N);
    if (!nn) continue;
    // barycentric coordinates of the projection, else the nearest edge
    const w = dot(cross(ab, ap), N) / nn, u = dot(cross(ap, ac), N) / nn;
    let q: V3;
    if (u >= 0 && w >= 0 && u + w <= 1) q = [a[0] + u * ab[0] + w * ac[0], a[1] + u * ab[1] + w * ac[1], a[2] + u * ab[2] + w * ac[2]];
    else {
      let near = Infinity;
      q = a;
      for (const [s, e] of [[a, b], [b, c], [c, a]] as const) {
        const se = sub(e, s), k = Math.max(0, Math.min(1, dot(sub(p, s), se) / dot(se, se)));
        const r: V3 = [s[0] + k * se[0], s[1] + k * se[1], s[2] + k * se[2]], g = dot(sub(p, r), sub(p, r));
        if (g < near) { near = g; q = r; }
      }
    }
    const r = sub(p, q), g = dot(r, r);
    if (g < best - 1e-12) { best = g; const len = Math.sqrt(nn); n = [N[0] / len, N[1] / len, N[2] / len]; d = dot(r, n) < 0 ? -Math.sqrt(g) : Math.sqrt(g); }
  }
  return { d, n };
}
