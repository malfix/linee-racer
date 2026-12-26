import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/tracks';
import { FREE_CARS, GARAGE, garageProgress } from '../src/garage';
import { carRecord } from '../src/carData';
import { carById } from '../src/realCars/catalogue';
import { lapsForMinutes, RACE_LAPS, raceMinutes, ROUND_MINUTES } from '../src/race/formats';
import { parseRaceConfig } from '../src/race/config';

describe('race formats', () => {
  it('the first race offered is the short one: a single lap', () => {
    expect([...RACE_LAPS]).toEqual([1, 3, 5]);
    const cfg = parseRaceConfig(new URLSearchParams('gara=1&difficolta=facile'), { camera: 0, difficulty: 'medio' }, { trackLength: 5000, cameras: 3 });
    expect(cfg.raceLaps).toBe(1);
    expect(cfg.difficulty).toBe('facile');
  });

  it('how long a race lasts, from the reference lap', () => {
    // (the reference lap is a lap near the limit: a race lap is taken as a third slower)
    expect(raceMinutes(1, 134)).toBe(3);
    expect(raceMinutes(3, 134)).toBe(9);
    expect(raceMinutes(5, 84)).toBe(9);
    expect(raceMinutes(1, 20)).toBe(1);
    // no reference lap (custom track, lap not completed): no estimate
    for (const none of [null, undefined, NaN, 0, -5]) expect(raceMinutes(1, none)).toBeNull();
    expect(raceMinutes(0, 160)).toBeNull();
  });

  it('with the cars open from the start the short race takes 3 to 5 minutes on every circuit, where the shortest took 9 or more', () => {
    const short: number[] = [], three: number[] = [];
    for (const t of TRACKS) {
      for (const id of garageProgress().open) {
        const ref = carRecord(carById(id)).laps[t.key]?.lap;
        if (ref == null) continue; // the autopilot did not complete that lap (2 pairs)
        short.push(raceMinutes(1, ref)!);
        three.push(raceMinutes(3, ref)!);
      }
    }
    expect(short.length).toBeGreaterThan(TRACKS.length * FREE_CARS - 5);
    expect(Math.min(...short)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...short)).toBeLessThanOrEqual(5);
    expect(Math.min(...three)).toBeGreaterThanOrEqual(9);
  });

  it('no race is endless, not even with a locked car slower than the free ones (the Fiat 500)', () => {
    for (const id of [GARAGE[0].id, 'land-rover-defender-90']) for (const t of TRACKS) {
      const ref = carRecord(carById(id)).laps[t.key].lap!, defender = id !== GARAGE[0].id;
      // a lap of Spa is 5:21 in the Fiat 500: one lap, the shortest race there is, takes 7 minutes, and the longest 36
      expect(raceMinutes(1, ref), t.key).toBeLessThanOrEqual(defender ? 6 : 7);
      expect(raceMinutes(RACE_LAPS[RACE_LAPS.length - 1], ref), t.key).toBeLessThanOrEqual(defender ? 30 : 36);
      // a round of a championship keeps its length: fewer laps, not more minutes
      expect(raceMinutes(lapsForMinutes(ROUND_MINUTES, ref), ref), t.key).toBeLessThanOrEqual(8);
    }
  });
});
