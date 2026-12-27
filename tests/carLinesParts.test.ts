import { describe, expect, it } from 'vitest';
import { fitToCar, loosePieces, mirrored, patched, plug, reshaped, splitParts, stripped, toRim, turned } from '../tools/carLines/fromModel';
import { readGltf } from '../tools/carLines/gltf';
import { View, type V3 } from '../tools/carLines/views';
import { wheelLines } from '../src/render/wheelLines';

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
  it('what the car has not is taken away before anything is measured, on both sides, and only in its box', () => {
    const s = readGltf(scene, bin);
    const two = { pos: Float32Array.from([...s.pos, ...s.pos.map((v, i) => (i % 3 ? v : -v)), ...s.pos.map((v, i) => (i % 3 === 2 ? v + 5 : v))]), mat: Uint16Array.of(0, 0, 0), names: s.names };
    const left = stripped(two, [{ of: /paint/, lo: [0.5, 0, 0], hi: [2, 2, 2] }]);
    expect([...left.pos]).toEqual([1, 0, 5, 1, 1, 5, 1, 0, 6]);
    expect([...left.mat]).toEqual([0]);
    expect(stripped(two, [{ of: /glass/, lo: [0, 0, 0], hi: [9, 9, 9] }]).pos).toEqual(two.pos);
  });
  it('a model in one mesh comes apart into its loose pieces, the largest first', () => {
    const tri = (x: number, y: number): number[] => [x, y, 0, x + 1, y, 0, x, y + 1, 0];
    // one triangle alone, then two that share a corner through a third
    const s = { pos: Float32Array.from([...tri(9, 9), ...tri(0, 0), ...tri(1, 1), ...tri(1, 0)]), mat: Uint16Array.of(0, 0, 0, 0), names: ['all'] };
    const r = loosePieces(s);
    expect([...r.mat].map((m) => r.names[m])).toEqual(['piece 1', 'piece 0', 'piece 0', 'piece 0']);
    expect(r.pos).toBe(s.pos);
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
  it('a model that looks towards -x is turned by a quarter, not mirrored either', () => {
    const s = readGltf(scene, bin), t = turned(s, 'quarter');
    // what was towards +z, the left of a car that looks towards -x, is now towards +x
    expect([...t.pos].map((v) => v + 0)).toEqual([0, 0, -1, 0, 1, -1, 1, 0, -1]);
    expect([...t.mat]).toEqual([...s.mat]);
  });
  it('a model that stands at an angle: its nose, so many degrees from +z towards +x, comes to +z', () => {
    const s = readGltf(scene, bin);
    turned(s, 180).pos.forEach((v, i) => expect(v).toBeCloseTo(turned(s).pos[i], 6));
    // looking along +x: what was at x = 1 is ahead, what was at z = 1 is on the right
    const t = turned(s, 90);
    for (let i = 0; i < s.pos.length; i += 3) {
      expect(t.pos[i]).toBeCloseTo(-s.pos[i + 2], 6);
      expect(t.pos[i + 1]).toBe(s.pos[i + 1]);
      expect(t.pos[i + 2]).toBeCloseTo(s.pos[i], 6);
    }
  });
});

describe('car lines tool: corrections of a model', () => {
  it('the shape moves the points and nothing else', () => {
    const s = readGltf(scene, bin), r = reshaped(s, ([x, y, z]) => [x, y + 2 * z, z]);
    expect([...r.pos]).toEqual([1, 0, 0, 1, 1, 0, 1, 2, 1]);
    expect([...s.pos]).toEqual([...corners]);
    expect(r.mat).toBe(s.mat);
  });
  it('a plug closes the openings of its own box and view, not the others', () => {
    // a wall one metre deep with two slots 6 cm wide, 30 cm deep
    const v = new View('side', 0.01, 0, 0, 1, 0.5);
    const at = (h: number): number => Math.round(h / 0.01) + 20 * v.w;
    v.depth.fill(1);
    for (const h of [0.2, 0.7]) for (let j = 0; j < v.height; j++) for (let i = -2; i <= 3; i++) v.depth[Math.round(h / 0.01) + i + j * v.w] = 0.7;
    plug(v, [{ view: 'front', lo: [0, 0], hi: [1, 1], width: 0.1 }]);
    expect(v.depth[at(0.2)]).toBeCloseTo(0.7);
    plug(v, [{ view: 'side', lo: [0.1, 0], hi: [0.4, 0.5], width: 0.1 }]);
    expect(v.depth[at(0.2)]).toBe(1);
    expect(v.depth[at(0.7)]).toBeCloseTo(0.7);
  });
});

