/**
 * Track = closed centerline spline + width (+ optional elevation, walls, tunnels).
 *
 * Shared format: hand-made tracks, OSM-derived tracks, photo imports later.
 * Points are in metres: x/z on the ground plane, y = elevation.
 */
export interface TrackData {
  name: string;
  /** road width (m) */
  width: number;
  /** control points of a closed Catmull-Rom spline; y = elevation (m), default 0 */
  points: { x: number; z: number; y?: number }[];
  /** barriers along both edges (street circuit) instead of run-off grass */
  walls?: boolean;
  /** covered sections [sStart, sEnd] in metres */
  tunnels?: [number, number][];
  /** which scenery set to draw */
  scenery?: 'anello' | 'monaco';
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
}

export interface TrackQuery {
  index: number;
  /** progress along the lap (m) */
  s: number;
  /** signed distance from centerline (m), positive = left */
  lateral: number;
}

const SPACING = 2;

type P = { x: number; y: number; z: number };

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
    return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w };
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
    const pts: P[] = data.points.map((p) => ({ x: p.x, y: p.y ?? 0, z: p.z }));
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
      raw.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u, s });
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
        grade: (next.y - prev.y) / (2 * step),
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

  get hasWalls(): boolean {
    return !!this.data.walls;
  }

  /** distance from centerline to the wall face (m) */
  get wallOffset(): number {
    return this.width / 2 + 0.6;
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

  /**
   * Closest centerline point. With a hint, searches locally (cheap, every frame);
   * falls back to a full search if the result is far away.
   */
  closest(x: number, z: number, hint = -1, window = 25): TrackQuery {
    const n = this.samples.length;
    let best = -1, bestD = Infinity;
    const scan = (from: number, to: number) => {
      for (let k = from; k <= to; k++) {
        const i = ((k % n) + n) % n;
        const smp = this.samples[i];
        const d = (smp.x - x) ** 2 + (smp.z - z) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
    };
    if (hint >= 0) scan(hint - window, hint + window);
    if (best < 0 || bestD > 40 * 40) { bestD = Infinity; scan(0, n - 1); }

    const smp = this.samples[best];
    const dx = x - smp.x, dz = z - smp.z;
    let s = smp.s + dx * smp.tx + dz * smp.tz;
    if (s < 0) s += this.length;
    if (s >= this.length) s -= this.length;
    return { index: best, s, lateral: dx * smp.nx + dz * smp.nz };
  }

  /**
   * Ground height at (x, z): the road height at the closest centerline point,
   * interpolated along the track and extended flat sideways.
   * `hint` is a 1-element array updated in place (cheap repeated queries).
   */
  heightAt(x: number, z: number, hint: number[]): number {
    const q = this.closest(x, z, hint[0], 4);
    hint[0] = q.index;
    const n = this.samples.length;
    const a = this.samples[q.index];
    const along = (x - a.x) * a.tx + (z - a.z) * a.tz;
    const b = this.samples[(q.index + (along >= 0 ? 1 : -1) + n) % n];
    const step = this.length / n;
    const u = Math.min(1, Math.abs(along) / step);
    return a.y + (b.y - a.y) * u;
  }
}

/** First hand-made circuit (~1.8 km, flat). Start/finish at the first point. */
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
