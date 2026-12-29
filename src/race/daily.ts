import { dailyDrivers, dailyOf, dailyOpen, dateKey, recordDaily, type Daily, type DailyRecord } from '../daily';
import type { Difficulty } from '../difficulty';
import { DRIVERS, driverById, type DriverEntry } from '../drivers';
import { GARAGE } from '../garage';
import { rulesQuery } from '../raceRules';
import { TRACKS } from '../tracks';
import { trackKm } from '../trackKm';

/** a session that is the race of the day (?giorno=YYYY-MM-DD) */
export interface DailyRace {
  daily: Daily;
  drivers: DriverEntry[];
  /** the day's record after this race; null until the flag, or when it could not be saved */
  record: DailyRecord | null;
  /** this result is the best of the day at its difficulty */
  best: boolean;
  finish(difficulty: Difficulty, pos: number, time: number): void;
}

const NAMES = ['avversari', 'griglia', 'qualifica', 'partenza', 'usura', 'benzina', 'danni'];

/**
 * The race of the day a session is, from its address: null = it is not one,
 * 'gone' = the day is over (an old link). `params` then say what the date
 * says, whatever the address carried; the driver and the difficulty are the player's.
 */
export function dailyRace(params: URLSearchParams, today = dateKey(new Date())): DailyRace | 'gone' | null {
  const date = params.get('giorno');
  if (date === null || params.has('demo')) return null;
  const daily = dailyOpen(date, today) ? dailyOf(date, TRACKS.map((t) => ({ key: t.key, km: trackKm(t.data) })), GARAGE) : null;
  if (!daily) return 'gone';
  params.set('pista', daily.track);
  params.set('auto', daily.car);
  params.set('gara', String(daily.laps));
  params.set('meteo', daily.rain ? 'pioggia' : 'asciutto');
  params.set('ora', daily.night ? 'notte' : 'giorno');
  for (const name of NAMES) params.delete(name);
  for (const [name, value] of Object.entries(rulesQuery(daily.rules))) params.set(name, value);
  const race: DailyRace = {
    daily, drivers: dailyDrivers(daily, DRIVERS, driverById(params.get('pilota')).id), record: null, best: false,
    finish(difficulty, pos, time) {
      const saved = recordDaily(daily.date, difficulty, { pos, time });
      race.record = saved?.record ?? null;
      race.best = saved?.best ?? false;
    },
  };
  return race;
}
