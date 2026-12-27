import * as THREE from 'three';
import type { Track } from '../track/track';
import { type Building, sceneryOf } from '../track/scenery';
import { FILL, segments } from './vector';
import { drawTree, standModel } from './monzaScenery';
import type { HeightAt } from './terrain';
import type { Conditions } from './weather';

/**
 * Scenery for the circuits built from OpenStreetMap (all but Monaco and
 * Monza, which have their own): a few landmarks that read at speed, made up
 * from the layout itself, the same on every visit (seeded). Where they stand
 * is src/track/scenery.ts, which the physics reads too: here is how they look.
 *
 *  - the pit building along the start straight, on the inside of the lap
 *  - grandstands opposite the pits and outside the three biggest corners
 *  - street circuits (walls): city blocks beyond the barriers
 *  - night races: floodlight poles along the track
 *  - permanent circuits outside the desert: clumps of trees
 *
 * Boxes and trees are merged into one black fill mesh + one set of lines, so
 * the whole lot costs two draw calls (grandstands add a few each).
 *
 * `ground` gives the height of the terrain: trees and poles stand on it and
 * the walls of buildings reach down to it (away from the road the ground is
 * not at the road's height). Without it everything sits at road height.
 */

/** the lamps of the floodlights when they are on: they shine by themselves, brighter than white (src/render/nightLight.ts) */
const FLOOD_LAMP = new THREE.LineBasicMaterial({ color: new THREE.Color(2.4, 2.3, 2.0) });
FLOOD_LAMP.userData.light = { emissive: true };
/** name of the scenery group; its userData.floodlights lists where each floodlight pole is aimed (x, z pairs) */
export const CIRCUIT_SCENERY = 'circuit-scenery';

type V3 = [number, number, number];

export function buildCircuitScenery(
  track: Track,
  ground?: HeightAt,
  conditions: Conditions = {},
): THREE.Group {
  const g = new THREE.Group();
  g.name = CIRCUIT_SCENERY;
  const S = track.samples;
  const plan = sceneryOf(track);
  /** ground height at (x, z); `roadY` when the terrain is not known */
  const groundY = (x: number, z: number, roadY: number): number => (ground ? ground(x, z) : roadY);
  const lines: number[] = [];
  const tris: number[] = [];
  /** the lamps of the floodlights (lit at night) and where each pole is aimed: x, z */
  const lamps: number[] = [];
  const floodlights: number[] = [];

  // ---- pit building: before the line, on the inside ----
  for (const p of plan.pits) {
    box(tris, lines, p, ground);
    // garage doors on the face towards the track
    const m = S[p.i], tx = p.ax, tz = p.az, y = p.y;
    const lat = -p.side * p.across;
    for (let u = -p.along + 5; u <= p.along - 5 + 1e-6; u += 10) {
      const fx = p.x + m.nx * lat + tx * u, fz = p.z + m.nz * lat + tz * u;
      lines.push(fx - tx * 4, y + 4, fz - tz * 4, fx + tx * 4, y + 4, fz + tz * 4);
      lines.push(fx - tx * 4, y, fz - tz * 4, fx - tx * 4, y + 4, fz - tz * 4);
      lines.push(fx + tx * 4, y, fz + tz * 4, fx + tx * 4, y + 4, fz + tz * 4);
    }
  }

  // ---- grandstands: opposite the pits, and outside the three biggest corners ----
  for (const s of plan.stands) g.add(standModel(s, tris, ground));

  // ---- street circuit: city blocks beyond the walls ----
  for (const b of plan.blocks) box(tris, lines, b, ground);

  // ---- night races: floodlight poles, alternating sides ----
  for (const { x, z, i, side } of plan.poles) {
    const y = groundY(x, z, S[i].y), top = S[i].y + 16;
    lines.push(x, y, z, x, top, z);
    // a crossbar with three lamps, leaning over the track
    const ox = -S[i].nx * side * 1.2, oz = -S[i].nz * side * 1.2;
    const ax = x - S[i].tx * 1.6 + ox, az = z - S[i].tz * 1.6 + oz, bx = x + S[i].tx * 1.6 + ox, bz = z + S[i].tz * 1.6 + oz;
    lines.push(x, top, z, x + ox, top, z + oz, ax, top, az, bx, top, bz);
    for (const t of [0, 0.5, 1]) {
      const lx = ax + (bx - ax) * t, lz = az + (bz - az) * t;
      (conditions.night ? lamps : lines).push(lx, top, lz, lx, top - 0.6, lz);
    }
    // it lights the road beside it, a little towards its own side
    floodlights.push(S[i].x + S[i].nx * side * S[i].hw * 0.5, S[i].z + S[i].nz * side * S[i].hw * 0.5);
  }

  // ---- trees: clumps away from the road ----
  for (const t of plan.trees) drawTree(tris, lines, t, groundY(t.x, t.z, t.roadY));

  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  g.add(new THREE.Mesh(fg, FILL), segments(lines));
  if (lamps.length) {
    const lit = segments(lamps);
    lit.material = FLOOD_LAMP;
    g.add(lit);
  }
  g.userData.floodlights = floodlights;
  return g;
}

/**
 * a building: each wall goes down to the ground at its corners when the ground
 * is known (never above its floor), so on a slope it neither floats nor shows a gap.
 */
function box(tris: number[], lines: number[], b: Building, ground?: HeightAt): void {
  const corner = (a: number, c: number, up: number): V3 => [b.x + b.ax * a + b.az * c, b.y + up, b.z + b.az * a - b.ax * c];
  const A = b.along, C = b.across;
  const base = [corner(-A, -C, 0), corner(A, -C, 0), corner(A, C, 0), corner(-A, C, 0)];
  if (ground) for (const p of base) p[1] = Math.min(b.y, ground(p[0], p[2]));
  const top = [corner(-A, -C, b.h), corner(A, -C, b.h), corner(A, C, b.h), corner(-A, C, b.h)];
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    lines.push(...base[k], ...base[k2], ...top[k], ...top[k2], ...base[k], ...top[k]);
    tris.push(...base[k], ...base[k2], ...top[k2], ...base[k], ...top[k2], ...top[k]);
  }
  tris.push(...top[0], ...top[1], ...top[2], ...top[0], ...top[2], ...top[3]);
}
