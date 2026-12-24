import type { Track, TrackQuery } from './track';

/**
 * Flat spatial index of a track's centreline samples, for whoever asks
 * "nearest road point" tens of thousands of times (the landscape, the terrain mesh).
 *
 * Same 40 m cells and the same visiting order as the track's Map index
 * (Track.forEachNearMap, Track.closestFarMap), so the answers are identical;
 * but the cells live in two typed arrays clamped to the occupied area instead
 * of a Map, so an empty cell costs nothing (the Map lookups were about 80% of
 * a race's start-up). Track.forEachNear and Track.closestFar answer from the
 * track's own grid (Track.grid).
 *
 * A point far from every road (most of the landscape is) would still walk
 * hundreds of cells and of samples to find its nearest one. So the search
 * starts from the answer to the question before (for a neighbouring point,
 * nearly the answer to this one), and beyond a few cells it goes by blocks of
 * 4 x 4 cells: an empty block is passed in one look, and a block or a cell
 * that lies wholly further than the best sample so far is not opened.
 */
const CELL = 40;
/** a block is this many cells a side */
const BIG = 4;
/** the search goes by blocks when it spans more than this many cells either way */
const BIG_FROM = 4;
/** above this many cells (a track with absurd coordinates) fall back to the track's own index */
const MAX_CELLS = 4_000_000;

/**
 * forEachNear(x, z, radius) visits no sample further than this from (x, z):
 * whoever knows the nearest sample is further away has nothing to ask it.
 */
