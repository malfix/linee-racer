/**
 * Lap timing and lap validity for the player's car. Pure logic: it is fed the
 * car's progress along the lap and the clock once per rendered frame.
 *
 * Rules:
 * - the first crossing of the line starts timing; every later one ends a lap;
 * - a lap counts only if the car went through the middle of the lap (40-60%),
 *   was never put back on the track, never left it with all four wheels and
 *   never jumped along the lap (a cut across the infield);
 * - the crossing time is the one a timing line measured inside the physics
 *   steps when the caller has it, otherwise it is interpolated between the two
 *   frames around the line: a lap time does not depend on the frame rate.
 */

/** the line was crossed between two positions along a lap of length L */
export function crossedLine(lastS: number, s: number, L: number): 'forward' | 'backward' | null {
  if (lastS > 0.8 * L && s < 0.2 * L) return 'forward';
  if (lastS < 0.2 * L && s > 0.8 * L) return 'backward';
  return null;
}

/** progress cannot change by more than this between two frames (m): 10 m is 360 km/h at 10 fps */
export const MAX_STEP = 50;

export interface CompletedLap {
  /** lap time (s) */
  time: number;
  /** clock at the two crossings (for the replay) */
  t0: number;
  t1: number;
}

export type LapEvent =
  /** the line was crossed: a valid lap ended (or none did), and a new lap starts */
  | { kind: 'line'; lap: CompletedLap | null }
  /** the car jumped along the lap: the lap in progress is void */
  | { kind: 'jump' };

export class LapTimer {
  /** clock at the last crossing, null until the first one */
  lapStart: number | null = null;
  /** false once the lap in progress cannot count any more */
  clean = false;
  private halfway = false;
  private lastS: number | null = null;
  private lastT = 0;

  constructor(readonly length: number) {}

  /** time into the lap in progress, null before the first crossing */
  lapTime(t: number): number | null {
    return this.lapStart === null ? null : t - this.lapStart;
  }

  /** a lap is being timed and can no longer count */
  get voided(): boolean {
    return this.lapStart !== null && !this.clean;
  }

  /**
   * Feed the position (0..length) and the clock; returns what happened, if anything.
   * `crossedAt`: the instant the start line was crossed as a timing line saw it
   * inside the physics steps (src/track/timing.ts). When it falls in this
   * frame it replaces the interpolation between the two frames.
   */
  update(s: number, t: number, crossedAt?: number): LapEvent | null {
    const L = this.length;
    const lastS = this.lastS, lastT = this.lastT;
    this.lastS = s;
    this.lastT = t;
    if (lastS === null) return null;
    let step = s - lastS;
    if (step > L / 2) step -= L;
    if (step < -L / 2) step += L;
    if (Math.abs(step) > MAX_STEP) {
      // not driven: whatever line or half-way point lies in between does not count
      const was = this.clean;
      this.clean = false;
      return was ? { kind: 'jump' } : null;
    }
    let ev: LapEvent | null = null;
    const dir = crossedLine(lastS, s, L);
    if (dir === 'forward') {
      const before = L - lastS;
      const between = lastT + (t - lastT) * (before / Math.max(1e-9, before + s));
      // the timing line and the progress along the lap can see the crossing one
      // frame apart: an instant from before the lap in progress is never used
      const usable = crossedAt !== undefined && crossedAt <= t && (this.lapStart === null || crossedAt > this.lapStart);
      const at = usable ? crossedAt : between;
      const lap = this.lapStart !== null && this.halfway && this.clean
        ? { time: at - this.lapStart, t0: this.lapStart, t1: at }
        : null;
      this.lapStart = at;
      this.halfway = false;
      this.clean = true;
      ev = { kind: 'line', lap };
    } else if (dir === 'backward') {
      this.halfway = false; // reversing over the line does not shorten the lap
    }
    if (s > 0.4 * L && s < 0.6 * L) this.halfway = true;
    return ev;
  }

  /** the lap in progress no longer counts (off the track); the clock keeps running */
  voidLap(): void {
    this.clean = false;
  }

  /** the car was put back on the track: the lap is void and the move is not a crossing */
  teleported(): void {
    this.clean = false;
    this.lastS = null;
  }

  /** back to "before the first crossing" (session restart) */
  reset(): void {
    this.lapStart = null;
    this.clean = false;
    this.halfway = false;
    this.lastS = null;
  }

  /** start a lap now without a crossing (debug sessions that begin mid-lap) */
  begin(t: number): void {
    this.lapStart = t;
    this.clean = true;
  }
}
