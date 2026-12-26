import type { LineModel, P3, Rank } from './lineModel';
import { tyreMesh, wheelLines } from './wheelLines';

/**
 * A car's line model (src/render/lineModel.ts) as a flat drawing seen from
 * any side, without perspective: for the menu, which has no three.js. What
 * the race does with the depth buffer of the graphics card is done here with
 * a small one of its own: lines behind a surface are left out.
 */
export interface Stance {
  /** axles from the middle of the wheelbase, and half the track (m) */
  zF: number; zR: number; half: number;
  rF: number; rR: number; wF: number; wR: number;
  /** where the rear axles are when there is more than one (6x6): drawn instead of the one at zR */
  rears?: number[];
}

/** a line of the drawing: x to the right, y up (m) */
export interface Drawn { weight: Rank; points: [number, number][] }

/** size of a cell of the depth picture (m), and how far behind the surface a line still counts as on it */
const CELL = 0.01, SKIN = 0.025;

/** `yaw`: 0 = from the left side with the nose on the right, more = the nose comes towards the viewer; `pitch`: from above (radians) */
export function drawCar(m: LineModel, s: Stance, yaw: number, pitch: number): Drawn[] {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // seen from the car's right side, so that the nose points to the right of the page
  const view = ([x, y, z]: P3): P3 => {
    const right = z * cy + x * sy, near = z * sy - x * cy;
    return [right, y * cp - near * sp, near * cp + y * sp];
  };

  const wheels = [[s.zF, s.rF, s.wF], ...(s.rears ?? [s.zR]).map((z) => [z, s.rR, s.wR])].flatMap(([z, r, w]) => [-1, 1].map((side) => {
    const put = (p: P3): P3 => [p[0] + side * s.half, p[1] + r, p[2] + z];
    const mesh = tyreMesh(r, w), lines = wheelLines(m.wheel, r, w);
    return { mesh, put, lines: [...lines.tyre, ...lines.rim].map((l) => l.map(put)) };
  }));
  const meshes: { v: P3[]; index: ArrayLike<number> }[] = [
    ...m.shells.map((x) => ({ v: vertices(x.pos).map(view), index: x.index })),
    ...wheels.map((x) => ({ v: vertices(x.mesh.pos).map((p) => view(x.put(p))), index: x.mesh.index })),
  ];

  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const g of meshes) for (const [x, y] of g.v) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 -= 0.05; y0 -= 0.05;
  const w = Math.ceil((x1 - x0 + 0.05) / CELL) + 1, h = Math.ceil((y1 - y0 + 0.05) / CELL) + 1;
  const depth = new Float32Array(w * h).fill(-Infinity);
  for (const g of meshes) for (let t = 0; t < g.index.length; t += 3) fill(depth, w, h, x0, y0, g.v[g.index[t]], g.v[g.index[t + 1]], g.v[g.index[t + 2]]);

  /** is a point of the drawing on the surface nearest to the viewer (or in the open) */
  const seen = (x: number, y: number, d: number): boolean => {
    const i = Math.round((x - x0) / CELL), j = Math.round((y - y0) / CELL);
    const at = (a: number, b: number): boolean => a < 0 || b < 0 || a >= w || b >= h || depth[b * w + a] <= d + SKIN;
    return at(i, j) || at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1);
  };
  const out: Drawn[] = [];
  /** the visible stretches of a line */
  const trace = (p: P3[], weight: Rank): void => {
    let run: [number, number][] = [];
    const end = (): void => { if (run.length > 1) out.push({ weight, points: run }); run = []; };
    for (let i = 0; i < p.length; i++) {
      if (i) {
        const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 1.5)));
        for (let k = 1; k <= n; k++) {
          const t = (k - 0.5) / n;
          const on = seen(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
          if (!on) { end(); continue; }
          const s0 = (k - 1) / n, s1 = k / n;
          if (!run.length) run.push([a[0] + (b[0] - a[0]) * s0, a[1] + (b[1] - a[1]) * s0]);
          else if (k > 1) run.pop();
          run.push([a[0] + (b[0] - a[0]) * s1, a[1] + (b[1] - a[1]) * s1]);
        }
      }
    }
    end();
  };
  // the outline of all the body's surfaces together, then of each wheel
  const body = { v: meshes.slice(0, m.shells.length).flatMap((g) => g.v), index: [] as number[] };
  let base = 0;
  for (const g of meshes.slice(0, m.shells.length)) { for (let i = 0; i < g.index.length; i++) body.index.push(base + g.index[i]); base += g.v.length; }
  for (const l of outline(body.v, body.index)) trace(l, 1);
  for (const g of meshes.slice(m.shells.length)) for (const l of outline(g.v, g.index)) trace(l, 2);
  for (const l of m.lines) trace(l.points.map(view), l.rank);
  for (const p of [...m.lamps.head, ...m.lamps.tail]) trace([...p, p[0]].map(view), 2);
  for (const x of wheels) for (const l of x.lines) trace(l.map(view), 2);
  return out;
}

