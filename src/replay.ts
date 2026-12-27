import type { Track } from './track/track';

/** One recorded instant of the car (enough to redraw it and replay its sound). */
export interface ReplayFrame {
  t: number;
  x: number; y: number; z: number;
  h: number; p: number; r: number;
  steer: number;
  /** wheel spin angle (rad) */
  wheel: number;
  rpm: number;
  throttle: number;
  gear: number;
  /** a gear change in progress (the engine note dips); absent in old clips */
  shifting?: boolean;
  speed: number;
  slip: number;
  /** the other cars of a race, six numbers each: x, y, z, heading, pitch, roll */
  others?: number[];
  /** the wheels of those other cars, two numbers each: steer of the front ones, spin angle (rad) */
  othersWheels?: number[];
  /** height of the road under the wheels of every car (m), four numbers each in the physics' order (FL, FR, RL, RR): the player's, then the others' */
  ground?: number[];
  /** how far off the road each of those wheels is (m, 0 = on it), as the physics had it; absent in old clips */
  off?: number[];
  /** brake and reverse lamps of every car (src/render/lightRules.ts packLamps); absent in old clips */
  lamps?: number;
  /** the car was put here since the frame before (back on the track, a new start): it did not drive here */
  put?: boolean;
}

const HZ = 30;
/** a lap is kept whole however long it takes, up to this many frames (20 minutes) */
const MAX_FRAMES = 20 * 60 * HZ;

function turn(a: number, b: number, u: number): number {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * u;
}

/** Rolling buffer of the last `seconds` of driving at 30 Hz. */
export class ReplayBuffer {
  private frames: ReplayFrame[] = [];
  private next = 0;
  /**
   * Frames from this time on are kept even when older than `seconds`: set it
   * to the start of the lap being driven, so that a lap longer than the
   * buffer can still be replayed whole. null = plain rolling buffer.
   */
  keepFrom: number | null = null;

  constructor(private seconds = 120) {}

  /** true when a frame at time t would be stored (lets the caller skip building it) */
  due(t: number): boolean {
    return t + 1e-6 >= this.next;
  }

  push(f: ReplayFrame): void {
    if (!this.due(f.t)) return;
    this.next = Math.max(this.next + 1 / HZ, f.t);
    this.frames.push(f);
    const oldest = Math.min(f.t - this.seconds, this.keepFrom ?? Infinity);
    let drop = 0;
    while (drop < this.frames.length && this.frames[drop].t < oldest) drop++;
    drop = Math.max(drop, this.frames.length - MAX_FRAMES);
    if (drop > 0) this.frames.splice(0, drop);
  }

  clear(): void {
    this.frames = [];
    this.next = 0;
    this.keepFrom = null;
  }

  get start(): number { return this.frames[0]?.t ?? 0; }
  get end(): number { return this.frames[this.frames.length - 1]?.t ?? 0; }
  get length(): number { return this.frames.length; }

  /**
   * A copy of the frames between two times, independent of this buffer (it
   * does not roll): the last lap stays replayable after it has left the
   * buffer. null when the buffer no longer holds that whole span.
   */
  slice(t0: number, t1: number): ReplayBuffer | null {
    const f = this.frames;
    if (!f.length || t1 <= t0 || f[0].t > t0 + 2 / HZ || f[f.length - 1].t < t1 - 2 / HZ) return null;
    const clip = new ReplayBuffer(Infinity);
    clip.frames = f.filter((q) => q.t >= t0 - 1 / HZ && q.t <= t1 + 1 / HZ);
    return clip.frames.length >= 2 ? clip : null;
  }

