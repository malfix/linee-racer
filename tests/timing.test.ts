import { describe, expect, it } from 'vitest';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { TimingLine } from '../src/track/timing';
import { TRACKS } from '../src/tracks';

const track = new Track(TRACK_ANELLO);

/**
 * A car driven at constant speed along the centreline over the start line,
 * in 1 ms physics steps grouped in frames of `frame` seconds. Returns the lap
 * time read once per frame (as the game did) and the one from the timing line.
 */
function timeOverLine(frame: number, speed: number, startBefore: number) {
  const line = new TimingLine(track, 0);
  const S = track.samples;
  const dt = 1 / 1000;
  // the first samples of Anello run straight along +z from the origin
  const at = (d: number) => ({ x: S[0].x + S[0].tx * d, z: S[0].z + S[0].tz * d });
  let t = 0, d = -startBefore, acc = 0;
  let perFrame: number | null = null;
  let wasBehind = true;
  while (d < 30) {
    acc += frame;
    while (acc >= dt) {
      d += speed * dt;
      t += dt;
      acc -= dt;
      const p = at(d);
      line.step(p.x, p.z, t);
    }
    if (wasBehind && d >= 0 && perFrame === null) perFrame = t;
    wasBehind = d < 0;
  }
  return { exact: startBefore / speed, perFrame: perFrame!, line: line.crossedAt! };
}

describe('TimingLine', () => {
  it('times a crossing the same whatever the frame rate, within a millisecond', () => {
    for (const speed of [8.3, 41.7, 83.1]) {
      const results = [1 / 30, 1 / 60, 1 / 144].map((f) => timeOverLine(f, speed, 20.123));
      for (const r of results) expect(Math.abs(r.line - r.exact)).toBeLessThan(0.0005);
      // what the game read once per frame: off by up to a frame
      expect(Math.max(...results.map((r) => r.perFrame - r.exact))).toBeGreaterThan(0.005);
    }
  });

  it('interpolates inside the physics step', () => {
    const line = new TimingLine(track, 0);
    const s = track.samples[0];
    // 0.75 m before the line, then 0.25 m past it: crossed three quarters into the step
    expect(line.step(s.x - s.tx * 0.75, s.z - s.tz * 0.75, 10)).toBeNull();
    expect(line.step(s.x + s.tx * 0.25, s.z + s.tz * 0.25, 10.02)).toBeCloseTo(10.015, 9);
    expect(line.crossings).toBe(1);
  });

  it('ignores a crossing backwards, a teleport and another part of the lap', () => {
    const line = new TimingLine(track, 0);
    const s = track.samples[0];
    line.step(s.x + s.tx * 1, s.z + s.tz * 1, 1);
    expect(line.step(s.x - s.tx * 1, s.z - s.tz * 1, 1.1)).toBeNull(); // reversing over it
    line.reset();
    expect(line.step(s.x + s.tx * 5, s.z + s.tz * 5, 1.2)).toBeNull(); // put back on the track ahead of it
    // far along the line's direction but 300 m to the side: not this line
    line.step(s.x - s.tx * 1 + s.nx * 300, s.z - s.tz * 1 + s.nz * 300, 2);
    expect(line.step(s.x + s.tx * 1 + s.nx * 300, s.z + s.tz * 1 + s.nz * 300, 2.1)).toBeNull();
    expect(line.crossedAt).toBeNull();
  });

  it('a line at any progress sits on the centreline there, across the road', () => {
    for (const e of TRACKS.slice(0, 4)) {
      const t = new Track(e.data);
      for (const frac of [1 / 3, 2 / 3, 0.9137]) {
        const sLine = t.length * frac;
        const line = new TimingLine(t, sLine);
        for (const off of [-3, 3]) {
          const i = t.indexAtS(sLine + off);
          const p = t.samples[i];
          const expected = t.closest(p.x, p.z, i).s - sLine;
          expect(line.distance(p.x, p.z)).toBeCloseTo(expected, 1);
        }
      }
    }
  });
});
