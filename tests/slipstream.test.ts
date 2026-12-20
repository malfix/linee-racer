import { describe, expect, it } from 'vitest';
import { Car } from '../src/physics/car';
import { applySlipstream, DRAFT_MAX, wakeStrength } from '../src/slipstream';

const DT = 1 / 1000;
const full = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };

/** two identical cars on an endless straight (+z), the follower `gap` m behind */
function pair(gap: number, lateral = 0): [Car, Car] {
  const lead = new Car(), foll = new Car();
  lead.reset(0, gap, 0);
  foll.reset(lateral, 0, 0);
  lead.setSpeed(50); lead.gear = 4;
  foll.setSpeed(50); foll.gear = 4;
  return [lead, foll];
}

describe('slipstream', () => {
  it('the wake fades with distance and to the sides', () => {
    expect(wakeStrength(5, 0)).toBeGreaterThan(0.25);
    expect(wakeStrength(5, 0)).toBeLessThanOrEqual(DRAFT_MAX);
    expect(wakeStrength(30, 0)).toBeGreaterThan(0.05);
    expect(wakeStrength(30, 0)).toBeLessThan(0.1);
    expect(wakeStrength(60, 0)).toBe(0);
    expect(wakeStrength(5, 0.8)).toBeLessThan(wakeStrength(5, 0));
    expect(wakeStrength(5, 3)).toBe(0);
  });

  it('only the car behind gets it, and only when lined up', () => {
    const [lead, foll] = pair(10);
    applySlipstream([lead, foll]);
    expect(foll.draft).toBeGreaterThan(0.15);
    expect(lead.draft).toBe(0);
    const [l2, f2] = pair(10, 4); // alongside the wake
    applySlipstream([l2, f2]);
    expect(f2.draft).toBe(0);
  });

  it('a car in the wake closes the gap on an identical car ahead', () => {
    const [lead, foll] = pair(12);
    for (let i = 0; i < 8000; i++) {
      lead.step(DT, full);
      foll.step(DT, full);
      applySlipstream([lead, foll]);
    }
    const gap = lead.z - foll.z;
    console.log(`gap after 8 s: ${gap.toFixed(1)} m; speeds ${(lead.vx * 3.6).toFixed(0)} / ${(foll.vx * 3.6).toFixed(0)} km/h`);
    expect(gap).toBeLessThan(10);
    expect(foll.vx).toBeGreaterThan(lead.vx);
  });

  it('without a car ahead nothing changes', () => {
    const solo = new Car();
    applySlipstream([solo]);
    expect(solo.draft).toBe(0);
  });
});
