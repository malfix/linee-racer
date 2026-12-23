import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CIRCUITS } from '../src/track/circuits';
import { Track } from '../src/track/track';
import { buildCircuitScenery } from '../src/render/circuitScenery';
import { buildTerrain } from '../src/render/terrain';
import { buildStand, standSkirt } from '../src/render/monzaScenery';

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

  it('stands on the ground: no tree, pole or wall hangs in the air on the hilly circuits', () => {
    // away from the road the ground is a smooth average of road heights, not the
    // height of the nearest road: at Spa trees stood up to 32 m in the air
    for (const key of ['spa', 'interlagos', 'spielberg', 'hungaroring', 'suzuka', 'singapore']) {
      const c = CIRCUITS.find((e) => e.key === key)!;
      const track = new Track(c.data);
      const b = bounds(track);
      const { heightAt } = buildTerrain(track, b);
      const g = buildCircuitScenery(track, b, heightAt);
      let uprights = 0, trunks = 0, worstUp = 0, worstTrunk = 0;
      for (const o of g.children) {
        if (!(o instanceof THREE.LineSegments)) continue;
        const p = o.geometry.attributes.position;
        for (let k = 0; k + 1 < p.count; k += 2) {
          if (Math.abs(p.getX(k) - p.getX(k + 1)) > 1e-3 || Math.abs(p.getZ(k) - p.getZ(k + 1)) > 1e-3) continue;
          const len = Math.abs(p.getY(k) - p.getY(k + 1));
          // garage door jambs (4 m) are drawn on the pit wall, which itself reaches the ground
          if (len < 1.9 || Math.abs(len - 4) < 1e-3) continue;
          const d = Math.min(p.getY(k), p.getY(k + 1)) - heightAt(p.getX(k), p.getZ(k));
          uprights++;
          worstUp = Math.max(worstUp, d);
          // tree trunks (2 to 3.5 m): planted exactly, neither floating nor buried
          if (len <= 3.6) { trunks++; worstTrunk = Math.max(worstTrunk, Math.abs(d)); }
        }
      }
      expect(uprights, `${key}: uprights found`).toBeGreaterThan(20);
      expect(worstUp, `${key}: highest base above the ground (m)`).toBeLessThan(0.5);
      if (!track.hasWalls) expect(trunks, `${key}: trees found`).toBeGreaterThan(10);
      expect(worstTrunk, `${key}: tree off the ground (m)`).toBeLessThan(0.05);
    }
  }, 120_000);

  it('grandstands keep the height of the road and get a wall down to the ground', () => {
    const c = CIRCUITS.find((e) => e.key === 'interlagos')!;
    const track = new Track(c.data);
    const b = bounds(track);
    const { heightAt } = buildTerrain(track, b);
    const plain = buildCircuitScenery(track, b);
    const planted = buildCircuitScenery(track, b, heightAt);
    const stands = (g: THREE.Group) => g.children.filter((o) => o instanceof THREE.Group);
    expect(stands(planted).length).toBeGreaterThan(0);
    expect(stands(planted).map((o) => o.position.toArray())).toEqual(stands(plain).map((o) => o.position.toArray()));
    // the planted version has more fill: the walls under the stands
    const fillVerts = (g: THREE.Group) => (g.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh).geometry.attributes.position.count;
    expect(fillVerts(planted)).toBeGreaterThan(fillVerts(plain));
  }, 60_000);

  it('the wall under a grandstand goes from its base to the ground, only where the ground is lower', () => {
    const stand = buildStand(60);
    stand.position.set(100, 20, -50);
    stand.rotation.y = 0.7;
    // ground level with the stand: nothing to add
    const none: number[] = [];
    standSkirt(none, stand, 60, () => 20);
    expect(none.length).toBe(0);
    // ground above it (the stand is dug in): nothing either
    standSkirt(none, stand, 60, () => 31);
    expect(none.length).toBe(0);
    // ground falling away to one side: walls whose feet are on the ground and tops at the base
    const ground = (x: number, _z: number) => 20 - Math.max(0, x - 100) * 0.5;
    const tris: number[] = [];
    standSkirt(tris, stand, 60, ground);
    expect(tris.length).toBeGreaterThan(0);
    expect(tris.length % 9).toBe(0);
    let feet = 0;
    for (let k = 0; k < tris.length; k += 3) {
      const x = tris[k], y = tris[k + 1], z = tris[k + 2];
      expect(y).toBeLessThanOrEqual(20 + 1e-9);
      if (y < 20 - 1e-9) { feet++; expect(y).toBeCloseTo(ground(x, z), 9); }
    }
    expect(feet).toBeGreaterThan(0);
  });
});