export function nearReach(radius: number): number {
  return (Math.ceil(radius / CELL) + 1) * CELL * Math.SQRT2;
}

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
  /** blocks along z, and for each block whether any of its cells holds a sample */
  private readonly bigNj: number = 0;
  private readonly bigAny: Uint8Array | null = null;
  /** the sample closest() answered last (-1 = none yet): where its next search starts */
  private last = -1;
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
    const bj = Math.ceil(nj / BIG);
    const bigAny = new Uint8Array(Math.ceil(ni / BIG) * bj);
    for (let k = 0; k < S.length; k++) {
      bigAny[Math.floor((Math.floor(this.xs[k] / CELL) - i0) / BIG) * bj + Math.floor((Math.floor(this.zs[k] / CELL) - j0) / BIG)] = 1;
    }
    this.bigNj = bj;
    this.bigAny = bigAny;
  }

  /**
   * Of two samples equally near, the one to keep: in the lower cell, then the
   * lower index. It is the one a walk through the cells in order meets first;
   * said outright, the answer does not depend on which cells were walked.
   */
  private first(a: number, b: number): boolean {
    const ia = Math.floor(this.xs[a] / CELL), ib = Math.floor(this.xs[b] / CELL);
    if (ia !== ib) return ia < ib;
    const ja = Math.floor(this.zs[a] / CELL), jb = Math.floor(this.zs[b] / CELL);
    return ja !== jb ? ja < jb : a < b;
  }

  /** call fn(sampleIndex) for the samples in the cells covering `radius` around (x, z) */
  forEachNear(x: number, z: number, radius: number, fn: (i: number) => void): void {
    const start = this.start, items = this.items;
    if (!start || !items) { this.track.forEachNearMap(x, z, radius, fn); return; }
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

  /**
   * Nearest centreline point anywhere; of two equally near, the one in the
   * lower cell, then of lower index. `radiusHint` = expected distance
   * (usually one pass); the answer does not depend on it.
   */
  closest(x: number, z: number, radiusHint = CELL): TrackQuery {
    const start = this.start, items = this.items, bigAny = this.bigAny;
    if (!start || !items || !bigAny) {
      const q = this.track.closestFarMap(x, z, radiusHint);
      this.lastDistance = this.track.lastFarDistance;
      return q;
    }
    const xs = this.xs, zs = this.zs, ni = this.ni, nj = this.nj, i0 = this.i0, j0 = this.j0, bj = this.bigNj;
    let radius = Math.max(CELL, radiusHint);
    let best = -1, bestD = Infinity;
    // the last answer is a sample this near: nothing further than it needs looking at
    const seed = this.last;
    if (seed >= 0) {
      const d = (xs[seed] - x) ** 2 + (zs[seed] - z) ** 2;
      if (d <= radius * radius) { best = seed; bestD = d; radius = Math.sqrt(d); }
    }
    const cx = Math.floor(x / CELL) - i0, cz = Math.floor(z / CELL) - j0;
    const W = BIG * CELL;
    // cells cover at least `radius` around the point: done once the best is within it
    for (;;) {
      const r = Math.ceil(radius / CELL + 1e-9);
      const ia = Math.max(0, cx - r), ib = Math.min(ni - 1, cx + r);
      const ja = Math.max(0, cz - r), jb = Math.min(nj - 1, cz + r);
      if (r > BIG_FROM) {
        for (let bi = Math.floor(ia / BIG), be = Math.floor(ib / BIG); bi <= be; bi++) {
          const bx = (i0 + bi * BIG) * CELL;
          const ex = x < bx ? bx - x : x > bx + W ? x - bx - W : 0;
          for (let bk = Math.floor(ja / BIG), bke = Math.floor(jb / BIG); bk <= bke; bk++) {
            if (!bigAny[bi * bj + bk]) continue;
            const bz = (j0 + bk * BIG) * CELL;
            const ez = z < bz ? bz - z : z > bz + W ? z - bz - W : 0;
            // (a hair of margin: the distances are rounded, and an equally near sample still counts)
            if (ex * ex + ez * ez > bestD * (1 + 1e-9) + 1e-9) continue;
            const i1 = Math.max(ia, bi * BIG), i2 = Math.min(ib, bi * BIG + BIG - 1);
            const j1 = Math.max(ja, bk * BIG), j2 = Math.min(jb, bk * BIG + BIG - 1);
            for (let i = i1; i <= i2; i++) {
              const row = i * nj;
              const fx = (i0 + i) * CELL;
              const gx = x < fx ? fx - x : x > fx + CELL ? x - fx - CELL : 0;
              for (let j = j1; j <= j2; j++) {
                const k0 = start[row + j], e = start[row + j + 1];
                if (k0 === e) continue;
                const fz = (j0 + j) * CELL;
                const gz = z < fz ? fz - z : z > fz + CELL ? z - fz - CELL : 0;
                if (gx * gx + gz * gz > bestD * (1 + 1e-9) + 1e-9) continue;
                for (let k = k0; k < e; k++) {
                  const s = items[k];
                  const d = (xs[s] - x) ** 2 + (zs[s] - z) ** 2;
                  if (d < bestD || (d === bestD && s !== best && this.first(s, best))) { bestD = d; best = s; }
                }
              }
            }
          }
        }
      } else {
        for (let i = ia; i <= ib; i++) {
          const row = i * nj;
          const fx = (i0 + i) * CELL;
          const gx = x < fx ? fx - x : x > fx + CELL ? x - fx - CELL : 0;
          for (let j = ja; j <= jb; j++) {
            const k0 = start[row + j], e = start[row + j + 1];
            if (k0 === e) continue;
            const fz = (j0 + j) * CELL;
            const gz = z < fz ? fz - z : z > fz + CELL ? z - fz - CELL : 0;
            if (gx * gx + gz * gz > bestD * (1 + 1e-9) + 1e-9) continue;
            for (let k = k0; k < e; k++) {
              const s = items[k];
              const d = (xs[s] - x) ** 2 + (zs[s] - z) ** 2;
              if (d < bestD || (d === bestD && s !== best && this.first(s, best))) { bestD = d; best = s; }
            }
          }
        }
      }
      if (best >= 0 && bestD <= radius * radius * (1 + 1e-9)) break;
      if (radius > 20000) break;
      radius *= 2;
    }
    this.last = best;
    this.lastDistance = Math.sqrt(bestD);
    const smp = this.track.samples[best];
    const dx = x - smp.x, dz = z - smp.z;
    const s = (smp.s + dx * smp.tx + dz * smp.tz + this.track.length) % this.track.length;
    return { index: best, s, lateral: dx * smp.nx + dz * smp.nz };
  }
}
