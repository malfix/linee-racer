import { describe, expect, it } from 'vitest';
import { CARS } from '../src/realCars/catalogue';
import { ControlRamp, EngineDsp, engineDspConfig, pulseRate, RAMP_MAX, RAMP_MIN, revLevel } from '../src/engineDsp';
import { engineSound, engineStageGain, type EngineSpec } from '../src/engineSound';
import { aWeightedDb, peak, renderSteady, toneShare, wholeCycleRpm } from './helpers/engineRender';

const SR = 48000;
const V8X: EngineSpec = { cylinders: 8, layout: 'V', crossplane: true, aspiration: 'aspirato', displacement: 6.2, exhaust: 0.7 };
const I4: EngineSpec = { cylinders: 4, layout: 'linea', aspiration: 'turbo', displacement: 2.0, exhaust: 0.4 };

/** render `seconds` at a steady state, after one second to settle */
function render(spec: EngineSpec, rpm: number, throttle: number, seconds = 0.5, extra: { limiter?: boolean } = {}) {
  const dsp = new EngineDsp(SR, engineDspConfig(spec, 900, 7000));
  dsp.setTarget({ rpm, throttle, ...extra });
  const blk = new Float32Array(128), blkR = new Float32Array(128);
  for (let i = 0; i < SR / 128; i++) dsp.process(blk, blkR);
  const L = new Float32Array(Math.round(seconds * SR)), R = new Float32Array(L.length);
  for (let o = 0; o < L.length; o += 128) {
    dsp.process(blk, blkR);
    L.set(blk.subarray(0, Math.min(128, L.length - o)), o);
    R.set(blkR.subarray(0, Math.min(128, L.length - o)), o);
  }
  return { L, R };
}

const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);

/** strongest period (in samples) in [minLag, maxLag], by autocorrelation */
function period(x: Float32Array, minLag: number, maxLag: number): number {
  let best = minLag, bestV = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let v = 0;
    for (let i = 0; i + lag < x.length; i += 2) v += x[i] * x[i + lag];
    if (v > bestV) { bestV = v; best = lag; }
  }
  return best;
}

describe('physical engine sound', () => {
  it('is finite and never clips past ±1', () => {
    for (const [spec, rpm, thr] of [[V8X, 6500, 1], [I4, 900, 0], [V8X, 5000, 0]] as const) {
      const { L, R } = render(spec, rpm, thr);
      for (const v of [...L, ...R]) { expect(Number.isFinite(v)).toBe(true); expect(Math.abs(v)).toBeLessThanOrEqual(1); }
    }
  });

  it('louder under load than on a closed throttle', () => {
    expect(rms(render(V8X, 4000, 1).L)).toBeGreaterThan(rms(render(V8X, 4000, 0).L) * 1.3);
  });

  it('repeats once per engine cycle (720°): the pitch follows the rpm', () => {
    for (const rpm of [2400, 4800]) {
      const cycle = SR / (rpm / 120); // samples per cycle
      const { L } = render(V8X, rpm, 1, 0.4);
      const p = period(L, Math.round(cycle * 0.8), Math.round(cycle * 1.2));
      expect(Math.abs(p - cycle) / cycle).toBeLessThan(0.05);
    }
  });

  it('a crossplane V8 sounds different on each side (two banks, uneven)', () => {
    const { L, R } = render(V8X, 3000, 0.8);
    let diff = 0;
    for (let i = 0; i < L.length; i++) diff += Math.abs(L[i] - R[i]);
    expect(diff / L.length).toBeGreaterThan(0.01);
    const inline = render(I4, 3000, 0.8);
    let same = 0;
    for (let i = 0; i < inline.L.length; i++) same += Math.abs(inline.L[i] - inline.R[i]);
    expect(same / inline.L.length).toBeLessThan(1e-6);
  });

  it('the rev limiter cuts the ignition: the sound chops', () => {
    // quietest 10 ms window: the gaps of the ignition cut go much lower than
    // anything a running engine makes (an uneven V8 varies a lot by itself)
    const quietest = (x: Float32Array) => {
      const w = SR / 100;
      let m = Infinity;
      for (let i = 0; i + w <= x.length; i += w) m = Math.min(m, rms(x.subarray(i, i + w)));
      return m;
    };
    const road = { ...V8X, exhaust: 0.3 }; // no afterfire bangs in the gaps
    expect(quietest(render(road, 6900, 1, 0.5, { limiter: true }).L)).toBeLessThan(0.6 * quietest(render(road, 6900, 1, 0.5).L));
  });

  it('idle is quieter than full load, but clearly audible', () => {
    const idle = rms(render(V8X, 900, 0).L), full = rms(render(V8X, 4000, 1).L);
    expect(idle).toBeGreaterThan(full * 0.15);
    expect(idle).toBeLessThan(full * 0.6);
  });

  it('pause: fades to exact silence and stops, then comes back', () => {
    const dsp = new EngineDsp(SR, engineDspConfig(V8X, 900, 7000));
    dsp.setTarget({ rpm: 5000, throttle: 1 });
    const a = new Float32Array(SR / 10), b = new Float32Array(SR / 10);
    dsp.process(a, b);
    dsp.setIdle(true);
    dsp.process(a, b); // the fade (40 ms) is inside this block
    let step = 0;
    for (let i = 1; i < a.length; i++) step = Math.max(step, Math.abs(a[i] - a[i - 1]));
    expect(step).toBeLessThan(0.5); // no click
    expect(Math.abs(a[a.length - 1])).toBe(0);
    dsp.process(a, b);
    expect(peak(a, b)).toBe(0);
    dsp.setIdle(false);
    dsp.process(a, b);
    expect(rms(a.subarray(a.length / 2))).toBeGreaterThan(0.05);
  });
});

