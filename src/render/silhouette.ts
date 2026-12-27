import * as THREE from 'three';
import { FILL, LINE } from './vector';

/**
 * A black surface whose outline, as seen from a point, is drawn as lines: a
 * black car on a black background shows only through them. The surface can be
 * changed for another (a car whose drawing arrives late, src/render/carModel.ts):
 * the objects in the scene and their materials stay the same.
 */
export class SilhouetteMesh {
  readonly mesh: THREE.Mesh;
  readonly lines: THREE.LineSegments;
  private edges!: Int32Array; // a, b, f1, f2
  private normals!: Float32Array; // per face
  private centers!: Float32Array; // per face
  private pos!: Float32Array;
  private out!: Float32Array;
  private tmp = new THREE.Vector3();

  /** true on a ghost: dashed lines need their distances after each redraw */
  dashed = false;
  /** distance along the outline, for dashed lines: allocated once, on the first dashed redraw */
  private dist: THREE.BufferAttribute | null = null;

  /** the colour of each edge drawn, when the surface has more than one */
  private hues: THREE.BufferAttribute | null = null;

  /** a colour per vertex of the surface, for an outline of several colours (the material must use vertex colours) */
  tint: Float32Array | null = null;

  constructor(geom: THREE.BufferGeometry, lineMat: THREE.Material = LINE, tint: Float32Array | null = null) {
    this.mesh = new THREE.Mesh(geom, FILL);
    this.lines = new THREE.LineSegments(this.load(geom, tint), lineMat);
    this.lines.frustumCulled = false;
  }

  /** take another surface in place of the one there is */
  replace(geom: THREE.BufferGeometry, tint: Float32Array | null): void {
    this.mesh.geometry.dispose();
    this.lines.geometry.dispose();
    this.mesh.geometry = geom;
    this.lines.geometry = this.load(geom, tint);
  }

