import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { allTracks } from '../src/tracks';
import { SampleGrid } from '../src/render/sampleGrid';

/** small seeded PRNG: the same points on every run */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

describe('flat sample grid (terrain build)', () => {
  it('answers exactly like Track.closestFar and Track.forEachNear, on every track', () => {
    for (const e of allTracks()) {
      const track = new Track(e.data);
      const grid = new SampleGrid(track);
      const xs = track.samples.map((s) => s.x), zs = track.samples.map((s) => s.z);
      const minX = Math.min(...xs) - 600, maxX = Math.max(...xs) + 600;
      const minZ = Math.min(...zs) - 600, maxZ = Math.max(...zs) + 600;
      const rnd = rng(12345);
      for (let k = 0; k < 400; k++) {
        const x = minX + rnd() * (maxX - minX), z = minZ + rnd() * (maxZ - minZ);
        // a different radius hint on each side: the answer must not depend on it
        const a = track.closestFar(x, z);
        const b = grid.closest(x, z, 15 + rnd() * 300);
        expect(b, `${e.key}: nearest sample at ${x.toFixed(1)}, ${z.toFixed(1)}`).toEqual(a);
        expect(grid.lastDistance).toBe(track.lastFarDistance);
        if (k % 8 === 0) {
          const va: number[] = [], vb: number[] = [];
          track.forEachNear(x, z, 120, (i) => va.push(i));
          grid.forEachNear(x, z, 120, (i) => vb.push(i));
          expect(vb, `${e.key}: neighbours, same samples in the same order`).toEqual(va);
        }
      }
    }
  });

  it('is faster than the Map on points far from the road', () => {
    const track = new Track(allTracks().find((e) => e.key === 'spa')!.data);
    const grid = new SampleGrid(track);
    const sink = (): void => {};
    const run = (f: (x: number, z: number) => void): number => {
      const t0 = performance.now();
      for (let x = -3000; x < 3000; x += 25) for (let z = -3000; z < 3000; z += 25) f(x, z);
      return performance.now() - t0;
    };
    run((x, z) => grid.forEachNear(x, z, 120, sink)); // warm up both
    run((x, z) => track.forEachNear(x, z, 120, sink));
    const fast = run((x, z) => grid.forEachNear(x, z, 120, sink));
    const slow = run((x, z) => track.forEachNear(x, z, 120, sink));
    console.log(`forEachNear on 57600 points: Map ${slow.toFixed(0)} ms, flat grid ${fast.toFixed(0)} ms`);
    expect(fast).toBeLessThan(slow);
  });
});
