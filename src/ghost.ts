import { PHYSICS_ERA } from './physicsEra';
import { recordStorageKey } from './storage/keys';
import { browserStore, loadItem, saveItem, type Store } from './storage/store';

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
  /** throttle 0..1, brake 0..1, steering −1..1 (+ = left); absent in ghosts recorded before they were kept */
  c?: [number, number, number];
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
/** the longest lap a ghost can hold: 20 minutes at 20 Hz */
const GHOST_MAX_FRAMES = 20 * 60 * 20;
/** the longest lap accepted from a save or a file (s) */
const MAX_LAP = 3600;
/** no track is this far from the origin (m): beyond it the data is junk */
const MAX_COORD = 1e5;

export class GhostRecorder {
  frames: GhostFrame[] = [];
  /** next scheduled sample time (fixed 20 Hz grid, not "time since last") */
  private next = 0;
  /** the lap outgrew the recorder: what was recorded is not a whole lap */
  truncated = false;

  reset(): void {
    this.frames = [];
    this.next = 0;
    this.truncated = false;
  }

  record(t: number, s: number, pose: Pose, controls?: [number, number, number]): void {
    if (t + 1e-6 < this.next) return;
    if (this.frames.length >= GHOST_MAX_FRAMES) { this.truncated = true; return; }
    this.frames.push(controls ? { t, s, ...pose, c: controls } : { t, s, ...pose });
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

// ---- compact encoding (v2) ----
// Each value is rounded to a fixed step (1 ms, 1 cm, 0.1 mrad), then stored as
// the change of its change from the frame before: a car moves smoothly, so
// those are small integers. They are written as variable-length bytes and the
// bytes as base64: about a quarter of the size of the v1 list of numbers.
const SCALE = [1000, 100, 100, 100, 100, 1e4, 1e4, 1e4];
const FIELDS = SCALE.length;

function encodeFrames(frames: GhostFrame[]): string {
  const bytes: number[] = [];
  const prev = new Array<number>(FIELDS).fill(0);
  const prevD = new Array<number>(FIELDS).fill(0);
  for (const f of frames) {
    const v = [f.t, f.s, f.x, f.y, f.z, f.h, f.p, f.r];
    for (let k = 0; k < FIELDS; k++) {
      const q = Math.round(v[k] * SCALE[k]);
      const d = q - prev[k];
      const dd = d - prevD[k];
      prev[k] = q;
      prevD[k] = d;
      let n = dd >= 0 ? 2 * dd : -2 * dd - 1; // zigzag: small magnitudes, either sign
      while (n >= 128) { bytes.push((n % 128) + 128); n = Math.floor(n / 128); }
      bytes.push(n);
    }
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.slice(i, i + 8192));
  return btoa(bin);
}

function decodeFrames(data: string, count: number): GhostFrame[] | null {
  const bin = atob(data);
  const frames: GhostFrame[] = [];
  const prev = new Array<number>(FIELDS).fill(0);
  const prevD = new Array<number>(FIELDS).fill(0);
  let i = 0;
  for (let f = 0; f < count; f++) {
    const v = new Array<number>(FIELDS);
    for (let k = 0; k < FIELDS; k++) {
      let n = 0, mul = 1, b: number;
      do {
        if (i >= bin.length || mul > 2 ** 49) return null; // cut short or not a ghost
        b = bin.charCodeAt(i++);
        n += (b % 128) * mul;
        mul *= 128;
      } while (b >= 128);
      const dd = n % 2 === 0 ? n / 2 : -(n + 1) / 2;
      const d = prevD[k] + dd;
      const q = prev[k] + d;
      prevD[k] = d;
      prev[k] = q;
      v[k] = q / SCALE[k];
    }
    frames.push({ t: v[0], s: v[1], x: v[2], y: v[3], z: v[4], h: v[5], p: v[6], r: v[7] });
  }
  return i === bin.length ? frames : null;
}

// ---- the controls, beside the poses ----
// Two bytes a frame: the pedals in sixteenths, the steering in 127ths. They are
// a field of their own (`c`), which an older version of the game does not look
// at: the poses are written as they always were.
function encodeControls(frames: GhostFrame[]): string | undefined {
  if (!frames.length || !frames.every((f) => f.c)) return undefined;
  const nibble = (v: number) => Math.max(0, Math.min(15, Math.round(v * 15)));
  let bin = '';
  for (const { c } of frames) bin += String.fromCharCode(nibble(c![0]) * 16 + nibble(c![1]), 128 + Math.max(-127, Math.min(127, Math.round(c![2] * 127))));
  return btoa(bin);
}

/** puts the controls on the frames; a text that does not fit them is left out: the ghost is good without */
function decodeControls(data: unknown, frames: GhostFrame[]): void {
  if (typeof data !== 'string') return;
  let bin: string;
  try { bin = atob(data); } catch { return; }
  if (bin.length !== 2 * frames.length) return;
  frames.forEach((f, i) => {
    const pedals = bin.charCodeAt(2 * i);
    f.c = [(pedals >> 4) / 15, (pedals & 15) / 15, Math.max(-1, (bin.charCodeAt(2 * i + 1) - 128) / 127)];
  });
}

/** a lap and its frames as the game records them: anything else is refused */
function plausible(frames: GhostFrame[], lap: unknown): lap is number {
  if (typeof lap !== 'number' || !Number.isFinite(lap) || lap <= 0 || lap > MAX_LAP) return false;
  if (frames.length < 2 || frames.length > MAX_LAP * 20 + 100) return false;
  let lastT = -Infinity;
  for (const f of frames) {
    for (const v of [f.t, f.s, f.x, f.y, f.z, f.h, f.p, f.r]) if (typeof v !== 'number' || !Number.isFinite(v)) return false;
    if (f.t < lastT || Math.abs(f.x) > MAX_COORD || Math.abs(f.z) > MAX_COORD) return false;
    lastT = f.t;
  }
  // the recording starts at the line and ends at the line
  return frames[0].t >= 0 && frames[0].t <= 1 && lastT <= lap + 0.1;
}

export class Ghost {
  /** `physics`: the era of the physics it was driven with (src/physicsEra.ts) */
  constructor(readonly frames: GhostFrame[], readonly lapTime: number, readonly physics = PHYSICS_ERA) {}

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