  /** work out the edges of a surface; what comes back is the (still empty) outline */
  private load(geom: THREE.BufferGeometry, tint: Float32Array | null): THREE.BufferGeometry {
    this.tint = tint;
    this.dist = this.hues = null;
    const pos = (this.pos = geom.attributes.position.array as Float32Array);
    const idx = geom.index!.array;
    const faces = idx.length / 3;
    this.normals = new Float32Array(faces * 3);
    this.centers = new Float32Array(faces * 3);
    // merge by position: sections share vertices only by value. Each vertex is
    // named once (the place it is at, to a tenth of a millimetre) and an edge
    // is the pair of its ends' names: text is built per vertex, not six times per face
    const places = new Map<string, number>();
    const count = pos.length / 3;
    const place = new Int32Array(count);
    for (let v = 0; v < count; v++) {
      const key = `${pos[v * 3].toFixed(4)},${pos[v * 3 + 1].toFixed(4)},${pos[v * 3 + 2].toFixed(4)}`;
      let id = places.get(key);
      if (id === undefined) { id = places.size; places.set(key, id); }
      place[v] = id;
    }
    const map = new Map<number, number[]>();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
    const ends = [0, 0, 0, 0];
    for (let f = 0; f < faces; f++) {
      const i0 = idx[f * 3], i1 = idx[f * 3 + 1], i2 = idx[f * 3 + 2];
      a.fromArray(pos, i0 * 3); b.fromArray(pos, i1 * 3); c.fromArray(pos, i2 * 3);
      n.copy(ab.subVectors(b, a)).cross(ac.subVectors(c, a));
      if (n.lengthSq() > 0) n.normalize();
      n.toArray(this.normals, f * 3);
      this.centers[f * 3] = (a.x + b.x + c.x) / 3; this.centers[f * 3 + 1] = (a.y + b.y + c.y) / 3; this.centers[f * 3 + 2] = (a.z + b.z + c.z) / 3;
      ends[0] = i0; ends[1] = i1; ends[2] = i2; ends[3] = i0;
      for (let k = 0; k < 3; k++) {
        const p = ends[k], q = ends[k + 1];
        const lo = Math.min(place[p], place[q]), hi = Math.max(place[p], place[q]);
        const key = lo * count + hi;
        const e = map.get(key);
        if (e) e.push(f); else map.set(key, [p, q, f]);
      }
    }
    const list: number[] = [];
    for (const e of map.values()) {
      if (e.length < 4) continue;
      if (tint) {
        // the outline of a solid never runs along an inward fold: one that seems to is the ripple of a low-poly surface
        const f = e[2] * 3, g = e[3] * 3, N = this.normals, C = this.centers;
        const x = C[g] - C[f], y = C[g + 1] - C[f + 1], z = C[g + 2] - C[f + 2];
        if (N[f] * x + N[f + 1] * y + N[f + 2] * z > 0.12 * Math.hypot(x, y, z)) continue;
      }
      list.push(e[0], e[1], e[2], e[3]);
    }
    this.edges = Int32Array.from(list);
    this.out = new Float32Array((list.length / 4) * 6);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.out, 3).setUsage(THREE.DynamicDrawUsage));
    if (tint) {
      this.hues = new THREE.BufferAttribute(new Float32Array(this.out.length), 3).setUsage(THREE.DynamicDrawUsage);
      lg.setAttribute('color', this.hues);
    }
    lg.setDrawRange(0, 0);
    return lg;
  }

  /** redraw the outline as seen from `eye` (world space) */
  refresh(eye: THREE.Vector3): void {
    // the lines, not the mesh: they share parent and transform, and on a ghost
    // the mesh is taken out of the scene (its matrix would be the identity)
    const local = this.lines.worldToLocal(this.tmp.copy(eye));
    const n = this.normals, c = this.centers, e = this.edges, p = this.pos, o = this.out;
    const g = this.lines.geometry;
    let dist: Float32Array | null = null;
    if (this.dashed) {
      if (!this.dist) {
        this.dist = new THREE.BufferAttribute(new Float32Array(o.length / 3), 1).setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('lineDistance', this.dist);
      }
      dist = this.dist.array as Float32Array;
    }
    const tint = this.tint, hue = this.hues ? this.hues.array as Float32Array : null;
    let k = 0, run = 0;
    for (let i = 0; i < e.length; i += 4) {
      const f1 = e[i + 2] * 3, f2 = e[i + 3] * 3;
      const s1 = n[f1] * (local.x - c[f1]) + n[f1 + 1] * (local.y - c[f1 + 1]) + n[f1 + 2] * (local.z - c[f1 + 2]) > 0;
      const s2 = n[f2] * (local.x - c[f2]) + n[f2 + 1] * (local.y - c[f2 + 1]) + n[f2 + 2] * (local.z - c[f2 + 2]) > 0;
      if (s1 === s2) continue;
      const a = e[i] * 3, b = e[i + 1] * 3;
      if (dist) {
        // running length along the drawn segments (what computeLineDistances
        // would give, without a new array and a new GPU buffer every frame)
        const v = k / 3;
        dist[v] = run;
        run += Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
        dist[v + 1] = run;
      }
      if (tint && hue) for (let c = 0; c < 3; c++) hue[k + c] = hue[k + 3 + c] = tint[a + c];
      o[k++] = p[a]; o[k++] = p[a + 1]; o[k++] = p[a + 2];
      o[k++] = p[b]; o[k++] = p[b + 1]; o[k++] = p[b + 2];
    }
    g.setDrawRange(0, k / 3);
    // upload only what is drawn (a few hundred edges of the thousands in the buffer)
    if (k === 0) return;
    const attr = g.attributes.position as THREE.BufferAttribute;
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, k);
    attr.needsUpdate = true;
    if (this.hues) {
      this.hues.clearUpdateRanges();
      this.hues.addUpdateRange(0, k);
      this.hues.needsUpdate = true;
    }
    if (this.dist) {
      this.dist.clearUpdateRanges();
      this.dist.addUpdateRange(0, k / 3);
      this.dist.needsUpdate = true;
    }
  }
}
