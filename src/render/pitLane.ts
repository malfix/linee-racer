import * as THREE from 'three';
import type { PitLane } from '../pitLane';
import type { Track } from '../track/track';
import { ASPHALT_DRY, ASPHALT_WET } from './surfaceColors';

/** half the width of the strip (m), how far over the ground it lies, a piece every so many metres */
const HALF = 2.4, LIFT = 0.05, STEP = 4;
/** the paint of its edges and of the boxes */
const PAINT = 0xc4c4c4;
/** the box painted for each car (m) */
const BOX = 5.5;

/** the pit lane of a race with stops: its strip of asphalt where it is beside the road, and the boxes */
export function buildPitLane(track: Track, lane: PitLane, cars: number, wet: boolean): THREE.Object3D {
  const group = new THREE.Group();
  group.name = 'pit-lane';
  const L = track.length;
  /** a point `u` metres along the lane and `side` across it, on the ground */
  const at = (u: number, side: number): [number, number, number] => {
    // (the path of a car that comes from the edge of the road: the strip opens and closes with it)
    const edge = lane.side * track.halfWidth(track.indexAtS(lane.entry % L));
    const p = lane.pose(u, edge), i = track.indexAtS((lane.entry + u) % L);
    const x = p.x + Math.cos(p.heading) * side, z = p.z - Math.sin(p.heading) * side;
    return [x, track.heightAt(x, z, [i], track.samples[i].y) + LIFT, z];
  };
  const lines: number[] = [];
  if (lane.beside) {
    const pos: number[] = [], index: number[] = [];
    const n = Math.ceil(lane.length / STEP);
    for (let k = 0; k <= n; k++) {
      const u = (lane.length * k) / n, a = at(u, HALF), b = at(u, -HALF);
      pos.push(...a, ...b);
      if (k < n) { const v = 2 * k; index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
      if (k > 0) lines.push(...at((lane.length * (k - 1)) / n, HALF), ...a, ...at((lane.length * (k - 1)) / n, -HALF), ...b);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setIndex(index);
    group.add(new THREE.Mesh(geom, new THREE.MeshBasicMaterial({
      color: wet ? ASPHALT_WET : ASPHALT_DRY, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    })));
  }
  const half = lane.beside ? HALF - 0.4 : 1.4;
  for (let k = 0; k < cars; k++) {
    const u = lane.box(k), c = [at(u - BOX / 2, half), at(u + BOX / 2, half), at(u + BOX / 2, -half), at(u - BOX / 2, -half)];
    for (let e = 0; e < 4; e++) lines.push(...c[e], ...c[(e + 1) % 4]);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  group.add(new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color: PAINT })));
  return group;
}
