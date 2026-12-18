import { describe, expect, it } from 'vitest';
import { rumbleLevels } from '../src/rumble';

const calm = { slip: 0.5, abs: false, spin: false, bump: 0, kerb: 0, speed: 30 };

describe('rumble mapping', () => {
  it('quiet when driving within the grip', () => {
    const r = rumbleLevels(calm, 0.1);
    expect(r.strong).toBe(0);
    expect(r.weak).toBe(0);
  });
  it('weak motor when tyres slide, more the more they slide', () => {
    expect(rumbleLevels({ ...calm, slip: 1.2 }, 0).weak).toBeGreaterThan(0.1);
    expect(rumbleLevels({ ...calm, slip: 1.5 }, 0).weak).toBeGreaterThan(rumbleLevels({ ...calm, slip: 1.2 }, 0).weak);
  });
  it('ABS pulses', () => {
    const a = rumbleLevels({ ...calm, abs: true }, 0.01).weak;
    const b = rumbleLevels({ ...calm, abs: true }, 0.05).weak;
    expect(Math.abs(a - b)).toBeGreaterThan(0.3);
  });
  it('strong motor on bumps and kerbs', () => {
    expect(rumbleLevels({ ...calm, bump: 0.5 }, 0).strong).toBeGreaterThan(0.3);
    expect(rumbleLevels({ ...calm, kerb: 1 }, 0.01).strong).toBeGreaterThan(0.4);
  });
});
