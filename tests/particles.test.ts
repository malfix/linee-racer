import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Particles } from '../src/render/particles';

const camera = new THREE.PerspectiveCamera();
camera.updateMatrixWorld(true);

/** lowest point of every drawn segment */
function lowest(p: Particles): number {
  const g = p.object.geometry;
  const a = g.attributes.position.array as Float32Array;
  let min = Infinity;
  for (let k = 0; k < g.drawRange.count; k++) min = Math.min(min, a[k * 3 + 1]);
  return min;
}

describe('sparks', () => {
  it('bounce on the road under the hit, not at height zero', () => {
    // a wall hit on a road 40 m up (Monaco, Spa): the contact is 0.4 m above the asphalt
    const road = 40;
    const p = new Particles();
    p.sparksAt(10, road + 0.4, 20, 1, 0, 12);
    let seen = 0, min = Infinity;
    for (let f = 0; f < 45; f++) {
      p.update(1 / 60, camera);
      if (p.object.geometry.drawRange.count === 0) break;
      seen++;
      min = Math.min(min, lowest(p));
    }
    expect(seen).toBeGreaterThan(15);
    // the streak's tail may dip a few centimetres; the sparks themselves stay on the road
    expect(min).toBeGreaterThan(road - 0.25);
    expect(min).toBeLessThan(road + 0.2); // and they do come down to it
  });

  it('takes the floor height when the caller knows it', () => {
    const p = new Particles();
    p.sparksAt(0, 10, 0, 1, 0, 12, 9.5);
    let min = Infinity;
    for (let f = 0; f < 45 && (f === 0 || p.object.geometry.drawRange.count > 0); f++) {
      p.update(1 / 60, camera);
      if (p.object.geometry.drawRange.count) min = Math.min(min, lowest(p));
    }
    expect(min).toBeGreaterThan(9.25);
  });
});

describe('particle buffer', () => {
  it('uploads nothing while empty, and only the live part otherwise', () => {
    const p = new Particles();
    const attr = p.object.geometry.attributes.position as THREE.BufferAttribute;
    const v0 = attr.version;
    for (let f = 0; f < 10; f++) p.update(1 / 60, camera);
    expect(attr.version).toBe(v0);
    p.sparksAt(0, 1, 0, 1, 0, 4);
    p.update(1 / 60, camera);
    expect(attr.version).toBe(v0 + 1);
    const drawn = p.object.geometry.drawRange.count;
    expect(drawn).toBeGreaterThan(0);
    expect(attr.updateRanges).toEqual([{ start: 0, count: drawn * 3 }]);
    // once every spark has died: an empty draw range and no more uploads
    for (let f = 0; f < 60; f++) p.update(1 / 60, camera);
    expect(p.object.geometry.drawRange.count).toBe(0);
    const v1 = attr.version;
    p.update(1 / 60, camera);
    expect(attr.version).toBe(v1);
  });
});
