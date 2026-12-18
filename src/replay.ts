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
  speed: number;
  slip: number;
}

const HZ = 30;

/** Rolling buffer of the last `seconds` of driving at 30 Hz. */
export class ReplayBuffer {
  private frames: ReplayFrame[] = [];
  private next = 0;

  constructor(private seconds = 120) {}

  push(f: ReplayFrame): void {
    if (f.t + 1e-6 < this.next) return;
    this.next = Math.max(this.next + 1 / HZ, f.t);
    this.frames.push(f);
    const oldest = f.t - this.seconds;
    while (this.frames.length && this.frames[0].t < oldest) this.frames.shift();
  }

  clear(): void {
    this.frames = [];
    this.next = 0;
  }

  get start(): number { return this.frames[0]?.t ?? 0; }
  get end(): number { return this.frames[this.frames.length - 1]?.t ?? 0; }
  get length(): number { return this.frames.length; }

  /** interpolated frame at time t (clamped to the buffer) */
  at(t: number): ReplayFrame | null {
    const f = this.frames;
    if (!f.length) return null;
    if (t <= f[0].t) return f[0];
    if (t >= f[f.length - 1].t) return f[f.length - 1];
    let lo = 0, hi = f.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (f[mid].t <= t) lo = mid; else hi = mid;
    }
    const a = f[lo], b = f[hi];
    const u = (t - a.t) / (b.t - a.t || 1);
    const L = (x: number, y: number) => x + (y - x) * u;
    let dh = b.h - a.h;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    return {
      t, x: L(a.x, b.x), y: L(a.y, b.y), z: L(a.z, b.z), h: a.h + dh * u, p: L(a.p, b.p), r: L(a.r, b.r),
      steer: L(a.steer, b.steer), wheel: L(a.wheel, b.wheel), rpm: L(a.rpm, b.rpm), throttle: L(a.throttle, b.throttle),
      gear: u < 0.5 ? a.gear : b.gear, speed: L(a.speed, b.speed), slip: L(a.slip, b.slip),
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
