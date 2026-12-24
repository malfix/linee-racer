import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { descent, onPage, outlinePath, TOP_FOV, topView } from '../src/race/entranceView';

const track = (key: string): Track => new Track(TRACKS.find((t) => t.key === key)!.data);
const PAGES: [number, number][] = [[1440, 900], [844, 390], [390, 844]];

describe('entrance of a race: the circuit from above', () => {
  it('the whole lap fits the page, clear of the caption, on a laptop and on a phone either way up', () => {
    for (const key of ['monaco', 'monza', 'spa', 'singapore']) {
      const t = track(key);
      for (const [w, h] of PAGES) {
        const view = topView(t.samples, w, h);
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const s of t.samples) {
          const [px, py] = onPage(view, s.x, view.ground, s.z);
          minX = Math.min(minX, px); maxX = Math.max(maxX, px);
          minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        }
        const where = `${key} ${w}x${h}`;
        expect(minX, where).toBeGreaterThan(w * 0.05);
        expect(maxX, where).toBeLessThan(w * 0.95);
        expect(minY, where).toBeGreaterThan(h * 0.05);
        // the caption is in the last fifth
        expect(maxY, where).toBeLessThan(h * 0.82);
        // and it is as large as it can be: it reaches the frame one way or the other
        expect(Math.max((maxX - minX) / w, (maxY - minY) / h), where).toBeGreaterThan(0.6);
      }
    }
  });

  it('the outline is drawn where the renderer draws the road: same camera, same pixels', () => {
    const t = track('spa'); // 100 m between its lowest and its highest point
    for (const [w, h] of PAGES) {
      const view = topView(t.samples, w, h);
      const camera = new THREE.PerspectiveCamera(TOP_FOV, w / h, 0.1, 20000);
      camera.position.set(view.x, view.y, view.z);
      // straight down, north up, east (game −x) to the right: as src/race/entrance.ts aims it
      camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      const p = new THREE.Vector3();
      for (let i = 0; i < t.samples.length; i += 97) {
        const s = t.samples[i];
        p.set(s.x, s.y, s.z).project(camera);
        const [px, py] = onPage(view, s.x, s.y, s.z);
        expect(px).toBeCloseTo((p.x + 1) * w / 2, 3);
        expect(py).toBeCloseTo((1 - p.y) * h / 2, 3);
      }
    }
  });

  it('north is up and east to the right, like the minimap', () => {
    const view = topView([{ x: -100, y: 0, z: -100 }, { x: 100, y: 0, z: 100 }], 1000, 800);
    const [westX] = onPage(view, 100, 0, 0), [eastX] = onPage(view, -100, 0, 0); // game x = −east
    const [, southY] = onPage(view, 0, 0, -100), [, northY] = onPage(view, 0, 0, 100);
    expect(eastX).toBeGreaterThan(westX);
    expect(northY).toBeLessThan(southY);
  });

  it('the outline is a closed path from the start line round', () => {
    const t = track('monza');
    const view = topView(t.samples, 1440, 900);
    const d = outlinePath(t.samples, view);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    const [x0, y0] = onPage(view, t.samples[0].x, t.samples[0].y, t.samples[0].z);
    expect(d.startsWith(`M${x0.toFixed(1)} ${y0.toFixed(1)}L`)).toBe(true);
    expect(d.split('L').length).toBe(Math.ceil(t.samples.length / 3));
    expect(d).not.toMatch(/NaN|Infinity/);
    expect(outlinePath([], view)).toBe('');
  });

  it('the camera comes down without ever going back, looks down first and settles gently', () => {
    expect(descent(0)).toEqual({ move: 0, turn: 0 });
    expect(descent(1)).toEqual({ move: 1, turn: 1 });
    let last = descent(0);
    for (let k = 1; k <= 100; k++) {
      const now = descent(k / 100);
      expect(now.move).toBeGreaterThanOrEqual(last.move);
      expect(now.turn).toBeGreaterThanOrEqual(last.turn);
      // the look turns after the camera has started down
      expect(now.turn).toBeLessThanOrEqual(now.move);
      last = now;
    }
    // most of the way is covered early: the last third of the time is for the last metres
    expect(descent(0.66).move).toBeGreaterThan(0.97);
    expect(descent(1 - 1e-3).move - descent(1 - 2e-3).move).toBeLessThan(1e-6);
    expect(descent(-1).move).toBe(0);
    expect(descent(2).move).toBe(1);
  });
});
