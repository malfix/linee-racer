import type { Ghost } from './ghost';
import type { Corner } from './track/corners';

/**
 * Two laps compared metre by metre: where the time went, corner by corner,
 * and what was done differently there. Pure logic; src/race/analysisScreen.ts
 * draws it.
 *
 * A lap is a ghost (src/ghost.ts): place and time twenty times a second and,
 * since the ghosts carry them, the controls. Both laps are read again at the
 * same points of the road, one every STEP metres, so they can be put side by side.
 */
export const STEP = 5;

export interface LapTrace {
  /** time from the line at each point (s) */
  t: Float32Array;
  /** speed (m/s) */
  v: Float32Array;
  /** pedals 0..1 and steering −1..1 (+ = left); null for a lap recorded before ghosts had them */
  throttle: Float32Array | null;
  brake: Float32Array | null;
  steer: Float32Array | null;
}

export interface SectionReport {
  /** number of the corner along the lap, from 1 */
  corner: number;
  /** +1 = left, −1 = right */
  dir: number;
  /** the stretch of road that belongs to it: from half way down the straight before to half way down the one after (m) */
  from: number;
  to: number;
  /** time lost here against the other lap (s, − = gained) */
  lost: number;
  /** what was done differently, the most telling first (Italian, src/i18n translates) */
  why: string[];
}

export interface Analysis {
  lap: LapTrace;
  ref: LapTrace;
  /** how far behind the other lap at each point (s) */
  delta: Float32Array;
  sections: SectionReport[];
}

/** differences smaller than these are the noise of the recording, not the driving */
const LOST_MIN = 0.03;
const METRES_MIN = 8;
const KMH_MIN = 3;
/** a pedal pressed this much counts: braking has begun, the throttle is open */
const BRAKING = 0.15;
const ON_THROTTLE = 0.5;

/** a lap read every STEP metres; null when the recording does not hold a whole lap */
export function traceOf(ghost: Ghost, length: number): LapTrace | null {
  const f = ghost.frames, n = Math.floor(length / STEP) + 1;
  if (f.length < 20) return null;
  // progress only ever goes on: a car that slid back a little keeps the furthest it had got to
  const s: number[] = [];
  let far = -Infinity;
  for (const q of f) s.push((far = Math.max(far, q.s)));
  if (s[0] > 0.05 * length || far < 0.95 * length) return null;
  /** speed at a frame: the road covered over two frames either side */
  const speed = f.map((_, i) => {
    const a = Math.max(0, i - 2), b = Math.min(f.length - 1, i + 2);
    let d = 0;
    for (let k = a; k < b; k++) d += Math.hypot(f[k + 1].x - f[k].x, f[k + 1].z - f[k].z);
    return d / Math.max(1e-3, f[b].t - f[a].t);
  });
  const controls = f.every((q) => q.c !== undefined);
  const make = () => new Float32Array(n);
  const out = { t: make(), v: make(), throttle: controls ? make() : null, brake: controls ? make() : null, steer: controls ? make() : null };
  let j = 0;
  for (let k = 0; k < n; k++) {
    const at = k * STEP;
    while (j < f.length - 2 && s[j + 1] < at) j++;
    const u = Math.max(0, Math.min(1, (at - s[j]) / (s[j + 1] - s[j] || 1)));
    const mix = (a: number, b: number) => a + (b - a) * u;
    out.t[k] = at > s[f.length - 1] ? ghost.lapTime : mix(f[j].t, f[j + 1].t);
    out.v[k] = mix(speed[j], speed[j + 1]);
    if (controls) {
      const a = f[j].c!, b = f[j + 1].c!;
      out.throttle![k] = mix(a[0], b[0]);
      out.brake![k] = mix(a[1], b[1]);
      out.steer![k] = mix(a[2], b[2]);
    }
  }
  return out;
}

