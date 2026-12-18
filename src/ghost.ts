/**
 * Ghost of the best lap: record the car's pose during a lap, replay the best one.
 * Pure data (no Three.js) → testable. Saved per track in localStorage.
 */

export interface GhostFrame {
  /** time since the lap started (s) */
  t: number;
  /** progress along the lap (m) */
  s: number;
  x: number;
  y: number;
  z: number;
  /** heading, pitch, roll (rad) */
  h: number;
  p: number;
  r: number;
}

export interface Pose {
  x: number;
  y: number;
  z: number;
  h: number;
  p: number;
  r: number;
}

const INTERVAL = 0.05; // 20 Hz is plenty, interpolation does the rest

export class GhostRecorder {
  frames: GhostFrame[] = [];
  /** next scheduled sample time (fixed 20 Hz grid, not "time since last") */
  private next = 0;

  reset(): void {
    this.frames = [];
    this.next = 0;
  }

  record(t: number, s: number, pose: Pose): void {
    if (t + 1e-6 < this.next) return;
    this.frames.push({ t, s, ...pose });
    this.next += INTERVAL;
    if (this.next < t) this.next = t + INTERVAL; // after a pause, don't burst
  }
}

function lerpAngle(a: number, b: number, u: number): number {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * u;
}

export class Ghost {
  constructor(readonly frames: GhostFrame[], readonly lapTime: number) {}

  /** pose at lap time t (null after the end of the lap) */
  poseAt(t: number): Pose | null {
    const f = this.frames;
    if (f.length < 2 || t > f[f.length - 1].t) return null;
    let lo = 0, hi = f.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (f[mid].t <= t) lo = mid; else hi = mid;
    }
    const a = f[lo], b = f[hi];
    const u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1)));
    return {
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      z: a.z + (b.z - a.z) * u,
      h: lerpAngle(a.h, b.h, u),
      p: a.p + (b.p - a.p) * u,
      r: a.r + (b.r - a.r) * u,
    };
  }

  /** time the ghost reached progress s (for the live delta), null if unknown */
  timeAtS(s: number): number | null {
    const f = this.frames;
    if (f.length < 2 || s < f[0].s || s > f[f.length - 1].s) return null;
    let lo = 0, hi = f.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (f[mid].s <= s) lo = mid; else hi = mid;
    }
    const a = f[lo], b = f[hi];
    const u = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
    return a.t + (b.t - a.t) * u;
  }

  // ---- persistence (compact: arrays of rounded numbers) ----
  serialize(): string {
    const r = (v: number, k: number) => Math.round(v * k) / k;
    return JSON.stringify({
      v: 1,
      lap: this.lapTime,
      f: this.frames.map((q) => [r(q.t, 1000), r(q.s, 100), r(q.x, 100), r(q.y, 100), r(q.z, 100), r(q.h, 1e4), r(q.p, 1e4), r(q.r, 1e4)]),
    });
  }

  static parse(json: string): Ghost | null {
    try {
      const o = JSON.parse(json);
      if (o.v !== 1 || !Array.isArray(o.f)) return null;
      const frames: GhostFrame[] = o.f.map((a: number[]) => ({ t: a[0], s: a[1], x: a[2], y: a[3], z: a[4], h: a[5], p: a[6], r: a[7] }));
      return new Ghost(frames, o.lap);
    } catch {
      return null;
    }
  }
}

const key = (track: string) => `linee-racer:ghost:${track}`;

export function loadGhost(track: string): Ghost | null {
  try {
    const s = localStorage.getItem(key(track));
    return s ? Ghost.parse(s) : null;
  } catch {
    return null;
  }
}

export function saveGhost(track: string, ghost: Ghost): void {
  try {
    localStorage.setItem(key(track), ghost.serialize());
  } catch {
    /* storage full or disabled: ghost lives for this session only */
  }
}
