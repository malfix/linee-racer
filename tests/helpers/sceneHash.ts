import * as THREE from 'three';

/** what a built scene is made of, in a form two builds can be compared by */
export interface SceneFingerprint {
  /** every object in order: kind, name, visibility, draw order, and for a mesh or lines every vertex and index */
  hash: string;
  objects: number;
  vertices: number;
  indices: number;
}

/** a 64-bit running hash of bytes and texts (two mixed 32-bit halves; the suite has no Node typings to borrow a digest from) */
class Hash {
  private a = 0xdeadbeef;
  private b = 0x41c6ce57;
  update(data: Uint8Array | string): void {
    const n = data.length;
    for (let i = 0; i < n; i++) {
      const v = typeof data === 'string' ? data.charCodeAt(i) : data[i];
      this.a = Math.imul(this.a ^ v, 2654435761);
      this.b = Math.imul(this.b ^ v, 1597334677);
    }
    this.a = Math.imul(this.a ^ (this.a >>> 16), 2246822507) ^ Math.imul(this.b ^ (this.b >>> 13), 3266489909);
    this.b = Math.imul(this.b ^ (this.b >>> 16), 2246822507) ^ Math.imul(this.a ^ (this.a >>> 13), 3266489909);
  }
  digest(): string {
    return (this.b >>> 0).toString(16).padStart(8, '0') + (this.a >>> 0).toString(16).padStart(8, '0');
  }
}

const bytes = (a: ArrayLike<number> & { buffer?: ArrayBufferLike; byteOffset?: number; byteLength?: number }): Uint8Array =>
  a.buffer ? new Uint8Array(a.buffer, a.byteOffset, a.byteLength) : new Uint8Array(new Float64Array(Array.from(a)).buffer);

/**
 * Fingerprint of an object and everything under it: the order of the
 * children, their names and flags, the bytes of every geometry attribute and
 * index, the kind of each material. Two builds with the same fingerprint draw
 * the same picture.
 */
export function sceneFingerprint(root: THREE.Object3D): SceneFingerprint {
  const h = new Hash();
  let objects = 0, vertices = 0, indices = 0;
  const visit = (o: THREE.Object3D, depth: number): void => {
    objects++;
    h.update(`${depth}|${o.type}|${o.name}|${o.visible ? 1 : 0}|${o.renderOrder}|${o.children.length}|`);
    h.update(bytes(o.matrix.elements));
    const drawn = o as Partial<THREE.Mesh>;
    if (drawn.geometry) {
      const g = drawn.geometry;
      for (const name of Object.keys(g.attributes).sort()) {
        const a = g.attributes[name] as THREE.BufferAttribute;
        h.update(`${name}:${a.itemSize}:${a.count}|`);
        h.update(bytes(a.array));
        if (name === 'position') vertices += a.count;
      }
      if (g.index) { h.update(`index:${g.index.count}|`); h.update(bytes(g.index.array)); indices += g.index.count; }
      const mats = Array.isArray(drawn.material) ? drawn.material : [drawn.material];
      for (const m of mats) {
        if (!m) continue;
        const c = (m as Partial<THREE.LineBasicMaterial>).color;
        h.update(`${m.type}|${c ? c.getHex() : ''}|${m.transparent ? 1 : 0}|${m.side}|`);
      }
    }
    for (const c of o.children) visit(c, depth + 1);
  };
  visit(root, 0);
  return { hash: h.digest(), objects, vertices, indices };
}