describe('controls between frames', () => {
  it('the pulse keeps its 6 ms at low revs and shrinks with the cycle at high revs', () => {
    expect(pulseRate(900)).toBe(1);
    expect(pulseRate(6000)).toBe(1);
    expect(pulseRate(18000)).toBeCloseTo(3, 5); // cycle 6.67 ms → pulse 2 ms
  });

  it('louder with revs, never above 1', () => {
    expect(revLevel(1)).toBe(1);
    expect(revLevel(1.1)).toBe(1);
    expect(revLevel(0.9)).toBeGreaterThan(revLevel(0.5) * 1.4);
    expect(revLevel(0.1)).toBeGreaterThan(0.35); // the idle stays audible
  });

  it('a ramp reaches its target in the given samples and stays there', () => {
    const r = new ControlRamp(1000);
    r.to(2000, 100);
    for (let i = 0; i < 50; i++) r.tick();
    expect(r.value).toBeCloseTo(1500, 6);
    for (let i = 0; i < 200; i++) r.tick();
    expect(r.value).toBeCloseTo(2000, 6);
  });

  it('the pitch glides between the frames: within 2 cents of a straight ramp at 30, 60 and 120 Hz', () => {
    const rate = 8000; // rpm per second: a hard pull in a low gear
    for (const fps of [30, 60, 120]) {
      const every = Math.round(SR / fps);
      const dsp = new EngineDsp(SR, engineDspConfig(I4, 900, 7000));
      const blk = new Float32Array(50);
      let worst = 0, n = 0;
      for (let frame = 0; frame < fps / 2; frame++) {
        dsp.setTarget({ rpm: 2000 + rate * ((frame * every) / SR), throttle: 1 });
        for (let o = 0; o < every; o += blk.length) {
          dsp.process(blk, blk);
          n += blk.length;
          if (frame < 3) continue; // the first frames have no history yet
          // what is played is the ramp one frame late
          const ideal = 2000 + rate * ((n - every) / SR);
          worst = Math.max(worst, Math.abs(1200 * Math.log2(dsp.currentRpm / ideal)));
        }
      }
      expect(worst, `${fps} Hz`).toBeLessThan(2);
    }
  });

  it('a stalled game does not stretch the ramp without limit, a burst of messages does not shorten it to nothing', () => {
    const dsp = new EngineDsp(SR, engineDspConfig(I4, 900, 7000));
    const blk = new Float32Array(SR);
    dsp.setTarget({ rpm: 2000, throttle: 0 });
    dsp.process(blk, blk); // one second without messages
    dsp.setTarget({ rpm: 6000, throttle: 0 });
    dsp.process(blk.subarray(0, RAMP_MAX), blk.subarray(0, RAMP_MAX));
    expect(dsp.currentRpm).toBeCloseTo(6000, 3);
    dsp.setTarget({ rpm: 3000, throttle: 0 });
    dsp.setTarget({ rpm: 3000, throttle: 0 }); // twice in the same block
    dsp.process(blk.subarray(0, RAMP_MIN / 2), blk.subarray(0, RAMP_MIN / 2));
    expect(dsp.currentRpm).toBeGreaterThan(4000);
  });
});

