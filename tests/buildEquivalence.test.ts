import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Track, type TrackData } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { buildTrackModel, buildTrackModelSteps } from '../src/render/trackModel';
import { PEN, SHOWN } from '../src/race/entranceView';
import { runPaced } from '../src/util/steps';
import { sceneFingerprint } from './helpers/sceneHash';

/**
 * The scene of a track is built in one go by the tests and the tools, and a
 * few milliseconds at a time when a race starts (src/race.ts). Both must
 * give the same scene: every object in the same order, every vertex equal.
 */

const custom: TrackData = {
  name: 'Prova', width: 11, walls: false, scenery: 'anello',
  points: Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const r = 420 + 130 * Math.sin(a * 3) + 60 * Math.cos(a * 5);
    return { x: Math.round(Math.cos(a) * r), z: Math.round(Math.sin(a) * r * 0.8), y: Math.round(12 * Math.sin(a * 2) + 6) };
  }),
};
const data = (key: string): TrackData => TRACKS.find((t) => t.key === key)!.data;
/** sea and hills, a park with banking, hills and a wet night, floodlights, a road over itself, a track from the editor */
const CASES: [string, TrackData, 'verde' | 'nero' | 'curve', { wet?: boolean; night?: boolean }][] = [
  ['monaco', data('monaco'), 'verde', {}],
  ['monza', data('monza'), 'verde', {}],
  ['spa', data('spa'), 'nero', { wet: true, night: true }],
  ['singapore', data('singapore'), 'verde', { night: true }],
  ['suzuka', data('suzuka'), 'curve', {}],
  ['custom', custom, 'verde', {}],
];

/** the landscape the cars drive on, which the build of the scene fills in */
const landscape = (track: Track): number => Array.from(track.terrain.heights()).reduce((a, v, i) => (a + v * ((i % 97) + 1)) % 1e9, 0);

describe('a scene built a piece at a time is the scene built in one go', () => {
  for (const [key, trackData, style, conditions] of CASES) {
    it(`${key}: same objects, same geometry, same landscape`, async () => {
      const whole = new Track(trackData);
      const reference = sceneFingerprint(buildTrackModel(whole, style, conditions));

      // paced as badly as can be: a pause at every step, and between two steps
      // the page does what a page does: it asks the track where things are
      const track = new Track(trackData);
      const parts: string[] = [];
      const into = new THREE.Group();
      let pauses = 0;
      const s0 = track.samples[0];
      const model = await runPaced(buildTrackModelSteps(track, style, conditions, into), {
        budget: 0,
        now: () => 0,
        pause: () => {
          pauses++;
          track.closestFar(s0.x + ((pauses * 37) % 900) - 450, s0.z + ((pauses * 53) % 900) - 450, 20 + (pauses % 300));
          track.heightAt(s0.x + (pauses % 60) - 30, s0.z + (pauses % 45), [-1]);
          return Promise.resolve();
        },
        onStep: (name) => { parts.push(name); },
      });

      expect(model).toBe(into);
      expect(pauses).toBeGreaterThan(100);
      expect(sceneFingerprint(model)).toEqual(reference);
      expect(landscape(track)).toBe(landscape(whole));
      // the parts in the order the entrance of a race shows them
      expect(parts).toEqual(['road', 'landscape', 'ground', 'cut', 'terrain', 'scenery', 'trackside', 'horizon']);
    }, 60_000);
  }

  it('the group being built shows the road first, then the ground, then what stands on it', () => {
    const track = new Track(data('spa'));
    const g = new THREE.Group();
    const seen: Record<string, number> = {};
    const steps = buildTrackModelSteps(track, 'verde', {}, g);
    for (let r = steps.next(); !r.done; r = steps.next()) if (r.value) seen[r.value] = g.children.length;
    expect(seen.road).toBeGreaterThan(3);
    expect(seen.terrain).toBe(seen.road + 1);
    expect(seen.scenery).toBeGreaterThan(seen.terrain);
    expect(seen.trackside).toBeGreaterThan(seen.scenery);
    expect(seen.horizon).toBe(g.children.length);
  });

  it('the pen of the entrance moves forward at every part, and never ends before the build', () => {
    const order = ['stage', 'road', 'landscape', 'ground', 'cut', 'terrain', 'scenery', 'trackside', 'horizon', 'car', 'sound', 'session', 'rivals'];
    expect(Object.keys(PEN).sort()).toEqual([...order].sort());
    for (let k = 1; k < order.length; k++) expect(PEN[order[k]], order[k]).toBeGreaterThan(PEN[order[k - 1]]);
    expect(PEN.rivals).toBeLessThan(1);
    for (const part of SHOWN) expect(order).toContain(part);
  });
});
