import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { Track } from '../src/track/track';
import { TRACK_MONACO } from '../src/track/monaco';
import { Autopilot } from '../src/ai/autopilot';
import { Sim } from '../src/sim';

const DT = 1 / 1000;

describe('Monaco', () => {
  const track = new Track(TRACK_MONACO);

  it('matches the real circuit: ~3337 m, ~42 m elevation change', () => {
    const ys = track.samples.map((s) => s.y);
    const span = Math.max(...ys) - Math.min(...ys);
    console.log(`Monaco: ${track.length.toFixed(0)} m, elevation span ${span.toFixed(1)} m`);
    expect(track.length).toBeGreaterThan(3250);
    expect(track.length).toBeLessThan(3400);
    expect(span).toBeGreaterThan(35);
    expect(span).toBeLessThan(48);
  });

  it('road width varies like the real circuit: ~12 m on the straight, ~8–9 m at the hairpin', () => {
    const w = track.samples.map((s) => s.hw * 2);
    const start = w[track.indexAtS(100)];
    // hairpin apex ≈ 1265 m (tightest turn on Avenue des Spélugues)
    let hairpin = Infinity;
    for (let s = 1230; s <= 1300; s += 2) hairpin = Math.min(hairpin, w[track.indexAtS(s)]);
    console.log(`widths: min ${Math.min(...w).toFixed(1)} max ${Math.max(...w).toFixed(1)} · straight ${start.toFixed(1)} · hairpin ${hairpin.toFixed(1)} m`);
    expect(Math.min(...w)).toBeGreaterThan(7);
    expect(Math.max(...w)).toBeLessThan(14);
    expect(start).toBeGreaterThan(11);
    expect(hairpin).toBeLessThan(9.5);
  });

  it('autopilot completes a lap: hills, hairpin, tunnel, walls', () => {
    const car = new Car();
    const sim = new Sim(car, track);
    const start = track.indexAtS(track.length - 30);
    const smp = track.samples[start];
    car.reset(smp.x, smp.z, track.headingAt(start));
    const ai = new Autopilot(track);
    let hint = start, crossed: number | null = null, t = 0, hits = 0, maxY = -Infinity;
    let lastS = track.closest(car.x, car.z, hint).s;
    let ctl = ai.drive(car, hint, 0.016);
    for (let i = 0; i < 300_000; i++) {
      if (i % 16 === 0) {
        const q = track.closest(car.x, car.z, hint);
        hint = q.index;
        if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) {
          if (crossed === null) crossed = t;
          else break;
        }
        lastS = q.s;
        ctl = ai.drive(car, hint, 0.016);
        maxY = Math.max(maxY, car.bodyY);
      }
      const before = sim.lastImpact;
      sim.step(DT, ctl);
      if (sim.lastImpact !== before && sim.lastImpact > 1) hits++;
      t += DT;
    }
    const lap = crossed === null ? NaN : t - crossed;
    console.log(`Monaco autopilot lap: ${lap.toFixed(1)} s, wall hits >1 m/s: ${hits}, max height ${maxY.toFixed(1)} m`);
    expect(lap).toBeGreaterThan(70);
    expect(lap).toBeLessThan(200);
    expect(maxY).toBeGreaterThan(35); // went up to Casino square
    expect(hits).toBeLessThan(5);
  });
});
