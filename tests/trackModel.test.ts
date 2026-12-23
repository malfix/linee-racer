import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Track } from '../src/track/track';
import { TRACK_MONACO } from '../src/track/monaco';
import { allTracks } from '../src/tracks';
import { buildTrackModel, CoverProbe, HIDDEN_ROAD, SkidMarks } from '../src/render/trackModel';
import { buildTerrain } from '../src/render/terrain';

function bounds(t: Track) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of t.samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
  }
  return { minX, maxX, minZ, maxZ };
}

describe('Monaco tunnel', () => {
  const track = new Track(TRACK_MONACO);
  const model = buildTrackModel(track, 'verde');
  const [t0, t1] = TRACK_MONACO.tunnels![1];

  it('has a floor: between the road and the wall you see the tunnel, not the ground', () => {
    const tubes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if (o.name === 'tunnel') for (const c of o.children) if (c instanceof THREE.Mesh) tubes.push(c);
    });
    expect(tubes.length).toBe(TRACK_MONACO.tunnels!.length);
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    let checked = 0;
    for (let s = t0 + 6; s < t1 - 6; s += 8) {
      const i = track.indexAtS(s);
      const smp = track.samples[i];
      for (const side of [1, -1]) {
        // the middle of the half-metre strip between the barrier line and the tunnel wall
        const lat = side * (track.wallOffset(i) + 0.25);
        ray.set(new THREE.Vector3(smp.x + smp.nx * lat, smp.y + 2, smp.z + smp.nz * lat), down);
        const hit = ray.intersectObjects(tubes)[0];
        expect(hit, `floor at s=${s}, side ${side}`).toBeDefined();
        // just under the asphalt, above the ground (which lies 0.25 m below the road)
        expect(hit.point.y).toBeLessThan(smp.y);
        expect(hit.point.y).toBeGreaterThan(smp.y - 0.2);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('knows when the camera is inside: no x-ray of the hidden road in there', () => {
    const probe = new CoverProbe(track);
    const mid = track.samples[track.indexAtS((t0 + t1) / 2)];
    expect(probe.at(mid.x, mid.y + 2.8, mid.z)).toBe(true);
    // above the roof (aerial view), beside the tube, and out in the open
    expect(probe.at(mid.x, mid.y + 40, mid.z)).toBe(false);
    expect(probe.at(mid.x + mid.nx * 30, mid.y + 2.8, mid.z + mid.nz * 30)).toBe(false);
    const open = track.samples[track.indexAtS(200)];
    expect(probe.at(open.x, open.y + 2.8, open.z)).toBe(false);
    expect(probe.at(mid.x, mid.y + 2.8, mid.z)).toBe(true);

    const hidden = model.getObjectByName(HIDDEN_ROAD) as THREE.LineSegments;
    expect(hidden).toBeDefined();
    const hide = (hidden.material as THREE.ShaderMaterial).uniforms.uHide;
    const cam = new THREE.PerspectiveCamera();
    const draw = () => (hidden.onBeforeRender as unknown as (r: unknown, s: unknown, c: THREE.Camera) => void)(null, null, cam);
    cam.position.set(open.x, open.y + 2.8, open.z);
    draw();
    expect(hide.value).toBe(0);
    cam.position.set(mid.x, mid.y + 2.8, mid.z);
    draw();
    expect(hide.value).toBe(1);
    cam.position.set(open.x, open.y + 2.8, open.z);
    draw();
    expect(hide.value).toBe(0);
  });

  it('a track without tunnels is never under cover', () => {
    const spa = new Track(allTracks().find((e) => e.key === 'spa')!.data);
    const s = spa.samples[100];
    expect(new CoverProbe(spa).at(s.x, s.y + 2, s.z)).toBe(false);
  });
});

describe('ground crosses', () => {
  it('lie on the ground on a hilly circuit, and are left out when the ground has its own grid', () => {
    const track = new Track(allTracks().find((e) => e.key === 'spa')!.data);
    const { heightAt } = buildTerrain(track, bounds(track));
    const crosses = buildTrackModel(track, 'nero').getObjectByName('ground-crosses') as THREE.LineSegments;
    expect(crosses).toBeDefined();
    const p = crosses.geometry.attributes.position;
    expect(p.count).toBeGreaterThan(4000);
    for (let k = 0; k < p.count; k++) {
      const d = p.getY(k) - heightAt(p.getX(k), p.getZ(k));
      expect(d).toBeGreaterThan(0);
      expect(d).toBeLessThan(0.1);
    }
    expect(buildTrackModel(track, 'verde').getObjectByName('ground-crosses')).toBeUndefined();
  }, 60_000);
});

describe('skid marks', () => {
  it('upload only the new segment', () => {
    const skids = new SkidMarks(100);
    const attr = skids.object.geometry.attributes.position as THREE.BufferAttribute;
    const v0 = attr.version;
    skids.update(0, 0, 5, 0, true); // first point: nothing to draw yet
    expect(attr.version).toBe(v0);
    skids.update(0, 1, 5, 0, true);
    expect(attr.version).toBe(v0 + 1);
    expect(attr.updateRanges).toEqual([{ start: 0, count: 6 }]);
    expect(skids.object.geometry.drawRange.count).toBe(2);
    skids.update(0, 2, 5, 0, true);
    expect(attr.updateRanges).toEqual([{ start: 0, count: 6 }, { start: 6, count: 6 }]);
    // the renderer clears the ranges after each upload
    attr.clearUpdateRanges();
    skids.update(0, 3, 5, 0, true);
    expect(attr.updateRanges).toEqual([{ start: 12, count: 6 }]);
    // if nothing was drawn for a long while the list does not grow without end
    for (let x = 4; x < 80; x++) skids.update(0, x, 5, 0, true);
    expect(attr.updateRanges.length).toBeLessThanOrEqual(32);
  });
});
