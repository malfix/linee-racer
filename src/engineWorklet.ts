/**
 * AudioWorklet: runs the physical engine (engineDsp.ts) in the audio thread.
 * Loaded by audio.ts as a module (`?worker&url`), one processor per car
 * heard: the player's and the nearest rivals' (rivalAudio.ts).
 * Messages from the game: { rpm, throttle, limiter, shifting } once per rendered frame,
 * and { idle: true | false } when the game pauses and resumes.
 */
import { EngineDsp, type EngineDspConfig, type EngineInput } from './engineDsp';

// the worklet global scope (not in the DOM typings)
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor(options?: unknown);
}
type Options = { processorOptions: { cfg: EngineDspConfig; seed?: number } };
declare function registerProcessor(name: string, ctor: new (options: Options) => AudioWorkletProcessor): void;

class EngineProcessor extends AudioWorkletProcessor {
  private dsp: EngineDsp;
  constructor(options: Options) {
    super(options);
    this.dsp = new EngineDsp(sampleRate, options.processorOptions.cfg, options.processorOptions.seed);
    this.port.onmessage = (e: MessageEvent<EngineInput | { idle: boolean }>) => {
      if ('idle' in e.data) this.dsp.setIdle(e.data.idle);
      else this.dsp.setTarget(e.data);
    };
  }
  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0];
    if (out && out[0]) this.dsp.process(out[0], out[1] ?? out[0]);
    return true;
  }
}

registerProcessor('linee-engine', EngineProcessor);
