import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMITER, limiterOutDb } from '../src/audioLimiter';
import { carById } from '../src/realCars/catalogue';
import { cuePeak, CUES, renderCue, type CueName } from '../src/cues';
import { EngineDsp, engineDspConfig } from '../src/engineDsp';
import { engineSound, engineStageGain } from '../src/engineSound';
import { Nav, type NavItem } from '../src/menu/nav';
import { Car, TYRES, type CarInput } from '../src/physics/car';
import { distanceGain, RIVAL } from '../src/rivalSound';
import { peak, SR } from './helpers/engineRender';
import { limit } from './helpers/limiter';

const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const db = (v: number) => 20 * Math.log10(v);
/** master gain of the VOLUME slider (src/audio.ts) */
const master = (volume: number) => (volume / 10) ** 2;

/** one engine at a steady state, after 0.2 s to settle, with the gain of its stage */
function engine(id: string, rev: number, throttle: number, seconds: number, seed?: number): { L: Float32Array; R: Float32Array } {
  const car = carById(id);
  const dsp = new EngineDsp(SR, engineDspConfig(car.engine, car.params.idleRpm, car.params.redlineRpm), seed);
  dsp.setTarget({ rpm: car.params.redlineRpm * rev, throttle });
  const warm = new Float32Array(SR / 5);
  dsp.process(warm, new Float32Array(SR / 5));
  const L = new Float32Array(Math.round(seconds * SR)), R = new Float32Array(L.length);
  dsp.process(L, R);
  const g = engineStageGain(engineSound(car.engine, car.params));
  for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
  return { L, R };
}

/**
 * The worst moment of a race for the output: the player flat out near the
 * redline, three rivals alongside (full level each) flat out too, and the
 * loudest cue on top. Returns each part and the sum of the left and of the
 * right channel, before the master volume.
 */
function pack(id: string, cue: CueName = 'win') {
  const seconds = 1.2;
  const player = engine(id, 0.93, 1, seconds);
  const near = distanceGain(RIVAL.ref);
  const rivals = { L: new Float32Array(player.L.length), R: new Float32Array(player.L.length) };
  [0.8, 0.87, 0.95].forEach((rev, v) => {
    const e = engine(id, rev, 1, seconds, 1000 + 7919 * (v + 1));
    for (let i = 0; i < e.L.length; i++) { rivals.L[i] += e.L[i] * near; rivals.R[i] += e.R[i] * near; }
  });
  const c = renderCue(CUES[cue], 440, SR);
  const sum = { L: new Float32Array(player.L.length), R: new Float32Array(player.L.length) };
  for (let i = 0; i < sum.L.length; i++) {
    const cueNow = i < c.length ? c[i] : 0;
    sum.L[i] = player.L[i] + rivals.L[i] + cueNow;
    sum.R[i] = player.R[i] + rivals.R[i] + cueNow;
  }
  return { player, rivals, cue: c, sum };
}

/** the loud ones of the audit (a rally four, an F1 V10, a crossplane V8) and a small hatch */
const LOUD = ['lancia-delta-evo', 'ferrari-f2004', 'shelby-cobra-427', 'mini-cooper-s'];

describe('the whole mix: player, rivals and cues together', () => {
  const packs = LOUD.map((id) => ({ id, ...pack(id) }));

  it('at the default volume nothing passes full scale even before the limiter', () => {
    for (const p of packs) {
      const pk = peak(p.sum.L, p.sum.R) * master(7);
      console.log(`${p.id}: pack peak ${db(pk).toFixed(1)} dBFS at volume 7, ${db(peak(p.sum.L, p.sum.R)).toFixed(1)} at 10 (before the limiter)`);
      expect(pk, p.id).toBeLessThan(1);
    }
  });

  it('at volume 10 the sum is past full scale without the limiter, and inside it with the limiter', () => {
    for (const p of packs) {
      const raw = peak(p.sum.L, p.sum.R) * master(10);
      // steady state: what the limiter's curve gives for that level
      expect(limiterOutDb(db(raw)), p.id).toBeLessThan(0);
      // and with its attack and release on the real waveform
      const out = Math.max(peak(limit(p.sum.L, SR)), peak(limit(p.sum.R, SR)));
      console.log(`${p.id}: volume 10 peak ${raw.toFixed(2)} before the limiter, ${out.toFixed(2)} after (model)`);
      expect(out, p.id).toBeLessThanOrEqual(1);
    }
    // the limiter is needed for this case (or the test proves nothing)
    expect(Math.max(...packs.map((p) => peak(p.sum.L, p.sum.R)))).toBeGreaterThan(10 ** (LIMITER.threshold / 20));
  });

  it('three rivals alongside stay under the player\'s own engine, and are still there', () => {
    for (const p of packs) {
      const rel = db(rms(p.rivals.L) / rms(p.player.L));
      console.log(`${p.id}: three rivals alongside ${rel.toFixed(1)} dB against the own engine`);
      expect(rel, p.id).toBeLessThan(0);
      expect(rel, p.id).toBeGreaterThan(-12);
    }
  });

  it('a race cue is heard over a pack at full throttle; a menu blip is far under', () => {
    for (const p of packs) {
      const bed = rms(p.sum.L);
      expect(db(cuePeak(CUES.go) / bed), p.id).toBeGreaterThan(-12);
      expect(cuePeak(CUES.move), p.id).toBeLessThan(cuePeak(CUES.go) / 5);
    }
  });

  it('a rival 50 m away is at least 20 dB under one alongside, and silent out of range', () => {
    expect(db(distanceGain(50) / distanceGain(RIVAL.ref))).toBeLessThanOrEqual(-20);
    expect(distanceGain(RIVAL.range + 1)).toBe(0);
  });
});

