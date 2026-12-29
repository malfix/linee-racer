import { describe, expect, it } from 'vitest';
import { CAR_INDEX } from '../src/carIndex';
import { dailyDrivers, dailyOf, dailyOpen, dateKey, dayNumber, loadDaily, recordDaily, streakNow } from '../src/daily';
import { DRIVERS } from '../src/drivers';
import { dailyRace } from '../src/race/daily';
import { parseRules } from '../src/raceRules';
import { trackKm } from '../src/trackKm';
import { TRACKS } from '../src/tracks';
import { KEYS } from '../src/storage/keys';
import type { Store } from '../src/storage/store';

const tracks = TRACKS.map((t) => ({ key: t.key, km: trackKm(t.data) }));
const of = (date: string) => dailyOf(date, tracks, CAR_INDEX)!;
const days = (from: string, n: number): string[] => Array.from({ length: n }, (_, k) => new Date((dayNumber(from)! + k) * 86_400_000).toISOString().slice(0, 10));

function memory(): Store {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
}

describe('the race of the day', () => {
  it('a date gives the same race every time, and the next one another', () => {
    expect(of('2026-03-14')).toEqual(of('2026-03-14'));
    expect(of('2026-03-15')).not.toEqual({ ...of('2026-03-14'), date: '2026-03-15' });
  });

  it('is a race of 4 to 15 minutes with a full grid, on every day of a year', () => {
    for (const date of days('2026-01-01', 365)) {
      const d = of(date), car = CAR_INDEX.find((c) => c.id === d.car)!;
      const km = tracks.find((t) => t.key === d.track)!.km;
      const minutes = (d.laps * (car.laps.monaco! + car.laps.monza!) * km * 1.34) / 9.13 / 60;
      expect(minutes, date).toBeGreaterThan(3.9);
      expect(minutes, date).toBeLessThan(15);
      expect(d.entrants, date).toHaveLength(d.rules.opponents);
      if (d.rules.wear) expect(d.laps, date).toBeGreaterThanOrEqual(3);
    }
  });

  it('goes round every circuit before one comes back', () => {
    const start = Math.ceil(dayNumber('2026-01-01')! / tracks.length) * tracks.length;
    const round = Array.from({ length: tracks.length }, (_, k) => of(new Date((start + k) * 86_400_000).toISOString().slice(0, 10)).track);
    expect(new Set(round).size).toBe(tracks.length);
  });

  it('the drivers are the same for everybody but for the player\'s own', () => {
    const d = of('2026-03-14');
    const a = dailyDrivers(d, DRIVERS, 'mumacher').map((x) => x.id), b = dailyDrivers(d, DRIVERS, 'nauda').map((x) => x.id);
    expect(a).not.toContain('mumacher');
    expect(a.filter((x) => x !== 'nauda')).toEqual(b.filter((x) => x !== 'mumacher'));
  });

  it('is a date or nothing, on the calendar of the player', () => {
    for (const bad of [null, '', 'oggi', '2026-02-30', '2026-13-01', '26-01-01']) expect(dailyOf(bad, tracks, CAR_INDEX)).toBeNull();
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('can be driven on its day, and to the end by who was at it at midnight', () => {
    expect(dailyOpen('2026-03-14', '2026-03-14')).toBe(true);
    expect(dailyOpen('2026-02-28', '2026-03-01')).toBe(true);
    expect(dailyOpen('2026-03-13', '2026-03-15')).toBe(false);
    expect(dailyOpen('2026-03-15', '2026-03-14')).toBe(false);
  });

  it('the address says the driver and the difficulty: the rest is the date\'s', () => {
    const params = new URLSearchParams('giorno=2026-03-14&pista=monza&auto=x&gara=99&avversari=3&usura=1&pilota=nauda&difficolta=esperto');
    const race = dailyRace(params, '2026-03-14');
    if (!race || race === 'gone') throw new Error('no race');
    expect(params.get('pista')).toBe(race.daily.track);
    expect(params.get('auto')).toBe(race.daily.car);
    expect(params.get('gara')).toBe(String(race.daily.laps));
    expect(params.get('difficolta')).toBe('esperto');
    expect(parseRules(params, race.daily.laps)).toEqual(race.daily.rules);
    expect(race.drivers.map((d) => d.id)).not.toContain('nauda');
    expect(dailyRace(new URLSearchParams('giorno=2026-03-10'), '2026-03-14')).toBe('gone');
    expect(dailyRace(new URLSearchParams('pista=monza'), '2026-03-14')).toBeNull();
  });
});

describe('what the player did in it', () => {
  it('the better place counts, then the time, at each difficulty', () => {
    const s = memory();
    expect(recordDaily('2026-03-14', 'medio', { pos: 3, time: 300 }, s)!.best).toBe(true);
    expect(recordDaily('2026-03-14', 'medio', { pos: 4, time: 200 }, s)!.best).toBe(false);
    expect(recordDaily('2026-03-14', 'medio', { pos: 3, time: 290 }, s)!.best).toBe(true);
    expect(recordDaily('2026-03-14', 'facile', { pos: 5, time: 400 }, s)!.best).toBe(true);
    expect(loadDaily(s)).toEqual({ date: '2026-03-14', best: { medio: { pos: 3, time: 290 }, facile: { pos: 5, time: 400 } }, streak: 1, longest: 1, days: 1 });
  });

  it('days in a row add up, a day missed starts again, and yesterday\'s results are not today\'s', () => {
    const s = memory();
    for (const d of ['2026-02-27', '2026-02-28', '2026-03-01']) recordDaily(d, 'medio', { pos: 1, time: 100 }, s);
    expect(loadDaily(s)).toMatchObject({ streak: 3, longest: 3, days: 3 });
    expect(streakNow(loadDaily(s), '2026-03-02')).toBe(3);
    expect(streakNow(loadDaily(s), '2026-03-03')).toBe(0);
    const later = recordDaily('2026-03-05', 'facile', { pos: 2, time: 100 }, s)!.record;
    expect(later).toMatchObject({ streak: 1, longest: 3, days: 4, best: { facile: { pos: 2, time: 100 } } });
    expect(later.best.medio).toBeUndefined();
    expect(recordDaily('2026-03-04', 'facile', { pos: 1, time: 1 }, s)).toBeNull();
  });

  it('anything else in the storage is read as nothing', () => {
    for (const bad of ['x', '3', '[]', '{"date":"boh","streak":4}', '{"date":"2026-03-14","best":{"medio":{"pos":-1,"time":"x"}},"streak":"9"}']) {
      const s = memory();
      s.setItem(KEYS.daily, bad);
      expect(loadDaily(s), bad).toMatchObject({ best: {}, streak: 0, days: 0 });
    }
  });
});
