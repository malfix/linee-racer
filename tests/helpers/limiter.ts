import { LIMITER, limiterOutDb } from '../../src/audioLimiter';

/**
 * A reference model of the output limiter for offline renders: the settings
 * of src/audioLimiter.ts (threshold, ratio, attack, release, make-up taken
 * out) on a peak detector with the 6 ms look-ahead browsers give the
 * DynamicsCompressorNode. It is a model, not the browser's own code: the
 * real limiter is measured in the browser (see the README of the checks).
 */
export function limit(x: Float32Array, sampleRate: number, lookahead = 0.006): Float32Array {
  const out = new Float32Array(x.length);
  const ahead = Math.round(lookahead * sampleRate);
  const attack = 1 - Math.exp(-1 / (LIMITER.attack * sampleRate));
  const release = 1 - Math.exp(-1 / (LIMITER.release * sampleRate));
  let gainDb = 0;
  for (let i = 0; i < x.length; i++) {
    // the loudest sample between now and the end of the look-ahead window
    let level = 0;
    for (let k = i; k <= Math.min(x.length - 1, i + ahead); k++) level = Math.max(level, Math.abs(x[k]));
    const db = level > 0 ? 20 * Math.log10(level) : -200;
    const target = limiterOutDb(db) - db; // 0 or negative
    gainDb += (target - gainDb) * (target < gainDb ? attack : release);
    out[i] = x[i] * 10 ** (gainDb / 20);
  }
  return out;
}
