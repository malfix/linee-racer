import * as THREE from 'three';
import type { Track } from '../track/track';
import { FILL, segments, vectorSolid } from './vector';
import { buildBankingGeometry } from '../track/banking';
import { roadFill } from './nightLight';
import type { HeightAt } from './terrain';
import type { Conditions } from './weather';
import type { Steps } from '../util/steps';

/**
 * Monza: a few references only — the old high-speed banking (from OSM),
 * grandstands on the main straight opposite the pits, and the park's trees.
 * Built a piece at a time (src/util/steps.ts): the banking, then the trees a row at a time.
 */
export function* buildMonzaScenerySteps(
  track: Track,
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  ground?: HeightAt,
  conditions: Conditions = {},
): Steps<THREE.Group> {
  const g = new THREE.Group();
  const f = track.data.features ?? {};
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- old banking: a sloped concrete wall rising outwards (asphalt + lines) ----
  // trimmed where it merges with the main straight, on a bridge where the road passes under it
  const bank = buildBankingGeometry(track, f.banking ?? []);
  yield;
  const bankLines: number[] = [];
  const bankFill: number[] = [];
  bank.quads.forEach(({ a0, b0, a1, b1 }, i) => {
    bankLines.push(...a0, ...b0, ...a1, ...b1);
    if (i % 3 === 0) bankLines.push(...a0, ...a1);
    bankFill.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
  });
  for (const { base, top } of bank.pillars) bankLines.push(...base, ...top);
  if (bankFill.length) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(bankFill, 3));
    g.add(new THREE.Mesh(geom, roadFill(conditions)), segments(bankLines));
  }

  // ---- grandstands on the main straight, opposite the pits ----
  const side = -(f.pitSide ?? -1);
  const skirt: number[] = [];
  for (const s of [120, 300, 480]) {
    const i = track.indexAtS(s);
    const smp = track.samples[i];
    const lat = side * (smp.hw + 22);
    const stand = buildStand(110);
    stand.position.set(smp.x + smp.nx * lat, smp.y, smp.z + smp.nz * lat);
    stand.rotation.y = Math.atan2(smp.tx, smp.tz) + (side > 0 ? 0 : Math.PI);
    g.add(stand);
    if (ground) standSkirt(skirt, stand, 110, ground);
  }

  // ---- park trees: merged into one fill mesh + one line set ----
  const lines: number[] = [];
  const tris: number[] = [];
  const grid = 26;
  for (let x = b.minX - 250; x <= b.maxX + 250; x += grid) {
    yield;
    for (let z = b.minZ - 250; z <= b.maxZ + 250; z += grid) {
      if (rnd() > 0.22) continue;
      const tx = x + (rnd() - 0.5) * grid, tz = z + (rnd() - 0.5) * grid;
      const q = track.closestFar(tx, tz, track.lastFarDistance + 30);
      if (Math.abs(q.lateral) < track.halfWidth(q.index) + 22) continue;
      if (nearBanking(f.banking ?? [], tx, tz, 20)) continue;
      const y = ground ? ground(tx, tz) : track.samples[q.index].y;
      const h = 6 + rnd() * 5, r = 3.5 + rnd() * 2.5, trunk = 2.5 + rnd() * 1.5;
      lines.push(tx, y, tz, tx, y + trunk, tz);
      const apex: [number, number, number] = [tx, y + trunk + h, tz];
      const ring: [number, number, number][] = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + rnd();
        ring.push([tx + Math.cos(a) * r, y + trunk, tz + Math.sin(a) * r]);
      }
      for (let k = 0; k < 6; k++) {
        const p = ring[k], nxt = ring[(k + 1) % 6];
        lines.push(...p, ...nxt);
        if (k % 2 === 0) lines.push(...p, ...apex);
        tris.push(...p, ...nxt, ...apex);
      }
    }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  g.add(new THREE.Mesh(tg, FILL), segments(lines));
  if (skirt.length) {
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(skirt, 3));
    g.add(new THREE.Mesh(sg, FILL));
  }
  return g;
}

/** footprint of a grandstand in its own frame: 9 m deep (x), `length` long (z) */
const STAND_DEPTH = 9;

/**
 * A grandstand belongs to the road and stays at its height; where the ground
 * falls away under it, black walls (fill only) go from its base down to the
 * ground at each corner, so it does not hang in the air. Appends triangles in
 * world coordinates to `tris`. `stand` must already be placed and rotated.
 */
export function standSkirt(tris: number[], stand: THREE.Object3D, length: number, ground: HeightAt): void {
  stand.updateMatrix();
  const corners = [[0, -length / 2], [STAND_DEPTH, -length / 2], [STAND_DEPTH, length / 2], [0, length / 2]]
    .map(([u, w]) => new THREE.Vector3(u, 0, w).applyMatrix4(stand.matrix));
  const foot = corners.map((p) => Math.min(p.y, ground(p.x, p.z)));
  for (let k = 0; k < 4; k++) {
    const a = corners[k], b = corners[(k + 1) % 4], fa = foot[k], fb = foot[(k + 1) % 4];
    if (a.y - fa < 0.01 && b.y - fb < 0.01) continue;
    tris.push(a.x, fa, a.z, b.x, fb, b.z, b.x, b.y, b.z, a.x, fa, a.z, b.x, b.y, b.z, a.x, a.y, a.z);
  }
}

function nearBanking(lines: [number, number][][], x: number, z: number, d: number): boolean {
  for (const line of lines) for (const [px, pz] of line) if ((px - x) ** 2 + (pz - z) ** 2 < d * d * 4) return true;
  return false;
}

/** a long stepped grandstand with a roof line, facing −x (towards the track) */
export function buildStand(length: number): THREE.Group {
  const g = new THREE.Group();
  const prof = [[0, 0], [0, 2], [3, 2], [3, 4.5], [6, 4.5], [6, 7], [9, 7], [9, 0]].map(([u, v]) => new THREE.Vector2(u, v));
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(prof), { depth: length, bevelEnabled: false });
  geo.translate(0, 0, -length / 2);
  g.add(vectorSolid(geo, 20));
  // roof on posts
  const roof: number[] = [];
  for (let z = -length / 2; z <= length / 2; z += length / 6) roof.push(9, 7, z, 9, 12, z);
  roof.push(9, 12, -length / 2, 9, 12, length / 2, 1, 12.5, -length / 2, 1, 12.5, length / 2);
  for (let z = -length / 2; z <= length / 2; z += length / 6) roof.push(9, 12, z, 1, 12.5, z);
  g.add(segments(roof));
  return g;
}
