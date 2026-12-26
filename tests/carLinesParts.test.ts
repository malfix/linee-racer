import { describe, expect, it } from 'vitest';
import { mirrored, splitParts } from '../tools/carLines/fromModel';
import { readGltf } from '../tools/carLines/gltf';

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
});
