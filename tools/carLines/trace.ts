import { EMPTY, type V3, type View } from './views';

/**
 * From pictures to lines: the outline of a part, and the shut line or crease
 * that runs between given points. Both come out as long polylines of points
 * on the surface of the car.
 */
type P2 = [number, number];

/** outlines (pixels) of the regions of a mask, largest first: closed loops round their pixels */
export function loops(mask: Uint8Array, w: number, h: number): P2[][] {
  const seen = new Uint8Array(mask.length);
  const out: { area: number; loop: P2[] }[] = [];
  // Moore neighbourhood, clockwise
  const N: P2[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    // the whole region, so that it is traced once
    let area = 0;
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const k = stack.pop()!;
      area++;
      const x = k % w, y = (k - x) / w;
      for (const [dx, dy] of N) if (on(x + dx, y + dy) && !seen[(y + dy) * w + x + dx]) { seen[(y + dy) * w + x + dx] = 1; stack.push((y + dy) * w + x + dx); }
    }
    const sx = s % w, sy = (s - sx) / w;
    const loop: P2[] = [];
    let x = sx, y = sy, dir = 0;
    for (let step = 0; step < 4 * mask.length; step++) {
      loop.push([x, y]);
      let found = false;
      for (let k = 0; k < 8; k++) {
        const d = (dir + 6 + k) % 8;
        if (on(x + N[d][0], y + N[d][1])) { x += N[d][0]; y += N[d][1]; dir = d; found = true; break; }
      }
      if (!found || (x === sx && y === sy)) break;
    }
    out.push({ area, loop });
  }
  return out.sort((a, b) => b.area - a.area).map((o) => o.loop);
}

/** the cheapest path between two pixels where lines are cheap to follow (Dijkstra) */
export function follow(edge: Float32Array, w: number, h: number, a: P2, b: P2, pull = 14): P2[] {
  const margin = 40;
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0])) - margin), x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0])) + margin);
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1])) - margin), y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1])) + margin);
  const W = x1 - x0 + 1, H = y1 - y0 + 1;
  const cost = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
  const idx = (p: P2): number => (Math.min(H - 1, Math.max(0, Math.round(p[1]) - y0))) * W + Math.min(W - 1, Math.max(0, Math.round(p[0]) - x0));
  const start = idx(a), end = idx(b);
  const heap: number[] = [], key: number[] = [];
  const push = (k: number, c: number): void => {
    let i = heap.length;
    heap.push(k); key.push(c);
    while (i > 0) { const p = (i - 1) >> 1; if (key[p] <= c) break; heap[i] = heap[p]; key[i] = key[p]; i = p; }
    heap[i] = k; key[i] = c;
  };
  const pop = (): number => {
    const top = heap[0], k = heap.pop()!, c = key.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let j = 2 * i + 1;
        if (j >= heap.length) break;
        if (j + 1 < heap.length && key[j + 1] < key[j]) j++;
        if (key[j] >= c) break;
        heap[i] = heap[j]; key[i] = key[j]; i = j;
      }
      heap[i] = k; key[i] = c;
    }
    return top;
  };
  cost[start] = 0;
  push(start, 0);
  while (heap.length) {
    const k = pop();
    if (done[k]) continue;
    done[k] = 1;
    if (k === end) break;
    const x = k % W, y = (k - x) / W;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue;
      const q = k + dy * W + dx;
      const c = cost[k] + (Math.hypot(dx, dy)) / (1 + pull * edge[(y + dy + y0) * w + x + dx + x0]);
      if (c < cost[q]) { cost[q] = c; from[q] = k; push(q, c); }
    }
  }
  const path: P2[] = [];
  for (let k = end; k >= 0; k = from[k]) path.push([(k % W) + x0, Math.floor(k / W) + y0]);
  return path.reverse();
}

/** strongest line pixel near a point */
export function snap(edge: Float32Array, w: number, h: number, p: P2, r: number): P2 {
  let best: P2 = p, score = 0;
  for (let y = Math.max(0, Math.round(p[1] - r)); y <= Math.min(h - 1, p[1] + r); y++) for (let x = Math.max(0, Math.round(p[0] - r)); x <= Math.min(w - 1, p[0] + r); x++) {
    const d = Math.hypot(x - p[0], y - p[1]);
    const s = edge[y * w + x] * (1 - 0.6 * (d / (r + 1)));
    if (d <= r && s > score) { score = s; best = [x, y]; }
  }
  return best;
}