describe('every car', () => {
  // one pass over every car: a few short renders each, shared by the checks below
  const rows = CARS.map((car) => {
    const red = car.params.redlineRpm, idle = car.params.idleRpm;
    const cfg = engineDspConfig(car.engine, idle, red);
    const near = wholeCycleRpm(red * 0.95);
    const top = renderSteady(cfg, near.rpm, 1, 0.5);
    const lo = renderSteady(cfg, red * 0.5, 1, 0.35), hi = renderSteady(cfg, red * 0.9, 1, 0.35);
    const others = [renderSteady(cfg, idle, 0, 0.3), renderSteady(cfg, red, 1, 0.4, true), renderSteady(cfg, red * 0.8, 0, 0.4)];
    return {
      id: car.id,
      tone: toneShare(top.L, near.period),
      crescendo: aWeightedDb(hi.L) - aWeightedDb(lo.L),
      peak: peak(...[top, lo, hi, ...others].flatMap((r) => [r.L, r.R])) * engineStageGain(engineSound(car.engine, car.params)),
    };
  });

  it('still a note near the redline: at least 70% of the energy repeats with the engine cycle', () => {
    for (const r of rows) expect(r.tone, r.id).toBeGreaterThan(0.7);
  });

  it('at full throttle it gets louder with revs: at least 3 dB(A) from 50% to 90% of the redline', () => {
    for (const r of rows) expect(r.crescendo, r.id).toBeGreaterThan(3);
  });

  it('never past full scale after its stage gain (the limiter is not part of the engine sound)', () => {
    for (const r of rows) expect(r.peak, r.id).toBeLessThanOrEqual(1);
    // and not needlessly quiet either: the loudest car uses most of the range
    expect(Math.max(...rows.map((r) => r.peak))).toBeGreaterThan(0.7);
  });
});

describe('a long race', () => {
  it('never a non-finite sample, whatever the controls do (one would stay in the exhaust for good)', () => {
    // 40 s of random revs, throttle, limiter, gear changes and pauses, a frame at a time.
    // The F2004 used to fail within half a second: a pulse position stored as a
    // 32-bit float rounded up to the end of the pulse table and read past it.
    for (const id of ['ferrari-f2004', 'shelby-cobra-427', 'mini-cooper-s']) {
      const car = CARS.find((c) => c.id === id)!;
      const dsp = new EngineDsp(SR, engineDspConfig(car.engine, car.params.idleRpm, car.params.redlineRpm));
      let seed = 99;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const L = new Float32Array(800), R = new Float32Array(800);
      for (let f = 0; f < 2400; f++) {
        dsp.setTarget({ rpm: car.params.redlineRpm * (0.2 + 0.8 * rnd()), throttle: rnd() < 0.3 ? 0 : rnd(), limiter: rnd() < 0.2, shifting: rnd() < 0.1 });
        if (rnd() < 0.02) dsp.setIdle(true); else if (rnd() < 0.2) dsp.setIdle(false);
        dsp.process(L, R);
        let ok = true;
        for (let i = 0; i < L.length; i++) ok &&= Math.abs(L[i]) <= 1 && Math.abs(R[i]) <= 1; // false for NaN too
        if (!ok) throw new Error(`${id}: bad sample in frame ${f}`);
      }
    }
  });
});
