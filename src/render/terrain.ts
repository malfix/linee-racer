import * as THREE from 'three';
import type { Track, TrackQuery } from '../track/track';
import { FILL, segments } from './vector';
import { groundMaterial, isPlainBlack, lookOf, SEA, type ElevationLook, type ElevationStyle } from './elevation';
import { TerrainField } from '../track/terrainField';
import { cutGroundSteps, roadOutlines, type CorridorOptions } from './groundCut';
import { runNow, type Steps } from '../util/steps';

export interface TerrainOptions {
  /** true where the ground is sea (height 0) */
  isSea?: (q: TrackQuery) => boolean;
  /** hills rising inland, away from the track (m of rise per m of distance) */
  inlandRise?: number;
  /** max extra height of the inland hills (m) */
  inlandMax?: number;
  /** contour line spacing (m); 0 = none */
  contourStep?: number;
  /** how the ground shows its height (default: black, invisible) */
  style?: ElevationStyle | ElevationLook;
  /** where the road is not what covers the ground: under a bridge, in a tunnel */
  corridor?: CorridorOptions;
}

// the grid of the track's own landscape, so the mesh can be made of it
const CELL = TerrainField.CELL;
const MARGIN = TerrainField.MARGIN;
const SHOULDER = TerrainField.SHOULDER;
const DROP = TerrainField.DROP;
/** name of the ground meshes in the terrain group */
export const GROUND = 'ground';
/** height of the far ground plane that reaches the horizon (m) */
const FAR_Y = -0.6;

/** ground height (m) at a point of the world: what stands on the ground asks this */
export type HeightAt = (x: number, z: number) => number;

