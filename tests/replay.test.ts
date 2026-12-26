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

  it('the last lap is kept as a clip of its own, after it has left the rolling buffer', () => {
    const b = new ReplayBuffer(120);
    for (let t = 0; t <= 100; t += 1 / 60) b.push(frame(t));
    const clip = b.slice(20, 95)!;
    expect(clip.start).toBeCloseTo(20, 1);
    expect(clip.end).toBeCloseTo(95, 1);
    // 140 s later the buffer has rolled past the lap: the range is gone, the clip is not
    for (let t = 100; t <= 240; t += 1 / 60) b.push(frame(t));
    expect(b.start).toBeGreaterThan(95);
    expect(b.slice(20, 95)).toBeNull();
    expect(clip.at(50)!.x).toBeCloseTo(500, 0);
    expect(clip.at(20.01)!.x).toBeCloseTo(200.1, 0);
    expect(clip.at(500)!.x).toBeCloseTo(950, 0); // clamped to the clip's end
    expect(clip.length).toBeGreaterThan(75 * 29);
  });

  it('a lap longer than the buffer is kept whole while it is being driven', () => {
    const b = new ReplayBuffer(120);
    for (let t = 0; t <= 30; t += 1 / 60) b.push(frame(t));
    b.keepFrom = 30; // the line is crossed at 30 s
    for (let t = 30; t <= 190; t += 1 / 60) b.push(frame(t)); // a 160 s lap
    expect(b.start).toBeLessThanOrEqual(30.05);
    expect(b.slice(30, 190)).not.toBeNull();
    b.keepFrom = 190; // next lap: the old one may roll out again
    for (let t = 190; t <= 200; t += 1 / 60) b.push(frame(t));
    expect(b.start).toBeGreaterThan(79);
  });

  it('a span the buffer no longer (or does not yet) hold whole gives no clip', () => {
    const b = new ReplayBuffer(10);
    for (let t = 0; t <= 30; t += 1 / 60) b.push(frame(t));
    expect(b.slice(5, 28)).toBeNull(); // its start rolled out
    expect(b.slice(25, 40)).toBeNull(); // its end is in the future
    expect(b.slice(26, 26)).toBeNull();
    expect(new ReplayBuffer(10).slice(0, 5)).toBeNull();
  });

  it('the other cars of a race are recorded and interpolated with the player', () => {
    const b = new ReplayBuffer(10);
    b.push({ ...frame(0), others: [0, 0, 0, 3.1, 0, 0, 10, 1, 5, 0, 0.1, 0] });
    b.push({ ...frame(1), others: [20, 0, 0, -3.1, 0, 0, 30, 1, 5, 1, 0.3, 0] });
    const f = b.at(0.5)!;
    expect(f.others![0]).toBeCloseTo(10, 6);
    expect(Math.abs(f.others![3])).toBeGreaterThan(3.1); // the heading turns the short way across ±π
    expect(f.others![6]).toBeCloseTo(20, 6);
    expect(f.others![9]).toBeCloseTo(0.5, 6);
    expect(f.others![10]).toBeCloseTo(0.2, 6);
    expect(b.at(0.5)!.x).toBeCloseTo(5, 6);
    // frames without the others (free practice) have none
    const solo = new ReplayBuffer(10);
    solo.push(frame(0)); solo.push(frame(1));
    expect(solo.at(0.5)!.others).toBeUndefined();
  });

  it('their wheels and the road under every wheel are interpolated too; a frame without them has none', () => {
    const buf = new ReplayBuffer(10);
    buf.push({ ...frame(0), othersWheels: [0, 10], ground: [0, 1, 2, 3] });
    buf.push({ ...frame(1), othersWheels: [0.2, 30], ground: [1, 2, 3, 4] });
    buf.push(frame(2));
    const f = buf.at(0.5)!;
    expect(f.othersWheels).toEqual([0.1, 20]);
    expect(f.ground).toEqual([0.5, 1.5, 2.5, 3.5]);
    expect(buf.at(1.5)!.othersWheels).toBeUndefined();
    expect(buf.at(1.5)!.ground).toBeUndefined();
  });

  it('due() says when a frame would be stored, so the caller can skip building it', () => {
    const b = new ReplayBuffer(10);
    expect(b.due(0)).toBe(true);
    b.push(frame(0));
    expect(b.due(0.01)).toBe(false);
    expect(b.due(1 / 30)).toBe(true);
  });

  it('zoom keeps the car size: far → narrow FOV', () => {
    expect(tvFov(200)).toBeLessThan(tvFov(20));
  });
});
