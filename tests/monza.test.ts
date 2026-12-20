import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { Track } from '../src/track/track';
import { TRACK_MONZA } from '../src/track/monza';
import { Autopilot } from '../src/ai/autopilot';
import { Sim } from '../src/sim';
import { trackStats } from '../src/trackStats';
import { buildTrackModel } from '../src/render/trackModel';

describe('Monza', () => {
  const track = new Track(TRACK_MONZA);

  it('matches the real circuit: ~5793 m, long straights, gentle slope', () => {
    const s = trackStats(track);
    console.log(`Monza: ${s.length.toFixed(0)} m, climb ${s.climb.toFixed(1)} m, ${s.corners} corners, straight ${s.longestStraight.toFixed(0)} m, min R ${s.tightestRadius.toFixed(0)} m`);
    expect(s.length).toBeGreaterThan(5700);
    expect(s.length).toBeLessThan(5850);
    expect(s.longestStraight).toBeGreaterThan(600);
    expect(s.climb).toBeLessThan(20);
  });

  it('scene builds in reasonable time', () => {
    // CPU time, not wall time: other test files run in parallel and share the CPU
    // (Node's process, typed here: the project has no Node type definitions)
    type Cpu = { user: number; system: number };
    const proc = (globalThis as unknown as { process: { cpuUsage(prev?: Cpu): Cpu } }).process;
    const c0 = proc.cpuUsage();
    buildTrackModel(track);
    const c = proc.cpuUsage(c0);
    const ms = (c.user + c.system) / 1000;
    console.log(`Monza scene build: ${ms.toFixed(0)} ms CPU`);
    expect(ms).toBeLessThan(3000);
  });

  it('autopilot completes a lap and reaches high speed', () => {
    const car = new Car();
    const sim = new Sim(car, track);
    const i0 = track.indexAtS(track.length - 30);
    car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
    const ai = new Autopilot(track);
    let hint = i0, crossed: number | null = null, t = 0, vmax = 0, maxLat = 0;
    let lastS = track.closest(car.x, car.z, hint).s;
    let ctl = ai.drive(car, hint, 0.016);
    for (let i = 0; i < 300_000; i++) {
      if (i % 16 === 0) {
        const q = track.closest(car.x, car.z, hint);
        hint = q.index;
        maxLat = Math.max(maxLat, Math.abs(q.lateral));
        if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) {
          if (crossed === null) crossed = t;
          else break;
        }
        lastS = q.s;
        ctl = ai.drive(car, hint, 0.016);
        vmax = Math.max(vmax, car.vx);
      }
      sim.step(1 / 1000, ctl);
      t += 1 / 1000;
    }
    const lap = crossed === null ? NaN : t - crossed;
    console.log(`Monza autopilot lap (Linea GT): ${lap.toFixed(1)} s, vmax ${(vmax * 3.6).toFixed(0)} km/h, max lateral ${maxLat.toFixed(1)} m`);
    expect(lap).toBeGreaterThan(100);
    expect(lap).toBeLessThan(200);
    expect(vmax * 3.6).toBeGreaterThan(200);
    expect(maxLat).toBeLessThan(track.width / 2 + 1.5);
  });
});
