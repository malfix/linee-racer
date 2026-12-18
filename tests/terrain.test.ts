import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACK_MONACO } from '../src/track/monaco';
import { buildTrackModel } from '../src/render/trackModel';
import * as THREE from 'three';

describe('terrain', () => {
  it('Monaco scene builds fast and the ground never covers the road', () => {
    const track = new Track(TRACK_MONACO);
    const t0 = performance.now();
    const model = buildTrackModel(track);
    const ms = performance.now() - t0;
    console.log(`Monaco scene build: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(3000);

    // find the terrain mesh (indexed geometry) and check heights at road samples
    let terrain: THREE.Mesh | null = null;
    model.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry.index && o.geometry.index.count > 100000) terrain = o;
    });
    expect(terrain).not.toBeNull();
    const pos = (terrain as unknown as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
    // grid vertices lying on the road must be below the asphalt
    let checked = 0, above = 0;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), z = pos.getZ(k), y = pos.getY(k);
      const q = track.closestFar(x, z);
      if (Math.abs(q.lateral) > track.wallOffset(q.index)) continue;
      checked++;
      if (y > track.samples[q.index].y - 0.1) above++;
    }
    console.log(`road vertices checked: ${checked}, above asphalt: ${above}`);
    expect(checked).toBeGreaterThan(100);
    expect(above).toBe(0);
  });
});