/** even out the steps of a pixel path; the ends (or, on a loop, nothing) stay put */
export function smoothPath<T extends number[]>(p: T[], passes: number, loop = false): T[] {
  let a = p;
  for (let k = 0; k < passes; k++) {
    a = a.map((q, i) => {
      if (!loop && (i === 0 || i === a.length - 1)) return q;
      const l = a[(i - 1 + a.length) % a.length], r = a[(i + 1) % a.length];
      return q.map((v, c) => (l[c] + 2 * v + r[c]) / 4) as T;
    });
  }
  return a;
}

/** Ramer-Douglas-Peucker, in as many dimensions as the points have */
export function simplify<T extends number[]>(p: T[], tol: number): T[] {
  if (p.length < 3) return p;
  const a = p[0], b = p[p.length - 1];
  const ab = b.map((v, c) => v - a[c]);
  const len2 = ab.reduce((s, v) => s + v * v, 0);
  let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const ap = p[i].map((v, c) => v - a[c]);
    const t = len2 ? Math.max(0, Math.min(1, ap.reduce((s, v, c) => s + v * ab[c], 0) / len2)) : 0;
    const d = Math.sqrt(ap.reduce((s, v, c) => s + (v - t * ab[c]) ** 2, 0));
    if (d > far) { far = d; at = i; }
  }
  if (far <= tol) return [a, b];
  return [...simplify(p.slice(0, at + 1), tol), ...simplify(p.slice(at), tol).slice(1)];
}

/** simplify a closed loop: cut at its two farthest points; the last point repeats the first */
export function simplifyLoop<T extends number[]>(p: T[], tol: number): T[] {
  let at = 0, far = 0;
  p.forEach((q, i) => { const d = Math.hypot(...q.map((v, c) => v - p[0][c])); if (d > far) { far = d; at = i; } });
  return [...simplify(p.slice(0, at + 1), tol), ...simplify([...p.slice(at), p[0]], tol).slice(1)];
}

/** the point of the car's surface at a pixel: from the smoothed depth, taken from the nearest pixel that has one */
export function lift(v: View, surface: Float32Array, p: P2): V3 {
  const x = Math.round(p[0]), y = Math.round(p[1]);
  for (let r = 0; r < 40; r++) {
    let best = EMPTY, near = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const i = x + dx, j = y + dy;
      if (i < 0 || j < 0 || i >= v.w || j >= v.height) continue;
      const d = surface[j * v.w + i], q = Math.hypot(dx, dy);
      if (d !== EMPTY && q < near) { near = q; best = d; }
    }
    if (best !== EMPTY) return v.point(p[0], p[1], best);
  }
  throw new Error(`${v.name}: nothing near ${v.point(p[0], p[1], 0).map((n) => n.toFixed(2)).join(', ')}`);
}

/** the part of a polyline on the car's left (x ≥ 0), cut exactly on the centre plane; one piece per crossing */
export function leftHalf(p: V3[]): V3[][] {
  const out: V3[][] = [];
  let run: V3[] = [];
  const cut = (a: V3, b: V3): V3 => { const t = a[0] / (a[0] - b[0]); return [0, a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]; };
  p.forEach((q, i) => {
    const prev = p[i - 1];
    if (prev && (prev[0] >= 0) !== (q[0] >= 0) && prev[0] !== 0 && q[0] !== 0) {
      const c = cut(prev, q);
      run.push(c);
      if (prev[0] >= 0) { out.push(run); run = []; }
    }
    if (q[0] >= 0) run.push(q);
    else if (run.length > 1) { out.push(run); run = []; } else if (prev && prev[0] === 0) run = [];
  });
  if (run.length > 1) out.push(run);
  // a loop that starts on the left comes out as two ends of one piece
  if (out.length > 1) {
    const a = out[0], b = out[out.length - 1];
    if (a[0].every((v, c) => Math.abs(v - b[b.length - 1][c]) < 1e-9)) { out[0] = [...b, ...a.slice(1)]; out.pop(); }
  }
  return out.filter((r) => r.length > 1);
}