describe('wire wheels', () => {
  it('the spokes cross, stay inside the rim and leave the other wheels as they were', () => {
    const look = { rim: 0.66, spokes: 20, grooves: 0 }, r = 0.33;
    const wire = wheelLines({ ...look, wire: true }, r, 0.16).rim, plain = wheelLines(look, r, 0.16).rim;
    const spokes = wire.filter((l) => l.length === 2);
    expect(spokes).toHaveLength(40);
    expect(wire.flat().every(([, y, z]) => Math.hypot(y, z) <= r * look.rim + 1e-9)).toBe(true);
    // a plain spoke points at the axle, a wire one passes beside it, one way or the other by turns
    const side = ([a, b]: V3[]): number => Math.sign(Math.round((a[1] * b[2] - a[2] * b[1]) * 1e6));
    expect(plain.filter((l) => l.length === 2).every((l) => side(l) === 0)).toBe(true);
    expect(spokes.slice(0, 4).map(side)).toEqual([-1, 1, -1, 1]);
  });
});

describe('car lines tool: a model with an opening, or with its mirrors on the body', () => {
  it('a flat piece is added on both sides, under its own name; the model itself is left as it was', () => {
    const s = readGltf(scene, bin);
    const r = patched(s, [{ as: 'lid', corners: [[0.4, 0.5, 2], [0.7, 0.5, 2], [0.7, 0.6, 1.8], [0.4, 0.6, 1.8]] }]);
    expect([...r.mat].map((m) => r.names[m])).toEqual(['paint', 'lid', 'lid', 'lid', 'lid']);
    expect([...r.pos.subarray(0, 9)]).toEqual([...s.pos]);
    const x = [...r.pos.subarray(9)].filter((_, i) => i % 3 === 0);
    expect(Math.max(...x)).toBeCloseTo(0.7);
    expect(Math.min(...x)).toBeCloseTo(-0.7);
    expect(s.names).toEqual(['paint']);
  });
  it('the height can be measured on another part than the width', () => {
    // sills 1.8 wide and low, a roof 1.2 high and 2.2 wide with its mirrors, tyres from the ground up
    const box = (w: number, y0: number, y1: number, z0: number, z1: number): number[] => [-w, y0, z0, w, y0, z1, w, y1, z1];
    const s = {
      pos: Float32Array.from([...box(0.9, 0.2, 0.5, -2, 2), ...box(1.1, 0.5, 1.2, -1, 1), ...box(0.9, 0, 0.6, 1, 1.6), ...box(0.9, 0, 0.6, -1.6, -1)]),
      mat: Uint16Array.of(0, 1, 2, 2), names: ['sill', 'roof', 'tyre'],
    };
    const { fit } = fitToCar(s, { widthOf: /sill/, heightOf: /roof/, tyres: /tyre/, discard: /^$/ }, { length: 4, width: 1.8, height: 1.2, wheelbase: 2.6 });
    for (const k of fit.scale) expect(k).toBeCloseTo(1);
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
  it('an edge too long to be near the line is split only with a longer reach', () => {
    const at = (a: number): V3 => [0.9, 0.3 + 0.35 * Math.sin(a), 0.35 * Math.cos(a)];
    const long = (): ReturnType<typeof panel> => ({ v: [at(0.05), at(1.5), [0.9, 0.9, 0.6]], t: [[0, 2, 1]] });
    const near = long(), far = long();
    toRim(near, wheels, line, true);
    toRim(far, wheels, line, true, 0.15);
    expect(near.t).toHaveLength(1);
    expect(off(far)).toBeLessThan(0.012);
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
