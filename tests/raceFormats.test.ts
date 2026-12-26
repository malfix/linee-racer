import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/tracks';
import { FREE_CARS, GARAGE } from '../src/garage';
import { carRecord } from '../src/carData';
import { carById } from '../src/realCars/catalogue';
import { RACE_LAPS, raceMinutes } from '../src/race/formats';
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
      for (const car of GARAGE.slice(0, FREE_CARS)) {
        const ref = carRecord(carById(car.id)).laps[t.key]?.lap;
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
});