export interface Terrain {
  group: THREE.Group;
  /** height of the drawn ground at (x, z); the far plane outside the detailed area */
  heightAt: HeightAt;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Solid black ground that meets the road harmoniously:
 * - it starts at the edge of the asphalt, at its height: the mesh is cut along
 *   the road (see groundCut), so there is no ground over or under the asphalt,
 * - over the shoulder it sinks just below the level of the road,
 * - then eases (smoothstep over ~40 m) into the landscape height:
 *   a smooth average of the nearby road heights, plus inland hills,
 *   or sea level where the sea is.
 * The mesh writes depth (nothing shows through it). Optional contour lines
 * give the hills a shape in the vector style. A huge black plane reaches the
 * horizon so the mountains stand on something.
 *
 * Returns the group to draw and a sampler of the ground height, so scenery can
 * be planted on the ground instead of at the height of the nearest road.
 */
export function buildTerrain(
  track: Track,
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  opt: TerrainOptions = {},
): Terrain {
  return runNow(buildTerrainSteps(track, b, opt));
}

/**
 * buildTerrain a piece at a time (src/util/steps.ts): it names "landscape"
 * once the heights of the land are known, "ground" once the grid is shaped
 * and "cut" once the road is cut out of it.
 */
export function* buildTerrainSteps(
  track: Track,
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  opt: TerrainOptions = {},
): Steps<Terrain> {
  const g = new THREE.Group();
  const x0 = b.minX - MARGIN, z0 = b.minZ - MARGIN;
  const nx = Math.ceil((b.maxX - b.minX + 2 * MARGIN) / CELL) + 1;
  const nz = Math.ceil((b.maxZ - b.minZ + 2 * MARGIN) / CELL) + 1;

  const H = new Float32Array(nx * nz);
  const land = new Uint8Array(nx * nz); // 1 = land away from the road (for contours)
  const seaV = new Float32Array(nx * nz); // 1 = sea (coloured apart from the land)
  const S = track.samples;
  const near = track.grid;
  // one closure for the whole build (not one per grid point)
  let px = 0, pz = 0, wsum = 0, hsum = 0;
  const weigh = (k: number) => {
    if (k % 4) return; // every 8 m is plenty
    const s = S[k];
    const w = Math.exp(-((s.x - px) ** 2 + (s.z - pz) ** 2) / 3600);
    wsum += w; hsum += w * s.y;
  };

  // Plain land is the track's own landscape (Track.terrain): the ground the
  // cars drive on off the road, so the drawing and the physics cannot differ
  // (and a road under a bridge is not buried). Sea and inland hills exist only
  // on Monaco, where walls keep the cars on the road: those are shaped here.
  const tf = track.terrain;
  const field = !opt.isSea && !opt.inlandRise && tf.nx === nx && tf.nz === nz && tf.x0 === x0 && tf.z0 === z0
    ? yield* tf.heightsSteps() : null;
  yield 'landscape';
  // ... which found the road sample nearest to every grid point on its way
  const nearest = field ? tf.nearest() : null;

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * CELL, z = z0 + j * CELL;
      let qi: number, d: number;
      let sea = false;
      if (nearest) {
        qi = nearest[j * nx + i];
        const smp = S[qi];
        d = Math.abs((x - smp.x) * smp.nx + (z - smp.z) * smp.nz);
      } else {
        const q = near.closest(x, z, near.lastDistance + 15);
        qi = q.index;
        d = Math.abs(q.lateral);
        sea = opt.isSea?.(q) ?? false;
      }
      const band = track.pavedOffset(qi); // local paved half-width
      let h: number;
      if (field) {
        h = field[j * nx + i];
      } else {
        const roadY = S[qi].y;
        let target: number;
        if (sea) {
          target = 0;
        } else {
          // smooth average of road heights within ~150 m (gaussian, 60 m)
          px = x; pz = z; wsum = 0; hsum = 0;
          near.forEachNear(x, z, 120, weigh);
          target = wsum > 1e-6 ? hsum / wsum : roadY;
          if (opt.inlandRise) target += Math.min(opt.inlandMax ?? 100, Math.max(0, d - 60) * opt.inlandRise);
        }
        const t = smoothstep(band + SHOULDER, band + TerrainField.BLEND, d);
        h = (roadY - DROP) * (1 - t) + target * t;
      }
      // On the shoulder of this stretch of road (and not under a bridge, where
      // the ground is the one of the road below) the drawn ground comes up to
      // the edge of the asphalt, where the mesh is cut along it: like the
      // ground the cars drive on (Track.heightAt), and without a step there.
      const smp = S[qi];
      if (d < band + SHOULDER && Math.abs(h - (smp.y - DROP)) < 1e-3) {
        const along = (x - smp.x) * smp.tx + (z - smp.z) * smp.tz;
        const next = S[(qi + (along < 0 ? S.length - 1 : 1)) % S.length];
        const step = Math.hypot(next.x - smp.x, next.z - smp.z);
        const roadHere = smp.y + (next.y - smp.y) * (step > 1e-6 ? Math.min(1, Math.abs(along) / step) : 0);
        h += (roadHere - smp.y + DROP) * (1 - smoothstep(band, band + SHOULDER, d));
      }
      H[j * nx + i] = h;
      land[j * nx + i] = !sea && d > band + 12 ? 1 : 0;
      seaV[j * nx + i] = sea ? 1 : 0;
    }
    yield;
  }
  yield 'ground';

  // ---- mesh: the grid, with the road cut out of it (see groundCut) ----
  const cut = yield* cutGroundSteps(x0, z0, nx, nz, CELL, H, roadOutlines(track, opt.corridor));
  yield 'cut';
  const added = cut.extra.length / 3;
  const pos = new Float32Array((nx * nz + added) * 3);
  pos.set(cut.extra, nx * nz * 3);
  const sea = new Float32Array(nx * nz + added);
  sea.set(seaV);
  for (let k = 0; k < added; k++) {
    let v = 0;
    for (let m = 0; m < 3; m++) v += seaV[cut.corners[k * 3 + m]] * cut.weights[k * 3 + m];
    sea[nx * nz + k] = v;
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      pos[k * 3] = x0 + i * CELL;
      pos[k * 3 + 1] = H[k];
      pos[k * 3 + 2] = z0 + j * CELL;
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('sea', new THREE.BufferAttribute(sea, 1));
  geom.setIndex(cut.index);
  const style = opt.style ?? 'nero';
  let minH = Infinity, maxH0 = -Infinity;
  for (const h of H) { minH = Math.min(minH, h); maxH0 = Math.max(maxH0, h); }
  const ground = new THREE.Mesh(geom, isPlainBlack(lookOf(style)) ? FILL : groundMaterial(style, minH, maxH0));
  ground.name = GROUND;
  // (for the tests: grid triangles that could not be cut along the road and were left out)
  ground.userData.uncut = cut.failed;
  g.add(ground);

  // ---- contour lines (marching squares) on land only ----
  const step = opt.contourStep ?? 0;
  if (step > 0) {
    const lines: number[] = [];
    let maxH = -Infinity;
    for (const h of H) maxH = Math.max(maxH, h);
    for (let level = step; level < maxH; level += step) {
      for (let j = 0; j < nz - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          const k = j * nx + i;
          if (!(land[k] && land[k + 1] && land[k + nx] && land[k + nx + 1])) continue;
          const c = [H[k], H[k + 1], H[k + nx + 1], H[k + nx]]; // corners: (i,j) (i+1,j) (i+1,j+1) (i,j+1)
          const px = [0, 1, 1, 0], pz = [0, 0, 1, 1];
          const cuts: [number, number][] = [];
          for (let e = 0; e < 4; e++) {
            const a = c[e], bb = c[(e + 1) % 4];
            if ((a < level) !== (bb < level)) {
              const u = (level - a) / (bb - a);
              cuts.push([
                px[e] + (px[(e + 1) % 4] - px[e]) * u,
                pz[e] + (pz[(e + 1) % 4] - pz[e]) * u,
              ]);
            }
          }
          for (let m = 0; m + 1 < cuts.length; m += 2) {
            const [ua, va] = cuts[m], [ub, vb] = cuts[m + 1];
            lines.push(
              x0 + (i + ua) * CELL, level + 0.05, z0 + (j + va) * CELL,
              x0 + (i + ub) * CELL, level + 0.05, z0 + (j + vb) * CELL,
            );
          }
        }
      }
      yield;
    }
    if (lines.length) g.add(segments(lines));
  }

  // ---- far ground to the horizon (below the detailed terrain) ----
  // with a hole where the detailed terrain is (one square in from its border):
  // under a road near height zero it would be one more surface right below the asphalt
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const disc = new THREE.Shape().absarc(0, 0, 3600, 0, Math.PI * 2);
  const hx = (nx - 3) * CELL / 2, hz = (nz - 3) * CELL / 2;
  const mx = x0 + (nx - 1) * CELL / 2 - cx, mz = z0 + (nz - 1) * CELL / 2 - cz;
  // (the shape is drawn on x, -z: rotated flat it faces up)
  disc.holes.push(new THREE.Path().moveTo(mx - hx, -mz - hz).lineTo(mx - hx, -mz + hz).lineTo(mx + hx, -mz + hz).lineTo(mx + hx, -mz - hz).closePath());
  const far = new THREE.ShapeGeometry(disc, 48);
  far.rotateX(-Math.PI / 2);
  far.translate(cx, FAR_Y, cz);
  // the far ground has the colour the near ground fades to (black on the
  // black looks; seen against a light sky it must not be a black band)
  const lk = lookOf(opt.style ?? 'nero');
  const farColor = lk.base === 'sagoma' ? new THREE.Color(opt.isSea ? SEA : lk.fill).multiplyScalar(0.75) : null;
  const farMesh = new THREE.Mesh(far, farColor ? new THREE.MeshBasicMaterial({ color: farColor, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }) : FILL);
  farMesh.name = GROUND;
  g.add(farMesh);

  // the height of the mesh as drawn: each cell is two triangles split along
  // the diagonal (i+1, j) - (i, j+1)
  const heightAt: HeightAt = (x, z) => {
    const fx = (x - x0) / CELL, fz = (z - z0) / CELL;
    if (!(fx >= 0 && fz >= 0 && fx <= nx - 1 && fz <= nz - 1)) return FAR_Y;
    const i = Math.min(Math.floor(fx), nx - 2), j = Math.min(Math.floor(fz), nz - 2);
    const u = fx - i, v = fz - j;
    const k = j * nx + i;
    const square = j * (nx - 1) + i;
    if (cut.touched[square]) {
      // a square the road passes over: the triangles it was cut into
      const index = cut.index;
      for (let t = cut.cells[square]; t < cut.cells[square + 1]; t += 3) {
        const p = index[t] * 3, q = index[t + 1] * 3, r = index[t + 2] * 3;
        const det = (pos[q + 2] - pos[r + 2]) * (pos[p] - pos[r]) + (pos[r] - pos[q]) * (pos[p + 2] - pos[r + 2]);
        if (Math.abs(det) < 1e-12) continue;
        const wp = ((pos[q + 2] - pos[r + 2]) * (x - pos[r]) + (pos[r] - pos[q]) * (z - pos[r + 2])) / det;
        const wq = ((pos[r + 2] - pos[p + 2]) * (x - pos[r]) + (pos[p] - pos[r]) * (z - pos[r + 2])) / det;
        if (wp < -1e-6 || wq < -1e-6 || wp + wq > 1 + 1e-6) continue;
        return pos[p + 1] * wp + pos[q + 1] * wq + pos[r + 1] * (1 - wp - wq);
      }
      // on the asphalt there is no ground: the height the grid has there
    }
    const b2 = H[k + 1], c = H[k + nx];
    if (u + v <= 1) { const a = H[k]; return a + (b2 - a) * u + (c - a) * v; }
    const d = H[k + nx + 1];
    return d + (c - d) * (1 - u) + (b2 - d) * (1 - v);
  };

  return { group: g, heightAt };
}
