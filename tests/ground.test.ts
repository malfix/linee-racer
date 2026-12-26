import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { TerrainField } from '../src/track/terrainField';
import { TRACKS } from '../src/tracks';
import { carById } from '../src/realCars/catalogue';
import { buildTrackModel } from '../src/render/trackModel';
import * as THREE from 'three';

const dataOf = (key: string) => TRACKS.find((t) => t.key === key)!.data;
const OPEN = TRACKS.filter((t) => !t.data.walls);

/**
 * A car leaves the road at sA and rolls straight across the grass towards the
 * part of the lap at sB (another branch close by, at another height).
 * Returns the biggest change of the ground under a wheel between two steps.
 */
function crossOver(key: string, sA: number, sB: number, speed: number): number {
  const track = new Track(dataOf(key));
  const a = track.samples[track.indexAtS(sA)], b = track.samples[track.indexAtS(sB)];
  const car = new Car(carById('ferrari-f40').params);
  const sim = new Sim(car, track);
  car.reset(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
  car.setSpeed(speed);
  car.gear = 3;
  let step = 0;
  let last = car.wheels[0].ground;
  for (let i = 0; i < 20_000; i++) {
    sim.step(1 / 1000, { throttle: 0, brake: 0, steer: 0, handbrake: 0 });
    const g = car.wheels[0].ground;
    step = Math.max(step, Math.abs(g - last));
    last = g;
  }
  return step;
}

describe('ground off the road', () => {
  // the old ground kept the first road's height until 40 m away, then took the
  // other road's within 1 ms: a 2 m wall at 90 km/h, the car thrown hundreds of metres up
  const cases: [string, number, number, number][] = [
    ['interlagos', 2692, 3686, 25],
    ['interlagos', 3686, 2692, 25],
    ['barcellona', 834, 2066, 30],
    ['spielberg', 1200, 1352, 30],
    ['zandvoort', 1194, 2732, 25],
    ['suzuka', 2170, 4610, 25],
  ];
  for (const [key, sA, sB, v] of cases) {
    it(`${key}: crossing the grass from s ${sA} towards s ${sB} meets no step in the ground`, () => {
      // 1 ms apart is 3 cm of travel: a slope, however steep, not a wall
      expect(crossOver(key, sA, sB, v)).toBeLessThan(0.05);
    }, 60_000);
  }

  it('on the road and its paved band the ground is the road, whatever is next to it', () => {
    for (const e of OPEN) {
      const track = new Track(e.data);
      const S = track.samples;
      for (let i = 0; i < S.length; i += 7) {
        const s = S[i];
        for (const f of [-1, -0.5, 0, 0.5, 1]) {
          const lat = f * (track.pavedOffset(i) - 0.05);
          expect(Math.abs(track.heightAt(s.x + s.nx * lat, s.z + s.nz * lat, [i]) - s.y)).toBeLessThan(0.02);
        }
      }
    }
  });

  it('far from the road the car drives on the drawn landscape', () => {
    for (const e of OPEN) {
      const track = new Track(e.data);
      const S = track.samples;
      const hint = [-1];
      let checked = 0;
      for (let i = 0; i < S.length; i += 25) {
        const s = S[i];
        for (const side of [1, -1]) {
          // just past the shoulder: 6 m from the paved edge
          const d = track.pavedOffset(i) + TerrainField.SHOULDER + 2;
          const x = s.x + s.nx * side * d, z = s.z + s.nz * side * d;
          // (not where the shoulder of some part of the lap reaches, e.g. inside a tight bend)
          if (S.some((o, k) => Math.hypot(o.x - x, o.z - z) < track.pavedOffset(k) + TerrainField.SHOULDER + 0.5)) continue;
          expect(track.heightAt(x, z, hint)).toBeCloseTo(track.terrain.heightAt(x, z), 6);
          checked++;
        }
      }
      expect(checked, e.key).toBeGreaterThan(20);
    }
  });

  it('away from the road the answer does not depend on where the car came from', () => {
    const track = new Track(dataOf('interlagos'));
    const S = track.samples;
    for (let i = 0; i < S.length; i += 40) {
      const s = S[i];
      const x = s.x + s.nx * 70, z = s.z + s.nz * 70;
      const fresh = track.heightAt(x, z, [-1]);
      // a hint left on the far side of the lap
      const stale = track.heightAt(x, z, [(i + (S.length >> 1)) % S.length]);
      expect(stale).toBeCloseTo(fresh, 3);
    }
  });

  it('a wheel reads the surface of the road it has reached, not of the one it left', () => {
    // Interlagos: two parts of the lap 41 m apart (s 2692 and s 3686)
    const track = new Track(dataOf('interlagos'));
    const a = track.samples[track.indexAtS(2692)], b = track.samples[track.indexAtS(3686)];
    const hint = [track.indexAtS(2692)];
    // drive the hint across the grass, as a car would
    let grass = 0;
    for (let k = 0; k <= 400; k++) {
      const u = k / 400;
      const t = track.terrainAt(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u, hint);
      if (t.mu < 1 && t.kerb === 0) grass++;
    }
    expect(grass).toBeGreaterThan(100);
    const end = track.terrainAt(b.x, b.z, hint);
    expect(end.mu).toBe(1);
    expect(end.y).toBeCloseTo(b.y, 2);
  });

});

describe('a car far from the track', () => {
  it('gets the landscape without searching the lap, however far it went', () => {
    const track = new Track(dataOf('spa'));
    const s = track.samples[100];
    for (const far of [150, 900, 50_000, 5e6]) {
      const x = s.x + s.nx * far, z = s.z + s.nz * far;
      const hint = [100];
      const t0 = performance.now();
      let y = 0;
      for (let k = 0; k < 4000; k++) y = track.heightAt(x + (k % 40) * 0.1, z, hint);
      // one simulated second of four wheels; walking the cells of the spatial
      // index out to the track took minutes from a few kilometres away
      expect(performance.now() - t0, `${far} m away`).toBeLessThan(1500);
      expect(y).toBeCloseTo(track.terrain.heightAt(x + 3.9, z), 6);
      expect(track.terrainAt(x, z, hint).mu).toBeLessThan(1); // grass
      expect(track.closest(x, z, hint[0]).index).toBeGreaterThanOrEqual(0);
    }
    expect(Number.isNaN(track.heightAt(NaN, 0, [5]))).toBe(true); // a broken position does not hang either
  });
});

describe('the landscape the car drives on is the one drawn', () => {
  it('the terrain mesh has the height of the ground the cars drive on at every grid point', () => {
    // Spielberg: hilly, with parts of the lap close to each other
    const track = new Track(dataOf('spielberg'));
    const model = buildTrackModel(track);
    let mesh: THREE.Mesh | null = null;
    model.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry.index && o.geometry.index.count > 100000) mesh = o;
    });
    expect(mesh).not.toBeNull();
    const pos = (mesh as unknown as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
    const field = track.terrain;
    // the grid points come first (after them, the vertices on the edge of the asphalt: the mesh is cut along it)
    const grid = field.nx * field.nz;
    expect(pos.count).toBeGreaterThan(grid);
    expect(pos.getX(0)).toBeCloseTo(field.x0, 3);
    expect(pos.getZ(0)).toBeCloseTo(field.z0, 3);
    const H = field.heights();
    // the field everywhere, but on the shoulder: there the road blends into it
    // over 4 m (Track.heightAt), and the mesh comes up to the asphalt in the same way
    let worst = 0, shoulder = 0;
    for (let k = 0; k < grid; k++) {
      if (Math.abs(pos.getY(k) - H[k]) < 1e-6) continue;
      const x = pos.getX(k), z = pos.getZ(k);
      const q = track.closestFar(x, z);
      const beyond = Math.abs(q.lateral) - track.pavedOffset(q.index);
      expect(beyond).toBeLessThan(TerrainField.SHOULDER);
      if (beyond <= 0) continue; // under the asphalt: no triangle uses it
      shoulder++;
      worst = Math.max(worst, Math.abs(pos.getY(k) - track.heightAt(x, z, [-1])));
    }
    expect(shoulder).toBeGreaterThan(100);
    expect(worst).toBeLessThan(0.03);
    // and between grid points: the field follows the mesh triangles (diagonal from (i+1, j) to (i, j+1))
    const i = 60, j = 60, nx = field.nx;
    const x = field.x0 + (i + 0.5) * TerrainField.CELL, z = field.z0 + (j + 0.5) * TerrainField.CELL;
    expect(field.heightAt(x, z)).toBeCloseTo((H[j * nx + i + 1] + H[(j + 1) * nx + i]) / 2, 5);
  }, 30_000);
});

