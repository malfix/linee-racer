import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/tracks';
import { FREE_CARS, garageProgress } from '../src/garage';
import { carRecord } from '../src/carData';
import { carById } from '../src/realCars/catalogue';
import { lapsForMinutes, LONG_RACE, RACE_LAPS, raceLapsFor, raceMinutes, ROUND_MINUTES } from '../src/race/formats';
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

  it('the long race is offered only where it ends in three quarters of an hour, and where the lap is known', () => {
    expect(raceLapsFor(84)).toEqual([1, 3, 5, LONG_RACE]);
    expect(raceLapsFor(201)).toEqual([1, 3, 5, LONG_RACE]);
    expect(raceLapsFor(321)).toEqual([1, 3, 5]);
    expect(raceLapsFor(null)).toEqual([1, 3, 5]);
  });

  it('no race is endless, not even with a locked car slower than the free ones (the Fiat 500, and the Ford Model T slower still)', () => {
    for (const id of ['ford-model-t', 'fiat-500', 'land-rover-defender-90']) for (const t of TRACKS) {
      const ref = carRecord(carById(id)).laps[t.key].lap!;
      const [shortest, longest, round] = id === 'ford-model-t' ? [9, 45, 9] : id === 'fiat-500' ? [7, 36, 8] : [6, 30, 8];
      // a lap of Spa is 5:21 in the Fiat 500: one lap, the shortest race there is, takes 7 minutes, and the longest 36
      // the Ford Model T has 20 CV and no more than 72 km/h: 6:44 for that lap, 9 minutes at the pace of a race, 45 for five laps.
      // A round of a championship is already one lap there, and cannot be shorter
      expect(raceMinutes(1, ref), t.key).toBeLessThanOrEqual(shortest);
      expect(raceMinutes(RACE_LAPS[RACE_LAPS.length - 1], ref), t.key).toBeLessThanOrEqual(longest);
      // a round of a championship keeps its length: fewer laps, not more minutes
      expect(raceMinutes(lapsForMinutes(ROUND_MINUTES, ref), ref), t.key).toBeLessThanOrEqual(round);
    }
  });
});
