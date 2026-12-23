/**
 * The race lengths offered on the mode screen, in laps. The first is the
 * short race: one lap, a few minutes even with the slowest car on the longest
 * circuit, so a first race is over before it gets lonely.
 */
export const RACE_LAPS = [1, 3, 5] as const;

/**
 * A race lap against the car's reference AI lap of the track: the start from
 * the back of the grid, traffic, and a driver who is not the autopilot.
 */
const RACE_PACE = 1.12;

/**
 * Minutes a race is expected to last, from the car's reference AI lap of the
 * track (the one in CLASSIFICHE); null where there is none (a custom track,
 * a lap the autopilot did not complete).
 */
export function raceMinutes(laps: number, refLap: number | null | undefined): number | null {
  if (typeof refLap !== 'number' || !Number.isFinite(refLap) || refLap <= 0 || !(laps > 0)) return null;
  return Math.max(1, Math.round((laps * refLap * RACE_PACE) / 60));
}
