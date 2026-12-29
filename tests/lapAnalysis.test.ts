import { describe, expect, it } from 'vitest';
import { Ghost, GhostRecorder } from '../src/ghost';
import { analyse, traceOf, worstSections } from '../src/lapAnalysis';
import type { Corner } from '../src/track/corners';

const LENGTH = 2000;
/** two bends, a left at 500-600 m and a right at 1400-1500 m */
const CORNERS: Corner[] = [
  { startS: 500, endS: 600, angle: 90, dir: 1, minRadius: 50 },
  { startS: 1400, endS: 1500, angle: 90, dir: -1, minRadius: 50 },
];

/** a lap at 60 m/s with the first bend at `mid` m/s, braking at `brakeAt` and back on the throttle at `gasAt` */
function lap({ mid = 30, brakeAt = 400, gasAt = 560, controls = true } = {}): Ghost {
  const rec = new GhostRecorder();
  let s = 0, t = 0, v = 60;
  while (s < LENGTH) {
    const braking = s >= brakeAt && s < 500;
    v = s < brakeAt ? 60 : s < 500 ? 60 + ((mid - 60) * (s - brakeAt)) / (500 - brakeAt) : s < gasAt ? mid : Math.min(60, v + 0.1);
    rec.record(t, s, { x: s, y: 0, z: 0, h: 0, p: 0, r: 0 }, controls ? [s >= brakeAt && s < gasAt ? 0 : 1, braking ? 1 : 0, s > 500 && s < 600 ? 0.5 : 0] : undefined);
    s += v * 0.01;
    t += 0.01;
  }
  return new Ghost(rec.frames, t);
}

describe('the analysis of a lap', () => {
  it('reads place, speed and controls every few metres', () => {
    const x = traceOf(lap(), LENGTH)!;
    expect(x.v[20]).toBeCloseTo(60, 0);
    expect(x.v[106]).toBeCloseTo(30, 0);
    expect(x.brake![90]).toBeGreaterThan(0.9);
    expect(x.throttle![20]).toBe(1);
  });

  it('a lap against itself loses nothing anywhere', () => {
    const a = analyse(lap(), lap(), LENGTH, CORNERS)!;
    expect(Math.max(...a.delta.map(Math.abs))).toBeLessThan(1e-6);
    expect(worstSections(a)).toEqual([]);
  });

  it('puts the time where it was lost, and the corners add up to the lap', () => {
    const mine = lap({ mid: 25, brakeAt: 360, gasAt: 590 }), best = lap();
    const a = analyse(mine, best, LENGTH, CORNERS)!;
    expect(a.sections.reduce((sum, s) => sum + s.lost, 0)).toBeCloseTo(mine.lapTime - best.lapTime, 2);
    const worst = worstSections(a);
    expect(worst.map((s) => s.corner)).toEqual([1]);
    expect(worst[0].why.length).toBe(2);
  });

  it('says how much earlier the brakes went on', () => {
    const a = analyse(lap({ brakeAt: 350 }), lap(), LENGTH, CORNERS)!;
    const text = a.sections[0].why.find((w) => w.startsWith('freni'))!;
    expect(text).toMatch(/^freni \d+ m prima$/);
    expect(Math.abs(Number(text.match(/\d+/)![0]) - 50)).toBeLessThanOrEqual(5);
  });

  it('says how much slower the middle was', () => {
    const a = analyse(lap({ mid: 25 }), lap(), LENGTH, CORNERS)!;
    expect(a.sections[0].why).toContain('18 km/h in meno a centro curva');
  });

  it('a corner that was won has nothing to explain', () => {
    const a = analyse(lap(), lap({ mid: 25 }), LENGTH, CORNERS)!;
    expect(a.sections[0].lost).toBeLessThan(0);
    expect(a.sections[0].why).toEqual([]);
  });

  it('works on speed alone against a ghost from before the controls were kept', () => {
    const a = analyse(lap({ mid: 25 }), lap({ controls: false }), LENGTH, CORNERS)!;
    expect(a.ref.brake).toBeNull();
    expect(a.sections[0].why[0]).toContain('centro curva');
  });

  it('refuses a recording that is not a whole lap', () => {
    const half = lap();
    expect(traceOf(new Ghost(half.frames.slice(0, 200), half.lapTime), LENGTH)).toBeNull();
    expect(traceOf(new Ghost(half.frames.slice(200), half.lapTime), LENGTH)).toBeNull();
  });
});

describe('the controls in a ghost', () => {
  it('survive saving and loading', () => {
    const g = lap(), back = Ghost.parse(g.serialize())!;
    g.frames.forEach((f, i) => f.c!.forEach((v, k) => expect(back.frames[i].c![k]).toBeCloseTo(v, 1)));
  });

  it('are left out of a ghost that has none, and a damaged text does not cost the ghost', () => {
    const old = lap({ controls: false }).serialize();
    expect(JSON.parse(old).c).toBeUndefined();
    expect(Ghost.parse(old)!.frames[3].c).toBeUndefined();
    for (const c of ['%%%', 'AAAA', 7]) {
      const g = Ghost.parse(JSON.stringify({ ...JSON.parse(old), c }))!;
      expect(g.frames.length).toBeGreaterThan(100);
      expect(g.frames[3].c).toBeUndefined();
    }
  });
});
