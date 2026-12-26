import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Car } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { carById } from '../src/realCars/catalogue';
import { buildTrackModel } from '../src/render/trackModel';
import { bridgeSpans, DECK_DEPTH, onBridge, pierOffsets } from '../src/render/bridge';

const dataOf = (key: string) => TRACKS.find((t) => t.key === key)!.data;

describe('Suzuka bridge', () => {
  const track = new Track(dataOf('suzuka'));
  const S = track.samples, n = S.length;
  const ground = (x: number, z: number) => track.terrain.heightAt(x, z);
  const spans = bridgeSpans(track);

  it('the drawn ground is the ground of the physics, also around the crossing', () => {
    const model = buildTrackModel(track);
    let mesh: THREE.Mesh | null = null;
    model.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry.index && o.geometry.index.count > 100000) mesh = o;
    });
    const pos = (mesh as unknown as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute;
    const H = track.terrain.heights();
    // the grid points come first (after them, the vertices on the edge of the asphalt: the mesh is cut along it).
    // They are the field, but on the shoulder of the road, where the mesh comes up to the asphalt
    expect(pos.count).toBeGreaterThan(H.length);
    let worst = 0, same = 0;
    for (let k = 0; k < H.length; k++) {
      const d = Math.abs(pos.getY(k) - H[k]);
      if (d === 0) same++;
      worst = Math.max(worst, d);
    }
    expect(worst).toBeLessThan(0.5);
    expect(same / H.length).toBeGreaterThan(0.95);
    // the old mesh rose to the upper deck over the road below
    const lo = S[track.crossings[0].lower];
    let above = -Infinity;
    for (let k = 0; k < pos.count; k++) {
      if (Math.hypot(pos.getX(k) - lo.x, pos.getZ(k) - lo.z) < 12) above = Math.max(above, pos.getY(k) - lo.y);
    }
    expect(above).toBeLessThan(0.5);
    // and the bridge is part of the model
    expect(model.getObjectByName('bridges')).toBeDefined();
  }, 30_000);

  it('the upper road is one span over the cutting, longer than the road below is wide', () => {
    expect(spans.length).toBe(1);
    const sp = spans[0], c = track.crossings[0];
    expect(onBridge(spans, c.upper, n)).toBe(true);
    expect(onBridge(spans, c.lower, n)).toBe(false);
    const length = (sp.count - 1) * (track.length / n);
    expect(length).toBeGreaterThan(2 * track.pavedOffset(c.lower) + 10);
    expect(length).toBeLessThan(160);
    // at both ends the deck is in the bank: no gap to look through under the asphalt
    for (const k of [sp.first, (sp.first + sp.count - 1) % n]) {
      const s = S[k], w = track.pavedOffset(k);
      const top = Math.max(ground(s.x + s.nx * w, s.z + s.nz * w), ground(s.x, s.z), ground(s.x - s.nx * w, s.z - s.nz * w));
      expect(s.y - top).toBeLessThan(DECK_DEPTH + 0.3);
    }
    // a car passes under the deck with room to spare
    expect(S[c.upper].y - DECK_DEPTH - S[c.lower].y).toBeGreaterThan(4.5);
  });

  it('piers stand beside the road below, never on it', () => {
    const sp = spans[0], c = track.crossings[0];
    const piers = pierOffsets(track, sp, ground);
    expect(piers.length).toBeGreaterThan(0);
    for (const k of piers) {
      const i = (sp.first + k) % n, s = S[i];
      for (const side of [1, -1]) {
        const lat = (track.pavedOffset(i) - 1.2) * side;
        const x = s.x + s.nx * lat, z = s.z + s.nz * lat;
        let nearest = Infinity;
        for (let m = c.lower - 60; m <= c.lower + 60; m++) {
          const j = ((m % n) + n) % n;
          nearest = Math.min(nearest, Math.hypot(S[j].x - x, S[j].z - z) - track.pavedOffset(j));
        }
        expect(nearest).toBeGreaterThan(3);
      }
    }
  });

  it('no other circuit has a bridge', () => {
    for (const e of TRACKS) {
      if (e.key === 'suzuka' || e.data.walls) continue;
      expect(bridgeSpans(new Track(e.data)).length, e.key).toBe(0);
    }
  });

  it('a car put on the bridge stands on the bridge, one put under it on the road below', () => {
    const c = track.crossings[0];
    for (const i of [c.upper, c.lower]) {
      const car = new Car(carById('mini-cooper-s').params);
      const sim = new Sim(car, track);
      sim.seedGround(i);
      car.reset(S[i].x, S[i].z, track.headingAt(i));
      for (const w of car.wheels) expect(Math.abs(w.ground - S[i].y)).toBeLessThan(0.4);
      // and it stays there
      for (let k = 0; k < 500; k++) sim.step(1 / 500, { throttle: 0, brake: 1, steer: 0, handbrake: 0 });
      for (const w of car.wheels) expect(Math.abs(w.ground - S[i].y)).toBeLessThan(0.4);
    }
  });
});