describe('Suzuka crossover', () => {
  const track = new Track(dataOf('suzuka'));
  const S = track.samples;

  it('is found, with the road below and the road above', () => {
    expect(track.crossings.length).toBe(1);
    const c = track.crossings[0];
    expect(S[c.upper].y - S[c.lower].y).toBeGreaterThan(5);
    for (const e of TRACKS) {
      if (e.key !== 'suzuka') expect(new Track(e.data).crossings.length, e.key).toBe(0);
    }
  });

  it('the landscape does not bury the road under the bridge', () => {
    const c = track.crossings[0];
    let worst = -Infinity;
    for (let k = c.lower - 40; k <= c.lower + 40; k++) {
      const s = S[(k + S.length) % S.length];
      const band = track.pavedOffset(k);
      for (let lat = -band; lat <= band; lat += 1) {
        worst = Math.max(worst, track.terrain.heightAt(s.x + s.nx * lat, s.z + s.nz * lat) - s.y);
      }
    }
    // the old ground rose to the upper deck here, 7 m above the lower road
    expect(worst).toBeLessThan(0);
  });

  it('each road keeps its own level through the crossing', () => {
    const c = track.crossings[0];
    for (const [start, label] of [[c.lower, 'lower'], [c.upper, 'upper']] as const) {
      const hint = [(start - 30 + S.length) % S.length];
      for (let k = start - 30; k <= start + 30; k++) {
        const s = S[(k + S.length) % S.length];
        for (const lat of [-3, 0, 3]) {
          const y = track.heightAt(s.x + s.nx * lat, s.z + s.nz * lat, hint);
          expect(Math.abs(y - s.y), `${label} road at sample ${k}`).toBeLessThan(0.05);
        }
      }
    }
  });

  it('the verge of the lower road under the bridge is not the deck above', () => {
    const c = track.crossings[0];
    const s = S[c.lower];
    const hint = [c.lower];
    const lat = track.pavedOffset(c.lower) + 2;
    for (const side of [1, -1]) {
      const y = track.heightAt(s.x + s.nx * side * lat, s.z + s.nz * side * lat, hint);
      expect(y).toBeLessThan(s.y + 1);
    }
  });
});
