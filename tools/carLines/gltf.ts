/**
 * A minimal glTF 2.0 reader for the car line-model tool: the triangles of a
 * scene in world coordinates, each with the name of its material. Nothing is
 * run or fetched: the file is data from someone else, so every index and
 * offset is checked and anything unexpected is an error. Images, animations,
 * skins, extensions and external addresses are not read.
 */

/** triangles as x,y,z per corner (9 numbers each), and the material of each */
export interface Soup {
  pos: Float32Array;
  mat: Uint16Array;
  /** material names, indexed by `mat` */
  names: string[];
}

interface Accessor { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; sparse?: unknown }
interface GltfNode { name?: string; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; mesh?: number; children?: number[] }
interface Gltf {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: GltfNode[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }[] }[];
  accessors: Accessor[];
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[];
  materials?: { name?: string }[];
}

const MAX_TRIANGLES = 5_000_000;

function at<T>(list: readonly T[] | undefined, i: number, what: string): T {
  if (!Array.isArray(list) || !Number.isInteger(i) || i < 0 || i >= list.length) throw new Error(`glTF: ${what} ${i} does not exist`);
  return list[i];
}

function multiply(a: number[], b: number[]): number[] {
  const o = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

function localMatrix(n: GltfNode): number[] {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}

/**
 * Read the triangles of a glTF whose buffer 0 is `bin` (materials matching
 * `skip` are left out). `byPart`: a triangle is named "part/material", the
 * part being the node above its mesh (a mesh with none above it is its own
 * part), for a model whose materials say only "paint" and "black".
 */
export function readGltf(json: string, bin: Uint8Array, skip?: RegExp, byPart = false): Soup {
  const g = JSON.parse(json) as Gltf;
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const reader = (index: number, width: number): { count: number; get: (i: number, k: number) => number } => {
    const a = at(g.accessors, index, 'accessor');
    if (a.sparse) throw new Error('glTF: sparse accessors are not supported');
    const bv = at(g.bufferViews, a.bufferView ?? -1, 'bufferView');
    if (bv.buffer !== 0) throw new Error('glTF: only one buffer is supported');
    const size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    if (!size) throw new Error(`glTF: component type ${a.componentType} not supported`);
    const stride = bv.byteStride ?? size * width;
    const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    if (a.count > 0 && base + stride * (a.count - 1) + size * width > view.byteLength) throw new Error('glTF: accessor outside its buffer');
    return {
      count: a.count,
      get: (i, k) => {
        const o = base + i * stride + k * size;
        return a.componentType === 5126 ? view.getFloat32(o, true) : a.componentType === 5125 ? view.getUint32(o, true)
          : a.componentType === 5123 ? view.getUint16(o, true) : view.getUint8(o);
      },
    };
  };

  const names: string[] = [];
  const pos: number[] = [], mat: number[] = [];
  const walk = (index: number, parent: number[], depth: number, part = ''): void => {
    if (depth > 64) throw new Error('glTF: nodes nested too deep');
    const n = at(g.nodes, index, 'node');
    const m = multiply(parent, localMatrix(n));
    if (n.mesh !== undefined) {
      for (const p of at(g.meshes, n.mesh, 'mesh').primitives) {
        if ((p.mode ?? 4) !== 4) continue;
        const material = p.material === undefined ? '' : at(g.materials, p.material, 'material').name ?? '';
        const name = byPart ? `${part}/${material}` : material;
        if (skip?.test(name)) continue;
        let id = names.indexOf(name);
        if (id < 0) id = names.push(name) - 1;
        const P = reader(p.attributes.POSITION, 3);
        const I = p.indices === undefined ? null : reader(p.indices, 1);
        const count = I ? I.count : P.count;
        if (mat.length + count / 3 > MAX_TRIANGLES) throw new Error('glTF: too many triangles');
        for (let i = 0; i + 2 < count; i += 3) {
          for (let c = 0; c < 3; c++) {
            const v = I ? I.get(i + c, 0) : i + c;
            if (v >= P.count) throw new Error('glTF: index outside its vertices');
            const x = P.get(v, 0), y = P.get(v, 1), z = P.get(v, 2);
            for (let r = 0; r < 3; r++) pos.push(m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
          }
          mat.push(id);
        }
      }
    }
    for (const c of n.children ?? []) walk(c, m, depth + 1, n.name ?? '');
  };
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const root of at(g.scenes, g.scene ?? 0, 'scene').nodes) walk(root, identity, 0, g.nodes?.[root]?.name);
  return { pos: Float32Array.from(pos), mat: Uint16Array.from(mat), names };
}

/** the triangles whose material matches */
export function pick(s: Soup, which: RegExp): Soup {
  const keep: number[] = [];
  for (let t = 0; t < s.mat.length; t++) if (which.test(s.names[s.mat[t]])) keep.push(t);
  const pos = new Float32Array(keep.length * 9), mat = new Uint16Array(keep.length);
  keep.forEach((t, i) => { pos.set(s.pos.subarray(t * 9, t * 9 + 9), i * 9); mat[i] = s.mat[t]; });
  return { pos, mat, names: s.names };
}

export interface Box { lo: [number, number, number]; hi: [number, number, number] }
export function bounds(pos: ArrayLike<number>): Box {
  const lo: Box['lo'] = [Infinity, Infinity, Infinity], hi: Box['hi'] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); }
  return { lo, hi };
}
