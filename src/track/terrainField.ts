import type { Track } from './track';
import { nearReach, type SampleGrid } from './sampleGrid';
import { runNow, type Steps } from '../util/steps';

/** the road heights are averaged over the samples in the cells this far around a point (m) */
const AVERAGE = 120;
const AVERAGE_REACH = nearReach(AVERAGE);

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * The landscape around a track: the height of the ground on a 10 m grid.
 *
 * One function for what the car drives on off the road (Track.heightAt) and
 * for the terrain mesh, so the two cannot disagree:
 * - next to the carriageway the ground sits just below the asphalt (a shoulder),
 * - then it eases (smoothstep over ~40 m) into the landscape height, a smooth
 *   average of the nearby road heights,
 * - where the lap passes over itself (a bridge) the ground belongs to the road
 *   below: the upper road spans a cutting instead of burying the lower one.
 *
 * Grid points are computed on demand and kept (a car that leaves the road
 * needs a handful; the mesh asks for all of them with heights()).
 * Between grid points the height is the one of the mesh triangles.
 */
export class TerrainField {
  /** grid step (m) */
  static readonly CELL = 10;
  /** the grid extends this far beyond the track's bounding box (m) */
  static readonly MARGIN = 400;
  /** the shoulder starts easing into the landscape this far beyond the paved edge (m) */
  static readonly SHOULDER = 4;
  /** distance from the paved edge at which the ground is all landscape (m) */
  static readonly BLEND = 44;
  /** how far below the asphalt the shoulder sits (m) */
  static readonly DROP = 0.25;
  /** around a bridge, the ground follows the lower road up to this far beyond its paved edge (m) */
  static readonly CUTTING = 15;

  /** world position of grid point (0, 0) */
  readonly x0: number;
  readonly z0: number;
  /** grid points along x and z */
  readonly nx: number;
  readonly nz: number;
  private readonly H: Float32Array;
  /** distance from each grid point to the nearest centreline sample (m), filled with H */
  private readonly D: Float32Array;
  /** the centreline sample nearest to each grid point, filled with H */
  private readonly N: Int32Array;
  private pending: number;

