import type { Soup } from './gltf';

/**
 * The car photographed from its four sides, without perspective: for every
 * pixel how near the surface is, which material it belongs to and which way
 * it faces. Lines are read from these pictures, not from the triangles: how a
 * model was meshed does not matter, only what it looks like.
 *
 * Car frame (metres): x to the left of the car, y up from the ground, z
 * forward, z = 0 half way between the axles.
 */
export type ViewName = 'side' | 'front' | 'rear' | 'top';
export type V3 = [number, number, number];

/** the axes of a view: h across the picture, v up it, d towards the viewer (index of the axis, sign of d) */
const AXES: Record<ViewName, { h: number; v: number; d: number; sign: number }> = {
  side: { h: 2, v: 1, d: 0, sign: 1 },
  front: { h: 0, v: 1, d: 2, sign: 1 },
  rear: { h: 0, v: 1, d: 2, sign: -1 },
  top: { h: 0, v: 2, d: 1, sign: 1 },
};

export const EMPTY = -1e9;

export class View {
  readonly w: number;
  readonly height: number;
  /** distance towards the viewer (m); EMPTY where nothing is */
  readonly depth: Float32Array;
  /** material of the nearest surface; 0xffff where nothing is */
  readonly id: Uint16Array;
  /** unit normal of the nearest surface, turned towards the viewer */
  readonly normal: Float32Array;

  constructor(readonly name: ViewName, readonly res: number, readonly h0: number, readonly v0: number, h1: number, v1: number) {
    this.w = Math.ceil((h1 - h0) / res) + 1;
    this.height = Math.ceil((v1 - v0) / res) + 1;
    const n = this.w * this.height;
    this.depth = new Float32Array(n).fill(EMPTY);
    this.id = new Uint16Array(n).fill(0xffff);
    this.normal = new Float32Array(n * 3);
  }

  /** pixel of a point of the picture (metres), not rounded */
  px(h: number, v: number): [number, number] { return [(h - this.h0) / this.res, (v - this.v0) / this.res]; }

  /** the point of the car at a pixel, at a given distance towards the viewer */
  point(px: number, py: number, depth: number): V3 {
    const a = AXES[this.name];
    const p: V3 = [0, 0, 0];
    p[a.h] = this.h0 + px * this.res;
    p[a.v] = this.v0 + py * this.res;
    p[a.d] = depth * a.sign;
    return p;
  }

  /** where a point of the car is in this picture: h, v and distance towards the viewer (m) */
  project(p: ArrayLike<number>, o = 0): V3 {
    const a = AXES[this.name];
    return [p[o + a.h], p[o + a.v], p[o + a.d] * a.sign];
  }

  draw(s: Soup): this {
    const { w, height, res, h0, v0, depth, id, normal } = this;
    const a = AXES[this.name];
    for (let t = 0; t < s.mat.length; t++) {
      const o = t * 9;
      const [x0, y0, z0] = this.project(s.pos, o), [x1, y1, z1] = this.project(s.pos, o + 3), [x2, y2, z2] = this.project(s.pos, o + 6);
      const ax = (x0 - h0) / res, ay = (y0 - v0) / res, bx = (x1 - h0) / res, by = (y1 - v0) / res, cx = (x2 - h0) / res, cy = (y2 - v0) / res;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      const P = s.pos;
      const ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
      const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const len = (Math.hypot(n[0], n[1], n[2]) || 1) * (n[a.d] * a.sign < 0 ? -1 : 1);
      const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
      const j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), j1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const l1 = ((i - ax) * (cy - ay) - (j - ay) * (cx - ax)) / area;
        const l2 = ((bx - ax) * (j - ay) - (by - ay) * (i - ax)) / area;
        if (l1 < -1e-6 || l2 < -1e-6 || l1 + l2 > 1 + 1e-6) continue;
        const d = z0 + l1 * (z1 - z0) + l2 * (z2 - z0), k = j * w + i;
        if (d <= depth[k]) continue;
        depth[k] = d;
        id[k] = s.mat[t];
        normal[k * 3] = n[0] / len; normal[k * 3 + 1] = n[1] / len; normal[k * 3 + 2] = n[2] / len;
      }
    }
    return this;
  }
}

/** a sliding maximum (or minimum) over a square of side 2r+1 */
export function dilate(src: Float32Array, w: number, h: number, r: number, sign = 1): Float32Array {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  const pass = (from: Float32Array, to: Float32Array, n: number, lines: number, step: number, jump: number): void => {
    const q = new Int32Array(n);
    for (let l = 0; l < lines; l++) {
      const o = l * jump;
      let head = 0, tail = 0, next = 0;
      for (let i = 0; i < n; i++) {
        for (; next < n && next <= i + r; next++) {
          while (tail > head && sign * from[o + q[tail - 1] * step] <= sign * from[o + next * step]) tail--;
          q[tail++] = next;
        }
        while (q[head] < i - r) head++;
        to[o + i * step] = from[o + q[head] * step];
      }
    }
  };
  pass(src, tmp, w, h, 1, w);
  pass(tmp, out, h, w, w, 1);
  return out;
}

/** the surface with its narrow grooves filled in (grey-level closing) */
export function closed(v: View, metres: number): Float32Array {
  const r = Math.max(1, Math.round(metres / v.res));
  return dilate(dilate(v.depth, v.w, v.height, r), v.w, v.height, r, -1);
}

/**
 * How much of a line there is at each pixel, 0..1: a groove (a shut line), a
 * change of material, a crease, or a step in depth.
 */
export function edgeMap(v: View, smooth: Float32Array): Float32Array {
  const { w, height, depth, id, normal } = v;
  const e = new Float32Array(w * height);
  for (let j = 1; j < height - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i;
    if (depth[k] === EMPTY) continue;
    let s = Math.min(1, Math.max(0, (smooth[k] - depth[k]) / 0.004));
    for (const q of [k + 1, k + w]) {
      if (depth[q] === EMPTY) { s = Math.max(s, 0.8); continue; }
      if (id[q] !== id[k]) s = Math.max(s, 0.6);
      const dot = normal[k * 3] * normal[q * 3] + normal[k * 3 + 1] * normal[q * 3 + 1] + normal[k * 3 + 2] * normal[q * 3 + 2];
      s = Math.max(s, Math.min(1, Math.acos(Math.min(1, dot)) / 0.8), Math.min(1, (Math.abs(depth[k] - depth[q]) - 2 * v.res) / 0.01));
    }
    e[k] = s;
  }
  return e;
}
