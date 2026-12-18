import { describe, expect, it } from 'vitest';
import { engineTone, squealGain } from '../src/audio';

describe('audio mapping', () => {
  it('engine pitch follows rpm (4-cylinder firing frequency)', () => {
    expect(engineTone(3000, 0).freq).toBe(100);
    expect(engineTone(7000, 0).freq).toBeGreaterThan(engineTone(3000, 0).freq);
  });
  it('throttle opens the filter and raises the volume', () => {
    const off = engineTone(4000, 0), on = engineTone(4000, 1);
    expect(on.cutoff).toBeGreaterThan(off.cutoff + 2000);
    expect(on.gain).toBeGreaterThan(off.gain);
  });
  it('tyres squeal only past the grip peak and when moving', () => {
    expect(squealGain(0.7, 30)).toBe(0);
    expect(squealGain(1.3, 30)).toBeGreaterThan(0.1);
    expect(squealGain(1.3, 0)).toBe(0);
  });
});