  /** the last frame at or before time t (the first one, before them all) */
  private indexAt(t: number): number {
    const f = this.frames;
    let lo = 0, hi = f.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (f[mid].t <= t) lo = mid; else hi = mid;
    }
    return lo;
  }

  /** the car was put somewhere else between these two times, in either order */
  jumps(t0: number, t1: number): boolean {
    const f = this.frames, last = this.indexAt(Math.max(t0, t1));
    for (let i = this.indexAt(Math.min(t0, t1)); i < last; i++) if (f[i + 1].put) return true;
    return false;
  }

  /**
   * The way the car went at time t, by components (m/s): from where it was up
   * to `span` seconds before and after, never across a jump. In a slide it is
   * not the way of the nose, which is all a frame keeps.
   */
  way(t: number, span: number): [number, number] {
    const f = this.frames;
    if (!f.length) return [0, 0];
    const i = this.indexAt(t);
    let from = i, to = i;
    while (from > 0 && f[from].t > t - span && !f[from].put) from--;
    while (to < f.length - 1 && f[to].t < t + span && !f[to + 1].put) to++;
    const a = this.at(Math.max(f[from].t, t - span))!, b = this.at(Math.min(f[to].t, t + span))!, dt = b.t - a.t;
    return dt > 1e-3 ? [(b.x - a.x) / dt, (b.z - a.z) / dt] : [0, 0];
  }

  /** interpolated frame at time t (clamped to the buffer); up to a jump, the last one before it */
  at(t: number): ReplayFrame | null {
    const f = this.frames;
    if (!f.length) return null;
    if (t <= f[0].t) return f[0];
    if (t >= f[f.length - 1].t) return f[f.length - 1];
    const lo = this.indexAt(t), a = f[lo], b = f[lo + 1];
    if (b.put) return a;
    const u = (t - a.t) / (b.t - a.t || 1);
    const L = (x: number, y: number) => x + (y - x) * u;
    let others: number[] | undefined;
    if (a.others && b.others && a.others.length === b.others.length) {
      const ao = a.others, bo = b.others;
      // every fourth of six numbers is a heading: it turns the short way
      others = ao.map((v, i) => (i % 6 === 3 ? turn(v, bo[i], u) : L(v, bo[i])));
    }
    /** a list of plain numbers, one by one; absent when either frame has none, or of another length */
    const list = (p?: number[], q?: number[]) => (p && q && p.length === q.length ? p.map((v, i) => L(v, q[i])) : undefined);
    return {
      t, x: L(a.x, b.x), y: L(a.y, b.y), z: L(a.z, b.z), h: turn(a.h, b.h, u), p: L(a.p, b.p), r: L(a.r, b.r),
      steer: L(a.steer, b.steer), wheel: L(a.wheel, b.wheel), rpm: L(a.rpm, b.rpm), throttle: L(a.throttle, b.throttle),
      gear: u < 0.5 ? a.gear : b.gear, shifting: u < 0.5 ? a.shifting : b.shifting, speed: L(a.speed, b.speed), slip: L(a.slip, b.slip), others,
      othersWheels: list(a.othersWheels, b.othersWheels), ground: list(a.ground, b.ground), off: list(a.off, b.off),
      lamps: u < 0.5 ? a.lamps : b.lamps,
    };
  }
}

export interface TvCamera {
  /** progress along the lap of the camera's reference point */
  s: number;
  x: number; y: number; z: number;
}

/** TV cameras every `spacing` metres, alternating sides, outside the paved area. */
export function tvCameras(track: Track, spacing = 120): TvCamera[] {
  const n = Math.max(4, Math.round(track.length / spacing));
  const cams: TvCamera[] = [];
  for (let k = 0; k < n; k++) {
    const s = (k * track.length) / n;
    const i = track.indexAtS(s);
    const smp = track.samples[i];
    const side = k % 2 === 0 ? 1 : -1;
    const lat = side * (track.pavedOffset(i) + 7);
    cams.push({ s, x: smp.x + smp.nx * lat, y: smp.y + 3.5, z: smp.z + smp.nz * lat });
  }
  return cams;
}

/**
 * The camera watching the car: the first one ahead of it, kept until the car
 * is 25 m past it (it films the car arriving and going by).
 */
export function pickTvCamera(cams: TvCamera[], carS: number, trackLength: number): number {
  let best = 0, bestAhead = Infinity;
  cams.forEach((c, i) => {
    let ahead = c.s - carS;
    while (ahead < -25) ahead += trackLength;
    while (ahead >= trackLength - 25) ahead -= trackLength;
    if (ahead < bestAhead) { bestAhead = ahead; best = i; }
  });
  return best;
}

/** field of view (deg) that keeps the car about the same size on screen */
export function tvFov(distance: number): number {
  return Math.max(6, Math.min(55, (2 * Math.atan(5 / Math.max(1, distance)) * 180) / Math.PI));
}
