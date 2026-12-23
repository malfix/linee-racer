import { describe, expect, it } from 'vitest';
import { LapTimer, MAX_STEP, crossedLine, type CompletedLap } from '../src/race/lapTimer';

const L = 3000;

/** drive at v m/s from s0 for `seconds`, at `fps`; returns the laps completed and the last state */
function drive(timer: LapTimer, from: { s: number; t: number }, v: number, seconds: number, fps = 60) {
  const laps: CompletedLap[] = [];
  let lines = 0;
  const dt = 1 / fps;
  let { s, t } = from;
  for (let k = 0; k < Math.round(seconds * fps); k++) {
    s = (((s + v * dt) % L) + L) % L;
    t += dt;
    const ev = timer.update(s, t);
    if (ev?.kind === 'line') { lines++; if (ev.lap) laps.push(ev.lap); }
  }
  return { laps, lines, s, t };
}

describe('lap timer', () => {
  it('knows when the line is crossed, and which way', () => {
    expect(crossedLine(2990, 5, L)).toBe('forward');
    expect(crossedLine(5, 2990, L)).toBe('backward');
    expect(crossedLine(1000, 1010, L)).toBeNull();
  });

  it('the first crossing starts timing, the second ends a valid lap', () => {
    const timer = new LapTimer(L);
    timer.update(L - 40, 0);
    expect(timer.lapTime(0)).toBeNull();
    const a = drive(timer, { s: L - 40, t: 0 }, 50, 2);
    expect(a.lines).toBe(1);
    expect(a.laps).toHaveLength(0);
    expect(timer.clean).toBe(true);
    const b = drive(timer, a, 50, 60);
    expect(b.laps).toHaveLength(1);
    expect(b.laps[0].time).toBeCloseTo(60, 3);
    expect(b.laps[0].t1 - b.laps[0].t0).toBeCloseTo(b.laps[0].time, 9);
  });

  it.each([30, 60, 144])('the lap time does not depend on the frame rate (%i fps)', (fps) => {
    // 47.3 m/s never lands a frame exactly on the line: the crossing is interpolated
    const timer = new LapTimer(L);
    timer.update(L - 40, 0);
    const { laps } = drive(timer, { s: L - 40, t: 0 }, 47.3, 140, fps);
    expect(laps).toHaveLength(2);
    for (const lap of laps) expect(Math.abs(lap.time - L / 47.3)).toBeLessThan(0.001);
  });

  it('a crossing measured by a timing line replaces the interpolation', () => {
    const timer = new LapTimer(L);
    timer.update(L - 10, 0);
    // the line saw the car at 0.0123 s; the frames alone would say 0.05
    expect(timer.update(10, 0.1, 0.0123)).toEqual({ kind: 'line', lap: null });
    expect(timer.lapStart).toBe(0.0123);
    const st = drive(timer, { s: 10, t: 0.1 }, 50, 59.6); // round to 10 m before the line
    const ev = timer.update(10, st.t + 0.4, st.t + 0.1871);
    expect(ev?.kind === 'line' && ev.lap?.time).toBeCloseTo(st.t + 0.1871 - 0.0123, 9);
  });

  it('a stale or future instant from the timing line is not used', () => {
    const timer = new LapTimer(L);
    timer.update(L - 10, 0);
    timer.update(10, 0.1, 0.04);
    let st = drive(timer, { s: 10, t: 0.1 }, 50, 59.6);
    // the line has not seen this crossing yet: it still holds the previous one
    const ev = timer.update(10, st.t + 0.4, 0.04);
    expect(ev?.kind === 'line' && ev.lap?.time).toBeCloseTo(st.t + 0.2 - 0.04, 6);
    // and a time after the frame's clock is nonsense
    st = drive(timer, { s: 10, t: st.t + 0.4 }, 50, 59.6);
    const next = timer.update(10, st.t + 0.4, st.t + 5);
    expect(next?.kind === 'line' && next.lap?.t1).toBeCloseTo(st.t + 0.2, 6);
  });

  it('a lap needs the middle of the lap: turning back before it does not count', () => {
    const timer = new LapTimer(L);
    timer.update(L - 40, 0);
    let st = drive(timer, { s: L - 40, t: 0 }, 50, 3); // over the line, 110 m into the lap
    st = drive(timer, st, -50, 4); // back over the line, the wrong way
    const again = drive(timer, st, 50, 4); // and over it again
    expect(again.lines).toBe(1);
    expect(again.laps).toHaveLength(0);
  });

  it('putting the car back on the track voids the lap; the next one counts', () => {
    const timer = new LapTimer(L);
    timer.update(L - 40, 0);
    let st = drive(timer, { s: L - 40, t: 0 }, 50, 30); // mid-lap
    timer.teleported();
    expect(timer.voided).toBe(true);
    st = drive(timer, st, 50, 35);
    expect(st.lines).toBe(1);
    expect(st.laps).toHaveLength(0); // the lap with the reset
    expect(timer.voided).toBe(false);
    st = drive(timer, st, 50, 60);
    expect(st.laps).toHaveLength(1);
    expect(st.laps[0].time).toBeCloseTo(60, 3);
  });

  it('a lap voided for track limits keeps its clock running and does not count', () => {
    const timer = new LapTimer(L);
    timer.update(L - 40, 0);
    let st = drive(timer, { s: L - 40, t: 0 }, 50, 10);
    const before = timer.lapTime(st.t)!;
    timer.voidLap();
    expect(timer.lapTime(st.t)).toBe(before);
    st = drive(timer, st, 50, 55);
    expect(st.lines).toBe(1);
    expect(st.laps).toHaveLength(0);
  });

  it('a jump along the lap (a cut across the infield) voids it, even over the line', () => {
    // Zandvoort-style cut: from the last corner straight to the exit of turn 3,
    // without ever crossing the line: progress jumps from 97% to 18% of the lap
    const timer = new LapTimer(L);
    timer.update(L - 40, 0);
    let st = drive(timer, { s: L - 40, t: 0 }, 50, 58); // one clean crossing, now at 95%
    expect(timer.clean).toBe(true);
    expect(timer.update(0.18 * L, st.t + 0.016)).toEqual({ kind: 'jump' });
    expect(timer.clean).toBe(false);
    st = drive(timer, { s: 0.18 * L, t: st.t + 0.016 }, 50, 55);
    expect(st.lines).toBe(1);
    expect(st.laps).toHaveLength(0);
    // an ordinary frame at any speed a car can reach is not a jump
    expect(100 * 0.1).toBeLessThan(MAX_STEP);
  });

  it('restart goes back to "before the first crossing"', () => {
    const timer = new LapTimer(L);
    timer.update(L - 40, 0);
    const st = drive(timer, { s: L - 40, t: 0 }, 50, 30);
    timer.reset();
    expect(timer.lapTime(st.t)).toBeNull();
    expect(timer.voided).toBe(false);
    // the teleport to the start is not read as a crossing or a jump
    expect(timer.update(L - 40, st.t)).toBeNull();
    const after = drive(timer, { s: L - 40, t: st.t }, 50, 2);
    expect(after.lines).toBe(1);
    expect(after.laps).toHaveLength(0);
  });
});
