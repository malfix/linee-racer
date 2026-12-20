import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { BOARD_DISTANCES, BOARD_MIN_ANGLE, brakeBoards, findCorners } from '../src/track/corners';
import { buildBrakeBoards } from '../src/render/brakeBoards';

const trackOf = (key: string) => new Track(TRACKS.find((t) => t.key === key)!.data);

describe('corners and brake boards', () => {
  it('Monza: the first chicane gets 200 and 100 m boards on the outside (left)', () => {
    const track = trackOf('monza');
    const chicane = findCorners(track).find((c) => c.startS > 400 && c.startS < 800 && c.angle >= BOARD_MIN_ANGLE)!;
    expect(chicane).toBeDefined();
    expect(chicane.dir).toBe(-1); // Rettifilo: a right-hander first
    const boards = brakeBoards(track).filter((b) => Math.abs(b.s - (chicane.startS - b.distance)) < 1);
    expect(boards.map((b) => b.distance).sort()).toEqual([100, 200]);
    for (const b of boards) expect(b.side).toBe(1);
  });

  it('every board stands 100 or 200 m before a corner of at least the minimum angle, never in a tunnel', () => {
    for (const entry of TRACKS) {
      const track = new Track(entry.data);
      const big = findCorners(track).filter((c) => c.angle >= BOARD_MIN_ANGLE);
      const boards = brakeBoards(track);
      for (const b of boards) {
        expect(BOARD_DISTANCES).toContain(b.distance);
        expect(track.inTunnel(b.s)).toBe(false);
        const target = (b.s + b.distance) % track.length;
        const gap = (c: { startS: number }) => Math.abs(c.startS - target);
        expect(big.some((c) => gap(c) < 1 || gap(c) > track.length - 1)).toBe(true);
      }
      if (entry.key !== 'anello') expect(boards.length, entry.key).toBeGreaterThan(3);
    }
  });

  it('boards build into the scene (a fill and the strokes)', () => {
    expect(buildBrakeBoards(trackOf('monza')).children.length).toBe(2);
  });
});
