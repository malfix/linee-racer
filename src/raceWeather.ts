import { seeded } from './championship/standings';

/**
 * Weather that turns during a race: rain comes, or it stops, and the road
 * takes its time to follow. It runs on the distance the leader has covered and
 * not on the clock, so a race of three laps and one of ten, of a slow car and
 * of a fast one, have the turn at the same point of their story. A seed says
 * all of it: the same seed is the same weather.
 */

/** the weather a race is started with; variabile: it turns during it (there is nothing to turn in a practice, which is dry) */
export const WEATHERS = ['asciutto', 'pioggia', 'variabile'] as const;
export type Weather = (typeof WEATHERS)[number];

/** the weather turns between these shares of the race: a stop still has laps to pay for itself */
const TURN_FROM = 0.25, TURN_TO = 0.5;
/** a race this long may see it turn back, this much of the race later */
const TWO_TURNS_LAPS = 8, BACK_AFTER = 0.33;
/** a race may begin in the rain */
const WET_START = 0.4;
/** laps the road takes to be soaked, and to dry, in a race of LONG laps or more; a shorter one has quicker weather */
const SOAKING = 0.5, DRYING = 1.2, LONG = 4;
/** the rain comes and goes over this many laps; the clouds are seen this long before */
const EASE = 0.12, CLOUDS = 0.6;
/** everything changes in steps: the opponents work their speeds out again at each of the wetness's */
const STEP = 0.05;

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const step = (x: number): number => Math.round(x / STEP) * STEP;

export class RaceWeather {
  /** it rains at the start */
  readonly wetStart: boolean;
  /** laps of the leader at which it changes */
  readonly turns: readonly number[];
  private readonly scale: number;
  /** laps the leader has covered */
  private p = 0;

  constructor(readonly seed: number, readonly totalLaps: number) {
    this.wetStart = seeded(seed, 501) < WET_START;
    const first = totalLaps * (TURN_FROM + (TURN_TO - TURN_FROM) * seeded(seed, 502));
    this.turns = totalLaps >= TWO_TURNS_LAPS && seeded(seed, 503) < 0.5 ? [first, first + BACK_AFTER * totalLaps] : [first];
    this.scale = clamp01(totalLaps / LONG);
  }

  /** the leader has covered this many laps (it never goes back) */
  advance(laps: number): void {
    this.p = Math.max(this.p, Math.min(this.totalLaps, laps));
  }

  /** whether it rains, `p` laps into the race */
  private raining(p: number): boolean {
    return this.turns.filter((t) => p >= t).length % 2 === 1 ? !this.wetStart : this.wetStart;
  }

  /** water on the road there, 0..1 */
  private wetAt(p: number): number {
    let wet = this.wetStart ? 1 : 0, from = 0;
    for (const t of [...this.turns, Infinity]) {
      const laps = (Math.min(p, t) - from) / this.scale;
      wet = clamp01(wet + (this.raining(from) ? laps / SOAKING : -laps / DRYING));
      if (p <= t) break;
      from = t;
    }
    return wet;
  }

  /** the last change there has been, and the next one, seen from now */
  private get last(): number | undefined { return this.turns.filter((t) => t <= this.p).pop(); }
  private get next(): number | undefined { return this.turns.find((t) => t > this.p); }

  /** how hard it rains now, 0..1 */
  get rain(): number {
    const now = this.raining(this.p), eased = this.last === undefined ? 1 : clamp01((this.p - this.last) / (EASE * this.scale));
    return step(now ? eased : this.last === undefined ? 0 : 1 - eased);
  }

  /** water on the road now, 0..1, in steps */
  get wet(): number {
    return step(this.wetAt(this.p));
  }

  /** how grey the sky is, 0..1: it closes before the rain, and opens after it */
  get clouds(): number {
    const span = CLOUDS * this.scale;
    if (this.raining(this.p)) return 1;
    const coming = this.next === undefined ? 0 : clamp01(1 - (this.next - this.p) / span);
    return step(Math.max(coming, this.last === undefined ? 0 : clamp01(1 - (this.p - this.last) / span)));
  }

  /** the sky says that it is about to rain */
  get closing(): boolean {
    return !this.raining(this.p) && this.next !== undefined && this.next - this.p < CLOUDS * this.scale;
  }

  /**
   * The water a driver counts on from `from` to `to` laps of the race, on
   * average, with the weather staying as it is now: the next change is
   * nobody's to know.
   */
  outlook(from: number, to: number): number {
    const rains = this.raining(this.p), here = this.wetAt(this.p);
    const at = (p: number) => {
      const laps = Math.max(0, p - this.p) / this.scale;
      return clamp01(here + (rains ? laps / SOAKING : -laps / DRYING));
    };
    const n = 8;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += at(from + ((i + 0.5) / n) * Math.max(0, to - from));
    return sum / n;
  }
}
