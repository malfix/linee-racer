import * as THREE from 'three';
import type { Track } from '../track/track';
import { segments, vectorSolid } from './vector';

/**
 * A few landmarks, nothing more: the sea (harbour + open sea), some yachts,
 * the casino, the swimming pool. Positions come from OpenStreetMap
 * (casino, pool) or from the track itself (sea side = left of the track
 * from the tunnel to La Rascasse, in race direction).
 */
const SEA_FROM = 1380; // Portier / tunnel entrance
const SEA_TO = 2915; // La Rascasse

/** Monaco sea: left of the track (race direction) from the tunnel to La Rascasse, off the quay. */
export function isMonacoSea(track: Track, q: { index: number; lateral: number }, margin = 22): boolean {
  const s = track.samples[q.index].s;
  return q.lateral > track.halfWidth(q.index) + margin && s >= SEA_FROM && s <= SEA_TO;
}

export function buildMonacoScenery(
  track: Track,
  b: { minX: number; maxX: number; minZ: number; maxZ: number },
): THREE.Group {
  const g = new THREE.Group();
  // deterministic jitter
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---- sea: short wave dashes ----
  const waves: number[] = [];
  const grid = 24;
  for (let x = b.minX - 350; x <= b.maxX + 350; x += grid) {
    for (let z = b.minZ - 350; z <= b.maxZ + 350; z += grid) {
      const px = x + (rnd() - 0.5) * grid * 0.8;
      const pz = z + (rnd() - 0.5) * grid * 0.8;
      const q = track.closestFar(px, pz, track.lastFarDistance + 30);
      if (!isMonacoSea(track, q)) continue;
      // a small "~": three segments, roughly parallel to the shore
      const smp = track.samples[q.index];
      const len = 4 + rnd() * 4;
      const ux = smp.tx * len / 3, uz = smp.tz * len / 3;
      const ox = smp.nx * 0.5, oz = smp.nz * 0.5;
      const p0: [number, number, number] = [px - 1.5 * ux, 0.3, pz - 1.5 * uz];
      const p1: [number, number, number] = [px - 0.5 * ux + ox, 0.3, pz - 0.5 * uz + oz];
      const p2: [number, number, number] = [px + 0.5 * ux - ox, 0.3, pz + 0.5 * uz - oz];
      const p3: [number, number, number] = [px + 1.5 * ux, 0.3, pz + 1.5 * uz];
      waves.push(...p0, ...p1, ...p1, ...p2, ...p2, ...p3);
    }
  }
  g.add(segments(waves));

  // ---- yachts moored in the harbour (left of the pool / Tabac sections) ----
  for (const [s, lat, len] of [[2230, 32, 30], [2290, 38, 22], [2400, 34, 40], [2470, 40, 26], [2560, 36, 34]] as const) {
    const i = track.indexAtS(s);
    const smp = track.samples[i];
    const yacht = buildYacht(len);
    yacht.position.set(smp.x + smp.nx * lat, 0.3, smp.z + smp.nz * lat);
    yacht.rotation.y = Math.atan2(smp.tx, smp.tz);
    g.add(yacht);
  }

  const lm = track.data.landmarks ?? {};

  // ---- casino ----
  if (lm.casino) {
    const { x, z, y, heading } = placeAway(track, lm.casino.x, lm.casino.z, 45);
    const casino = buildCasino();
    casino.position.set(x, y, z);
    casino.rotation.y = heading;
    g.add(casino);
  }

  // ---- swimming pool (Stade nautique) ----
  if (lm.pool) {
    const { x, z, y, heading } = placeAway(track, lm.pool.x, lm.pool.z, track.width / 2 + 16);
    const pool = buildPool();
    pool.position.set(x, y, z);
    pool.rotation.y = heading;
    g.add(pool);
  }

  return g;
}

/**
 * Keep a landmark at least `minDist` from the road and orient it parallel to
 * the nearest stretch of track. Returns ground height there.
 */
