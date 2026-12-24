import * as THREE from 'three';
import type { Track } from '../../src/track/track';
import { ROAD_SURFACE } from '../../src/render/trackModel';
import { GROUND } from '../../src/render/terrain';

/**
 * Ground over the road, measured as the eye sees it: the drawn road surface
 * is sampled densely over its whole width, and at each point the height of the
 * drawn ground is the one of the ground triangle above or below it (not the
 * height function the mesh was made from: between its vertices a triangle is
 * not the function).
 */

/** names given by the track model to what this measurement reads */
const ROAD = ROAD_SURFACE;
export { GROUND };

/** every triangle of the meshes called `name`, 9 numbers each */
export function trianglesOf(root: THREE.Object3D, name: string): Float32Array {
  const out: number[] = [];
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.name !== name) return;
    const pos = o.geometry.attributes.position as THREE.BufferAttribute;
    const index = o.geometry.index;
    const count = index ? index.count : pos.count;
    for (let k = 0; k < count; k++) {
      v.fromBufferAttribute(pos, index ? index.getX(k) : k).applyMatrix4(o.matrixWorld);
      out.push(v.x, v.y, v.z);
    }
  });
  return new Float32Array(out);
}

/** Triangles indexed on the map: the highest one over a point. */
export class TriangleMap {
  private readonly cell: number;
  private readonly x0: number;
  private readonly z0: number;
  private readonly nx: number;
  private readonly nz: number;
  private readonly start: Int32Array;
  private readonly items: Int32Array;

  /** `b`: the part of the map that matters (triangles wholly outside it are left out) */
  constructor(private readonly tris: Float32Array, b: { minX: number; maxX: number; minZ: number; maxZ: number }, cell = 10) {
    this.cell = cell;
    this.x0 = b.minX; this.z0 = b.minZ;
    this.nx = Math.max(1, Math.ceil((b.maxX - b.minX) / cell) + 1);
    this.nz = Math.max(1, Math.ceil((b.maxZ - b.minZ) / cell) + 1);
    const count = new Int32Array(this.nx * this.nz + 1);
    const span = (t: number, each: (c: number) => void) => {
      const o = t * 9;
      const i0 = Math.floor((Math.min(tris[o], tris[o + 3], tris[o + 6]) - this.x0) / cell), i1 = Math.floor((Math.max(tris[o], tris[o + 3], tris[o + 6]) - this.x0) / cell);
      const j0 = Math.floor((Math.min(tris[o + 2], tris[o + 5], tris[o + 8]) - this.z0) / cell), j1 = Math.floor((Math.max(tris[o + 2], tris[o + 5], tris[o + 8]) - this.z0) / cell);
      for (let j = Math.max(0, j0); j <= Math.min(this.nz - 1, j1); j++) {
        for (let i = Math.max(0, i0); i <= Math.min(this.nx - 1, i1); i++) each(j * this.nx + i);
      }
    };
    const n = tris.length / 9;
    for (let t = 0; t < n; t++) span(t, (c) => { count[c + 1]++; });
    for (let c = 0; c < this.nx * this.nz; c++) count[c + 1] += count[c];
    this.start = count;
    this.items = new Int32Array(count[this.nx * this.nz]);
    const fill = count.slice(0, this.nx * this.nz);
    for (let t = 0; t < n; t++) span(t, (c) => { this.items[fill[c]++] = t; });
  }

  /** height of the highest triangle over (x, z); -Infinity where there is none */
  heightAt(x: number, z: number): number {
    const T = this.tris;
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -Infinity;
    const c = j * this.nx + i;
    let best = -Infinity;
    for (let m = this.start[c]; m < this.start[c + 1]; m++) {
      const o = this.items[m] * 9;
      const ax = T[o], az = T[o + 2], bx = T[o + 3], bz = T[o + 5], cx = T[o + 6], cz = T[o + 8];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      const w = 1 - u - v;
      const e = -1e-6;
      if (u < e || v < e || w < e) continue;
      const y = u * T[o + 1] + v * T[o + 4] + w * T[o + 7];
      if (y > best) best = y;
    }
    return best;
  }
}

/** the points looked at are this far inside the edge of the asphalt (m) */
const INSET = 0.02;

export interface Cover {
  /** points of the road surface looked at */
  points: number;
  /** points where the ground is not clearly under the road */
  bad: number;
  /** length of road with at least one such point (m) */
  metres: number;
  /** highest ground over the road surface (m; negative = the ground is that far under) */
  worst: number;
  /** distance along the lap of the worst point (m) */
  worstS: number;
  /** stretches of road with ground on them: from, to (m along the lap) and the worst height there */
  runs: { from: number; to: number; worst: number }[];
}

/**
 * Compares the drawn road with the drawn ground. `margin`: the ground must be
 * at least this far under the asphalt (m). `step`: spacing of the points on
 * the road surface (m).
 */