describe('engines of the same kind playing together', () => {
  const car = carById('mini-cooper-s');
  const cfg = engineDspConfig(car.engine, car.params.idleRpm, car.params.redlineRpm);
  const play = (seed?: number) => {
    const dsp = new EngineDsp(SR, cfg, seed);
    dsp.setTarget({ rpm: 4000, throttle: 1 });
    const L = new Float32Array(SR / 4);
    dsp.process(L, new Float32Array(L.length));
    return L;
  };

  it('without a seed the engine is the one it always was', () => {
    expect(play()).toEqual(play());
  });

  it('each seed gives its own samples, at the same level', () => {
    const a = play(), b = play(8919), c = play(16838);
    let dAB = 0, dBC = 0;
    for (let i = SR / 8; i < a.length; i++) { dAB = Math.max(dAB, Math.abs(a[i] - b[i])); dBC = Math.max(dBC, Math.abs(b[i] - c[i])); }
    expect(dAB).toBeGreaterThan(0.05);
    expect(dBC).toBeGreaterThan(0.05);
    expect(Math.abs(db(rms(b.subarray(SR / 8)) / rms(a.subarray(SR / 8))))).toBeLessThan(1.5);
  });

  it('idling is silent: a voice without a car costs nothing and makes no sound', () => {
    const dsp = new EngineDsp(SR, cfg, 77);
    dsp.setTarget({ rpm: 4000, throttle: 1 });
    dsp.setIdle(true);
    const L = new Float32Array(SR / 2);
    dsp.process(L, new Float32Array(L.length));
    expect(peak(L.subarray(SR / 4))).toBe(0);
  });
});

describe('engine load: what the sound follows', () => {
  const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  const run = (car: Car, seconds: number, input: CarInput) => { for (let i = 0; i < seconds * 1000; i++) car.step(1 / 1000, input); };

  it('is the pedal when nothing intervenes, and zero off the throttle', () => {
    const car = new Car();
    car.assists.tc = false;
    run(car, 0.5, { ...idle, throttle: 0.6 });
    expect(car.engineLoad).toBeCloseTo(0.6, 6);
    run(car, 0.1, idle);
    expect(car.engineLoad).toBe(0);
  });

  it('drops when traction control cuts the engine at a full-throttle launch', () => {
    const car = new Car();
    car.setTyres(TYRES[0]); // road tyres: the engine can break traction
    car.assists.tc = true;
    let low = 1;
    for (let i = 0; i < 1500; i++) { car.step(1 / 1000, { ...idle, throttle: 1 }); low = Math.min(low, car.engineLoad); }
    expect(low).toBeLessThan(0.9);
  });

  it('reversing under power is load, although the pedal pressed is the brake', () => {
    const car = new Car();
    car.assists.tc = false;
    run(car, 3, { ...idle, brake: 1 }); // at a standstill the automatic box selects reverse
    expect(car.gear).toBe(-1);
    expect(car.engineLoad).toBeGreaterThan(0.5);
    car.reset(0, 0, 0);
    expect(car.engineLoad).toBe(0);
  });
});

describe('menu navigation sounds', () => {
  const fake = (extra: Partial<NavItem> = {}): NavItem => ({
    el: {
      addEventListener: () => {},
      classList: { toggle: () => {} },
      querySelector: () => null,
      scrollIntoView: () => {},
    } as unknown as HTMLElement,
    ...extra,
  });
  let now = 0;
  beforeEach(() => { now = 1000; vi.spyOn(performance, 'now').mockImplementation(() => now); });

  it('a move, a choice and a way back each ask for their sound; an action that does nothing asks for none', () => {
    const nav = new Nav();
    const heard: string[] = [];
    nav.onAction = (k) => heard.push(k);
    nav.set([fake({ select: () => {} }), fake(), fake({ left: () => {}, right: () => {} })], { back: () => {} });
    nav.handle('down'); // the screen has just opened: ignored, silent
    expect(heard).toEqual([]);
    now += 250;
    nav.handle('select');
    nav.handle('down');
    nav.handle('select'); // the second item has nothing to choose
    nav.handle('left'); // nor a value to change
    nav.handle('down');
    nav.handle('right'); // the third has
    nav.handle('back');
    expect(heard).toEqual(['select', 'move', 'move', 'move', 'back']);
  });

  it('no way back, no sound; a menu that is not active is silent', () => {
    const nav = new Nav();
    const heard: string[] = [];
    nav.onAction = (k) => heard.push(k);
    nav.set([fake({ select: () => {} }), fake()]);
    now += 250;
    nav.handle('back');
    nav.active = false;
    nav.handle('down');
    nav.handle('select');
    expect(heard).toEqual([]);
  });

  it('the sound is asked before the choice is carried out (choosing may leave the page)', () => {
    const nav = new Nav();
    const order: string[] = [];
    nav.onAction = () => order.push('sound');
    nav.set([fake({ select: () => order.push('select') })]);
    now += 250;
    nav.handle('select');
    expect(order).toEqual(['sound', 'select']);
  });
});
