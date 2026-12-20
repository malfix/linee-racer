import { describe, expect, it } from 'vitest';
import { EngineDsp, engineDspConfig } from '../src/engineDsp';
import type { EngineSpec } from '../src/engineSound';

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
});
