/**
 * Writes WAV demos of the physical engine sound, one per car, to listen to
 * without playing: idle, full-throttle run to the limiter, a second on the
 * limiter, then off the throttle back down to idle (overrun, pops).
 *
 *   AUDIO_DEMO=<dir> npx vitest run --config tools/vitest.gen.config.ts tools/engineDemo.gen.test.ts   (npm run audio:demo)
 *
 * CARS=id,id limits the list. Skipped in the normal test run.
 */
import { describe, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { carById } from '../src/realCars/catalogue';
import { EngineDsp, engineDspConfig } from '../src/engineDsp';

const SR = 44100;
const DEFAULT = ['ferrari-f40', 'dodge-viper-gts', 'shelby-gt500-1967', 'porsche-911-gt3-rs', 'mini-cooper-s', 'ferrari-f2004', 'lamborghini-aventador-svj', 'subaru-impreza-22b'];

function wav(L: Float32Array, R: Float32Array): Buffer {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
  }
  return buf;
}

describe.runIf(process.env.AUDIO_DEMO)('engine sound demos', () => {
  it('writes one WAV per car', () => {
    const dir = process.env.AUDIO_DEMO!;
    mkdirSync(dir, { recursive: true });
    for (const id of process.env.CARS?.split(',') ?? DEFAULT) {
      const c = carById(id);
      const { idleRpm: idle, redlineRpm: red } = c.params;
      const dsp = new EngineDsp(SR, engineDspConfig(c.engine, idle, red));
      // [seconds, rpm from → to, throttle, limiter]
      const plan: [number, number, number, number, boolean][] = [
        [1.5, idle, idle, 0, false],
        [4.5, idle, red, 1, false],
        [1.2, red, red, 1, true],
        [3.5, red, idle, 0, false],
        [1.0, idle, idle, 0, false],
      ];
      const total = Math.round(plan.reduce((a, p) => a + p[0], 0) * SR);
      const L = new Float32Array(total), R = new Float32Array(total);
      const blk = 256, bl = new Float32Array(blk), br = new Float32Array(blk);
      let o = 0;
      for (const [sec, r0, r1, thr, lim] of plan) {
        const n = Math.round(sec * SR);
        for (let k = 0; k < n; k += blk) {
          const t = k / n;
          dsp.setTarget({ rpm: r0 + (r1 - r0) * t, throttle: thr, limiter: lim });
          dsp.process(bl, br);
          const m = Math.min(blk, total - o);
          L.set(bl.subarray(0, m), o); R.set(br.subarray(0, m), o);
          o += m;
        }
      }
      // demo level: the game's gain stage, then normalise the peak to -1 dB
      let pk = 0;
      for (let i = 0; i < total; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
      const k = 0.89 / Math.max(pk, 1e-6);
      for (let i = 0; i < total; i++) { L[i] *= k; R[i] *= k; }
      writeFileSync(`${dir}/${id}.wav`, wav(L, R));
      console.log(`${dir}/${id}.wav`);
    }
  }, 600_000);
});
