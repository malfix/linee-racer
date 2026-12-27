import { describe, expect, it } from 'vitest';
import { decodeLineModel } from '../src/render/lineModel';
import { encode } from '../tools/carLines/encode';
import { ferrariF175 } from '../tools/carLines/ferrari-f1-75';
import { ferrariF2004 } from '../tools/carLines/ferrari-f2004';
import { draw, fitToCar } from '../tools/carLines/fromModel';
import { bounds, readGltf } from '../tools/carLines/gltf';
import storedF175 from '../src/data/carLines/ferrari-f1-75.json?raw';
import storedF2004 from '../src/data/carLines/ferrari-f2004.json?raw';

/** a glTF with boxes given by two corners, one material each */
function boxes(list: { name: string; lo: number[]; hi: number[] }[], scale = 1): { json: string; bin: Uint8Array } {
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  const v = list.flatMap((b) => Array.from({ length: 8 }, (_, i) => [0, 1, 2].map((k) => ((i >> k) & 1 ? b.hi : b.lo)[k])).flat());
  const bin = new Uint8Array(v.length * 4 + faces.length * 2);
  bin.set(new Uint8Array(Float32Array.from(v).buffer), 0);
  bin.set(new Uint8Array(Uint16Array.from(faces).buffer), v.length * 4);
  const json = JSON.stringify({
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ scale: [scale, scale, scale], children: list.map((_, i) => i + 1) }, ...list.map((_, i) => ({ mesh: i }))],
    meshes: list.map((_, i) => ({ primitives: [{ attributes: { POSITION: i }, indices: list.length, material: i }] })),
    materials: list.map((b) => ({ name: b.name })),
    accessors: [
      ...list.map((_, i) => ({ bufferView: 0, byteOffset: i * 96, componentType: 5126, count: 8, type: 'VEC3' })),
      { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' },
    ],
    bufferViews: [{ buffer: 0, byteLength: v.length * 4 }, { buffer: 0, byteOffset: v.length * 4, byteLength: 72 }],
  });
  return { json, bin };
}

describe('reading a 3D model', () => {
  it('triangles in world coordinates, with their materials', () => {
    const { json, bin } = boxes([{ name: 'Body', lo: [-1, 0, -2], hi: [1, 1, 2] }, { name: 'Seat', lo: [0, 0, 0], hi: [1, 1, 1] }], 2);
    const s = readGltf(json, bin);
    expect(s.names).toEqual(['Body', 'Seat']);
    expect(s.mat).toHaveLength(24);
    expect(bounds(s.pos)).toEqual({ lo: [-2, 0, -4], hi: [2, 2, 4] });
    expect(readGltf(json, bin, /Seat/).mat).toHaveLength(12);
  });
  it('by part: a mesh takes the name of the node above it, or its own when there is none', () => {
    const { json, bin } = boxes([{ name: 'Paint', lo: [-1, 0, -2], hi: [1, 1, 2] }]);
    const g = JSON.parse(json) as { nodes: { name?: string }[]; scenes: { nodes: number[] }[] };
    [g.nodes[0].name, g.nodes[1].name] = ['Car', 'Door'];
    expect(readGltf(JSON.stringify(g), bin, undefined, true).names).toEqual(['Car/Paint']);
    g.scenes[0].nodes = [1];
    expect(readGltf(JSON.stringify(g), bin, undefined, true).names).toEqual(['Door/Paint']);
  });
  it('a file that points outside itself, or in circles, is refused', () => {
    const { json, bin } = boxes([{ name: 'Body', lo: [-1, 0, -2], hi: [1, 1, 2] }]);
    expect(() => readGltf(json, bin.slice(0, 60))).toThrow(/outside/);
    expect(() => readGltf(json.replace('"mesh":0', '"mesh":7'), bin)).toThrow(/does not exist/);
    expect(() => readGltf(json.replace('"children":[1]', '"children":[0]'), bin)).toThrow(/too deep/);
    const far = bin.slice();
    far[96] = 200;
    expect(() => readGltf(json, far)).toThrow(/outside its vertices/);
  });
});

