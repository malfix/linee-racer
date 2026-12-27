import * as THREE from 'three';
import type { Track } from '../track/track';
import { FILL, segments, vectorSolid } from './vector';
import { roadFill } from './nightLight';
import { type SceneryPlan, scenerySteps, STAND_DEPTH, type Stand, type Tree } from '../track/scenery';
import type { HeightAt } from './terrain';
import type { Conditions } from './weather';
import type { Steps } from '../util/steps';

/**
 * Monza: a few references only — the old high-speed banking (from OSM),
 * grandstands on the main straight opposite the pits, and the park's trees.
 * Where they stand is src/track/scenery.ts, which the physics reads too.
 * Built a piece at a time (src/util/steps.ts).
 */
export function* buildMonzaScenerySteps(
  track: Track,
  ground?: HeightAt,
  conditions: Conditions = {},
): Steps<THREE.Group> {
  const g = new THREE.Group();
  const plan: SceneryPlan = yield* scenerySteps(track);

  // ---- old banking: a sloped concrete wall rising outwards (asphalt + lines) ----
  // trimmed where it merges with the main straight, on a bridge where the road passes under it
  const bank = plan.banking ?? { quads: [], pillars: [] };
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
  const skirt: number[] = [];
  for (const st of plan.stands) g.add(standModel(st, skirt, ground));

  // ---- park trees: merged into one fill mesh + one line set ----
  const lines: number[] = [];
  const tris: number[] = [];
  for (const t of plan.trees) drawTree(tris, lines, t, ground ? ground(t.x, t.z) : t.roadY);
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

/** a conifer at height `y`: trunk + a cone drawn as a ring with a few ridges */
export function drawTree(tris: number[], lines: number[], t: Tree, y: number): void {
  const { x, z, h, r, trunk } = t;
  lines.push(x, y, z, x, y + trunk, z);
  const apex: [number, number, number] = [x, y + trunk + h, z];
  const ring = t.turns.map((turn, k): [number, number, number] => {
    const a = (k / 6) * Math.PI * 2 + turn;
    return [x + Math.cos(a) * r, y + trunk, z + Math.sin(a) * r];
  });
  for (let k = 0; k < 6; k++) {
    const p = ring[k], nxt = ring[(k + 1) % 6];
    lines.push(...p, ...nxt);
    if (k % 2 === 0) lines.push(...p, ...apex);
    tris.push(...p, ...nxt, ...apex);
  }
}

/** a grandstand in its place, and the walls under it (appended to `skirt`) where the ground is known */
export function standModel(st: Stand, skirt: number[], ground?: HeightAt): THREE.Group {
  const g = buildStand(st.length);
  g.position.set(st.front[0], st.y, st.front[1]);
  g.rotation.y = st.yaw;
  if (ground) standSkirt(skirt, g, st.length, ground);
  return g;
}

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
