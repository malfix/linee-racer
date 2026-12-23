import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

/**
 * Walk along a line parallel to the centreline (0.8 of the half width, both
 * sides) in 5 cm steps: what the queries return must change smoothly.
 * The old nearest-sample projection jumped at every sample in a bend.
 */
function walk(track: Track) {
  const S = track.samples, n = S.length;
  let heightStep = 0, lateralStep = 0, lateralError = 0, backwards = 0, forwardStep = 0;
  for (const frac of [0.8, -0.8]) {
    const hHint = [-1];
    let qHint = -1;
    let first = true, pY = 0, pS = 0, pLat = 0;
    for (let i = 0; i < n; i++) {
      const a = S[i], b = S[(i + 1) % n];
      for (let k = 0; k < 40; k++) {
        const u = k / 40;
        const lat = frac * (a.hw + (b.hw - a.hw) * u);
        const cx = a.x + (b.x - a.x) * u, cz = a.z + (b.z - a.z) * u;
        let nx = a.nx + (b.nx - a.nx) * u, nz = a.nz + (b.nz - a.nz) * u;
        const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
        const x = cx + nx * lat, z = cz + nz * lat;
        const y = track.heightAt(x, z, hHint);
        const q = track.closest(x, z, qHint);
        qHint = q.index;
        lateralError = Math.max(lateralError, Math.abs(q.lateral - lat));
        if (!first) {
          heightStep = Math.max(heightStep, Math.abs(y - pY));
          lateralStep = Math.max(lateralStep, Math.abs(q.lateral - pLat));
          const ds = q.s - pS;
          if (ds < -0.02 && ds > -track.length / 2) backwards++;
          if (ds < track.length / 2) forwardStep = Math.max(forwardStep, ds);
        }
        first = false; pY = y; pS = q.s; pLat = q.lateral;
      }
    }
  }
  return { heightStep, lateralStep, lateralError, backwards, forwardStep };
}

describe('track queries are continuous in bends', () => {
  for (const e of TRACKS) {
    it(e.key, () => {
      const r = walk(new Track(e.data));
      // 5 cm along a road: the height can only change by the slope (a few mm)
      expect(r.heightStep).toBeLessThan(0.012);
      expect(r.lateralStep).toBeLessThan(0.01);
      expect(r.lateralError).toBeLessThan(0.01);
      expect(r.backwards).toBe(0);
      expect(r.forwardStep).toBeLessThan(0.5);
    });
  }
});
