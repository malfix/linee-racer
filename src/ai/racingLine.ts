import type { Track } from '../track/track';

/**
 * The racing line of a track: the smoothest path that fits in the road, so it
 * goes out to the edge before a corner, in to the apex and out again. Per
 * sample of the track: how far the line is from the centreline, where that
 * puts it on the map, and how much it bends there.
 */
export interface RacingLine {
  /** offset from the centreline (m, + = left) */
  readonly offset: Float32Array;
  readonly x: Float64Array;
  readonly z: Float64Array;
  /** signed curvature of the line (1/m, + = turning left) */
  readonly k: Float32Array;
  /** distance along the line to the next sample (m) */
  readonly ds: Float32Array;
  /** the room the line was given: |offset| never exceeds it (m) */
  readonly room: Float32Array;
  /**
   * |curvature| of the tightest path through here that runs along the road
   * (the inside edge): what a car pushed off the line has to plan with.
   */
  readonly kEdge: Float32Array;
  /**
   * How sharply the road falls away around here (1/m, ≤ 0; 0 where it is flat
   * or dips): the sharpest crest or bump within a few metres, which takes load
   * off the tyres.
   */
  readonly crest: Float32Array;
}

/** from the edge of the asphalt to the centre of the car on the line (m): open circuits, and between walls */
const EDGE_OPEN = 1.25;
const EDGE_WALLS = 1.7;

const lines = new WeakMap<Track, RacingLine>();

/** the racing line of a track (worked out once per track) */
export function racingLine(track: Track): RacingLine {
  let l = lines.get(track);
  if (!l) lines.set(track, (l = build(track)));
  return l;
}

