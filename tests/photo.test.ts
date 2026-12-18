import { describe, expect, it } from 'vitest';
import { applyH, detectLoop, homography, loopToPoints, perimeter, warp, type Gray } from '../src/photo/pipeline';
import { Track } from '../src/track/track';
import { selfIntersects } from '../src/editor/editor';

/** a "photo" of a sheet: light paper, shadow gradient, noise, a hand-drawn loop with a small gap */
function fakePhoto(w: number, h: number, gapDeg = 4): Gray {
  const data = new Float32Array(w * h);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = 215 - 70 * (x / w) + (rnd() - 0.5) * 18; // shadow on the right
  const cx = w / 2, cy = h / 2;
  for (let t = 0; t < 360; t += 0.2) {
    if (t > 100 && t < 100 + gapDeg) continue; // the pen skipped
    const a = (t * Math.PI) / 180;
    const r = 1 + 0.22 * Math.sin(3 * a) + 0.08 * Math.cos(5 * a);
    const px = cx + Math.cos(a) * w * 0.33 * r, py = cy + Math.sin(a) * h * 0.3 * r;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dy * dy > 5) continue;
      const i = Math.round(py + dy) * w + Math.round(px + dx);
      if (i >= 0 && i < w * h) data[i] = 40 + rnd() * 25;
    }
  }
  return { w, h, data };
}

describe('photo import pipeline', () => {
  it('finds the hand-drawn loop despite shadow, noise and a gap in the line', () => {
    const g = fakePhoto(420, 300);
    const det = detectLoop(g);
    console.log(`detected: ok=${det.ok} points=${det.loop.length} closing radius=${det.closeRadius} perimeter=${perimeter(det.loop).toFixed(0)} px`);
    expect(det.ok).toBe(true);
    // the inner boundary of the drawn line ~ the curve's perimeter (~ 2π·0.31·min(w,h) scaled)
    expect(perimeter(det.loop)).toBeGreaterThan(400);
  });

  it('becomes a track of the wanted length that does not cross itself', () => {
    const det = detectLoop(fakePhoto(420, 300));
    const points = loopToPoints(det.loop, 3);
    const track = new Track({ name: 'foto', width: 11, points });
    console.log(`track from photo: ${points.length} control points, ${track.length.toFixed(0)} m`);
    expect(track.length).toBeGreaterThan(2700);
    expect(track.length).toBeLessThan(3300);
    expect(selfIntersects(track)).toBe(false);
  });

  it('perspective: a skewed photo is straightened by the 4 corners', () => {
    // flat sheet 400×280 → photographed in perspective
    const sheet = fakePhoto(400, 280);
    const corners: [number, number][] = [[60, 40], [470, 20], [500, 330], [30, 300]]; // TL TR BR BL in the photo
    const Hsheet2photo = homography([[0, 0], [400, 0], [400, 280], [0, 280]], corners);
    // render the photo
    const photo = warp(sheet, homography(corners, [[0, 0], [400, 0], [400, 280], [0, 280]]), 540, 360);
    // straighten it back with the same corners
    const back = warp(photo, Hsheet2photo, 400, 280);
    const det = detectLoop(back);
    const [px, py] = applyH(Hsheet2photo, 0, 0);
    console.log(`perspective round trip: corner (0,0) → (${px.toFixed(1)}, ${py.toFixed(1)}), loop found: ${det.ok}`);
    expect(px).toBeCloseTo(60, 3);
    expect(det.ok).toBe(true);
  });

  it('a page with no closed loop is reported, not invented', () => {
    const g = fakePhoto(300, 220, 360); // the whole line skipped → empty page
    expect(detectLoop(g).ok).toBe(false);
  });
});
