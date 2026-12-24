import * as THREE from 'three';
import type { Track } from '../track/track';
import { findCorners } from '../track/corners';
import { FILL, segments } from './vector';
import { buildStand, standSkirt } from './monzaScenery';
import type { HeightAt } from './terrain';
import type { Conditions } from './weather';

/**
 * Scenery for the circuits built from OpenStreetMap (all but Monaco and
 * Monza, which have their own): a few landmarks that read at speed, made up
 * from the layout itself, the same on every visit (seeded).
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

/** races held at night under floodlights */
const NIGHT_RACES = new Set(['Sakhir', 'Jeddah', 'Singapore', 'Las Vegas', 'Lusail', 'Yas Marina']);
/** no trees in the desert */
const DESERT = new Set(['Sakhir', 'Jeddah', 'Lusail', 'Yas Marina', 'Las Vegas']);

type V3 = [number, number, number];

export function buildCircuitScenery(
  track: Track,
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
  ground?: HeightAt,
  conditions: Conditions = {},
): THREE.Group {
  const g = new THREE.Group();
  g.name = CIRCUIT_SCENERY;
  const S = track.samples;
  const name = track.data.name;
  /** ground height at (x, z); `roadY` when the terrain is not known */
  const groundY = (x: number, z: number, roadY: number): number => (ground ? ground(x, z) : roadY);
  let seed = 7;
  for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const lines: number[] = [];
  const tris: number[] = [];
  /** the lamps of the floodlights (lit at night) and where each pole is aimed: x, z */
  const lamps: number[] = [];
  const floodlights: number[] = [];
  let hint = 40;
  /** distance from (x, z) to the edge of the nearest road (m), negative = on it */
  const clearance = (x: number, z: number): number => {
    const q = track.closestFar(x, z, hint);
    hint = track.lastFarDistance + 30;
    return Math.abs(q.lateral) - track.halfWidth(q.index);
  };
  /** point `lat` m to the left of sample i */
  const beside = (i: number, lat: number): [number, number] => [S[i].x + S[i].nx * lat, S[i].z + S[i].nz * lat];

  // the inside of the lap: the side the track turns to overall
  let turn = 0;
  for (const s of S) turn += s.k;
  const inside = turn >= 0 ? 1 : -1;

  // ---- pit building: before the line, on the inside ----
  for (let s = -320; s < -20; s += 30) {
    const i = track.indexAtS((s + track.length) % track.length);
    const lat = inside * (S[i].hw + 19);
    const [x, z] = beside(i, lat);
    if (clearance(x, z) < 12) continue;
    const yaw = Math.atan2(S[i].tx, S[i].tz);
    box(tris, lines, x, S[i].y, z, yaw, 14, 30, 8, ground);
    // garage doors on the face towards the track
    for (const u of [-10, 0, 10]) {
      const fx = x - S[i].nx * inside * 7 + S[i].tx * u, fz = z - S[i].nz * inside * 7 + S[i].tz * u;
      lines.push(fx - S[i].tx * 4, S[i].y + 4, fz - S[i].tz * 4, fx + S[i].tx * 4, S[i].y + 4, fz + S[i].tz * 4);
      lines.push(fx - S[i].tx * 4, S[i].y, fz - S[i].tz * 4, fx - S[i].tx * 4, S[i].y + 4, fz - S[i].tz * 4);
      lines.push(fx + S[i].tx * 4, S[i].y, fz + S[i].tz * 4, fx + S[i].tx * 4, S[i].y + 4, fz + S[i].tz * 4);
    }
  }

  // ---- grandstands: opposite the pits, and outside the three biggest corners ----
  const standAt = (s: number, side: number, length: number) => {
    const i = track.indexAtS(((s % track.length) + track.length) % track.length);
    const lat = side * (S[i].hw + 22);
    const [x, z] = beside(i, lat);
    if (clearance(x, z) < 15) return;
    const stand = buildStand(length);
    stand.position.set(x, S[i].y, z);
    stand.rotation.y = Math.atan2(S[i].tx, S[i].tz) + (side > 0 ? 0 : Math.PI);
    g.add(stand);
    if (ground) standSkirt(tris, stand, length, ground);
  };
  standAt(-180, -inside, 120);
  const corners = findCorners(track).sort((a, b2) => b2.angle - a.angle).slice(0, 3);
  for (const c of corners) standAt((c.startS + c.endS) / 2, -c.dir, Math.min(110, Math.max(50, c.endS - c.startS)));

  // ---- street circuit: city blocks beyond the walls ----
  if (track.hasWalls) {
    for (let s = 0; s < track.length; s += 34) {
      const i = track.indexAtS(s);
      for (const side of [1, -1]) {
        if (rnd() < 0.25) continue;
        const w = 12 + rnd() * 14, d = 12 + rnd() * 10, h = 10 + rnd() ** 2 * 50;
        const lat = side * (S[i].hw + 10 + d / 2 + rnd() * 18);
        const [x, z] = beside(i, lat);
        if (clearance(x, z) < d / 2 + 8) continue;
        box(tris, lines, x, S[i].y - 0.5, z, Math.atan2(S[i].tx, S[i].tz), d, w, h, ground);
      }
    }
  }

  // ---- night races: floodlight poles, alternating sides ----
  if (NIGHT_RACES.has(name)) {
    let k = 0;
    for (let s = 0; s < track.length; s += 55, k++) {
      const i = track.indexAtS(s);
      const side = k % 2 ? 1 : -1;
      const [x, z] = beside(i, side * (S[i].hw + 9));
      if (clearance(x, z) < 6) continue;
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
  }

  // ---- trees: clumps away from the road (not in the desert, not in town) ----
  if (!DESERT.has(name) && !track.hasWalls) {
    const grid = 34, margin = 260;
    for (let x = b.minX - margin; x <= b.maxX + margin; x += grid) {
      for (let z = b.minZ - margin; z <= b.maxZ + margin; z += grid) {
        if (rnd() > 0.16) continue;
        const cx = x + (rnd() - 0.5) * grid, cz = z + (rnd() - 0.5) * grid;
        const q = track.closestFar(cx, cz, hint);
        hint = track.lastFarDistance + 30;
        const off = Math.abs(q.lateral) - track.halfWidth(q.index);
        if (off < 24 || off > 320) continue;
        const y = S[q.index].y;
        const count = 1 + Math.floor(rnd() * 4);
        for (let t = 0; t < count; t++) {
          const tx = cx + (rnd() - 0.5) * 14, tz = cz + (rnd() - 0.5) * 14;
          tree(tris, lines, tx, groundY(tx, tz, y), tz, rnd);
        }
      }
    }
  }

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
 * a box: `along` m along the track direction `yaw`, `across` m across, its roof
 * `h` above `y`. With `ground`, each wall goes down to the ground at its corners
 * (never above `y`), so on a slope the building neither floats nor shows a gap.
 */
function box(tris: number[], lines: number[], x: number, y: number, z: number, yaw: number, across: number, along: number, h: number, ground?: HeightAt): void {
  const tx = Math.sin(yaw), tz = Math.cos(yaw); // along
  const nx = tz, nz = -tx; // across
  const corner = (a: number, c: number, up: number): V3 => [x + tx * a + nx * c, y + up, z + tz * a + nz * c];
  const A = along / 2, C = across / 2;
  const base = [corner(-A, -C, 0), corner(A, -C, 0), corner(A, C, 0), corner(-A, C, 0)];
  if (ground) for (const p of base) p[1] = Math.min(y, ground(p[0], p[2]));
  const top = [corner(-A, -C, h), corner(A, -C, h), corner(A, C, h), corner(-A, C, h)];
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    lines.push(...base[k], ...base[k2], ...top[k], ...top[k2], ...base[k], ...top[k]);
    tris.push(...base[k], ...base[k2], ...top[k2], ...base[k], ...top[k2], ...top[k]);
  }
  tris.push(...top[0], ...top[1], ...top[2], ...top[0], ...top[2], ...top[3]);
}

/** a conifer: trunk + a cone drawn as a ring with a few ridges */
function tree(tris: number[], lines: number[], x: number, y: number, z: number, rnd: () => number): void {
  const h = 6 + rnd() * 6, r = 2.5 + rnd() * 2.5, trunk = 2 + rnd() * 1.5;
  lines.push(x, y, z, x, y + trunk, z);
  const apex: V3 = [x, y + trunk + h, z];
  const ring: V3[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rnd();
    ring.push([x + Math.cos(a) * r, y + trunk, z + Math.sin(a) * r]);
  }
  for (let k = 0; k < 6; k++) {
    const p = ring[k], nxt = ring[(k + 1) % 6];
    lines.push(...p, ...nxt);
    if (k % 2 === 0) lines.push(...p, ...apex);
    tris.push(...p, ...nxt, ...apex);
  }
}
