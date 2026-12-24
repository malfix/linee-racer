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

describe('what the tyres throw up', () => {
  /** colours of the drawn vertices, as r,g,b strings */
  function colours(p: Particles): Set<string> {
    const g = p.object.geometry, c = g.attributes.color.array as Float32Array;
    const out = new Set<string>();
    for (let k = 0; k < g.drawRange.count; k++) out.add([c[k * 3], c[k * 3 + 1], c[k * 3 + 2]].map((v) => v.toFixed(2)).join(','));
    return out;
  }

  it('smoke comes at a rate with the amount, and none at all without sliding', () => {
    const count = (amount: number): number => {
      const p = new Particles();
      for (let f = 0; f < 30; f++) p.smoke(0, 0, 0, 0, amount, 1 / 60);
      p.update(1 / 60, camera);
      return p.object.geometry.drawRange.count;
    };
    expect(count(0)).toBe(0);
    expect(count(1)).toBeGreaterThan(count(0.3));
    expect(count(0.3)).toBeGreaterThan(0);
  });

  it('grass and earth fly up from a wheel on the grass and fall back to the ground it stands on', () => {
    const p = new Particles();
    for (let f = 0; f < 30; f++) p.tufts(2, 5, 12, 5, 30, 0, 1, 1 / 60);
    p.update(1 / 60, camera);
    expect(p.object.geometry.drawRange.count).toBeGreaterThan(10);
    // their own colours: not the white of a spark nor the grey of smoke
    for (const c of colours(p)) expect(['0.20,0.55,0.24', '0.42,0.30,0.17']).toContain(c);
    let min = Infinity;
    for (let f = 0; f < 60 && p.object.geometry.drawRange.count > 0; f++) { min = Math.min(min, lowest(p)); p.update(1 / 60, camera); }
    expect(min).toBeGreaterThan(12 - 0.2);
    expect(p.object.geometry.drawRange.count).toBe(0); // and they are gone within a second
  });

  it('a kerb struck at speed flicks a few streaks, never more than a handful', () => {
    const p = new Particles();
    p.flick(0, 0, 0, 40, 0, 4);
    p.update(1 / 120, camera);
    expect(p.object.geometry.drawRange.count).toBe(8);
    const q = new Particles();
    q.flick(0, 0, 0, 40, 0, 500);
    q.update(1 / 120, camera);
    expect(q.object.geometry.drawRange.count).toBeLessThanOrEqual(12);
  });

  it('the pools are fixed: a field that smokes and ploughs the grass for minutes draws no more than they hold', () => {
    const p = new Particles();
    const g = p.object.geometry;
    const position = g.attributes.position.array, color = g.attributes.color.array;
    for (let f = 0; f < 60 * 120; f++) {
      for (let k = 0; k < 32; k++) { p.smoke(k, k, 0, 0, 1, 1 / 60); p.tufts(k, k, 0, 5, 40, 0, 1, 1 / 60); }
      if (f % 30 === 0) p.sparksAt(0, 1, 0, 1, 0, 20);
      p.update(1 / 60, camera);
      expect(g.drawRange.count * 3).toBeLessThanOrEqual(position.length);
    }
    expect(g.attributes.position.array).toBe(position);
    expect(g.attributes.color.array).toBe(color);
    p.clear();
    p.update(1 / 60, camera);
    expect(g.drawRange.count).toBe(0);
  });
});
