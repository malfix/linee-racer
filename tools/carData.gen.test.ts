/**
 * Generates src/data/carData/<id>.json: for every car, what the physics measures
 * (0-100, 0-200, top speed, braking, cornering, yaw response), the five
 * ratings and the AI flying-lap times on the built-in tracks.
 *
 *   npm run cars:data                       every car
 *   CARS=id,id npm run cars:data            only these: a car just added
 *
 * Skipped in the normal test run (it takes a few minutes).
 */
import { describe, it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { CARS } from '../src/realCars/catalogue';
import { measureCar, type CarPerformance } from '../src/carStats';
import { carScores } from '../src/carScores';
import { aiLap } from '../src/lapSim';
import { RANKED_TRACKS } from '../src/tracks';
import { Track, TRACK_ANELLO } from '../src/track/track';

const round = (o: Record<string, number>, d = 3) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' && !isNaN(v) ? +v.toFixed(d) : null]));

const OUT = 'src/data/carData';

/** one line per circuit: a change of the physics reads well as a diff */
const fileText = (d: { perf: unknown; scores: unknown; laps: Record<string, unknown> }): string =>
  `{\n "perf": ${JSON.stringify(d.perf)},\n "scores": ${JSON.stringify(d.scores)},\n "laps": {\n${
    Object.entries(d.laps).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n }\n}\n`;

describe.runIf(process.env.GEN_CARS)('car data', () => {
  it('measures every car', () => {
    // the flat test ring (a fixture, not in the game) checks the data is current in realCars.test.ts
    const tracks = [{ key: 'anello', track: new Track(TRACK_ANELLO) }, ...RANKED_TRACKS.map((t) => ({ key: t.key, track: new Track(t.data) }))];
    const only = process.env.CARS?.split(',');
    const unknown = only?.filter((id) => !CARS.some((c) => c.id === id));
    if (unknown?.length) throw new Error(`no such car: ${unknown.join(', ')}`);
    mkdirSync(OUT, { recursive: true });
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
      writeFileSync(`${OUT}/${c.id}.json`, fileText({ perf: stored, scores: carScores(asRead), laps }));
      console.log(`${c.name.padEnd(38)} ${Object.entries(laps).map(([k, l]) => `${k} ${l.lap ?? '—'}${l.clean ? '' : '!'}`).join('  ')}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
  }, 3_600_000);
});
