import * as THREE from 'three';
import type { Track, TrackQuery } from '../track/track';
import { FILL, segments } from './vector';
import { groundMaterial, isPlainBlack, lookOf, SEA, type ElevationLook, type ElevationStyle } from './elevation';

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

const CELL = 10;
const MARGIN = 400;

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
 */
export function buildTerrain(
  track: Track,
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  opt: TerrainOptions = {},
): THREE.Group {
  const g = new THREE.Group();
  const x0 = b.minX - MARGIN, z0 = b.minZ - MARGIN;
  const nx = Math.ceil((b.maxX - b.minX + 2 * MARGIN) / CELL) + 1;
  const nz = Math.ceil((b.maxZ - b.minZ + 2 * MARGIN) / CELL) + 1;

  const H = new Float32Array(nx * nz);
  const land = new Uint8Array(nx * nz); // 1 = land away from the road (for contours)
  const seaV = new Float32Array(nx * nz); // 1 = sea (coloured apart from the land)
  const S = track.samples;

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * CELL, z = z0 + j * CELL;
      const q = track.closestFar(x, z, track.lastFarDistance + 15);
      const d = Math.abs(q.lateral);
      const roadY = S[q.index].y;
      const band = track.pavedOffset(q.index); // local paved half-width

      let target: number;
      const sea = opt.isSea?.(q) ?? false;
      if (sea) {
        target = 0;
      } else {
        // smooth average of road heights within ~150 m (gaussian, 60 m)
        let wsum = 0, hsum = 0;
        track.forEachNear(x, z, 120, (k) => {
          if (k % 4) return; // every 8 m is plenty
          const s = S[k];
          const w = Math.exp(-((s.x - x) ** 2 + (s.z - z) ** 2) / 3600);
          wsum += w; hsum += w * s.y;
        });
        target = wsum > 1e-6 ? hsum / wsum : roadY;
        if (opt.inlandRise) target += Math.min(opt.inlandMax ?? 100, Math.max(0, d - 60) * opt.inlandRise);
      }
      const t = smoothstep(band + 4, band + 44, d);
      const h = (roadY - 0.25) * (1 - t) + target * t;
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
  far.translate((b.minX + b.maxX) / 2, -0.6, (b.minZ + b.maxZ) / 2);
  // the far ground has the colour the near ground fades to (black on the
  // black looks; seen against a light sky it must not be a black band)
  const lk = lookOf(opt.style ?? 'nero');
  const farColor = lk.base === 'sagoma' ? new THREE.Color(opt.isSea ? SEA : lk.fill).multiplyScalar(0.75) : null;
  g.add(new THREE.Mesh(far, farColor ? new THREE.MeshBasicMaterial({ color: farColor, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }) : FILL));

  return g;
}