/** first point from `a` to `b` where a control stays over a level for two points (m), null if nowhere */
function firstOver(x: Float32Array, a: number, b: number, level: number): number | null {
  for (let k = Math.max(0, a); k < b && k + 1 < x.length; k++) if (x[k] > level && x[k + 1] > level) return k * STEP;
  return null;
}

/** the lap `ghost` against `reference`, both of a track of this length with these corners; null when either is not whole */
export function analyse(ghost: Ghost, reference: Ghost, length: number, corners: readonly Corner[]): Analysis | null {
  const lap = traceOf(ghost, length), ref = traceOf(reference, length);
  if (!lap || !ref) return null;
  const n = lap.t.length;
  const delta = lap.t.map((t, k) => t - ref.t[k]);
  // the whole difference is there at the line, whatever the last metres of the recordings say
  delta[n - 1] = ghost.lapTime - reference.lapTime;
  const at = (s: number) => Math.max(0, Math.min(n - 1, Math.round(s / STEP)));
  /** (a corner across the line ends after it: it is the last one of the lap, up to the line) */
  const ends = corners.map((c) => (c.endS < c.startS ? length : c.endS));

  const sections = corners.map((c, i): SectionReport => {
    const from = i === 0 ? 0 : (ends[i - 1] + c.startS) / 2;
    const to = i === corners.length - 1 ? length : (ends[i] + corners[i + 1].startS) / 2;
    const a = at(from), b = i === corners.length - 1 ? n - 1 : at(to);
    const lost = delta[b] - delta[a];
    const reasons: { weight: number; text: string }[] = [];

    /** the slowest point in the bend */
    const slowest = (x: LapTrace): number => {
      let best = at(c.startS);
      for (let k = best; k <= at(ends[i] + 15); k++) if (x.v[k] < x.v[best]) best = k;
      return best;
    };
    const apex = slowest(lap), apexRef = slowest(ref);
    const slower = (ref.v[apexRef] - lap.v[apex]) * 3.6;
    if (slower > KMH_MIN) reasons.push({ weight: slower / 5, text: `${Math.round(slower)} km/h in meno a centro curva` });
    if (lap.brake && ref.brake && lap.throttle && ref.throttle) {
      const mine = firstOver(lap.brake, a, apex, BRAKING), theirs = firstOver(ref.brake, a, apexRef, BRAKING);
      if (mine !== null && theirs !== null) {
        const early = theirs - mine;
        if (early > METRES_MIN) reasons.push({ weight: early / 15, text: `freni ${Math.round(early)} m prima` });
        // later on the brakes is only a fault when the bend pays for it
        else if (-early > METRES_MIN && slower > KMH_MIN) reasons.push({ weight: -early / 15, text: `freni ${Math.round(-early)} m dopo e arrivi lungo` });
      } else if (mine !== null) reasons.push({ weight: 1, text: 'freni dove si passa senza' });
      const open = firstOver(lap.throttle, apex, b, ON_THROTTLE), openRef = firstOver(ref.throttle, apexRef, b, ON_THROTTLE);
      if (open !== null && openRef !== null && open - openRef > METRES_MIN) reasons.push({ weight: (open - openRef) / 12, text: `gas ${Math.round(open - openRef)} m dopo` });
    }
    const exit = (ref.v[b] - lap.v[b]) * 3.6;
    if (exit > KMH_MIN) reasons.push({ weight: exit / 8, text: `${Math.round(exit)} km/h in meno in uscita` });
    return {
      corner: i + 1, dir: c.dir, from, to, lost,
      why: lost > LOST_MIN ? reasons.sort((x, y) => y.weight - x.weight).slice(0, 2).map((r) => r.text) : [],
    };
  });
  return { lap, ref, delta, sections };
}

/** the corners that cost most, the dearest first */
export function worstSections(a: Analysis, count = 5): SectionReport[] {
  return a.sections.filter((s) => s.lost > LOST_MIN).sort((x, y) => y.lost - x.lost).slice(0, count);
}
