/**
 * Output limiter: the last stage before the speakers, shared by the car
 * sounds and the music. Levels are set so that it does nothing in normal
 * play; it is there for wall bangs and for the sum of everything at full
 * volume, which would otherwise clip.
 */

export const LIMITER = {
  /** dB below full scale where it starts to hold the level */
  threshold: -3,
  ratio: 20,
  /** s */
  attack: 0.002,
  /** s */
  release: 0.1,
} as const;

/**
 * A DynamicsCompressorNode adds a fixed make-up gain that depends only on its
 * settings (Web Audio spec: the inverse of the gain it gives a full-scale
 * signal, to the power 0.6). This is that gain in dB for a hard knee, so it
 * can be taken out again and the limiter stays at unity below the threshold.
 */
export function limiterMakeupDb(thresholdDb: number, ratio: number): number {
  const fullScaleOutDb = thresholdDb - thresholdDb / ratio; // 0 dBFS in → this out
  return -0.6 * fullScaleOutDb;
}

/**
 * Steady-state level out of the limiter (dB, make-up removed) for a level in:
 * unity up to the threshold, then `ratio` dB in for one dB out.
 */
export function limiterOutDb(inDb: number, thresholdDb: number = LIMITER.threshold, ratio: number = LIMITER.ratio): number {
  return inDb <= thresholdDb ? inDb : thresholdDb + (inDb - thresholdDb) / ratio;
}

/** The limiter as a pair of nodes: connect sources to `input`, and `output` onwards. */
export function createLimiter(ctx: BaseAudioContext): { input: AudioNode; output: AudioNode } {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = LIMITER.threshold;
  comp.knee.value = 0;
  comp.ratio.value = LIMITER.ratio;
  comp.attack.value = LIMITER.attack;
  comp.release.value = LIMITER.release;
  const trim = ctx.createGain();
  trim.gain.value = Math.pow(10, -limiterMakeupDb(LIMITER.threshold, LIMITER.ratio) / 20);
  comp.connect(trim);
  return { input: comp, output: trim };
}
