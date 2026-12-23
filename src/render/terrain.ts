import * as THREE from 'three';
import type { Track, TrackQuery } from '../track/track';
import { FILL, segments } from './vector';
import { groundMaterial, isPlainBlack, lookOf, SEA, type ElevationLook, type ElevationStyle } from './elevation';
import { SampleGrid } from '../track/sampleGrid';
import { TerrainField } from '../track/terrainField';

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
}

// the grid of the track's own landscape, so the mesh can be made of it
const CELL = TerrainField.CELL;
const MARGIN = TerrainField.MARGIN;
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
 * - next to the carriageway it sits just below the asphalt (a shoulder),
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
  const g = new THREE.Group();
  const x0 = b.minX - MARGIN, z0 = b.minZ - MARGIN;
  const nx = Math.ceil((b.maxX - b.minX + 2 * MARGIN) / CELL) + 1;
  const nz = Math.ceil((b.maxZ - b.minZ + 2 * MARGIN) / CELL) + 1;

  const H = new Float32Array(nx * nz);
  const land = new Uint8Array(nx * nz); // 1 = land away from the road (for contours)
  const seaV = new Float32Array(nx * nz); // 1 = sea (coloured apart from the land)
  const S = track.samples;
  const near = new SampleGrid(track);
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
    ? tf.heights() : null;

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * CELL, z = z0 + j * CELL;
      const q = near.closest(x, z, near.lastDistance + 15);
      const d = Math.abs(q.lateral);
      const band = track.pavedOffset(q.index); // local paved half-width
      const sea = opt.isSea?.(q) ?? false;
      let h: number;
      if (field) {
        h = field[j * nx + i];
      } else {
        const roadY = S[q.index].y;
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
        const t = smoothstep(band + 4, band + 44, d);
        h = (roadY - 0.25) * (1 - t) + target * t;
      }
      H[j * nx + i] = h;
      land[j * nx + i] = !sea && d > band + 12 ? 1 : 0;
      seaV[j * nx + i] = sea ? 1 : 0;
    }
  }

  // ---- mesh ----
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      pos[k * 3] = x0 + i * CELL;
      pos[k * 3 + 1] = H[k];
      pos[k * 3 + 2] = z0 + j * CELL;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b2 = a + 1, c = a + nx, d = c + 1;
      idx.push(a, c, b2, b2, c, d);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('sea', new THREE.BufferAttribute(seaV, 1));
  geom.setIndex(idx);
  const style = opt.style ?? 'nero';
  let minH = Infinity, maxH0 = -Infinity;
  for (const h of H) { minH = Math.min(minH, h); maxH0 = Math.max(maxH0, h); }
  g.add(new THREE.Mesh(geom, isPlainBlack(lookOf(style)) ? FILL : groundMaterial(style, minH, maxH0)));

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
    }
    if (lines.length) g.add(segments(lines));
  }

  // ---- far ground to the horizon (below the detailed terrain) ----
  const far = new THREE.CircleGeometry(3600, 48);
  far.rotateX(-Math.PI / 2);
  far.translate((b.minX + b.maxX) / 2, FAR_Y, (b.minZ + b.maxZ) / 2);
  // the far ground has the colour the near ground fades to (black on the
  // black looks; seen against a light sky it must not be a black band)
  const lk = lookOf(opt.style ?? 'nero');
  const farColor = lk.base === 'sagoma' ? new THREE.Color(opt.isSea ? SEA : lk.fill).multiplyScalar(0.75) : null;
  g.add(new THREE.Mesh(far, farColor ? new THREE.MeshBasicMaterial({ color: farColor, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }) : FILL));

  // the height of the mesh as drawn: each cell is two triangles split along
  // the diagonal (i+1, j) - (i, j+1)
  const heightAt: HeightAt = (x, z) => {
    const fx = (x - x0) / CELL, fz = (z - z0) / CELL;
    if (!(fx >= 0 && fz >= 0 && fx <= nx - 1 && fz <= nz - 1)) return FAR_Y;
    const i = Math.min(Math.floor(fx), nx - 2), j = Math.min(Math.floor(fz), nz - 2);
    const u = fx - i, v = fz - j;
    const k = j * nx + i;
    const b2 = H[k + 1], c = H[k + nx];
    if (u + v <= 1) { const a = H[k]; return a + (b2 - a) * u + (c - a) * v; }
    const d = H[k + nx + 1];
    return d + (c - d) * (1 - u) + (b2 - d) * (1 - v);
  };

  return { group: g, heightAt };
}
