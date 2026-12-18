import { describe, expect, it } from 'vitest';
import { selfIntersects } from '../src/editor/editor';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { TRACK_MONACO } from '../src/track/monaco';

describe('editor checks', () => {
  it('a figure-eight crosses itself', () => {
    const eight = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      eight.push({ x: Math.sin(a) * 300, z: Math.sin(2 * a) * 120 });
    }
    expect(selfIntersects(new Track({ name: '8', width: 10, points: eight }))).toBe(true);
  });

  it('real tracks do not', () => {
    expect(selfIntersects(new Track(TRACK_ANELLO))).toBe(false);
    expect(selfIntersects(new Track(TRACK_MONACO))).toBe(false);
  });

  it('per-point elevation and width from the editor reach the track', () => {
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push({ x: Math.sin(a) * 200, z: Math.cos(a) * 120, y: i === 2 ? 15 : 0, w: i === 6 ? 7 : undefined });
    }
    const t = new Track({ name: 'hill', width: 12, points: pts });
    expect(Math.max(...t.samples.map((s) => s.y))).toBeGreaterThan(12);
    expect(Math.min(...t.samples.map((s) => s.hw * 2))).toBeLessThan(8);
  });
});