  constructor(readonly track: Track) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of track.samples) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
      minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
    }
    const C = TerrainField.CELL, M = TerrainField.MARGIN;
    this.x0 = minX - M;
    this.z0 = minZ - M;
    this.nx = Math.ceil((maxX - minX + 2 * M) / C) + 1;
    this.nz = Math.ceil((maxZ - minZ + 2 * M) / C) + 1;
    this.H = new Float32Array(this.nx * this.nz).fill(NaN);
    this.D = new Float32Array(this.nx * this.nz);
    this.N = new Int32Array(this.nx * this.nz);
    this.pending = this.H.length;
  }

  /** height at grid point (i, j); points outside the grid take the height of its edge */
  at(i: number, j: number): number {
    i = i < 0 ? 0 : i >= this.nx ? this.nx - 1 : i;
    j = j < 0 ? 0 : j >= this.nz ? this.nz - 1 : j;
    const k = j * this.nx + i;
    const h = this.H[k];
    if (h === h) return h;
    this.pending--;
    this.H[k] = this.compute(this.x0 + i * TerrainField.CELL, this.z0 + j * TerrainField.CELL, k);
    return this.H[k]; // as stored (32 bit), so the first answer equals the later ones
  }

  /**
   * True when no part of the lap is within `dist` metres of (x, z) — known
   * from the grid, without searching the track. May say false a little
   * beyond `dist` (the grid is 10 m), never true within it.
   */
  farFromRoad(x: number, z: number, dist: number): boolean {
    const C = TerrainField.CELL;
    const gx = Math.max(0, Math.min(this.nx - 1, (x - this.x0) / C));
    const gz = Math.max(0, Math.min(this.nz - 1, (z - this.z0) / C));
    const i = Math.min(this.nx - 2, Math.floor(gx)), j = Math.min(this.nz - 2, Math.floor(gz));
    // a point of the square is at most its diagonal from a corner; outside the grid, further still
    const need = dist + C * Math.SQRT2;
    for (let dj = 0; dj <= 1; dj++) {
      for (let di = 0; di <= 1; di++) {
        this.at(i + di, j + dj);
        if (this.D[(j + dj) * this.nx + i + di] < need) return false;
      }
    }
    return true;
  }

  /** all grid heights, row by row (index j * nx + i): what the terrain mesh is made of */
  heights(): Float32Array {
    return runNow(this.heightsSteps());
  }

  /** heights(), a row of the grid at a time (src/util/steps.ts) */
  *heightsSteps(): Steps<Float32Array> {
    if (this.pending > 0) {
      // the whole grid at once (a race starting waits for this): a flat index
      // of the samples gives the same answers as the track's own, much sooner,
      // and the distance found at the point before tells where to look
      const near = this.track.grid;
      const nx = this.nx, C = TerrainField.CELL;
      for (let j = 0; j < this.nz; j++) {
        for (let i = 0; i < nx; i++) {
          const k = j * nx + i;
          if (this.H[k] === this.H[k]) continue;
          this.pending--;
          const around = i > 0 ? this.D[k - 1] + 1.5 * C : j > 0 ? this.D[k - nx] + 1.5 * C : undefined;
          this.H[k] = this.compute(this.x0 + i * C, this.z0 + j * C, k, near, around);
        }
        yield;
      }
    }
    return this.H;
  }

  /**
   * The centreline sample nearest to each grid point (index j * nx + i), once
   * heights() has filled the grid: the terrain mesh asks for the same sample
   * at the same points, and does not look for it again.
   */
  nearest(): Int32Array {
    this.heights();
    return this.N;
  }

  /**
   * Ground height at (x, z): on the mesh triangles, which split each grid
   * square along the diagonal from (i+1, j) to (i, j+1).
   */
  heightAt(x: number, z: number): number {
    const C = TerrainField.CELL;
    const gx = Math.max(0, Math.min(this.nx - 1, (x - this.x0) / C));
    const gz = Math.max(0, Math.min(this.nz - 1, (z - this.z0) / C));
    const i = Math.min(this.nx - 2, Math.floor(gx)), j = Math.min(this.nz - 2, Math.floor(gz));
    const fx = gx - i, fz = gz - j;
    const b = this.at(i + 1, j), c = this.at(i, j + 1);
    if (fx + fz <= 1) {
      const a = this.at(i, j);
      return a + (b - a) * fx + (c - a) * fz;
    }
    const d = this.at(i + 1, j + 1);
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  private compute(x: number, z: number, slot: number, near?: SampleGrid, around?: number): number {
    const track = this.track, S = track.samples, n = S.length;
    let q;
    if (near) {
      q = near.closest(x, z, around);
      this.D[slot] = near.lastDistance;
      this.N[slot] = q.index;
    } else {
      // closestFar keeps its last distance as a hint for callers that sweep an area: leave it as it was
      const keep = track.lastFarDistance;
      q = track.closestFar(x, z);
      this.D[slot] = track.lastFarDistance;
      this.N[slot] = q.index;
      track.lastFarDistance = keep;
    }

    let ref = q.index;
    let d = Math.abs(q.lateral);
    // a bridge nearby: within reach of the road below, the ground is that road's
    let skipFrom = -1;
    const span = 45; // samples either side of the crossing (90 m)
    for (const c of track.crossings) {
      if ((c.x - x) ** 2 + (c.z - z) ** 2 > 120 * 120) continue;
      let best = -1, bestD = Infinity;
      for (let k = c.lower - span; k <= c.lower + span; k++) {
        const i = ((k % n) + n) % n;
        const dd = (S[i].x - x) ** 2 + (S[i].z - z) ** 2;
        if (dd < bestD) { bestD = dd; best = i; }
      }
      const low = S[best];
      const lat = Math.abs((x - low.x) * low.nx + (z - low.z) * low.nz);
      const along = Math.abs((x - low.x) * low.tx + (z - low.z) * low.tz);
      if (along > 2 || lat > track.pavedOffset(best) + TerrainField.CUTTING) continue;
      skipFrom = c.upper;
      if (low.y < S[ref].y - 3) { ref = best; d = lat; }
    }

    const roadY = S[ref].y;
    const band = track.pavedOffset(ref);
    // smooth average of the road heights around (gaussian, 60 m)
    let wsum = 0, hsum = 0;
    // (most of the landscape is further from every road than the average reaches: nothing to go through there)
    if (this.D[slot] <= AVERAGE_REACH) (near ?? track).forEachNear(x, z, AVERAGE, (k) => {
      if (k % 4) return; // every 8 m is plenty
      if (skipFrom >= 0) {
        // in the cutting under a bridge the deck above is not part of the landscape
        const gap = Math.abs(k - skipFrom);
        if (Math.min(gap, n - gap) <= span) return;
      }
      const s = S[k];
      const w = Math.exp(-((s.x - x) ** 2 + (s.z - z) ** 2) / 3600);
      wsum += w; hsum += w * s.y;
    });
    const target = wsum > 1e-6 ? hsum / wsum : roadY;
    const t = smoothstep(band + TerrainField.SHOULDER, band + TerrainField.BLEND, d);
    return (roadY - TerrainField.DROP) * (1 - t) + target * t;
  }
}
