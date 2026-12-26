import { describe, expect, it } from 'vitest';
import { squealGain, windGain } from '../src/audio';
import { LIMITER, limiterMakeupDb } from '../src/audioLimiter';
import { engineSound, engineTone } from '../src/engineSound';
import { carById } from '../src/realCars/catalogue';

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

describe('mix', () => {
  it('wind rises with the square of the speed up to 250 km/h', () => {
    expect(windGain(0)).toBe(0);
    expect(windGain(35) / windGain(70)).toBeCloseTo(0.25, 6);
    expect(windGain(90)).toBe(windGain(70));
  });
  it('a full slide is heard next to the engine: the squeal is the loudest of the continuous effects', () => {
    expect(squealGain(1.5, 40)).toBeGreaterThan(windGain(70));
    expect(squealGain(1.5, 40)).toBeLessThanOrEqual(1);
  });
  it('the limiter starts a few dB under full scale and its make-up gain is known, so it can be removed', () => {
    expect(LIMITER.threshold).toBeLessThan(0);
    expect(LIMITER.ratio).toBeGreaterThanOrEqual(12);
    // 0 dBFS in → -2.85 dB out of the curve → the node adds 0.6 x 2.85 dB
    expect(limiterMakeupDb(-3, 20)).toBeCloseTo(1.71, 2);
    expect(limiterMakeupDb(0, 20)).toBeCloseTo(0, 9);
  });
});
