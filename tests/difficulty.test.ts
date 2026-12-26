import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { CARS } from '../src/realCars/catalogue';
import { aiLap, limitLap } from '../src/lapSim';
import { REFERENCE_BRAKING, REFERENCE_SHARE } from '../src/ai/autopilot';
import { DIFFICULTIES, DIFFICULTY, rivalSkill, SKILL_MAX, tuneRival, type Difficulty } from '../src/opponents';

/**
 * What each difficulty level asks of the player, measured: the laps of the
 * level's slowest and fastest opponent (the one to beat) alone on the track,
 * against the limit of the car on that track (limitLap: the lap of a point
 * mass with the car's grip and power on the racing line).
 */
describe('difficulty levels', () => {
  it('the levels are a ladder: each one starts above where the one before ends', () => {
    expect(DIFFICULTIES).toEqual(['facile', 'medio', 'difficile', 'esperto']);
    for (const name of DIFFICULTIES) expect(DIFFICULTY[name].min).toBeLessThan(DIFFICULTY[name].max);
    for (let i = 1; i < DIFFICULTIES.length; i++) {
      const below = DIFFICULTY[DIFFICULTIES[i - 1]], above = DIFFICULTY[DIFFICULTIES[i]];
      expect(below.max).toBeLessThan(above.min);
      expect(below.braking).toBeLessThan(above.braking);
      expect(below.craft).toBeLessThan(above.craft);
    }
    expect(SKILL_MAX).toBe(DIFFICULTY.esperto.max);
    // three opponents: the fastest of the level on pole, the slowest right ahead of the player
    expect([0, 1, 2].map((k) => rivalSkill(DIFFICULTY.medio, k, 3))).toEqual([DIFFICULTY.medio.max, (DIFFICULTY.medio.min + DIFFICULTY.medio.max) / 2, DIFFICULTY.medio.min]);
    // the fastest opponent of all is the driver of the reference laps (CLASSIFICHE): nobody plans past the limit
    expect(DIFFICULTY.esperto.max).toBe(REFERENCE_SHARE);
    expect(DIFFICULTY.esperto.braking).toBe(REFERENCE_BRAKING);
    expect(REFERENCE_SHARE).toBeLessThanOrEqual(1);
  });

  // a slow road car on a street circuit, a supercar, a Formula 1 car on the fastest track
  it.each([
    ['monaco', 'mini-cooper-s'],
    ['zandvoort', 'ferrari-f40'],
    ['monza', 'ferrari-f2004'],
  ])('pace bands at %s with the %s, against the limit', (trackKey, carId) => {
    const track = new Track(TRACKS.find((t) => t.key === trackKey)!.data);
    const car = CARS.find((c) => c.id === carId)!;
    const limit = limitLap(car.params, track);
    const lap = (name: Difficulty, skill: number) => {
      const l = aiLap(car.params, track, 1, 900, false, (ai) => tuneRival(ai, DIFFICULTY[name], skill));
      // fast AND clean, at every level: never more than a metre off the road, no wall
      expect(l.clean, `${name} ${skill}: off the road or into a wall`).toBe(true);
      return l.lap / limit;
    };
    const band = (name: Difficulty) => ({ slowest: lap(name, DIFFICULTY[name].min), fastest: lap(name, DIFFICULTY[name].max) });
    const easy = band('facile'), medium = band('medio'), hard = band('difficile'), expert = band('esperto');
    const pct = (x: number) => `+${((x - 1) * 100).toFixed(1)}%`;
    const show = (b: { slowest: number; fastest: number }) => `${pct(b.slowest)} to ${pct(b.fastest)}`;
    console.log(`${trackKey} ${carId} (limit ${limit.toFixed(1)} s): easy ${show(easy)} · medium ${show(medium)} · hard ${show(hard)} · expert ${show(expert)}`);
    // nobody laps under the limit
    for (const b of [easy, medium, hard, expert]) expect(b.fastest).toBeGreaterThan(1);
    // the field of a level is within reach of its fastest, and the levels do not overlap
    for (const b of [easy, medium, hard, expert]) expect(b.slowest).toBeGreaterThan(b.fastest);
    expect(easy.slowest / easy.fastest).toBeLessThan(1.12);
    expect(medium.slowest / medium.fastest).toBeLessThan(1.08);
    expect(hard.slowest / hard.fastest).toBeLessThan(1.035);
    expect(expert.slowest / expert.fastest).toBeLessThan(1.02);
    expect(medium.slowest).toBeLessThan(easy.fastest);
    expect(hard.slowest).toBeLessThan(medium.fastest);
    expect(expert.slowest).toBeLessThan(hard.fastest);
    // FACILE: a tidy, unhurried lap wins: the fastest opponent is 24 to 56% off the limit
    expect(easy.fastest).toBeGreaterThan(1.24);
    expect(easy.fastest).toBeLessThan(1.56);
    // MEDIO: it takes good laps: the fastest opponent is 7 to 18% off the limit
    expect(medium.fastest).toBeGreaterThan(1.07);
    expect(medium.fastest).toBeLessThan(1.18);
    // DIFFICILE: near the limit and no mistakes: the fastest opponent within 5% of it, the slowest within 8.5%
    expect(hard.fastest).toBeLessThan(1.05);
    expect(hard.slowest).toBeLessThan(1.085);
    // ESPERTO: the limit: the fastest opponent within 3.5% of it, the slowest within 5.5%
    expect(expert.fastest).toBeLessThan(1.035);
    expect(expert.slowest).toBeLessThan(1.055);
  });

  // the top rival of DIFFICILE and of ESPERTO on more pairs, from the limit alone (no data file involved)
  it.each([
    ['spa', 'porsche-956'],
    ['suzuka', 'shelby-cobra-427'],
    ['monaco', 'ferrari-f2004'],
  ])('the car to beat at %s with the %s: hard within 6.7% of the limit, expert within 5.9%, both clean', (trackKey, carId) => {
    const track = new Track(TRACKS.find((t) => t.key === trackKey)!.data);
    const car = CARS.find((c) => c.id === carId)!;
    const limit = limitLap(car.params, track);
    const top = (name: Difficulty) => aiLap(car.params, track, 1, 900, false, (ai) => tuneRival(ai, DIFFICULTY[name], DIFFICULTY[name].max));
    const hard = top('difficile'), expert = top('esperto');
    console.log(`${trackKey} ${carId} (limit ${limit.toFixed(1)} s): hard ${hard.lap.toFixed(1)} · expert ${expert.lap.toFixed(1)}`);
    expect(hard.clean).toBe(true);
    expect(expert.clean).toBe(true);
    expect(hard.lap).toBeGreaterThan(expert.lap);
    // measured 6.2% and 5.6% with a limited-slip differential that locked twice what it should; the limit gains a little
    // more than the driver from the right one (F2004 at Monaco: limit 80.1 -> 79.0 s, hard 85.1 -> 84.2 s)
    expect(hard.lap / limit).toBeLessThan(1.067);
    expect(expert.lap / limit).toBeGreaterThan(1);
    expect(expert.lap / limit).toBeLessThan(1.059);
  });
});
