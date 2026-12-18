import { describe, expect, it } from 'vitest';
import { SectorTimer } from '../src/sectors';

/** drive a lap at constant speed v (m/s) through a 3000 m track, return events */
function lap(st: SectorTimer, v: number[], newBest: boolean) {
  const L = 3000;
  st.startLap();
  const ev = [];
  let s = 0, t = 0;
  const dt = 0.05;
  while (s < L) {
    const sec = Math.min(2, Math.floor(s / 1000));
    s += v[sec] * dt;
    t += dt;
    const e = st.update(Math.min(s, L - 0.01), t);
    if (e) ev.push(e);
  }
  const last = st.finishLap(t, newBest);
  if (last) ev.push(last);
  return { ev, t };
}

describe('sectors', () => {
  it('splits a lap into 3 sectors and tracks bests + ideal lap', () => {
    const st = new SectorTimer(3000, null);
    const a = lap(st, [50, 40, 50], true); // 20 + 25 + 20 s
    expect(a.ev.map((e) => Math.round(e.time))).toEqual([20, 25, 20]);
    expect(a.ev.every((e) => e.personalBest)).toBe(true);
    expect(st.ideal).toBeCloseTo(65, 0);

    // second lap: faster in S2, slower in S1/S3 → only S2 is a PB, delta vs best lap
    const b = lap(st, [40, 50, 45], false);
    expect(b.ev.map((e) => e.personalBest)).toEqual([false, true, false]);
    expect(b.ev[0].vsBestLap!).toBeCloseTo(5, 0); // 25 vs 20
    expect(b.ev[1].vsBestLap!).toBeCloseTo(-5, 0); // 20 vs 25
    // ideal = 20 + 20 + 20
    expect(st.ideal).toBeCloseTo(60, 0);
  });

  it('an invalidated lap does not record sectors', () => {
    const st = new SectorTimer(3000, null);
    st.startLap();
    st.update(1200, 20);
    st.invalidate();
    expect(st.update(2100, 40)).toBeNull();
    expect(st.finishLap(60, true)).toBeNull();
    expect(st.ideal).toBeNull();
  });
});
