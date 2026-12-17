import * as THREE from 'three';
import type { Track } from '../track/track';
import { LINE, segments } from './vector';

/** Builds all static line geometry of a track. */
export function buildTrackModel(track: Track): THREE.Group {
  const g = new THREE.Group();
  const S = track.samples;
  const n = S.length;
  const hw = track.width / 2;
  const y = 0.01;

  const edges: number[] = [];
  const dashes: number[] = [];
  const kerbs: number[] = [];
  const posts: number[] = [];

  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[(i + 1) % n];
    // road edges
    for (const side of [1, -1]) {
      edges.push(a.x + a.nx * hw * side, y, a.z + a.nz * hw * side, b.x + b.nx * hw * side, y, b.z + b.nz * hw * side);
    }
    // dashed centerline: 4 m on, 8 m off (samples every 2 m)
    if (i % 6 < 2) dashes.push(a.x, y, a.z, b.x, y, b.z);

    // kerbs on corners: zig-zag on both edges where curvature is high
    if (Math.abs(a.k) > 1 / 90) {
      for (const side of [1, -1]) {
        const out = i % 2 === 0 ? 1.2 : 0;
        kerbs.push(
          a.x + a.nx * hw * side, y, a.z + a.nz * hw * side,
          b.x + b.nx * (hw + out) * side, y, b.z + b.nz * (hw + out) * side,
        );
      }
    }
    // marker posts every 20 m on both sides — they sell the speed
    if (i % 10 === 0) {
      for (const side of [1, -1]) {
        const px = a.x + a.nx * (hw + 5) * side, pz = a.z + a.nz * (hw + 5) * side;
        posts.push(px, 0, pz, px, 1.2, pz);
      }
    }
  }
  g.add(segments(edges), segments(dashes), segments(kerbs), segments(posts));

  // start/finish: checker made of lines across the road at s = 0
  const s0 = S[0];
  const sf: number[] = [];
  for (const off of [-1.5, 0, 1.5]) {
    const cx = s0.x + s0.tx * off, cz = s0.z + s0.tz * off;
    sf.push(cx - s0.nx * hw, y, cz - s0.nz * hw, cx + s0.nx * hw, y, cz + s0.nz * hw);
  }
  for (let k = -hw; k <= hw; k += 1.5) {
    const cx = s0.x + s0.nx * k, cz = s0.z + s0.nz * k;
    sf.push(cx - s0.tx * 1.5, y, cz - s0.tz * 1.5, cx + s0.tx * 1.5, y, cz + s0.tz * 1.5);
  }
  // gantry over the line
  const gl = [s0.x + s0.nx * (hw + 2), s0.z + s0.nz * (hw + 2)];
  const gr = [s0.x - s0.nx * (hw + 2), s0.z - s0.nz * (hw + 2)];
  sf.push(gl[0], 0, gl[1], gl[0], 6, gl[1]);
  sf.push(gr[0], 0, gr[1], gr[0], 6, gr[1]);
  sf.push(gl[0], 6, gl[1], gr[0], 6, gr[1]);
  sf.push(gl[0], 5, gl[1], gr[0], 5, gr[1]);
  g.add(segments(sf));

  // bounds
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of S) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;

  // ground crosses on a grid, away from the road — parallax on the grass
  const crosses: number[] = [];
  const grid = 40;
  for (let x = minX - 200; x <= maxX + 200; x += grid) {
    for (let z = minZ - 200; z <= maxZ + 200; z += grid) {
      const q = track.closest(x, z);
      if (Math.abs(q.lateral) < hw + 8) continue;
      crosses.push(x - 0.6, 0, z, x + 0.6, 0, z, x, 0, z - 0.6, x, 0, z + 0.6);
    }
  }
  g.add(segments(crosses));

  // mountain range on the horizon
  const ridge: number[] = [];
  const R = 3000;
  const N = 240;
  let prev: [number, number, number] | null = null;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const h = 60 + 90 * Math.abs(Math.sin(t * 3.0) * Math.cos(t * 7.0)) + 50 * Math.abs(Math.sin(t * 11.0 + 1.3)) * Math.sin(t * 2 + 0.5) ** 2;
    const p: [number, number, number] = [cx + Math.sin(t) * R, h, cz + Math.cos(t) * R];
    if (prev) ridge.push(...prev, ...p);
    prev = p;
  }
  g.add(segments(ridge));

  return g;
}

/** Skid marks: ring buffer of white line segments, written while tyres slide. */
export class SkidMarks {
  readonly object: THREE.LineSegments;
  private pos: Float32Array;
  private write = 0;
  private filled = 0;
  private last: ([number, number] | null)[] = [null, null, null, null];

  constructor(private capacity = 6000) {
    this.pos = new Float32Array(capacity * 6);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geom.setDrawRange(0, 0);
    this.object = new THREE.LineSegments(geom, LINE);
    this.object.frustumCulled = false;
  }

  /** wheel: 0..3, sliding: whether to draw at this point */
  update(wheel: number, x: number, z: number, sliding: boolean): void {
    const prev = this.last[wheel];
    if (!sliding) { this.last[wheel] = null; return; }
    if (!prev) { this.last[wheel] = [x, z]; return; }
    if ((x - prev[0]) ** 2 + (z - prev[1]) ** 2 < 0.25) return;
    const o = this.write * 6;
    this.pos.set([prev[0], 0.02, prev[1], x, 0.02, z], o);
    this.write = (this.write + 1) % this.capacity;
    this.filled = Math.min(this.filled + 1, this.capacity);
    this.last[wheel] = [x, z];
    const geom = this.object.geometry;
    (geom.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    geom.setDrawRange(0, this.filled * 2);
  }

  clear(): void {
    this.filled = 0; this.write = 0;
    this.last = [null, null, null, null];
    this.object.geometry.setDrawRange(0, 0);
  }
}
