import { EngineDsp, type EngineDspConfig } from '../../src/engineDsp';

export const SR = 48000;

/** render `seconds` at a steady state, after 0.2 s to settle */
export function renderSteady(cfg: EngineDspConfig, rpm: number, throttle: number, seconds: number, limiter = false): { L: Float32Array; R: Float32Array } {
  const dsp = new EngineDsp(SR, cfg);
  dsp.setTarget({ rpm, throttle, limiter });
  const warm = new Float32Array(SR / 5);
  dsp.process(warm, new Float32Array(SR / 5));
  const L = new Float32Array(Math.round(seconds * SR)), R = new Float32Array(L.length);
  dsp.process(L, R);
  return { L, R };
}

export function peak(...xs: Float32Array[]): number {
  let m = 0;
  for (const x of xs) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; }
  return m;
}

/** an rpm close to `rpm` whose 720° cycle is a whole number of samples */
export function wholeCycleRpm(rpm: number): { rpm: number; period: number } {
  const period = Math.round((SR * 120) / rpm);
  return { rpm: (SR * 120) / period, period };
}

/**
 * Share of the energy that repeats with the engine cycle (the note) as
 * opposed to noise: energy of the cycle-synchronous average over the total.
 */
export function toneShare(x: Float32Array, period: number): number {
  const cycles = Math.floor(x.length / period);
  const avg = new Float64Array(period);
  for (let c = 0; c < cycles; c++) for (let i = 0; i < period; i++) avg[i] += x[c * period + i] / cycles;
  let mean = 0;
  for (let i = 0; i < period; i++) mean += avg[i] / period;
  let eAvg = 0, eTot = 0;
  for (let i = 0; i < period; i++) eAvg += (avg[i] - mean) ** 2;
  for (let i = 0; i < cycles * period; i++) eTot += (x[i] - mean) ** 2;
  return (eAvg * cycles) / eTot;
}

/** A-weighting gain (linear amplitude) at f Hz (IEC 61672) */
function aWeight(f: number): number {
  const f2 = f * f;
  const ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  return ra * 1.2589;
}

/** A-weighted level in dB (arbitrary reference) of the first 2^14 samples */
export function aWeightedDb(x: Float32Array): number {
  const n = 16384;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  // in-place radix-2 FFT
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        const a = i + k, b = a + len / 2;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
  let e = 0;
  for (let k = 1; k < n / 2; k++) e += (re[k] ** 2 + im[k] ** 2) * aWeight((k * SR) / n) ** 2;
  return 10 * Math.log10(e);
}
