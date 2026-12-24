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

/**
 * A race called while cars are still racing inside the player's time penalty:
 * `me` has taken the flag, and each car still on its way is given, once and
 * for all, the time it was heading for (`at`).
 */
export interface Called<R extends Runner> { me: R; at: Map<R, number> }

/**
 * Call the race for `me`, which has taken the flag with a penalty that lies
 * beyond the clock: the player's penalised time is measured, and every car
 * still racing is classified against it on the time it is heading for at its
 * average pace. The call is final: `classify` given it never moves `me`,
 * whatever those cars then do, so the place, the points and the statistics
 * settled on it agree with every later picture of the results.
 * Nothing is called (an empty `at`) when the clock has passed the player's time.
 */
export function callRace<R extends Runner>(racers: R[], me: R, race: { totalLaps: number; length: number; t: number }): Called<R> {
  const at = new Map<R, number>();
  if (me.finished !== null && me.finished > race.t) {
    for (const r of racers) if (r.finished === null) at.set(r, expected(r, race));
  }
  return { me, at };
}

export function classify<R extends Runner>(
  racers: R[], race: { totalLaps: number; length: number; t: number },
  /** the race as it was called for the player (callRace): their place is the one settled then */
  called?: Called<R> | null,
): ResultRow<R>[] {
  const L = race.length;
  /**
   * The time a car is classified on: the one measured at the flag. A car the
   * race was called on keeps the time it was heading for, unless the measured
   * one leaves it on the same side of the player.
   */
  const timeOf = (r: R): number | null => {
    const c = called?.at.get(r);
    const mine = called?.me.finished;
    if (c === undefined || mine == null) return r.finished;
    return r.finished !== null && (r.finished < mine) === (c < mine) ? r.finished : c;
  };
  const order = [...racers].sort((a, b) => {
    const ta = timeOf(a), tb = timeOf(b);
    if (ta !== null && tb !== null) return ta === tb ? 0 : ta - tb;
    // a time with a penalty can lie in the future: a car still racing that is
    // on its way to the line before then is ahead
    if (ta !== null) return ta > race.t && expected(b, race) < ta ? 1 : -1;
    if (tb !== null) return tb > race.t && expected(a, race) < tb ? -1 : 1;
    return covered(b, L) - covered(a, L);
  });
  const first = order[0] ? timeOf(order[0]) : null;
  const winner = first !== null && Number.isFinite(first) ? first : null;
  let fastest: number | null = null;
  for (const r of order) if (r.best !== null && (fastest === null || r.best < fastest)) fastest = r.best;

  return order.map((r, i) => {
    const base = { pos: i + 1, racer: r, best: r.best === null ? '—' : formatLap(r.best), fastest: fastest !== null && r.best === fastest };
    const t = timeOf(r);
    if (t !== null && t !== r.finished) {
      // classified on the time it was heading for when the race was called: an estimate, and said so
      const running = r.finished === null;
      if (!Number.isFinite(t) || winner === null) return { ...base, time: 'IN GARA', running };
      return { ...base, time: i === 0 ? `~${formatLap(t)}` : `~+${(t - winner).toFixed(1)}`, running };
    }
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