export function groundOverRoad(track: Track, model: THREE.Object3D, margin = 0.05, step = 1): Cover {
  const road = trianglesOf(model, ROAD);
  const S = track.samples, n = S.length;
  const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (let k = 0; k < road.length; k += 3) {
    b.minX = Math.min(b.minX, road[k]); b.maxX = Math.max(b.maxX, road[k]);
    b.minZ = Math.min(b.minZ, road[k + 2]); b.maxZ = Math.max(b.maxZ, road[k + 2]);
  }
  const ground = new TriangleMap(trianglesOf(model, GROUND), b);
  // the road surface is two triangles per sample, in the order of the lap
  const badAt = new Float32Array(n).fill(-Infinity);
  let points = 0, bad = 0, worst = -Infinity, worstI = 0;
  const tris = road.length / 9;
  for (let t = 0; t < tris; t++) {
    const o = t * 9;
    const i = Math.min(n - 1, Math.floor(t / 2));
    const ax = road[o], ay = road[o + 1], az = road[o + 2];
    const bx = road[o + 3], by = road[o + 4], bz = road[o + 5];
    const cx = road[o + 6], cy = road[o + 7], cz = road[o + 8];
    const longest = Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - bx, cz - bz), Math.hypot(ax - cx, az - cz));
    const N = Math.max(2, Math.ceil(longest / step));
    const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3;
    for (let p = 0; p <= N; p++) {
      for (let q = 0; q <= N - p; q++) {
        const u = p / N, v = q / N, w = 1 - u - v;
        let x = ax * u + bx * v + cx * w, z = az * u + bz * v + cz * w;
        // just inside the asphalt: at its very edge the ground may meet it
        const far = Math.hypot(mx - x, mz - z);
        if (far > 1e-9) { x += ((mx - x) / far) * Math.min(far, INSET); z += ((mz - z) / far) * Math.min(far, INSET); }
        const over = ground.heightAt(x, z) - (ay * u + by * v + cy * w);
        points++;
        if (over > worst) { worst = over; worstI = i; }
        if (over > -margin) { bad++; if (over > badAt[i]) badAt[i] = over; }
      }
    }
  }
  const runs: Cover['runs'] = [];
  let metres = 0;
  for (let i = 0; i < n; i++) {
    if (badAt[i] === -Infinity) continue;
    metres += track.length / n;
    const last = runs[runs.length - 1];
    if (last && S[i].s - last.to < 6.1) { last.to = S[i].s; last.worst = Math.max(last.worst, badAt[i]); }
    else runs.push({ from: S[i].s, to: S[i].s, worst: badAt[i] });
  }
  return { points, bad, metres, worst, worstS: S[worstI].s, runs };
}

export interface Verge {
  /** points beside the road looked at */
  points: number;
  /** points with neither ground nor road at them: a hole in the scene */
  holes: number;
  /** distance along the lap of the first hole (m) */
  holeS: number;
  /** points half a metre from the asphalt, and those where the ground is more than 10 cm above or below it */
  verge: number;
  uneven: number;
  /** corners of the asphalt with open ground beside them */
  corners: number;
  /** those where the ground has no vertex of its own, at the same place and height: a crack */
  loose: number;
  looseS: number;
}

/**
 * The ground beside the road: there is some everywhere (up to `reach` metres
 * from the asphalt, wherever no other stretch of road is), and it is joined
 * to the asphalt: each corner of the road surface is a vertex of the ground. `skip`: samples that are not looked
 * at (a bridge, a tunnel: something else is drawn beside the road there).
 */
export function groundBesideRoad(track: Track, model: THREE.Object3D, skip: (i: number) => boolean, reach = 12): Verge {
  const roadTris = trianglesOf(model, ROAD);
  const S = track.samples, n = S.length;
  const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const s of S) {
    b.minX = Math.min(b.minX, s.x - 50); b.maxX = Math.max(b.maxX, s.x + 50);
    b.minZ = Math.min(b.minZ, s.z - 50); b.maxZ = Math.max(b.maxZ, s.z + 50);
  }
  const groundTris = trianglesOf(model, GROUND);
  const road = new TriangleMap(roadTris, b), ground = new TriangleMap(groundTris, b);
  // the vertices of the ground, by the centimetre square they are in
  const at = new Map<string, number[]>();
  const key = (x: number, z: number): string => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  for (let k = 0; k < groundTris.length; k += 3) {
    const id = key(groundTris[k], groundTris[k + 2]);
    const list = at.get(id);
    if (list) list.push(k); else at.set(id, [k]);
  }
  const joined = (x: number, y: number, z: number): boolean => {
    // (within 3 cm: on the inside of a hairpin tighter than the road is wide the
    // edge of the asphalt folds over itself, and the ground starts where it crosses)
    for (let dx = -0.03; dx < 0.035; dx += 0.01) {
      for (let dz = -0.03; dz < 0.035; dz += 0.01) {
        for (const k of at.get(key(x + dx, z + dz)) ?? []) {
          if (Math.hypot(groundTris[k] - x, groundTris[k + 2] - z) < 0.03 && Math.abs(groundTris[k + 1] - y) < 0.03) return true;
        }
      }
    }
    return false;
  };
  const out: Verge = { points: 0, holes: 0, holeS: -1, verge: 0, uneven: 0, corners: 0, loose: 0, looseS: -1 };
  for (let i = 0; i < n; i++) {
    if (skip(i)) continue;
    const s = S[i];
    for (const side of [1, -1]) {
      const edge = track.pavedOffset(i);
      for (let d = 0.03; d < reach; d += d < 0.1 ? 0.47 : 1) {
        const x = s.x + s.nx * side * (edge + d), z = s.z + s.nz * side * (edge + d);
        if (road.heightAt(x, z) > -Infinity) continue;
        out.points++;
        const y = ground.heightAt(x, z);
        if (y === -Infinity) { if (!out.holes++) out.holeS = s.s; continue; }
        if (d > 0.1 && d < 1) { out.verge++; if (Math.abs(y - s.y) > 0.1) out.uneven++; }
        if (d > 0.1) continue;
        // right beside this corner of the asphalt there is ground: it starts at the corner
        out.corners++;
        if (!joined(s.x + s.nx * side * edge, s.y, s.z + s.nz * side * edge) && !out.loose++) out.looseS = s.s;
      }
    }
  }
  return out;
}
