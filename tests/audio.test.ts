import { describe, expect, it } from 'vitest';
import { squealGain } from '../src/audio';
import { engineSound, engineTone } from '../src/engineSound';
import { carById } from '../src/cars';

const hatch = carById('mini-cooper-s'); // 4 cylinders
const hatchSound = engineSound(hatch.engine, hatch.params);

describe('audio mapping', () => {
  it('engine pitch follows rpm (4-cylinder firing frequency)', () => {
    expect(engineTone(hatchSound, 3000, 0).firingHz).toBe(100);
    expect(engineTone(hatchSound, 7000, 0).firingHz).toBeGreaterThan(engineTone(hatchSound, 3000, 0).firingHz);
  });
  it('throttle opens the filter and raises the volume', () => {
    const off = engineTone(hatchSound, 4000, 0), on = engineTone(hatchSound, 4000, 1);
    expect(on.cutoff).toBeGreaterThan(off.cutoff + 1500);
    expect(on.gain).toBeGreaterThan(off.gain);
  });
  it('tyres squeal only past the grip peak and when moving', () => {
    expect(squealGain(0.7, 30)).toBe(0);
    expect(squealGain(1.3, 30)).toBeGreaterThan(0.1);
    expect(squealGain(1.3, 0)).toBe(0);
  });
});