function placeAway(track: Track, x: number, z: number, minDist: number) {
  const q = track.closest(x, z);
  const smp = track.samples[q.index];
  let lat = q.lateral;
  if (Math.abs(lat) < minDist) lat = Math.sign(lat || 1) * minDist;
  const along = (x - smp.x) * smp.tx + (z - smp.z) * smp.tz;
  return {
    x: smp.x + smp.tx * along + smp.nx * lat,
    z: smp.z + smp.tz * along + smp.nz * lat,
    y: smp.y,
    // local -x faces the road whichever side the landmark is on
    heading: Math.atan2(smp.tx, smp.tz) + (lat < 0 ? Math.PI : 0),
  };
}

function box(w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(x, y + h / 2, z);
  return geo;
}

function buildYacht(len: number): THREE.Group {
  const g = new THREE.Group();
  const w = len * 0.22;
  // hull: side profile extruded across the beam (bow at +z)
  const prof = [
    [-len / 2, 0], [len * 0.32, 0], [len / 2, len * 0.11], [-len / 2, len * 0.1],
  ].map(([u, v]) => new THREE.Vector2(u, v));
  const hull = new THREE.ExtrudeGeometry(new THREE.Shape(prof), { depth: w, bevelEnabled: false });
  hull.rotateY(-Math.PI / 2);
  hull.translate(w / 2, 0, 0);
  g.add(vectorSolid(hull, 20));
  // superstructure
  g.add(vectorSolid(box(w * 0.7, len * 0.07, len * 0.4, 0, len * 0.1, -len * 0.05), 20));
  g.add(vectorSolid(box(w * 0.5, len * 0.05, len * 0.2, 0, len * 0.17, -len * 0.1), 20));
  // mast
  g.add(segments([0, len * 0.22, -len * 0.05, 0, len * 0.5, -len * 0.05]));
  return g;
}

function buildCasino(): THREE.Group {
  const g = new THREE.Group();
  // facade faces the track (-x side in local frame, track runs along z)
  g.add(vectorSolid(box(24, 16, 54), 20));
  for (const z of [-22, 22]) {
    g.add(vectorSolid(box(7, 26, 7, -10, 0, z), 20));
    const roof = new THREE.ConeGeometry(4.5, 7, 4);
    roof.rotateY(Math.PI / 4);
    roof.translate(-10, 29.5, z);
    g.add(vectorSolid(roof, 20));
  }
  // central dome
  const dome = new THREE.SphereGeometry(8, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.translate(0, 16, 0);
  g.add(vectorSolid(dome, 30));
  // arched entrance hint
  g.add(segments([-12.05, 0, -5, -12.05, 7, -5, -12.05, 7, -5, -12.05, 9, 0, -12.05, 9, 0, -12.05, 7, 5, -12.05, 7, 5, -12.05, 0, 5]));
  return g;
}

function buildPool(): THREE.Group {
  const L = 50, W = 21;
  const lines: number[] = [];
  const y = 0.05;
  // outline (pool runs along z)
  const c: [number, number][] = [[-W / 2, -L / 2], [W / 2, -L / 2], [W / 2, L / 2], [-W / 2, L / 2]];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4];
    lines.push(ax, y, az, bx, y, bz);
  }
  // lanes
  for (let k = 1; k < 8; k++) {
    const x = -W / 2 + (W * k) / 8;
    lines.push(x, y, -L / 2 + 2, x, y, L / 2 - 2);
  }
  // diving tower at one end
  const tz = L / 2 + 4;
  lines.push(-3, 0, tz, -3, 10, tz, 3, 0, tz, 3, 10, tz, -3, 10, tz, 3, 10, tz, -3, 10, tz, -3, 10, tz - 4, 3, 10, tz, 3, 10, tz - 4, -3, 10, tz - 4, 3, 10, tz - 4);
  const g = new THREE.Group();
  g.add(segments(lines));
  // stepped grandstand on the far side (local +x; -x faces the road) — visible over the barriers
  const steps = [[0, 0], [0, 2], [2.5, 2], [2.5, 4], [5, 4], [5, 6], [7.5, 6], [7.5, 0]].map(
    ([u, v]) => new THREE.Vector2(u, v),
  );
  const stand = new THREE.ExtrudeGeometry(new THREE.Shape(steps), { depth: L * 0.8, bevelEnabled: false });
  // shape (u → +x, v → y), extrusion along z; centre it along the pool
  stand.translate(W / 2 + 2, 0, -L * 0.4);
  g.add(vectorSolid(stand, 20));
  return g;
}
