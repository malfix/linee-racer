import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { CARS } from '../src/cars';
import { carRecord } from '../src/carData';
import { aiLap } from '../src/lapSim';
import { DIFFICULTY, rivalSkill, SKILL_MAX, tuneRival, type Difficulty } from '../src/opponents';

/**
 * What each difficulty level asks of the player, measured: the lap of the
 * level's fastest opponent (the one to beat) alone on the track, against the
 * car's reference AI lap of that track (CLASSIFICHE, src/data/carData.json).
 */
describe('difficulty levels', () => {
  const LEVELS: Difficulty[] = ['facile', 'medio', 'difficile'];

  it('the levels are a ladder: each one starts above where the one before ends', () => {
    for (const name of LEVELS) expect(DIFFICULTY[name].min).toBeLessThan(DIFFICULTY[name].max);
    expect(DIFFICULTY.facile.max).toBeLessThan(DIFFICULTY.medio.min);
    expect(DIFFICULTY.medio.max).toBeLessThan(DIFFICULTY.difficile.min);
    expect(DIFFICULTY.facile.straightBrakingG).toBeLessThan(DIFFICULTY.medio.straightBrakingG);
    expect(DIFFICULTY.medio.straightBrakingG).toBeLessThanOrEqual(DIFFICULTY.difficile.straightBrakingG);
    expect(DIFFICULTY.facile.craft).toBeLessThan(DIFFICULTY.medio.craft);
    expect(DIFFICULTY.medio.craft).toBeLessThan(DIFFICULTY.difficile.craft);
    expect(SKILL_MAX).toBe(DIFFICULTY.difficile.max);
    // three opponents: the slowest of the level on pole, the fastest right ahead of the player
    expect([0, 1, 2].map((k) => rivalSkill(DIFFICULTY.medio, k, 3))).toEqual([DIFFICULTY.medio.min, (DIFFICULTY.medio.min + DIFFICULTY.medio.max) / 2, DIFFICULTY.medio.max]);
    // the hard level stays at the pace the reference laps were driven at: past it the autopilot only crashes more
    expect(DIFFICULTY.difficile.max).toBeLessThanOrEqual(0.72);
  });

  // a slow road car on a street circuit, a supercar, a Formula 1 car on the fastest track
  it.each([
    ['monaco', 'mini-cooper-s'],
    ['zandvoort', 'ferrari-f40'],
    ['monza', 'ferrari-f2004'],
  ])('pace bands at %s with the %s', (trackKey, carId) => {
    const track = new Track(TRACKS.find((t) => t.key === trackKey)!.data);
    const car = CARS.find((c) => c.id === carId)!;
    const ref = carRecord(car).laps[trackKey].lap!;
    const lap = (name: Difficulty, skill: number) => {
      const l = aiLap(car.params, track, 1, 900, false, (ai) => tuneRival(ai, DIFFICULTY[name], skill, car.aiPace ?? 1));
      expect(l.clean, `${name} ${skill}: off the road or into a wall`).toBe(true);
      return l.lap / ref;
    };
    const easySlowest = lap('facile', DIFFICULTY.facile.min);
    const easy = lap('facile', DIFFICULTY.facile.max);
    const mediumSlowest = lap('medio', DIFFICULTY.medio.min);
    const medium = lap('medio', DIFFICULTY.medio.max);
    const hardSlowest = lap('difficile', DIFFICULTY.difficile.min);
    const hard = lap('difficile', DIFFICULTY.difficile.max);
    const pct = (x: number) => `${x >= 1 ? '+' : ''}${((x - 1) * 100).toFixed(1)}%`;
    console.log(`${trackKey} ${carId} (reference ${ref.toFixed(1)} s): easy ${pct(easySlowest)} to ${pct(easy)} · medium ${pct(mediumSlowest)} to ${pct(medium)} · hard ${pct(hardSlowest)} to ${pct(hard)}`);
    // FACILE: a tidy, unhurried lap wins (the fastest opponent is 10 to 18% off the reference)...
    expect(easy).toBeGreaterThan(1.10);
    expect(easy).toBeLessThan(1.18);
    // ...and it is a race, not a procession: the slowest opponent laps within 8% of the fastest
    expect(easySlowest).toBeGreaterThan(easy);
    expect(easySlowest).toBeLessThan(1.27);
    expect(easySlowest / easy).toBeLessThan(1.08);
    // MEDIO: it takes a good lap (2 to 8% off the reference), and the field stays within 7% of the fastest
    expect(medium).toBeGreaterThan(1.02);
    expect(medium).toBeLessThan(1.08);
    expect(mediumSlowest).toBeGreaterThan(medium);
    expect(mediumSlowest).toBeLessThan(easy);
    expect(mediumSlowest / medium).toBeLessThan(1.07);
    // DIFFICILE: a lap at the reference (within 2%), and the whole field within 5% of it
    expect(hard).toBeGreaterThan(0.98);
    expect(hard).toBeLessThan(1.02);
    expect(hardSlowest).toBeLessThan(1.05);
    expect(hardSlowest).toBeLessThan(medium);
    expect(hard).toBeLessThan(hardSlowest);
  });
});
