import { RaceField } from '../opponents';
import type { Car } from '../physics/car';
import type { Sim } from '../sim';

/**
 * The same race from the start: same track, laps, difficulty, drivers in the
 * same grid order, paces and colours, everybody back on the grid with the countdown
 * to run. A new field is built rather than the old one patched, so nothing
 * of the race just driven (laps, clocks, the AI's line and pedals) survives.
 * The player's car and its physics are the same objects, put back on the grid.
 * `order`: another grid than the old one's (the one a qualifying decided).
 */
export function freshField(old: RaceField, player: { car: Car; sim: Sim }, order?: readonly number[]): RaceField {
  const rivals = old.racers.slice(1);
  const field = new RaceField(
    old.track,
    { car: player.car, sim: player.sim, entry: old.player.entry, driver: old.player.driver },
    rivals.length,
    old.totalLaps,
    rivals.map((r) => r.driver),
    old.difficulty,
    old.pace,
    rivals.map((r) => r.skill ?? 0),
    { ...old.options, ...(order ? { order } : {}) },
  );
  field.player.refit = old.player.refit;
  field.racers.slice(1).forEach((r, k) => {
    r.color = rivals[k].color;
    r.car.rain = rivals[k].car.rain;
  });
  return field;
}
