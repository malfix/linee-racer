import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACK_MONACO } from '../src/track/monaco';
import { buildTrackModel } from '../src/render/trackModel';
import * as THREE from 'three';
import { allTracks } from '../src/tracks';
import { buildTerrain, GROUND } from '../src/render/terrain';

function bounds(t: Track) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of t.samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
  }
  return { minX, maxX, minZ, maxZ };
}

describe('terrain', () => {
  it('Monaco scene builds fast', () => {
    // (that the ground never covers the road, here and on every other track: groundOverRoad.test.ts)
    const track = new Track(TRACK_MONACO);
    const t0 = performance.now();
    const model = buildTrackModel(track);
    const ms = performance.now() - t0;
    console.log(`Monaco scene build: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(3000);
    expect(model.getObjectByName(GROUND)).toBeDefined();
  });

  it('every track builds its scene quickly (the start of a race waits for it)', () => {
    // the height field asks for the nearest road sample at tens of thousands of
    // points: with the Map-based index the slowest tracks took about 2 s here
    const rows: string[] = [];
    for (const e of allTracks()) {
      const track = new Track(e.data);
      // wall-clock on a shared runner: the best of a few tries is the cost of the code
      let ms = Infinity;
      for (let k = 0; k < 3 && ms >= 1500; k++) {
        const t0 = performance.now();
        buildTrackModel(track, 'verde');
        ms = Math.min(ms, performance.now() - t0);
      }
      rows.push(`${e.key} ${ms.toFixed(0)}`);
      expect(ms, `${e.key}: scene build`).toBeLessThan(1500);
    }
    console.log(`scene build (ms): ${rows.join(', ')}`);
  }, 120_000);

  it('heightAt gives the height of the drawn ground', () => {
    const track = new Track(allTracks().find((e) => e.key === 'spa')!.data);
    const b = bounds(track);
    const { group, heightAt } = buildTerrain(track, b);
    let mesh: THREE.Mesh | null = null;
    group.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.attributes.sea) mesh = o; });
    const m = mesh as unknown as THREE.Mesh;
    const pos = m.geometry.attributes.position as THREE.BufferAttribute;
    // at the grid points: exactly the mesh (the vertices after them are the ones
    // added where the mesh is cut along the road, on the edge of the asphalt)
    // (not the outermost ones: stored as 32-bit floats they can round to just outside the area)
    const grid = track.terrain.nx * track.terrain.nz;
    expect(pos.count).toBeGreaterThan(grid);
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    let inner = 0;
    for (let k = 0; k < grid; k += 97) {
      const x = pos.getX(k), z = pos.getZ(k);
      if (x <= bb.min.x || x >= bb.max.x || z <= bb.min.z || z >= bb.max.z) continue;
      inner++;
      expect(heightAt(pos.getX(k), pos.getZ(k))).toBeCloseTo(pos.getY(k), 2);
    }
    expect(inner).toBeGreaterThan(100);
    // in between: what a ray dropped on the mesh hits
    m.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const s0 = track.samples[0];
    let hits = 0;
    for (const [dx, dz] of [[53.3, 71.9], [-120.4, 33.3], [212.7, -98.6], [7.1, 148.2], [-64.4, -57.5]]) {
      const x = s0.x + dx, z = s0.z + dz;
      ray.set(new THREE.Vector3(x, 1000, z), down);
      const hit = ray.intersectObject(m)[0];
      expect(hit, 'the ray meets the ground').toBeDefined();
      expect(heightAt(x, z)).toBeCloseTo(hit.point.y, 2);
      hits++;
    }
    expect(hits).toBe(5);
    // far outside the detailed area: the plane that reaches the horizon
    expect(heightAt(b.maxX + 5000, b.maxZ + 5000)).toBeCloseTo(-0.6, 6);
  }, 60_000);
});
