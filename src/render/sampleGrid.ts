import type { Track, TrackQuery } from '../track/track';

/**
 * Flat spatial index of a track's centreline samples, for the builders that
 * ask "nearest road point" tens of thousands of times (terrain, ground marks).
 *
 * Same 40 m cells and the same visiting order as Track.forEachNear and
 * Track.closestFar, so the answers are identical; but the cells live in two
 * typed arrays clamped to the occupied area instead of a Map, so an empty
 * cell costs nothing (the Map lookups were about 80% of a race's start-up).
 */
const CELL = 40;
/** above this many cells (a track with absurd coordinates) fall back to the track's own index */
const MAX_CELLS = 4_000_000;

export class SampleGrid {
  /** distance of the last closest() result: a good radius hint for a neighbouring point */
  lastDistance = 0;
  private readonly i0: number = 0;
  private readonly j0: number = 0;
  private readonly ni: number = 0;
  private readonly nj: number = 0;
  /** start[c]..start[c + 1]: the slice of `items` holding the samples of cell c */
  private readonly start: Int32Array | null = null;
  private readonly items: Int32Array | null = null;
  private readonly xs: Float64Array;
  private readonly zs: Float64Array;

  constructor(private readonly track: Track) {
    const S = track.samples;
    this.xs = new Float64Array(S.length);
    this.zs = new Float64Array(S.length);
    let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
    for (let k = 0; k < S.length; k++) {
      this.xs[k] = S[k].x; this.zs[k] = S[k].z;
      const i = Math.floor(S[k].x / CELL), j = Math.floor(S[k].z / CELL);
      if (i < i0) i0 = i; if (i > i1) i1 = i;
      if (j < j0) j0 = j; if (j > j1) j1 = j;
    }
    const ni = i1 - i0 + 1, nj = j1 - j0 + 1;
    if (!(ni * nj > 0) || ni * nj > MAX_CELLS) return;
    this.i0 = i0; this.j0 = j0; this.ni = ni; this.nj = nj;
    // counting sort: samples stay in ascending order inside each cell
    const start = new Int32Array(ni * nj + 1);
    const cellOf = (k: number) => (Math.floor(this.xs[k] / CELL) - i0) * nj + (Math.floor(this.zs[k] / CELL) - j0);
    for (let k = 0; k < S.length; k++) start[cellOf(k) + 1]++;
    for (let c = 0; c < ni * nj; c++) start[c + 1] += start[c];
    const fill = start.slice(0, ni * nj);
    const items = new Int32Array(S.length);
    for (let k = 0; k < S.length; k++) items[fill[cellOf(k)]++] = k;
    this.start = start;
    this.items = items;
  }

  /** call fn(sampleIndex) for the samples in the cells covering `radius` around (x, z) */
  forEachNear(x: number, z: number, radius: number, fn: (i: number) => void): void {
    const start = this.start, items = this.items;
    if (!start || !items) { this.track.forEachNear(x, z, radius, fn); return; }
    const r = Math.ceil(radius / CELL);
    const cx = Math.floor(x / CELL) - this.i0, cz = Math.floor(z / CELL) - this.j0;
    const ia = Math.max(0, cx - r), ib = Math.min(this.ni - 1, cx + r);
    const ja = Math.max(0, cz - r), jb = Math.min(this.nj - 1, cz + r);
    for (let i = ia; i <= ib; i++) {
      const row = i * this.nj;
      for (let j = ja; j <= jb; j++) {
        for (let k = start[row + j], e = start[row + j + 1]; k < e; k++) fn(items[k]);
      }
    }
  }

  /** nearest centreline point anywhere; `radiusHint` = expected distance (usually one pass) */
  closest(x: number, z: number, radiusHint = CELL): TrackQuery {
    const start = this.start, items = this.items;
    if (!start || !items) {
      const q = this.track.closestFar(x, z, radiusHint);
      this.lastDistance = this.track.lastFarDistance;
      return q;
    }
    const xs = this.xs, zs = this.zs, ni = this.ni, nj = this.nj;
    let radius = Math.max(CELL, radiusHint);
    let best = -1, bestD = Infinity;
    const cx = Math.floor(x / CELL) - this.i0, cz = Math.floor(z / CELL) - this.j0;
    // cells cover at least `radius` around the point: done once the best is within it
    for (;;) {
      const r = Math.ceil(radius / CELL);
      const ia = Math.max(0, cx - r), ib = Math.min(ni - 1, cx + r);
      const ja = Math.max(0, cz - r), jb = Math.min(nj - 1, cz + r);
      for (let i = ia; i <= ib; i++) {
        const row = i * nj;
        for (let j = ja; j <= jb; j++) {
          for (let k = start[row + j], e = start[row + j + 1]; k < e; k++) {
            const s = items[k];
            const d = (xs[s] - x) ** 2 + (zs[s] - z) ** 2;
            if (d < bestD) { bestD = d; best = s; }
          }
        }
      }
      if (best >= 0 && bestD <= radius * radius) break;
      if (radius > 20000) break;
      radius *= 2;
    }
    this.lastDistance = Math.sqrt(bestD);
    const smp = this.track.samples[best];
    const dx = x - smp.x, dz = z - smp.z;
    const s = (smp.s + dx * smp.tx + dz * smp.tz + this.track.length) % this.track.length;
    return { index: best, s, lateral: dx * smp.nx + dz * smp.nz };
  }
}
