import { describe, expect, it } from 'vitest';
import { rpmLevel, slipLevel, tcLevel, tyreTempLevel } from '../src/status';
import { tyreTempFactor } from '../src/physics/tyre';

describe('green / orange / red', () => {
  it('tyre temperature: inside the window green, ≤4% grip lost orange, beyond red', () => {
    const lo = 80, hi = 105;
    expect(tyreTempLevel(80, lo, hi)).toBe('ok');
    expect(tyreTempLevel(105, lo, hi)).toBe('ok');
    expect(tyreTempLevel(65, lo, hi)).toBe('warn');
    expect(tyreTempLevel(115, lo, hi)).toBe('warn');
    expect(tyreTempLevel(40, lo, hi)).toBe('bad');
    expect(tyreTempLevel(130, lo, hi)).toBe('bad');
    // the threshold is the grip the physics loses
    for (let t = 20; t <= 150; t++) {
      const lvl = tyreTempLevel(t, lo, hi), f = tyreTempFactor(t, lo, hi);
      if (lvl === 'bad') expect(f).toBeLessThan(0.96);
      else expect(f).toBeGreaterThanOrEqual(0.96);
    }
  });

  it('slip: at the peak green, a little past orange, far past red (either sign)', () => {
    expect(slipLevel(0.5)).toBe('ok');
    expect(slipLevel(-1.05)).toBe('ok');
    expect(slipLevel(1.4)).toBe('warn');
    expect(slipLevel(-2.5)).toBe('bad');
  });

  it('engine: the torque band green, a little low orange, lugging or the limiter red', () => {
    expect(rpmLevel(5000, 4500, 7000)).toBe('ok');
    expect(rpmLevel(3500, 4500, 7000)).toBe('warn');
    expect(rpmLevel(2000, 4500, 7000)).toBe('bad');
    expect(rpmLevel(6950, 4500, 7000)).toBe('bad');
  });

  it('traction control: little cut green, some orange, a lot red', () => {
    expect(tcLevel(0)).toBe('ok');
    expect(tcLevel(0.15)).toBe('warn');
    expect(tcLevel(0.5)).toBe('bad');
  });
});
