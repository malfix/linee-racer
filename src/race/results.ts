import { formatLap } from './records';

/**
 * The classification of a race, at the flag and while the cars behind the
 * player are still coming in. Pure logic over what each car has done so far.
 */
export interface Runner {
  laps: number;
  /** progress along the lap in progress (m) */
  s: number;
  /** has crossed the line after the start (the grid is behind it) */
  crossedStart: boolean;
  /** race time at the flag (penalty included), null while racing */
  finished: number | null;
  /** seconds of penalty inside `finished` (or to be added at the flag) */
  penalty?: number;
  /** best race lap (s) */
  best: number | null;
}

export interface ResultRow<R extends Runner> {
  pos: number;
  racer: R;
  /**
   * The winner's race time; for the others the gap to the winner: '+3.214'
   * at the flag, '+1 GIRO' when lapped, '~+12.3' estimated while still on
   * the way to the line.
   */
  time: string;
  /** still racing: `time` is an estimate */
  running: boolean;
  /** best race lap as text, '—' if none */
  best: string;
  /** this car set the fastest lap of the race */
  fastest: boolean;
}

/** metres raced since the start line (negative on the grid) */
function covered(r: Runner, L: number): number {
  return r.crossedStart ? r.laps * L + r.s : r.s - L;
}

/**
 * When a car still racing would take the flag at its average pace so far
 * (never before now); Infinity if it has not moved.
 */
function expected<R extends Runner>(r: R, race: { totalLaps: number; length: number; t: number }): number {
  const done = covered(r, race.length);
  const pace = done > 1 && race.t > 0 ? done / race.t : 0;
  if (pace <= 0) return Infinity;
  return Math.max(race.t, race.t + (race.totalLaps * race.length - done) / pace) + (r.penalty ?? 0);
}

/**
 * True when no car still racing can change the place of `me`, which has
 * taken the flag: without a penalty that is at once; with one, when the
 * clock has passed its penalised time or everybody is in.
 */
export function placeSettled<R extends Runner>(racers: R[], me: R, t: number): boolean {
  if (me.finished === null) return false;
  return t >= me.finished || racers.every((r) => r.finished !== null);
}

export function classify<R extends Runner>(racers: R[], race: { totalLaps: number; length: number; t: number }): ResultRow<R>[] {
  const L = race.length;
  const order = [...racers].sort((a, b) => {
    if (a.finished !== null && b.finished !== null) return a.finished - b.finished;
    // a time with a penalty can lie in the future: a car still racing that is
    // on its way to the line before then is ahead
    if (a.finished !== null) return a.finished > race.t && expected(b, race) < a.finished ? 1 : -1;
    if (b.finished !== null) return b.finished > race.t && expected(a, race) < b.finished ? -1 : 1;
    return covered(b, L) - covered(a, L);
  });
  const winner = order[0]?.finished ?? null;
  let fastest: number | null = null;
  for (const r of order) if (r.best !== null && (fastest === null || r.best < fastest)) fastest = r.best;

  return order.map((r, i) => {
    const base = { pos: i + 1, racer: r, best: r.best === null ? '—' : formatLap(r.best), fastest: fastest !== null && r.best === fastest };
    if (r.finished !== null) {
      const time = i === 0 || winner === null ? formatLap(r.finished) : `+${(r.finished - winner).toFixed(3)}`;
      return { ...base, time, running: false };
    }
    if (winner === null) return { ...base, time: 'IN GARA', running: true };
    const done = covered(r, L);
    const left = race.totalLaps * L - done;
    const lapsDown = Math.floor(left / L);
    if (lapsDown >= 1) return { ...base, time: `+${lapsDown} ${lapsDown === 1 ? 'GIRO' : 'GIRI'}`, running: true };
    // on the last lap: where it would finish at its average pace so far
    const pace = done > 1 && race.t > 0 ? done / race.t : 0;
    if (pace <= 0) return { ...base, time: 'IN GARA', running: true };
    const gap = Math.max(race.t, race.t + left / pace) - winner;
    return { ...base, time: `~+${gap.toFixed(1)}`, running: true };
  });
}
