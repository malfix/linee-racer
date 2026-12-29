/**
 * The race lengths offered on the mode screen, in laps. The first is the
 * short race: one lap, a few minutes even with the slowest car on the longest
 * circuit, so a first race is over before it gets lonely.
 */
export const RACE_LAPS = [1, 3, 5] as const;

/** the long race, where tyres and fuel have time to matter, and the minutes it may last to be offered: no race is endless */
export const LONG_RACE = 10;
const LONG_RACE_MINUTES = 45;

/** the race lengths offered with a car on a circuit, from its reference lap: the long one only where it is known to end in time */
export function raceLapsFor(refLap: number | null | undefined): number[] {
  const long = raceMinutes(LONG_RACE, refLap);
  return long !== null && long <= LONG_RACE_MINUTES ? [...RACE_LAPS, LONG_RACE] : [...RACE_LAPS];
}

/**
 * A race lap against the car's reference AI lap of the track, which is a lap
 * near the limit of the car: the pace of a player still learning, who wins on
 * FACILE (about a third off the limit), the start from the back of the
 * grid, traffic. At the pace of DIFFICILE a race is over a fifth sooner.
 */
const RACE_PACE = 1.34;

/**
 * Minutes a race is expected to last, from the car's reference AI lap of the
 * track (the one in CLASSIFICHE); null where there is none (a custom track,
 * a lap the autopilot did not complete).
 */
export function raceMinutes(laps: number, refLap: number | null | undefined): number | null {
  if (typeof refLap !== 'number' || !Number.isFinite(refLap) || refLap <= 0 || !(laps > 0)) return null;
  return Math.max(1, Math.round((laps * refLap * RACE_PACE) / 60));
}

/** minutes a championship round aims for: one race of a series, long enough to be a race and short enough for four or five in a sitting */
export const ROUND_MINUTES = 6;

/**
 * The laps that bring a race closest to `minutes`, by the same estimate as
 * raceMinutes: at least one. With the target of a championship round every
 * race lasts between 4 and 8 minutes, with one exception: a single lap of Spa
 * in the Ford Model T (6:44 at its limit) takes 9. Two laps where there is no reference lap.
 */
export function lapsForMinutes(minutes: number, refLap: number | null | undefined): number {
  if (typeof refLap !== 'number' || !Number.isFinite(refLap) || refLap <= 0 || !(minutes > 0)) return 2;
  return Math.max(1, Math.round((minutes * 60) / (refLap * RACE_PACE)));
}
