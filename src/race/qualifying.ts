import type { RaceField } from '../opponents';
import type { RivalCar, Say, RaceState } from './state';
import type { LapSession } from './lapSession';
import { formatLap } from './records';

/**
 * Qualifying: before the race the player is alone on the track for one flying
 * lap. The opponents' laps are worked out, not driven: the lap of the speeds
 * each of them plans with (its car, its pace, the weather), a little off it
 * like every lap somebody drives. The field waits, its cars out of sight,
 * until the grid is known.
 */
export interface Qualifying {
  /** the field and the cars of the race to come */
  field: RaceField;
  cars: RivalCar[];
  /** the start of the lap that counts, null until the line is crossed */
  since: number | null;
}

/** metres before the line the player starts from: enough to be up to speed */
export const RUN_UP = 600;
/** how far off the speeds planned a driven lap comes out: on average, and by how much it varies */
const OFF_PLAN = 0.02, SPREAD = 0.006;

/** the grid (places in `racers`, 0 = the player) and the time of each; a lap that did not count starts last */
export function qualify(field: RaceField, mine: number | null, random: () => number = Math.random): { order: number[]; times: number[] } {
  const times = field.racers.map((r) => (r.ai ? r.ai.lapTime(r.car) * (1 + OFF_PLAN + SPREAD * (2 * random() - 1)) : mine ?? Infinity));
  return { order: times.map((_, k) => k).sort((a, b) => times[a] - times[b] || a - b), times };
}

/** one frame of the qualifying; `start` puts everybody on the grid decided */
export function createQualifying(deps: { state: RaceState; laps: LapSession; start: (order: number[]) => void; say: Say }) {
  const { state, laps, start, say } = deps;

  function end(mine: number | null): void {
    const q = state.qualifying;
    if (!q) return;
    const { order, times } = qualify(q.field, mine);
    const place = order.indexOf(0) + 1;
    start(order);
    const pole = times[order[0]];
    say(mine === null ? `qualifica: nessun tempo · P${place}` : place === 1 ? `pole position · ${formatLap(mine)}` : `qualifica: P${place} · ${formatLap(mine)} · pole ${formatLap(pole)}`);
  }

  return {
    frame(): void {
      const q = state.qualifying;
      if (!q) return;
      const at = laps.timer.lapStart;
      if (at === null) { q.since = null; return; }
      if (q.since === null) { q.since = at; say('giro di qualifica'); return; }
      // the line again: that was the lap, valid or not
      if (at !== q.since) end(laps.lastLap);
    },
    /** to the grid without a time */
    skip: () => end(null),
  };
}

export type QualifyingSession = ReturnType<typeof createQualifying>;
