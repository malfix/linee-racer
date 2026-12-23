import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

/**
 * Geometry checks on every circuit, away from the centreline: what a new
 * circuit from the generator (or a change to it) must not break.
 * Continuity of the queries on the road is in trackQueries.test.ts.
 */

/** circuits whose two carriageways overlap on the map at the same level (to be fixed in the data) */
const KNOWN_OVERLAPS = new Set(['baku']);

const tracks = TRACKS.map((e) => ({ key: e.key, track: new Track(e.data) }));

/** circuits that break the rule under test, with the worst place */
let bad: string[] = [];

describe('track invariants', () => {
  beforeEach(() => { bad = []; });
  afterEach(() => expect(bad).toEqual([]));

  it('walking 80 m away from the road, the ground under the wheels has no step', () => {
    for (const { key, track } of tracks) {
      if (track.hasWalls) continue; // the walls keep the cars on the road
      const S = track.samples;
      let worst = 0, at = '';
      for (let i = 0; i < S.length; i += 40) {
        const s = S[i];
        for (const side of [1, -1]) {
          const hint = [i];
          // the sides of a bridge are real drops (tests/ground.test.ts covers the crossing)
          if (track.crossings.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 150)) continue;
          let prev = track.heightAt(s.x, s.z, hint);
          for (let d = 0.05; d <= 80; d += 0.05) {
            const y = track.heightAt(s.x + s.nx * side * d, s.z + s.nz * side * d, hint);
            if (Math.abs(y - prev) > worst) { worst = Math.abs(y - prev); at = `s ${s.s.toFixed(0)} side ${side} at ${d.toFixed(2)} m`; }
            prev = y;
          }
        }
      }
      // 5 cm apart: the steepest bank between two roads (Interlagos, 160%) is 8 cm;
      // the steps this guards against were 0.5 to 7 m
      if (worst >= 0.1) bad.push(`${key}: ${worst.toFixed(2)} m at ${at}`);
    }
  }, 120_000);

  it('the landscape never covers the road', () => {
    for (const { key, track } of tracks) {
      if (track.data.scenery === 'monaco') continue; // its ground has sea and hills of its own (tests/terrain.test.ts)
      if (KNOWN_OVERLAPS.has(key)) continue; // each carriageway's ground lies on the other
      const S = track.samples;
      let worst = -Infinity, at = '';
      for (let i = 0; i < S.length; i += 2) {
        const s = S[i];
        const hw = s.hw;
        for (const f of [-1, -0.5, 0, 0.5, 1]) {
          // The lanes must be clear. At the very edge the 10 m grid cannot
          // always follow a bank that starts right beside the road: the
          // worst today is 0.40 m at Miami s 2112, where a part of the lap
          // 5.4 m higher runs 34 m away. Keep it from getting worse.
          const limit = Math.abs(f) === 1 ? 0.45 : 0;
          const over = track.terrain.heightAt(s.x + s.nx * hw * f, s.z + s.nz * hw * f) - s.y - limit;
          if (over > worst) { worst = over; at = `s ${s.s.toFixed(0)} at ${(hw * f).toFixed(1)} m`; }
        }
      }
      if (worst >= 0) bad.push(`${key}: ${worst.toFixed(2)} m over the limit at ${at}`);
    }
  }, 120_000);

  it('two parts of the lap do not share the same ground unless one passes over the other', () => {
    for (const { key, track } of tracks) {
      if (KNOWN_OVERLAPS.has(key)) continue;
      const S = track.samples, n = S.length;
      let worst = Infinity, at = '';
      for (let i = 0; i < n; i++) {
        const a = S[i];
        track.forEachNear(a.x, a.z, 40, (k) => {
          const gap = Math.min(Math.abs(k - i), n - Math.abs(k - i));
          if (gap < 100) return; // 200 m along the lap: the same road (hairpins included)
          const b = S[k];
          if (Math.abs(a.y - b.y) >= 5) return; // a bridge
          const room = Math.hypot(a.x - b.x, a.z - b.z) - a.hw - b.hw;
          if (room < worst) { worst = room; at = `s ${a.s.toFixed(0)} and s ${b.s.toFixed(0)}`; }
        });
      }
      // the asphalt of one never reaches the asphalt of the other
      if (worst <= 0) bad.push(`${key}: ${worst.toFixed(2)} m at ${at}`);
    }
  });

  it('the known overlap is still there (remove the exception once the data is fixed)', () => {
    const track = tracks.find((t) => t.key === 'baku')!.track;
    const S = track.samples, n = S.length;
    let overlapping = 0;
    for (let i = 0; i < n; i++) {
      const a = S[i];
      let hit = false;
      track.forEachNear(a.x, a.z, 40, (k) => {
        const gap = Math.min(Math.abs(k - i), n - Math.abs(k - i));
        if (gap < 100) return;
        if (Math.hypot(a.x - S[k].x, a.z - S[k].z) < a.hw + S[k].hw) hit = true;
      });
      if (hit) overlapping++;
    }
    expect(overlapping).toBeGreaterThan(0);
  });

  it('control points are evenly spaced', () => {
    for (const e of TRACKS) {
      const P = e.data.points;
      let min = Infinity, max = 0;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        min = Math.min(min, d); max = Math.max(max, d);
      }
      // the generator writes a point every 8 m and closes the loop with a shorter
      // step (4.6 m at worst, Singapore); Monaco is hand-built and goes down to 3.3 m
      const least = e.key === 'monaco' ? 3 : 4.5;
      if (min < least || max > 8.5) bad.push(`${e.key}: control point spacing ${min.toFixed(1)}..${max.toFixed(1)} m`);
    }
  });
});
