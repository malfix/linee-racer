import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CIRCUITS } from '../src/track/circuits';
import { Track } from '../src/track/track';
import { buildCircuitScenery } from '../src/render/circuitScenery';

function bounds(t: Track) {
  const xs = t.samples.map((s) => s.x), zs = t.samples.map((s) => s.z);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

describe('generated circuit scenery', () => {
  it('nothing solid stands on the road, every circuit gets some, and it stays light', () => {
    for (const c of CIRCUITS) {
      const track = new Track(c.data);
      const t0 = performance.now();
      const g = buildCircuitScenery(track, bounds(track));
      const ms = performance.now() - t0;
      let solids = 0, lineVerts = 0, stands = 0;
      g.traverse((o) => {
        if (o instanceof THREE.LineSegments) lineVerts += o.geometry.attributes.position.count;
        if (o instanceof THREE.Group && o !== g) stands++;
        if (o instanceof THREE.Mesh && o.parent === g) {
          const p = o.geometry.attributes.position;
          solids += p.count;
          let hint = 40;
          for (let i = 0; i < p.count; i += 3) {
            const q = track.closestFar(p.getX(i), p.getZ(i), hint);
            hint = track.lastFarDistance + 30;
            expect(Math.abs(q.lateral) - track.halfWidth(q.index), `${c.key}: fill on the road`).toBeGreaterThan(1);
          }
        }
      });
      expect(solids + stands, `${c.key}: no scenery`).toBeGreaterThan(0);
      expect(lineVerts, `${c.key}: too many lines`).toBeLessThan(120_000);
      expect(ms, `${c.key}: slow to build`).toBeLessThan(2500);
    }
  }, 120_000);
});
