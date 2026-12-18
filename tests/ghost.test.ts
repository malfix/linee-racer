import { describe, expect, it } from 'vitest';
import { Ghost, GhostRecorder } from '../src/ghost';

describe('ghost', () => {
  // a lap driven at constant 20 m/s along z, turning slowly
  const rec = new GhostRecorder();
  for (let t = 0; t <= 10; t += 0.01) rec.record(t, t * 20, { x: 0, y: 0, z: t * 20, h: t * 0.1, p: 0, r: 0 });
  const ghost = new Ghost(rec.frames, 10);

  it('records at ~20 Hz', () => {
    expect(rec.frames.length).toBeGreaterThan(190);
    expect(rec.frames.length).toBeLessThan(215);
  });

  it('interpolates the pose between frames', () => {
    const p = ghost.poseAt(5.025)!;
    expect(p.z).toBeCloseTo(100.5, 1);
    expect(p.h).toBeCloseTo(0.5025, 3);
    expect(ghost.poseAt(11)).toBeNull();
  });

  it('time at progress s → live delta', () => {
    expect(ghost.timeAtS(150)).toBeCloseTo(7.5, 2);
    // we reach s=150 at 7.8 s → +0.3 s behind the ghost
    expect(7.8 - ghost.timeAtS(150)!).toBeCloseTo(0.3, 2);
  });

  it('survives a save/load round trip', () => {
    const back = Ghost.parse(ghost.serialize())!;
    expect(back.lapTime).toBe(10);
    expect(back.frames.length).toBe(ghost.frames.length);
    expect(back.poseAt(3)!.z).toBeCloseTo(60, 1);
  });

  it('heading interpolation takes the short way across ±π', () => {
    const g = new Ghost([
      { t: 0, s: 0, x: 0, y: 0, z: 0, h: 3.1, p: 0, r: 0 },
      { t: 1, s: 1, x: 0, y: 0, z: 0, h: -3.1, p: 0, r: 0 },
    ], 1);
    expect(Math.abs(g.poseAt(0.5)!.h)).toBeGreaterThan(3.1);
  });
});
