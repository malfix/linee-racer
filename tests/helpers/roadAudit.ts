import * as THREE from 'three';
import type { Track } from '../../src/track/track';
import { roadGap } from '../../src/track/trackside';

/**
 * What is DRAWN on or beside the road, measured on the finished geometry (not
 * on the plans it comes from, so a drawing that parts from its plan is seen):
 * every triangle and every line of a group is walked in steps of half a metre,
 * and each point low enough to meet a car or a truck is measured against the
 * edge of EVERY stretch of the lap, not only the one it was placed from.
 */
export interface Intruder {
  /** nearest approach to the edge of a road (m, negative = on the asphalt) */
  gap: number;
  x: number;
  y: number;
  z: number;
  /** the sample of the road it is nearest to */
  sample: number;
}

/** what hangs higher than this over a road meets no car (m): the fences lean in, the gantry and the footbridges cross */
const HEADROOM = 3.2;
const STEP = 0.5;

/**
 * Distance from (x, z), at height y, to the edge of the nearest road at that height (m), measured against the
 * segments of the centreline; `reach` when no road is that near.
 */
export function edgeGap(track: Track, x: number, y: number, z: number, reach = 12): { gap: number; sample: number } {
  const S = track.samples, n = S.length;
  let gap = reach, sample = -1;
  track.forEachNear(x, z, reach + 14, (i) => {
    const a = S[i], b = S[(i + 1) % n];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
    // (a little past its ends: the outside of a bend belongs to no piece; not more, or the height would be another place's)
    if (t < -1 || t > 2) return;
    const u = Math.max(0, Math.min(1, t));
    const d = Math.hypot(a.x + dx * u - x, a.z + dz * u - z) - (a.hw + (b.hw - a.hw) * u);
    if (d >= gap) return;
    const up = y - (a.y + (b.y - a.y) * u);
    // over the road with room to spare, or under a bridge: another level
    if (up > HEADROOM || up < -3) return;
    gap = d; sample = i;
  });
  return { gap, sample };
}

/** the nearest approach of anything drawn in `root` to any road, at the height of a car */
export function nearestApproach(track: Track, root: THREE.Object3D, reach = 12): Intruder {
  let worst: Intruder = { gap: reach, x: 0, y: 0, z: 0, sample: -1 };
  const look = (p: THREE.Vector3): void => {
    const { gap, sample } = edgeGap(track, p.x, p.y, p.z, worst.gap);
    if (gap < worst.gap) worst = { gap, x: p.x, y: p.y, z: p.z, sample };
  };
  root.updateMatrixWorld(true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3();
  const along = (u: THREE.Vector3, v: THREE.Vector3): void => {
    const steps = Math.max(1, Math.ceil(u.distanceTo(v) / STEP));
    for (let k = 0; k <= steps; k++) look(p.lerpVectors(u, v, k / steps));
  };
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
    const pos = o.geometry.attributes.position, index = o.geometry.index;
    const count = index ? index.count : pos.count;
    const at = (k: number, v: THREE.Vector3): THREE.Vector3 => v.fromBufferAttribute(pos, index ? index.getX(k) : k).applyMatrix4(o.matrixWorld);
    if (o instanceof THREE.LineSegments) {
      for (let k = 0; k + 1 < count; k += 2) along(at(k, a), at(k + 1, b));
      return;
    }
    for (let k = 0; k + 2 < count; k += 3) {
      at(k, a); at(k + 1, b); at(k + 2, c);
      // far from every road: one look at the middle is enough
      const reachOf = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      p.copy(a).add(b).add(c).divideScalar(3);
      if (roadGap(track, p.x, p.z, reachOf + worst.gap + 1) > reachOf + worst.gap) continue;
      const rows = Math.max(1, Math.ceil(reachOf / STEP));
      for (let m = 0; m <= rows; m++) {
        q.lerpVectors(a, b, m / rows); r.lerpVectors(a, c, m / rows);
        along(q, r);
      }
    }
  });
  return worst;
}