  // ---- persistence ----
  /** compact (v2): see encodeFrames */
  serialize(): string {
    return JSON.stringify({ v: 2, phys: this.physics, lap: this.lapTime, n: this.frames.length, d: encodeFrames(this.frames), c: encodeControls(this.frames) });
  }

  /** the first format: a list of rounded numbers per frame (still read, no longer written) */
  serializeV1(): string {
    const r = (v: number, k: number) => Math.round(v * k) / k;
    return JSON.stringify({
      v: 1,
      lap: this.lapTime,
      f: this.frames.map((q) => [r(q.t, 1000), r(q.s, 100), r(q.x, 100), r(q.y, 100), r(q.z, 100), r(q.h, 1e4), r(q.p, 1e4), r(q.r, 1e4)]),
    });
  }

  /** a saved ghost, or null when the text is not one (damaged, edited, junk) */
  static parse(json: string): Ghost | null {
    try {
      const o = JSON.parse(json);
      if (!o || typeof o !== 'object') return null;
      let frames: GhostFrame[] | null = null;
      if (o.v === 1 && Array.isArray(o.f)) {
        if (!o.f.every((a: unknown) => Array.isArray(a) && a.length === FIELDS)) return null;
        frames = o.f.map((a: number[]) => ({ t: a[0], s: a[1], x: a[2], y: a[3], z: a[4], h: a[5], p: a[6], r: a[7] }));
      } else if (o.v === 2 && typeof o.d === 'string' && Number.isInteger(o.n) && o.n >= 0 && o.n <= MAX_LAP * 20 + 100) {
        frames = decodeFrames(o.d, o.n);
        if (frames) decodeControls(o.c, frames);
      }
      if (!frames || !plausible(frames, o.lap)) return null;
      // a ghost that does not say its physics is from before eras existed
      return new Ghost(frames, o.lap, Number.isInteger(o.phys) && o.phys > 0 ? o.phys : 1);
    } catch {
      return null;
    }
  }
}

const key = (track: string) => recordStorageKey('ghost', track);

export function loadGhost(track: string, store: Store | null = browserStore()): Ghost | null {
  const s = loadItem(key(track), store);
  return s ? Ghost.parse(s) : null;
}

/**
 * Save the ghost of a best lap. False when it could not be stored (storage
 * full even after dropping older ghosts, or disabled): it then lives for this
 * session only, and the caller should say so.
 */
export function saveGhost(track: string, ghost: Ghost, store: Store | null = browserStore()): boolean {
  return saveItem(key(track), ghost.serialize(), store);
}
