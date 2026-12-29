import type { Track } from './track/track';

/**
 * The pit lane of a circuit, worked out from its data like the pit building
 * (src/track/scenery.ts): a strip beside the start straight, on the inside of
 * the lap. Between walls, or where another part of the road runs close by,
 * there is no room beside it, and the lane is the edge of the road itself.
 *
 * A car in the lane is not driven: it is carried along it (RaceField.carry),
 * so the stop is the same on every circuit and for every car.
 */

/** speed in the lane (m/s): 80 km/h */
export const PIT_SPEED = 80 / 3.6;
/** the lane beside the road: from the edge of the asphalt to its middle; along the inside of the road's edge (m) */
const BESIDE = 5, WITHIN = 1.7;
/** over how many metres a car moves across into the lane and out of it */
export const MERGE = 45;
/** how far before and after the line the lane may reach, and must at least (m) */
const BEFORE = [280, 170], AFTER = [150, 70];
/** a bend tighter than this is no place for the ends of the lane (m) */
const BEND = 90;
/** where the car leaves the lane: this far from the edge of the road (m) */
const REJOIN = 2.2;

export class PitLane {
  /** +1 = to the left of the road, −1 = right */
  readonly side: number;
  /** the lane has its own strip beside the road */
  readonly beside: boolean;
  /** start of the lane, metres along the lap, and its length */
  readonly entry: number;
  readonly length: number;
  private readonly before: number;

  constructor(private readonly track: Track, private readonly boxes: number) {
    const S = track.samples, n = S.length, L = track.length, ds = L / n;
    let turn = 0;
    for (const s of S) turn += s.k;
    const inside = turn >= 0 ? 1 : -1;
    /** straight enough from the line, going `dir`, up to how far */
    const reach = (dir: number, [most, least]: number[]): number => {
      let d = least;
      while (d < Math.min(most, L / 4) && Math.abs(S[(((Math.round((dir * d) / ds) % n) + n) % n)].k) < 1 / BEND) d += ds;
      return d;
    };
    this.before = reach(-1, BEFORE);
    this.length = this.before + reach(1, AFTER);
    this.entry = L - this.before;
    const free = (side: number): boolean => {
      if (track.hasWalls) return false;
      for (let u = 0; u <= this.length; u += 10) {
        const i = track.indexAtS((this.entry + u) % L), s = S[i], lat = side * (s.hw + BESIDE);
        if (Math.abs(s.k) * (s.hw + BESIDE) > 0.8 || track.isDeck(i)) return false;
        const x = s.x + s.nx * lat, z = s.z + s.nz * lat;
        for (let j = 0; j < n; j += 4) {
          const o = S[j], apart = Math.min(Math.abs(j - i), n - Math.abs(j - i)) * ds;
          if (apart > 60 && (o.x - x) ** 2 + (o.z - z) ** 2 < (o.hw + 6) ** 2) return false;
        }
      }
      return true;
    };
    this.beside = free(inside) || free(-inside);
    this.side = this.beside && !free(inside) ? -inside : inside;
  }

  /** how far across the road the lane is, `u` metres into it (+ = left of the centreline) */
  across(u: number): number {
    const hw = this.track.halfWidth(this.track.indexAtS((this.entry + u) % this.track.length));
    return this.side * (this.beside ? hw + BESIDE : hw - WITHIN);
  }

  /** where a car joins the road again, across it */
  get rejoin(): number {
    return this.side * (this.track.halfWidth(this.track.indexAtS((this.entry + this.length) % this.track.length)) - REJOIN);
  }

  /** the box of car `k`: metres into the lane; the first is the furthest on, and all are before the line */
  box(k: number): number {
    const last = this.before - 12, first = MERGE + 12;
    return last - (Math.min(k, this.boxes - 1) * (last - first)) / Math.max(1, this.boxes - 1);
  }

  /** place and heading of a car `u` metres into the lane, that came into it `from` metres across the road */
  pose(u: number, from: number): { x: number; z: number; heading: number } {
    const at = (d: number): [number, number] => {
      const { samples: S, length: L } = this.track, n = S.length;
      const f = ((((this.entry + d) % L) + L) % L) / (L / n), i = Math.floor(f) % n, w = f - Math.floor(f);
      const a = S[i], b = S[(i + 1) % n];
      const smooth = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
      const lane = this.across(d);
      const lat = from + (lane - from) * smooth(d / MERGE) + (this.rejoin - lane) * smooth((d - (this.length - MERGE)) / MERGE);
      return [a.x + (b.x - a.x) * w + (a.nx + (b.nx - a.nx) * w) * lat, a.z + (b.z - a.z) * w + (a.nz + (b.nz - a.nz) * w) * lat];
    };
    const [x, z] = at(u), [x0, z0] = at(u - 1), [x1, z1] = at(u + 1);
    return { x, z, heading: Math.atan2(x1 - x0, z1 - z0) };
  }

  /** the place across the road a car would have come from, that is `lat` across it `u` metres into the lane (before MERGE) */
  origin(u: number, lat: number): number {
    const c = Math.max(0, Math.min(0.98, u / MERGE)), done = c * c * (3 - 2 * c);
    return (lat - this.across(u) * done) / (1 - done);
  }

  /** metres of road from a place of the lap to the entry (0..length of the lap) */
  toEntry(s: number): number {
    const L = this.track.length;
    return (((this.entry - s) % L) + L) % L;
  }
}
