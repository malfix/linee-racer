import { describe, expect, it } from 'vitest';
import { pickTvCamera, ReplayBuffer, tvCameras, tvFov, type ReplayFrame } from '../src/replay';
import { Track, TRACK_ANELLO } from '../src/track/track';

const frame = (t: number): ReplayFrame => ({
  t, x: t * 10, y: 0, z: 0, h: 0, p: 0, r: 0, steer: 0, wheel: t, rpm: 3000, throttle: 1, gear: 2, speed: 10, slip: 0.5,
});

describe('replay', () => {
  it('keeps the last N seconds at ~30 Hz and interpolates', () => {
    const b = new ReplayBuffer(10);
    for (let t = 0; t <= 30; t += 1 / 120) b.push(frame(t));
    expect(b.start).toBeGreaterThan(19.9);
    expect(b.end).toBeCloseTo(30, 1);
    expect(b.length).toBeGreaterThan(280);
    expect(b.length).toBeLessThan(320);
    expect(b.at(25.01)!.x).toBeCloseTo(250.1, 0);
  });

  it('TV cameras: spread round the lap, the one ahead is chosen', () => {
    const track = new Track(TRACK_ANELLO);
    const cams = tvCameras(track);
    expect(cams.length).toBeGreaterThan(10);
    // a camera 50 m ahead of the car is preferred over one 300 m ahead
    const c = pickTvCamera(cams, cams[3].s - 50, track.length);
    expect(c).toBe(3);
    // once the car is 30 m past camera 3, the next one takes over
    expect(pickTvCamera(cams, cams[3].s + 30, track.length)).toBe(4);
  });

  it('zoom keeps the car size: far → narrow FOV', () => {
    expect(tvFov(200)).toBeLessThan(tvFov(20));
  });
});
