/**
 * Generates src/data/carData.json: for every car, what the physics measures
 * (0-100, 0-200, top speed, braking, cornering, yaw response), the five
 * ratings and the AI flying-lap times on the built-in tracks.
 *
 *   npm run cars:data
 *
 * Skipped in the normal test run (it takes a few minutes).
 */
import { describe, it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { CARS } from '../src/cars';
import { measureCar, type CarPerformance } from '../src/carStats';
import { carScores } from '../src/carScores';
import { aiLap } from '../src/lapSim';
import { RANKED_TRACKS } from '../src/tracks';
import { Track, TRACK_ANELLO } from '../src/track/track';

const round = (o: Record<string, number>, d = 3) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' && !isNaN(v) ? +v.toFixed(d) : null]));

describe.runIf(process.env.GEN_CARS)('car data', () => {
  it('measures every car', () => {
    // the flat test ring (a fixture, not in the game) checks the data is current in realCars.test.ts
    const tracks = [{ key: 'anello', track: new Track(TRACK_ANELLO) }, ...RANKED_TRACKS.map((t) => ({ key: t.key, track: new Track(t.data) }))];
    const only = process.env.CARS?.split(',');
    const out: Record<string, unknown> = {};
    for (const c of CARS) {
      if (only && !only.includes(c.id)) continue;
      const t0 = Date.now();
      const perf = measureCar(c.params);
      const laps: Record<string, { lap: number | null; clean: boolean; vmax: number; wallHits: number }> = {};
      for (const { key, track } of tracks) {
        const l = aiLap(c.params, track);
        laps[key] = { lap: isNaN(l.lap) ? null : +l.lap.toFixed(2), clean: l.clean, vmax: Math.round(l.vmax), wallHits: l.wallHits };
      }
      // the ratings come from the figures as they are stored: worked out from the unrounded ones
      // they differ by a point where a score sits on a half
      const stored = round({ ...perf });
      const asRead = Object.fromEntries(Object.entries(stored).map(([k, v]) => [k, v ?? NaN])) as unknown as CarPerformance;
      out[c.id] = { perf: stored, scores: carScores(asRead), laps };
      console.log(`${c.name.padEnd(38)} ${Object.entries(laps).map(([k, l]) => `${k} ${l.lap ?? '—'}${l.clean ? '' : '!'}`).join('  ')}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
    // CARS_OUT: write a partial file (parallel runs over subsets, merged afterwards)
    const file = process.env.CARS_OUT ?? 'src/data/carData.json';
    if (!process.env.CARS_OUT) mkdirSync('src/data', { recursive: true });
    writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  }, 3_600_000);
});