function vertices(pos: Float32Array): P3[] {
  return Array.from({ length: pos.length / 3 }, (_, i): P3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
}

function fill(depth: Float32Array, w: number, h: number, x0: number, y0: number, a: P3, b: P3, c: P3): void {
  const ax = (a[0] - x0) / CELL, ay = (a[1] - y0) / CELL, bx = (b[0] - x0) / CELL, by = (b[1] - y0) / CELL, cx = (c[0] - x0) / CELL, cy = (c[1] - y0) / CELL;
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  const i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx))), j1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)));
  for (let j = Math.max(0, Math.ceil(Math.min(ay, by, cy))); j <= j1; j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); i <= i1; i++) {
    const u = ((i - ax) * (cy - ay) - (j - ay) * (cx - ax)) / area, v = ((bx - ax) * (j - ay) - (by - ay) * (i - ax)) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const d = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
    if (d > depth[j * w + i]) depth[j * w + i] = d;
  }
}

/** the edges between a face turned towards the viewer and one turned away, joined end to end */
function outline(v: P3[], index: ArrayLike<number>): P3[][] {
  const names = new Map<string, number>();
  const id = v.map((p) => { const k = p.map((c) => Math.round(c * 1e4)).join(); let n = names.get(k); if (n === undefined) { n = names.size; names.set(k, n); } return n; });
  const point = new Map<number, P3>();
  v.forEach((p, i) => point.set(id[i], p));
  const edges = new Map<string, { a: number; b: number; front: boolean; n: P3; c: P3 } | null>();
  const next = new Map<number, number[]>();
  const join = (a: number, b: number): void => { next.set(a, [...(next.get(a) ?? []), b]); next.set(b, [...(next.get(b) ?? []), a]); };
  for (let t = 0; t < index.length; t += 3) {
    const i = [index[t], index[t + 1], index[t + 2]], [a, b, c] = i.map((k) => v[k]);
    const n: P3 = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ];
    const len = Math.hypot(...n);
    if (!len) continue;
    const mid: P3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    for (let k = 0; k < 3; k++) {
      const p = id[i[k]], q = id[i[(k + 1) % 3]];
      const key = p < q ? `${p},${q}` : `${q},${p}`, e = edges.get(key);
      if (e === undefined) edges.set(key, { a: p, b: q, front: n[2] > 0, n, c: mid });
      else if (e) {
        edges.set(key, null);
        const inward = e.n[0] * (mid[0] - e.c[0]) + e.n[1] * (mid[1] - e.c[1]) + e.n[2] * (mid[2] - e.c[2]);
        if (e.front !== n[2] > 0 && inward <= 0.12 * Math.hypot(...e.n) * Math.hypot(mid[0] - e.c[0], mid[1] - e.c[1], mid[2] - e.c[2])) join(p, q);
      }
    }
  }
  const out: P3[][] = [];
  const walk = (from: number): void => {
    for (let at = from; ;) {
      const run = [point.get(at)!];
      for (let to = next.get(at)?.pop(); to !== undefined; to = next.get(at)?.pop()) {
        const back = next.get(to)!;
        back.splice(back.indexOf(at), 1);
        run.push(point.get(to)!);
        at = to;
      }
      if (run.length < 2) return;
      out.push(run);
      at = from;
    }
  };
  for (const [n, to] of next) if (to.length % 2) walk(n);
  for (const n of next.keys()) walk(n);
  return out;
}
