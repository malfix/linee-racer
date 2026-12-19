import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { Track } from '../src/track/track';
import { CIRCUITS } from '../src/track/circuits';
import { Autopilot } from '../src/ai/autopilot';
import { Sim } from '../src/sim';
import { trackStats } from '../src/trackStats';

/** one autopilot lap with the default car (Linea GT): time, top speed, worst distance from the centerline */
function autopilotLap(track: Track): { lap: number; vmax: number; maxLat: number } {
  const car = new Car();
  const sim = new Sim(car, track);
  const i0 = track.indexAtS(track.length - 30);
  car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
  const ai = new Autopilot(track);
  let hint = i0, crossed: number | null = null, t = 0, vmax = 0, maxLat = 0;
  let lastS = track.closest(car.x, car.z, hint).s;
  let ctl = ai.drive(car, hint, 0.016);
  const dt = 1 / 500;
  for (let i = 0; i < 250_000; i++) {
    if (i % 8 === 0) {
      const q = track.closest(car.x, car.z, hint);
      hint = q.index;
      if (crossed !== null) maxLat = Math.max(maxLat, Math.abs(q.lateral));
      if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) {
        if (crossed === null) crossed = t;
        else return { lap: t - crossed, vmax, maxLat };
      }
      lastS = q.s;
      ctl = ai.drive(car, hint, 0.016);
      vmax = Math.max(vmax, car.vx);
    }
    sim.step(dt, ctl);
    t += dt;
  }
  return { lap: NaN, vmax, maxLat };
}

describe.each(CIRCUITS.map((c) => [c.name, c] as const))('%s', (_name, c) => {
  const track = new Track(c.data);

  it('matches the real circuit: length, corners, elevation', () => {
    const s = trackStats(track);
    console.log(`${c.name}: ${s.length.toFixed(0)} m (official ${c.length}), climb ${s.climb.toFixed(1)} m, ${s.corners} corners, straight ${s.longestStraight.toFixed(0)} m, min R ${s.tightestRadius.toFixed(0)} m`);
    expect(Math.abs(s.length / c.length - 1)).toBeLessThan(0.015);
    expect(s.tightestRadius).toBeGreaterThan(6);
    expect(s.corners).toBeGreaterThanOrEqual(8);
    expect(s.longestStraight).toBeGreaterThan(400);
    expect(s.climb).toBeLessThan(120);
    expect(track.samples.every((p) => Number.isFinite(p.x + p.y + p.z))).toBe(true);
  });

  it('autopilot completes a lap on the road', () => {
    const r = autopilotLap(track);
    const avg = (c.length / r.lap) * 3.6;
    console.log(`${c.name} autopilot lap (Linea GT): ${r.lap.toFixed(1)} s (${avg.toFixed(0)} km/h avg), vmax ${(r.vmax * 3.6).toFixed(0)} km/h, max lateral ${r.maxLat.toFixed(1)} m`);
    expect(r.lap).toBeGreaterThan(0);
    expect(avg).toBeGreaterThan(90);
    expect(avg).toBeLessThan(220);
    expect(r.maxLat).toBeLessThan(track.width / 2 + 1.5);
  });
});
