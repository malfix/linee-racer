import { RaceField } from '../opponents';
import type { Car } from '../physics/car';
import type { Sim } from '../sim';

/** the weather of a race nobody has seen yet */
export const newSeed = (): number => Math.floor(Math.random() * 0x100000000);

/**
 * The same race from the start: same track, laps, difficulty, drivers in the
 * same grid order, paces and colours, everybody back on the grid with the countdown
 * to run. A new field is built rather than the old one patched, so nothing
 * of the race just driven (laps, clocks, the AI's line and pedals) survives.
 * The player's car and its physics are the same objects, put back on the grid.
 * `order`: another grid than the old one's (the one a qualifying decided).
 * Weather that turns is drawn anew, but where it belongs to the event, or was
 * already there in the qualifying.
 */
export function freshField(old: RaceField, player: { car: Car; sim: Sim }, order?: readonly number[]): RaceField {
  const rivals = old.racers.slice(1), was = old.options.weather;
  const weather = was && !was.fixed && !order ? { seed: newSeed() } : was;
  const field = new RaceField(
    old.track,
    { car: player.car, sim: player.sim, entry: old.player.entry, driver: old.player.driver },
    rivals.length,
    old.totalLaps,
    rivals.map((r) => r.driver),
    old.difficulty,
    old.pace,
    rivals.map((r) => r.skill ?? 0),
    { ...old.options, weather, ...(order ? { order } : {}) },
  );
  field.player.refit = old.player.refit;
  field.racers.slice(1).forEach((r, k) => {
    r.color = rivals[k].color;
    if (!weather) r.car.rain = rivals[k].car.rain;
  });
  return field;
}