/** signed curvature of the circle through three points (+ = turning left on the game's map) */
function curvature(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number {
  const abx = bx - ax, abz = bz - az, bcx = cx - bx, bcz = cz - bz, acx = cx - ax, acz = cz - az;
  const den = Math.sqrt((abx * abx + abz * abz) * (bcx * bcx + bcz * bcz) * (acx * acx + acz * acz));
  // left of forward (sin h, cos h) is (cos h, -sin h): a left turn has a negative x-z cross product
  return den < 1e-9 ? 0 : (-2 * (abx * bcz - abz * bcx)) / den;
}

/**
 * The K1999 method (Rémi Coulom): every point is moved across the road until
 * the line bends there as much as the mean of how it bends just before and
 * just after, within the road. Repeated, the bends spread out as far as the
 * road allows: the line of least curvature. Worked from coarse (a point every
 * 128 m) to fine, each level starting from the one before.
 */
function build(track: Track): RacingLine {
  const S = track.samples, n = S.length;
  const edge = track.hasWalls ? EDGE_WALLS : EDGE_OPEN;
  const room = new Float32Array(n);
  for (let i = 0; i < n; i++) room[i] = Math.max(0, S[i].hw - edge);
  const e = new Float64Array(n);
  const px = (i: number, off: number) => S[i].x + S[i].nx * off;
  const pz = (i: number, off: number) => S[i].z + S[i].nz * off;

  for (let step = 64; step >= 1; step >>= 1) {
    const m = Math.floor(n / step);
    if (m < 8) continue;
    const at = (j: number) => Math.floor((((j % m) + m) % m) * n / m);
    const iterations = Math.round(40 * Math.sqrt(step)) + 20;
    for (let it = 0; it < iterations; it++) {
      for (let j = 0; j < m; j++) {
        const i = at(j), ip = at(j - 1), ipp = at(j - 2), inx = at(j + 1), inn = at(j + 2);
        const x0 = px(ip, e[ip]), z0 = pz(ip, e[ip]), x1 = px(inx, e[inx]), z1 = pz(inx, e[inx]);
        const xi = px(i, e[i]), zi = pz(i, e[i]);
        const kBefore = curvature(px(ipp, e[ipp]), pz(ipp, e[ipp]), x0, z0, xi, zi);
        const kAfter = curvature(xi, zi, x1, z1, px(inn, e[inn]), pz(inn, e[inn]));
        const lBefore = Math.hypot(xi - x0, zi - z0), lAfter = Math.hypot(x1 - xi, z1 - zi);
        const want = (lAfter * kBefore + lBefore * kAfter) / (lBefore + lAfter || 1);
        // where the normal of this sample meets the chord between the neighbours: no bend at all
        const dx = x1 - x0, dz = z1 - z0;
        const across = S[i].nx * dz - S[i].nz * dx;
        if (Math.abs(across) < 1e-6) continue;
        const onChord = -((S[i].x - x0) * dz - (S[i].z - z0) * dx) / across;
        // and from there, how far to move for the bend wanted (the bend grows in proportion)
        const probe = 0.1;
        const kProbe = curvature(x0, z0, px(i, onChord + probe), pz(i, onChord + probe), x1, z1);
        const target = Math.abs(kProbe) < 1e-12 ? onChord : onChord + (probe * want) / kProbe;
        e[i] = Math.max(-room[i], Math.min(room[i], target));
      }
    }
    // the samples between two points of this level: on the straight line between them, in offset
    if (step > 1) {
      for (let j = 0; j < m; j++) {
        const a = at(j), b = at(j + 1);
        const span = (b - a + n) % n || n;
        for (let q = 1; q < span; q++) {
          const i = (a + q) % n;
          const v = e[a] + ((e[b] - e[a]) * q) / span;
          e[i] = Math.max(-room[i], Math.min(room[i], v));
        }
      }
    }
  }

  const offset = new Float32Array(n), x = new Float64Array(n), z = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    offset[i] = e[i];
    x[i] = px(i, e[i]);
    z[i] = pz(i, e[i]);
  }
  const ds = new Float32Array(n), raw = new Float64Array(n), k = new Float32Array(n), kEdge = new Float32Array(n);
  // over ±6 m: the offsets carry a little noise from sample to sample
  const W = Math.min(3, Math.max(1, Math.floor(n / 8)));
  for (let i = 0; i < n; i++) {
    const a = (i - W + n) % n, b = (i + W) % n, nx = (i + 1) % n;
    ds[i] = Math.hypot(x[nx] - x[i], z[nx] - z[i]);
    raw[i] = curvature(x[a], z[a], x[i], z[i], x[b], z[b]);
  }
  for (let i = 0; i < n; i++) {
    k[i] = (raw[(i - 1 + n) % n] + 2 * raw[i] + raw[(i + 1) % n]) / 4;
    // the road's own bend over ±8 m, as tight as it is along its inside edge
    let sum = 0;
    for (let j = -4; j <= 4; j++) sum += S[(i + j + n) % n].k;
    const kc = Math.abs(sum / 9);
    kEdge[i] = Math.max(Math.abs(k[i]), kc / Math.max(0.5, 1 - kc * room[i]));
  }
  // the change of slope over 8 m, and for each sample the sharpest fall from 8 m ahead of it to
  // 30 m behind: the car comes down on its springs for a while after a crest (fading over those 30 m)
  const fall = new Float32Array(n), crest = new Float32Array(n);
  const spacing = track.length / n, V = Math.min(2, Math.max(1, Math.floor(n / 8)));
  const AHEAD = Math.min(4, Math.floor(n / 8)), BEHIND = Math.min(15, Math.floor(n / 8));
  for (let i = 0; i < n; i++) fall[i] = Math.min(0, (S[(i + V) % n].grade - S[(i - V + n) % n].grade) / (2 * V * spacing));
  for (let i = 0; i < n; i++) {
    let worst = 0;
    for (let j = -BEHIND; j <= AHEAD; j++) {
      const fade = j >= -AHEAD ? 1 : 1 - (0.8 * (-j - AHEAD)) / (BEHIND - AHEAD || 1);
      worst = Math.min(worst, fall[(i + j + n) % n] * fade);
    }
    crest[i] = worst;
  }
  return { offset, x, z, k, ds, room, kEdge, crest };
}