describe('fitting to the real car', () => {
  it('takes the length, width, height and wheelbase asked for', () => {
    const tyre = (x: number, z: number) => ({ name: 'Tyre', lo: [x - 0.1, 0, z - 0.3], hi: [x + 0.1, 0.6, z + 0.3] });
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.9, 0.2, -2], hi: [0.9, 1.4, 2] }, tyre(-0.8, 1.2), tyre(0.8, 1.2), tyre(-0.8, -1.2), tyre(0.8, -1.2)], 10);
    const dims = { length: 4.2, width: 1.7, height: 1.3, wheelbase: 2.5 };
    const { soup, fit } = fitToCar(readGltf(json, bin), { widthOf: /Body/, tyres: /Tyre/, discard: /Tyre/ }, dims);
    const body = bounds(soup.pos.filter((_, i) => soup.names[soup.mat[Math.floor(i / 9)]] === 'Body'));
    expect(body.hi[0] - body.lo[0]).toBeCloseTo(1.7, 2);
    expect(body.hi[1]).toBeCloseTo(1.3, 2);
    expect(body.hi[2] - body.lo[2]).toBeCloseTo(4.2, 1);
    for (const d of fit.distortion) expect(Math.abs(d)).toBeLessThan(0.15);
  });
  it('mirrors that are one mesh with the body do not count for its width, when the recipe says how high to measure', () => {
    const tyre = (x: number, z: number) => ({ name: 'Tyre', lo: [x - 0.1, 0, z - 0.3], hi: [x + 0.1, 0.6, z + 0.3] });
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.9, 0.2, -2], hi: [0.9, 1.4, 2] }, { name: 'Body', lo: [-1.1, 0.9, 0], hi: [1.1, 1.1, 0.2] }, tyre(-0.8, 1.2), tyre(0.8, 1.2), tyre(-0.8, -1.2), tyre(0.8, -1.2)]);
    const dims = { length: 4, width: 1.8, height: 1.4, wheelbase: 2.4 }, r = { widthOf: /Body/, tyres: /Tyre/, discard: /Tyre/ };
    expect(fitToCar(readGltf(json, bin), { ...r, widthBelow: 0.6 }, dims).fit.scale[0]).toBeCloseTo(1, 3);
    expect(fitToCar(readGltf(json, bin), r, dims).fit.scale[0]).toBeCloseTo(1.8 / 2.2, 3);
  });
  it('a model of another version of the car takes the size of that one, on the wheelbase of the car', () => {
    const tyre = (x: number, z: number) => ({ name: 'Tyre', lo: [x - 0.1, 0, z - 0.3], hi: [x + 0.1, 0.6, z + 0.3] });
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.9, 0.2, -2], hi: [0.9, 1.4, 2] }, tyre(-0.8, 1.2), tyre(0.8, 1.2), tyre(-0.8, -1.2), tyre(0.8, -1.2)]);
    const r = { widthOf: /Body/, tyres: /Tyre/, discard: /Tyre/ }, dims = { length: 4.3, width: 2, height: 1.4, wheelbase: 2.4 };
    expect(fitToCar(readGltf(json, bin), { ...r, size: { length: 4, width: 1.8 } }, dims).fit.scale.map((v) => +v.toFixed(3))).toEqual([1, 1, 1]);
    expect(fitToCar(readGltf(json, bin), r, dims).fit.scale[0]).toBeCloseTo(2 / 1.8, 3);
  });
  it('a line across a recess is on the surface that closes it, not at its bottom', () => {
    // a tail with a slot 10 cm high and 10 cm deep across it
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.8, 0.2, -1.9], hi: [0.8, 1, 1.9] }, { name: 'Body', lo: [-0.8, 0.2, -2], hi: [0.8, 0.5, 1.9] }, { name: 'Body', lo: [-0.8, 0.6, -2], hi: [0.8, 1, 1.9] }]);
    const across = (filled?: boolean): number => draw(readGltf(json, bin), {
      id: 'slot', credit: { title: '', author: '', source: '', licence: '', licenceUrl: '' }, discard: /^$/, widthOf: /Body/, tyres: /^$/, shells: [], bodyTriangles: 200, fill: 0.06,
      wheel: { rim: 0.6, spokes: 0, grooves: 0 }, lamps: { head: null, tail: null, reverse: null },
      lines: [{ kind: 'laid', view: 'rear', through: [[0.1, 0.55], [0.3, 0.55]], rank: 1, filled }],
    }, []).lines[0].points[0][2];
    expect(across(true)).toBeLessThan(-1.99);
    expect(across()).toBeGreaterThan(-1.92);
  });
  it('a line laid on the surface keeps its points, or loses the ones that hardly bend it when the recipe asks', () => {
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.8, 0.2, -2], hi: [0.8, 1, 2] }]);
    const points = (tidy?: number): number => draw(readGltf(json, bin), {
      id: 'box', credit: { title: '', author: '', source: '', licence: '', licenceUrl: '' }, discard: /^$/, widthOf: /Body/, tyres: /^$/, shells: [], bodyTriangles: 200, tidy,
      wheel: { rim: 0.6, spokes: 0, grooves: 0 }, lamps: { head: null, tail: null, reverse: null },
      lines: [{ kind: 'laid', view: 'rear', through: [[0.1, 0.55], [0.13, 0.552], [0.16, 0.55]], rank: 1 }],
    }, []).lines[0].points.length;
    expect(points()).toBe(3);
    expect(points(0.004)).toBe(2);
  });
  it('lines lie 4 mm over the surface, or as far as the recipe says', () => {
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.8, 0.2, -2], hi: [0.8, 1, 2] }]);
    const height = (over?: number): number => draw(readGltf(json, bin), {
      id: 'over', credit: { title: '', author: '', source: '', licence: '', licenceUrl: '' }, discard: /^$/, widthOf: /Body/, tyres: /^$/, shells: [], bodyTriangles: 200,
      wheel: { rim: 0.6, spokes: 0, grooves: 0 }, lamps: { head: null, tail: null, reverse: null }, over,
      lines: [{ kind: 'laid', view: 'top', through: [[0.1, -0.5], [0.1, 0.5]], rank: 1 }],
    }, []).lines[0].points[0][1];
    const higher = height(0.012) - height();
    expect(higher).toBeGreaterThan(0.006);
    expect(higher).toBeLessThan(0.0085);
  });
  it('an exact arch runs through its own points, just outside the panel', () => {
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.8, 0.2, -2], hi: [0.8, 1, 2] }]);
    const arch = Array.from({ length: 9 }, (_, i): [number, number] => [0.4 * Math.cos((i / 8) * Math.PI), 0.35 + 0.4 * Math.sin((i / 8) * Math.PI)]);
    const [line] = draw(readGltf(json, bin), {
      id: 'arch', credit: { title: '', author: '', source: '', licence: '', licenceUrl: '' }, discard: /^$/, widthOf: /Body/, tyres: /^$/, shells: [], bodyTriangles: 200,
      wheel: { rim: 0.6, spokes: 0, grooves: 0 }, lamps: { head: null, tail: null, reverse: null },
      lines: [{ kind: 'trace', view: 'side', through: arch, rank: 1, rim: true, round: true, exact: true }],
    }, [{ z: 0, r: 0.33, inner: 0.5 }]).lines;
    expect(line.points).toHaveLength(9);
    line.points.forEach(([x, y, z], i) => {
      expect(Math.hypot(z - arch[i][0], y - arch[i][1])).toBeLessThan(0.003);
      expect(x).toBeGreaterThan(0.8);
      expect(x).toBeLessThan(0.81);
    });
  });
  it('a rim that is not drawn leaves no line of its own', () => {
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.8, 0.2, -2], hi: [0.8, 1, 2] }]);
    const lines = (drawn?: false) => draw(readGltf(json, bin), {
      id: 'box', credit: { title: '', author: '', source: '', licence: '', licenceUrl: '' }, discard: /^$/, widthOf: /Body/, tyres: /^$/, shells: [], bodyTriangles: 200,
      wheel: { rim: 0.6, spokes: 0, grooves: 0 }, lamps: { head: null, tail: null, reverse: null },
      lines: [{ kind: 'trace', view: 'side', through: [[1.5, 0.3], [1.2, 0.6], [0.9, 0.3]], rank: 1, rim: true, drawn }],
    }, [{ z: 1.2, r: 0.3, inner: 0.5 }]).lines.length;
    expect(lines()).toBe(1);
    expect(lines(false)).toBe(0);
  });
  it('what a recipe adds by hand goes with the rest as it is, on one side only when it says so', () => {
    const { json, bin } = boxes([{ name: 'Body', lo: [-0.8, 0.2, -2], hi: [0.8, 1, 2] }]);
    const drawn = draw(readGltf(json, bin), {
      id: 'open', credit: { title: '', author: '', source: '', licence: '', licenceUrl: '' }, discard: /^$/, widthOf: /Body/, tyres: /^$/, shells: [], bodyTriangles: 200,
      wheel: { rim: 0.6, spokes: 0, grooves: 0 }, lamps: { head: null, tail: null, reverse: null }, lines: [],
      extra: (c) => { c.line([[0.3, 0.5, 0], [0.4, 1.2, 0]], 1, 'chrome', false).plate([[0.1, 1, 0], [0.2, 1, 0], [0.2, 1.2, 0]], 2, 'trim'); },
    }, []);
    // the first one runs inside the body and stays there: it is not laid on the surface
    expect(drawn.lines[0]).toEqual({ rank: 1, tone: 'chrome', mirror: false, points: [[0.3, 0.5, 0], [0.4, 1.2, 0]] });
    expect(drawn.lines[1].mirror).toBe(true);
    expect(drawn.shells.map((x) => x.tone)).toEqual(['body', 'trim']);
  });
});

describe.each([
  { name: 'F2004', make: ferrariF2004, stored: storedF2004 },
  { name: 'F1-75', make: ferrariF175, stored: storedF175 },
])('the $name, made by hand', ({ make, stored }) => {
  it('what is in the game is what the tool makes', () => {
    expect(JSON.stringify(encode(make()))).toBe(stored.trim());
  });
  it('read back, it is the drawing to a couple of millimetres', () => {
    const c = make(), m = decodeLineModel(JSON.parse(JSON.stringify(encode(c))));
    const read = m.lines.flatMap((l) => l.points);
    const far = c.lines.flatMap((l) => l.points).map((p) => Math.min(...read.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]))));
    expect(Math.max(...far)).toBeLessThan(0.0025);
  });
});
