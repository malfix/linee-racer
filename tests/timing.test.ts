import { describe, expect, it } from 'vitest';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { LapOdometer, TimingLine, WrongWay } from '../src/track/timing';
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

describe('WrongWay', () => {
  const i = 20;
  const along = track.headingAt(i);

  it('says nothing when driving with the lap', () => {
    const w = new WrongWay(track);
    for (let k = 0; k < 300; k++) expect(w.update(1 / 60, along, 40, i)).toBe(false);
  });

  it('warns after 1.5 s against the lap, and stops as soon as the car turns round', () => {
    const w = new WrongWay(track);
    let t = 0;
    while (!w.update(1 / 60, along + Math.PI, 20, i)) { t += 1 / 60; if (t > 5) break; }
    expect(t).toBeGreaterThan(1.4);
    expect(t).toBeLessThan(1.6);
    expect(w.update(1 / 60, along, 20, i)).toBe(false);
  });

  it('a spin, a slow turn in the road and reversing back the right way do not count', () => {
    const w = new WrongWay(track);
    // spinning: one turn per second
    for (let k = 0; k < 300; k++) expect(w.update(1 / 60, along + (k / 60) * 2 * Math.PI, 30, i)).toBe(false);
    // turning round at walking pace
    for (let k = 0; k < 300; k++) expect(w.update(1 / 60, along + Math.PI, 3, i)).toBe(false);
    // facing backwards after a spin, reversing in the direction of the lap
    for (let k = 0; k < 300; k++) expect(w.update(1 / 60, along + Math.PI, -8, i)).toBe(false);
    // facing forwards but rolling backwards down the lap
    let warned = false;
    for (let k = 0; k < 300; k++) warned = w.update(1 / 60, along, -8, i);
    expect(warned).toBe(true);
  });

  it('alignment is the cosine between the heading and the track', () => {
    expect(track.alignment(i, along)).toBeCloseTo(1, 9);
    expect(track.alignment(i, along + Math.PI)).toBeCloseTo(-1, 9);
    expect(track.alignment(i, along + Math.PI / 2)).toBeCloseTo(0, 9);
  });
});

describe('LapOdometer', () => {
  const L = 1000;

  it('counts laps forwards across the line', () => {
    const o = new LapOdometer(L);
    o.start(990);
    for (let s = 990; s < 990 + 2500; s += 7) o.update(s % L);
    expect(o.distance).toBeGreaterThan(2490);
    expect(o.distance).toBeLessThan(2500);
  });

  it('reversing over the line does not put the car a lap ahead', () => {
    const o = new LapOdometer(L);
    o.start(5); // just past the line after the start
    o.update(2);
    o.update(998); // rolled back over it: laps * L + s would say 998 m covered
    expect(o.distance).toBeCloseTo(-7, 9);
    o.update(3);
    expect(o.distance).toBeCloseTo(-2, 9);
  });

  it('starts from the grid behind the line', () => {
    const o = new LapOdometer(L);
    o.start(960, -40);
    o.update(990);
    o.update(10);
    expect(o.distance).toBeCloseTo(10, 9);
  });
});
