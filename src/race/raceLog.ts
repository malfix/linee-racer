/**
 * What happened in a race, written down as it happens: when each car passed
 * each mark of the distance, where it stopped, when it rained. The engineer
 * (./engineer.ts) reads the gaps from it, the summary (./recapScreen.ts) the
 * story.
 *
 * Distances are in laps of the race: 0 = the start line, 1.5 = half way round
 * the second lap.
 */

/** marks on a lap: a gap is known this often, and worked out in between */
export const MARKS = 20;

/** what the log looks at in a car of the race (src/opponents.ts Racer) */
export interface LogRacer {
  laps: number;
  s: number;
  crossedStart: boolean;
  /** race time at which the lap being driven began, timed to the instant */
  lapStart?: number;
  /** race time at the flag, penalty included; null while racing */
  finished: number | null;
  service?: { phase: string } | null;
}

export interface LogField<R extends LogRacer> {
  t: number;
  readonly started: boolean;
  readonly totalLaps: number;
  readonly racers: readonly R[];
  readonly weather?: { rain: number } | null;
}

interface Track { p: number; t: number; passes: number[]; stops: number[]; inPits: boolean }

export class RaceLog<R extends LogRacer> {
  private readonly tracks = new Map<R, Track>();
  /** when it rained, in laps of the leader; `to` null = it still does */
  readonly rain: { from: number; to: number | null }[] = [];

  constructor(private readonly field: LogField<R>, private readonly length: number) {
    for (const r of field.racers) this.tracks.set(r, { p: this.at(r), t: field.t, passes: [], stops: [], inPits: false });
  }

  /** laps of the race a car has done; negative on the grid */
  at(r: R): number {
    return r.crossedStart ? r.laps + r.s / this.length : r.s / this.length - 1;
  }

  /** once a frame */
  update(): void {
    const { t, started, totalLaps, racers, weather } = this.field;
    if (!started) return;
    let lead = 0;
    for (const r of racers) {
      const k = this.tracks.get(r)!, p = this.at(r);
      lead = Math.max(lead, Math.min(totalLaps, p));
      if (p > k.p) {
        for (let m = k.passes.length; m / MARKS <= p && m <= totalLaps * MARKS; m++) {
          k.passes.push(Math.max(k.t, k.t + ((t - k.t) * (m / MARKS - k.p)) / (p - k.p)));
        }
        k.p = p;
        k.t = t;
      }
      // (the line is timed to the instant, and the flag has the penalty in it)
      const line = r.laps * MARKS;
      if (r.crossedStart && r.lapStart !== undefined && r.laps < totalLaps && k.passes.length > line) k.passes[line] = r.lapStart;
      if (r.finished !== null && k.passes.length === totalLaps * MARKS + 1) k.passes[totalLaps * MARKS] = r.finished;
      const inPits = !!r.service && r.service.phase !== 'pista';
      if (inPits && !k.inPits) k.stops.push(p);
      k.inPits = inPits;
    }
    if (!weather) return;
    const now = this.rain[this.rain.length - 1], raining = weather.rain > 0.5;
    if (raining && (!now || now.to !== null)) this.rain.push({ from: lead, to: null });
    else if (!raining && now && now.to === null) now.to = lead;
  }

  /** where a car stopped, in laps */
  stopsOf(r: R): readonly number[] {
    return this.tracks.get(r)!.stops;
  }

  /** race time at which a car was `p` laps into the race; null = not there yet, or before the start line */
  timeAt(r: R, p: number): number | null {
    const { passes, p: far, t } = this.tracks.get(r)!, f = p * MARKS, m = Math.floor(f + 1e-9);
    if (m < 0 || m >= passes.length) return null;
    const rest = Math.max(0, f - m);
    if (rest < 1e-6) return passes[m];
    if (m + 1 < passes.length) return passes[m] + (passes[m + 1] - passes[m]) * rest;
    // past its last mark: between that and where it is now (cars nose to tail are closer than a mark)
    return p <= far && m < this.field.totalLaps * MARKS ? passes[m] + ((t - passes[m]) * rest) / (far * MARKS - m) : null;
  }

  /** seconds a car is behind another, now; null when that is not known (yet) */
  gap(behind: R, ahead: R): number | null {
    const then = this.timeAt(ahead, this.at(behind));
    return then === null ? null : Math.max(0, this.field.t - then);
  }

  /** how that gap has changed over the last lap (s; − = the car behind is catching up) */
  trend(behind: R, ahead: R): number | null {
    const now = this.gap(behind, ahead), p = this.at(behind) - 1;
    const a = this.timeAt(ahead, p), b = this.timeAt(behind, p);
    return now === null || a === null || b === null ? null : now - (b - a);
  }

  /** the place of a car `p` laps into the race: the cars that had got there before it; null = it has not */
  placeAt(r: R, p: number): number | null {
    const mine = this.timeAt(r, p);
    if (mine === null) return null;
    let place = 1;
    for (const o of this.field.racers) {
      if (o === r) continue;
      const theirs = this.timeAt(o, p);
      if (theirs !== null && theirs < mine) place++;
    }
    return place;
  }

  /** the time of lap `n` (1 = the first, from the start line); null when it was not completed */
  lapTime(r: R, n: number): number | null {
    const a = this.timeAt(r, n - 1), b = this.timeAt(r, n);
    return a === null || b === null ? null : b - a;
  }

  /** whether it rained at any point of lap `n` */
  rainedOn(n: number): boolean {
    return this.rain.some(({ from, to }) => from < n && (to ?? Infinity) > n - 1);
  }
}
