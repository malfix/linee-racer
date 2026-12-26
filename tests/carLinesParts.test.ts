import { describe, expect, it } from 'vitest';
import { mirrored, splitParts, toRim, turned } from '../tools/carLines/fromModel';
import { readGltf } from '../tools/carLines/gltf';
import type { V3 } from '../tools/carLines/views';

/** the tool that reads the 3D models: a scene with one painted triangle in a node called "door" */
const corners = new Float32Array([1, 0, 0, 1, 1, 0, 1, 0, 1]);
const scene = JSON.stringify({
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'door', children: [1] }, { name: 'Object_1', mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
  accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
  bufferViews: [{ buffer: 0, byteLength: 36 }],
  materials: [{ name: 'paint' }],
});
const bin = new Uint8Array(corners.buffer);

describe('car lines tool: names of the parts', () => {
  it('by material, or by part and material when the recipe asks', () => {
    expect(readGltf(scene, bin).names).toEqual(['paint']);
    expect(readGltf(scene, bin, undefined, true).names).toEqual(['door/paint']);
  });
  it('a piece picked by where it is gets its own name, on both sides of the car', () => {
    const s = readGltf(scene, bin);
    const both = { pos: Float32Array.from([...s.pos, ...s.pos.map((v, i) => (i % 3 ? v : -v))]), mat: Uint16Array.of(0, 0), names: s.names };
    const named = (lo: [number, number, number]): string[] => {
      const r = splitParts(both, [{ of: /paint/, lo, hi: [2, 2, 2], as: 'mirrors' }]);
      return [...r.mat].map((m) => r.names[m]);
    };
    expect(named([0.5, 0, 0])).toEqual(['mirrors', 'mirrors']);
    expect(named([0.5, 1, 0])).toEqual(['paint', 'paint']);
    expect(both.names).toEqual(['paint']);
  });
  it('the other half of a model: left and right change places, faces still look outwards', () => {
    const s = readGltf(scene, bin), m = mirrored(s);
    expect([...m.pos].map((v) => v + 0)).toEqual([-1, 0, 0, -1, 0, 1, -1, 1, 0]);
    expect([...mirrored(m).pos].map((v) => v + 0)).toEqual([...s.pos]);
  });
  it('a model that looks backwards is turned, not mirrored: left stays left of its nose', () => {
    const s = readGltf(scene, bin), t = turned(s);
    expect([...t.pos].map((v) => v + 0)).toEqual([-1, 0, 0, -1, 1, 0, -1, 0, -1]);
    expect([...t.mat]).toEqual([...s.mat]);
  });
});

describe('car lines tool: round arches', () => {
  // a quarter of an arch of radius 0.35 round a wheel of 0.3, over it a panel of two triangles with one edge across it
  const line: V3[] = Array.from({ length: 200 }, (_, i) => [0, 0.3 + 0.35 * Math.sin((i / 199) * (Math.PI / 2)), 0.35 * Math.cos((i / 199) * (Math.PI / 2))]);
  const panel = (): { v: V3[]; t: [number, number, number][] } => ({ v: [[0.9, 0.42, 0.329], [0.9, 0.629, 0.12], [0.9, 0.9, 0.6], [0.7, 0.629, 0.12]], t: [[0, 2, 1], [0, 1, 3]] });
  const wheels = [{ z: 0, r: 0.3, inner: 0.6 }];
  const off = (m: { v: V3[]; t: [number, number, number][] }): number => {
    // how far from the arch the middle of any edge between two of its corners is
    const on = m.v.map((p) => Math.abs(Math.hypot(p[1] - 0.3, p[2]) - 0.35) < 0.003);
    return Math.max(...m.t.flatMap((t) => t.map((a, k) => { const b = t[(k + 1) % 3]; return on[a] && on[b] ? 0.35 - Math.hypot((m.v[a][1] + m.v[b][1]) / 2 - 0.3, (m.v[a][2] + m.v[b][2]) / 2) : 0; })));
  };
  it('corners are added only when the recipe asks, and then the edge follows the line', () => {
    const plain = panel(), round = panel();
    toRim(plain, wheels, line);
    toRim(round, wheels, line, true);
    expect(plain.t).toHaveLength(2);
    expect(off(plain)).toBeGreaterThan(0.03);
    expect(off(round)).toBeLessThan(0.012);
  });
  it('no edge belongs to three triangles and no triangle is a line', () => {
    const m = panel();
    toRim(m, wheels, line, true);
    const uses = new Map<string, number>();
    for (const t of m.t) t.forEach((a, k) => { const b = t[(k + 1) % 3], key = [a, b].sort((x, y) => x - y).join(); uses.set(key, (uses.get(key) ?? 0) + 1); });
    expect(Math.max(...uses.values())).toBe(2);
    expect(m.t.every((t) => new Set(t).size === 3)).toBe(true);
  });
});
