import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Car } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';
import { LoftCarModel } from '../src/render/carLoft';

type Sil = { lines: THREE.LineSegments };
const silsOf = (m: LoftCarModel): Sil[] => (m as unknown as { sils: Sil[] }).sils;

/** the outline segments drawn by each part, as sorted text (order does not matter) */
function outlines(m: LoftCarModel): { count: number; key: string }[] {
  return silsOf(m).map((s) => {
    const g = s.lines.geometry;
    const n = g.drawRange.count;
    const p = g.attributes.position.array as Float32Array;
    const segs: string[] = [];
    for (let k = 0; k < n * 3; k += 6) segs.push(Array.from(p.slice(k, k + 6)).map((v) => v.toFixed(3)).join(','));
    return { count: n / 2, key: segs.sort().join('|') };
  });
}

const entry = carById('ferrari-f40');
const pose = { x: 300, y: 0.1, z: -800, h: 2.1, p: 0, r: 0 };
// where the chase camera sits: 7 m behind, 2.8 m up
const eye = new THREE.Vector3(pose.x - Math.sin(pose.h) * 7, 2.8, pose.z - Math.cos(pose.h) * 7);
const newCar = () => { const c = new Car(entry.params); c.reset(0, 0, 0); return c; };

describe('car silhouette', () => {
  it('a ghost draws the same outline as the solid car in the same pose', () => {
    const solid = new LoftCarModel(newCar(), entry.shape);
    solid.updatePose(pose);
    solid.refresh(eye);
    const ghost = new LoftCarModel(newCar(), entry.shape).makeGhost();
    ghost.updatePose(pose);
    ghost.refresh(eye);
    const a = outlines(solid), b = outlines(ghost);
    expect(b.length).toBe(a.length);
    expect(a[0].count).toBeGreaterThan(50);
    for (let i = 0; i < a.length; i++) {
      expect(b[i].count, `part ${i}: edges`).toBe(a[i].count);
      expect(b[i].key === a[i].key, `part ${i}: same segments`).toBe(true);
    }
  });

  it('a ghost keeps its buffers from frame to frame, with the dash distances of what is drawn', () => {
    const ghost = new LoftCarModel(newCar(), entry.shape).makeGhost();
    ghost.updatePose(pose);
    ghost.refresh(eye);
    const before = silsOf(ghost).map((s) => [s.lines.geometry.attributes.position, s.lines.geometry.attributes.lineDistance]);
    for (let f = 1; f <= 5; f++) {
      ghost.updatePose({ ...pose, x: pose.x + f, h: pose.h + f * 0.05 });
      ghost.refresh(eye);
    }
    silsOf(ghost).forEach((s, i) => {
      const g = s.lines.geometry;
      // same attribute objects: nothing for the renderer to create again
      expect(g.attributes.position).toBe(before[i][0]);
      expect(g.attributes.lineDistance).toBe(before[i][1]);
      // the distances are those three would compute for the drawn segments
      const n = g.drawRange.count;
      const mine = Array.from((g.attributes.lineDistance.array as Float32Array).slice(0, n));
      const ref = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute(
        'position', new THREE.BufferAttribute((g.attributes.position.array as Float32Array).slice(0, n * 3), 3),
      ));
      ref.computeLineDistances();
      const theirs = Array.from(ref.geometry.attributes.lineDistance.array as Float32Array);
      expect(mine.length).toBe(theirs.length);
      for (let k = 0; k < n; k++) expect(mine[k]).toBeCloseTo(theirs[k], 3);
    });
  });

  it('uploads only the edges it draws', () => {
    const solid = new LoftCarModel(newCar(), entry.shape);
    solid.updatePose(pose);
    solid.refresh(eye);
    const g = silsOf(solid)[0].lines.geometry;
    const attr = g.attributes.position as THREE.BufferAttribute;
    expect(attr.updateRanges).toEqual([{ start: 0, count: g.drawRange.count * 3 }]);
    expect(g.drawRange.count * 3).toBeLessThan(attr.array.length / 4);
    // a second redraw before any upload replaces the range, it does not pile up
    solid.refresh(eye);
    expect(attr.updateRanges.length).toBe(1);
    expect(g.attributes.lineDistance).toBeUndefined();
  });
});
