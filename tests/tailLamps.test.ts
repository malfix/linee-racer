import { describe, expect, it } from 'vitest';
import { decodeLineModel, type P3 } from '../src/render/lineModel';

/**
 * A tail lens is only its outline, in red (src/render/carLights.ts). Another
 * line of the drawing along the same edge, as bright as the paint, covers it:
 * the lamp is then white or grey, and the car has no red lamps from behind.
 * Where a lens needs a frame, the frame stands clear of it.
 */
const RAW = import.meta.glob<string>('../src/data/carLines/*.json', { query: '?raw', import: 'default', eager: true });
const cars = Object.entries(RAW).map(([path, text]) => ({ id: path.slice(path.lastIndexOf('/') + 1, -5), text }));

/** a line nearer than this to the edge of a lens is on it: a pixel, for the car seen from the chase camera (m) */
const ON = 0.01;
/**
 * At most this share of the edges of the tail lenses may have another line on it: a line that crosses a lens, a side
 * in common with a panel. Most cars have none; the most, 37%, is the Alpine A110, whose slim lamp lies in a fold of the tail.
 */
const MOST = 0.4;

/** how far a point is from a segment */
const away = (p: P3, a: P3, b: P3): number => {
  const d = b.map((v, k) => v - a[k]), len2 = d.reduce((s, v) => s + v * v, 0);
  const t = len2 ? Math.max(0, Math.min(1, d.reduce((s, v, k) => s + v * (p[k] - a[k]), 0) / len2)) : 0;
  return Math.hypot(...p.map((v, k) => v - a[k] - t * d[k]));
};

/** share of the edges of these lenses with a line on them, every half centimetre */
export function covered(lenses: P3[][], lines: P3[][]): number {
  let on = 0, all = 0;
  for (const q of lenses) {
    const lo = [0, 1, 2].map((k) => Math.min(...q.map((p) => p[k])) - ON), hi = [0, 1, 2].map((k) => Math.max(...q.map((p) => p[k])) + ON);
    const near = lines.flatMap((l) => l.slice(1).map((b, i): [P3, P3] => [l[i], b])).filter(([a, b]) => [0, 1, 2].every((k) => Math.max(a[k], b[k]) >= lo[k] && Math.min(a[k], b[k]) <= hi[k]));
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length], n = Math.max(1, Math.round(Math.hypot(...a.map((v, k) => b[k] - v)) / 0.005));
      for (let s = 0; s < n; s++) {
        const p = a.map((v, k) => v + ((b[k] - v) * (s + 0.5)) / n) as P3;
        all++;
        if (near.some(([c, d]) => away(p, c, d) < ON)) on++;
      }
    });
  }
  return all ? on / all : 0;
}

describe('tail lamps', () => {
  it('the measure: a line along one side of a square lens is a quarter of it, one a little away is nothing', () => {
    const lens: P3[] = [[0, 0, 0], [0.4, 0, 0], [0.4, 0.4, 0], [0, 0.4, 0]];
    expect(covered([lens], [[[0, 0, 0.005], [0.4, 0, 0.005]]])).toBeCloseTo(0.25, 1);
    expect(covered([lens], [[[0, -0.02, 0], [0.4, -0.02, 0]]])).toBe(0);
    expect(covered([lens], [])).toBe(0);
  });
  it.each(cars)('$id: the edge of its tail lamps is red', ({ text }) => {
    const m = decodeLineModel(JSON.parse(text));
    const share = covered(m.lamps.tail, m.lines.map((l) => l.points));
    expect(share).toBeLessThanOrEqual(MOST);
  });
});
