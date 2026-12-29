import type { CarInfo } from './carIndex';
import { seeded } from './championship/standings';
import { DIFFICULTIES, type Difficulty } from './difficulty';
import { lineup, type Entrant } from './lineup';
import { FUELS, OPPONENTS, PLAIN_RULES, rulesFor, WEAR_MIN_LAPS, type RaceRules } from './raceRules';
import { KEYS } from './storage/keys';
import { browserStore, loadJson, saveItem, type Store } from './storage/store';

/**
 * The race of the day: one race, the same for everybody who plays the same
 * version on the same date, worked out from the date alone (there is no
 * server). Circuit, car, weather, rules and who else is on the grid are drawn
 * from it; the driver and the difficulty stay the player's.
 *
 * A date is 'YYYY-MM-DD' on the player's own calendar.
 */
export interface Daily {
  date: string;
  track: string;
  car: string;
  laps: number;
  rain: boolean;
  /** the weather turns during the race (src/raceWeather.ts) */
  changeable: boolean;
  night: boolean;
  rules: RaceRules;
  /** the cars of the opponents */
  entrants: Entrant[];
  /** decides the order of the drivers */
  seed: number;
}

/** minutes a day's race aims for, and with tyres and fuel to manage */
const MINUTES = 6, MINUTES_WEAR = 9;
/** a lap in a race against the reference one (as in src/race/formats.ts), and how long the two reference circuits are together (km) */
const RACE_PACE = 1.34, REFERENCE_KM = 9.13;
const DAY = 86_400_000;

const two = (n: number): string => String(n).padStart(2, '0');
export const dateKey = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** the number of a date (days since 1970), or null when it is not one */
export function dayNumber(date: string | null): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '');
  if (!m) return null;
  const at = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(at).toISOString().slice(0, 10) === date ? at / DAY : null;
}

/** the item of day `n`: all of them, in an order drawn anew every time they have all come out */
function turn<T>(items: readonly T[], n: number, salt: number): T {
  const round = Math.floor(n / items.length), order = items.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(seeded(salt, round, i) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return items[order[((n % items.length) + items.length) % items.length]];
}

/** the race of a date; null when the date is not one */
export function dailyOf(date: string | null, tracks: readonly { key: string; km: number }[], cars: readonly CarInfo[]): Daily | null {
  const n = dayNumber(date);
  if (n === null || !tracks.length) return null;
  const draw = (salt: number) => seeded(n, 101, salt);
  const timed = cars.filter((c) => c.laps.monaco !== null && c.laps.monza !== null);
  const track = turn(tracks, n, 211), car = turn(timed, n, 223);
  const lap = ((car.laps.monaco! + car.laps.monza!) * track.km * RACE_PACE) / REFERENCE_KM;
  const lapsIn = (minutes: number) => Math.max(1, Math.round((minutes * 60) / lap));
  const wear = draw(1) < 0.4 && lapsIn(MINUTES_WEAR) >= WEAR_MIN_LAPS;
  const laps = lapsIn(wear ? MINUTES_WEAR : MINUTES);
  const kind = draw(2);
  const rules = rulesFor({
    ...PLAIN_RULES,
    opponents: OPPONENTS[1 + Math.floor(draw(3) * 2)],
    lineup: kind < 0.4 ? 'monomarca' : kind < 0.75 ? 'classe' : 'multiclasse',
    rolling: draw(4) < 0.4, wear, fuel: FUELS[draw(5) < 0.3 ? 1 : 0], damage: draw(6) < 0.3,
  }, laps);
  const rain = draw(7) < 0.25;
  let k = 0;
  return {
    date: date!, track: track.key, car: car.id, laps, rain, changeable: !rain && laps >= WEAR_MIN_LAPS && draw(9) < 0.3, night: draw(8) < 0.25, rules,
    entrants: lineup(car, rules, timed, () => seeded(n, 307, k++)), seed: n,
  };
}

/** the drivers of a day's race, in grid order: the same ones for everybody, but for the player's own */
export function dailyDrivers<D extends { id: string }>(daily: Daily, drivers: readonly D[], own: string): D[] {
  return drivers.map((d, i) => ({ d, at: seeded(daily.seed, 401, i) })).sort((a, b) => a.at - b.at).map((x) => x.d).filter((d) => d.id !== own);
}

/** whether a race of `date` can still be driven `today`: its day, or a page left open over midnight */
export function dailyOpen(date: string | null, today: string): boolean {
  const a = dayNumber(date), b = dayNumber(today);
  return a !== null && b !== null && (a === b || a === b - 1);
}

// ---------------- what the player did ----------------
export interface DailyResult { pos: number; time: number }
export interface DailyRecord {
  /** the last date a race was finished on, and its best result at each difficulty */
  date: string | null;
  best: Partial<Record<Difficulty, DailyResult>>;
  /** days in a row, the most there have been, and all of them */
  streak: number;
  longest: number;
  days: number;
}

export function loadDaily(store: Store | null = browserStore()): DailyRecord {
  const raw = loadJson(KEYS.daily, store) as Record<string, unknown> | null;
  const r = raw && typeof raw === 'object' ? raw : {};
  const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : 0);
  const date = typeof r.date === 'string' && dayNumber(r.date) !== null ? r.date : null;
  const best: DailyRecord['best'] = {};
  const saved = (r.best && typeof r.best === 'object' ? r.best : {}) as Record<string, Partial<DailyResult> | null>;
  for (const d of DIFFICULTIES) {
    const b = saved[d];
    if (date && b && count(b.pos) && typeof b.time === 'number' && Number.isFinite(b.time) && b.time > 0) best[d] = { pos: b.pos!, time: b.time };
  }
  const streak = date ? count(r.streak) : 0;
  return { date, best, streak, longest: Math.max(streak, count(r.longest)), days: count(r.days) };
}

/** the days in a row as they stand `today`: a day missed ends them */
export function streakNow(rec: DailyRecord, today: string): number {
  const last = dayNumber(rec.date), now = dayNumber(today);
  return last !== null && now !== null && now - last <= 1 && now >= last ? rec.streak : 0;
}

/** a day's race finished: the better place counts, then the time. Null when the storage refused */
export function recordDaily(date: string, difficulty: Difficulty, result: DailyResult, store: Store | null = browserStore()): { record: DailyRecord; best: boolean } | null {
  const was = loadDaily(store), day = dayNumber(date), last = dayNumber(was.date);
  if (day === null || (last !== null && last > day)) return null; // a later day is already in: this one is closed
  const same = last === day;
  const old = same ? was.best[difficulty] : undefined;
  const best = !old || result.pos < old.pos || (result.pos === old.pos && result.time < old.time);
  const streak = same ? was.streak : last === day - 1 ? was.streak + 1 : 1;
  const record: DailyRecord = {
    date, best: { ...(same ? was.best : {}), ...(best ? { [difficulty]: result } : {}) },
    streak, longest: Math.max(was.longest, streak), days: was.days + (same ? 0 : 1),
  };
  return saveItem(KEYS.daily, JSON.stringify(record), store) ? { record, best } : null;
}
