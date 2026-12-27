import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Car } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';
import { CarModel } from '../src/render/carModel';
import { decodeLineModel } from '../src/render/lineModel';
import f40 from '../src/data/carLines/ferrari-f40.json';

type Sil = { lines: THREE.LineSegments };
const silsOf = (m: CarModel): Sil[] => (m as unknown as { sils: Sil[] }).sils;

/** the outline segments drawn by each part, as sorted text (order does not matter) */
function outlines(m: CarModel): { count: number; key: string }[] {
  return silsOf(m).map((s) => {
    const g = s.lines.geometry;
    const n = g.drawRange.count;
    const p = g.attributes.position.array as Float32Array;
    const segs: string[] = [];
    for (let k = 0; k < n * 3; k += 6) segs.push(Array.from(p.slice(k, k + 6)).map((v) => v.toFixed(3)).join(','));
    return { count: n / 2, key: segs.sort().join('|') };
  });
}

const entry = carById('ferrari-f40'), lines = decodeLineModel(f40);
const pose = { x: 300, y: 0.1, z: -800, h: 2.1, p: 0, r: 0 };
// where the chase camera sits: 7 m behind, 2.8 m up
const eye = new THREE.Vector3(pose.x - Math.sin(pose.h) * 7, 2.8, pose.z - Math.cos(pose.h) * 7);
const newCar = () => { const c = new Car(entry.params); c.reset(0, 0, 0); return c; };

describe('the car placed from a recording', () => {
  it.each(['ferrari-f40', 'mercedes-g63-6x6'])('%s: on a slope its wheels stand where the live car has them', (id) => {
    const e = carById(id);
    const car = new Car(e.params);
    car.reset(0, 0, 0);
    // a road climbing 10% and leaning to one side
    for (const w of car.wheels) w.ground = 5 + 0.1 * w.x + 0.04 * w.y;
    car.bodyY = 5; car.pitch = 0.1; car.roll = 0.04;
    const heights = (m: CarModel) => {
      const parts = m as unknown as { pivots: THREE.Object3D[]; extra: { pivot: THREE.Object3D }[] };
      return [...parts.pivots, ...parts.extra.map((x) => x.pivot)].map((o) => o.position.y);
    };
    const live = new CarModel(car, e.size), replayed = new CarModel(car, e.size);
    live.update(car);
    replayed.updatePose({ x: 0, y: car.bodyY, z: 0, h: 0, p: car.pitch, r: car.roll, ground: car.wheels.map((w) => w.ground) });
    const want = heights(live);
    expect(want).toHaveLength(id === 'ferrari-f40' ? 4 : 8); // the 6x6 draws two rear axles over the one of its physics
    expect(Math.max(...want) - Math.min(...want)).toBeGreaterThan(0.2);
    heights(replayed).forEach((y, i) => { expect(y).toBeCloseTo(want[i], 9); });
  });
});

describe('car silhouette', () => {
  it('a ghost draws the same outline as the solid car in the same pose', () => {
    const solid = new CarModel(newCar(), entry.size, { lines });
    solid.updatePose(pose);
    solid.refresh(eye);
    const ghost = new CarModel(newCar(), entry.size, { lines }).makeGhost();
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
    const ghost = new CarModel(newCar(), entry.size, { lines }).makeGhost();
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
    const solid = new CarModel(newCar(), entry.size, { lines });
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
