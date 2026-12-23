import { engineStageGain, motorPartials, onLimiter, type EngineSound } from './engineSound';
import type { EngineDspConfig } from './engineDsp';
import { RIVAL, rivalMix, VoiceAllocator, type Listener, type Mover, type RivalMix } from './rivalSound';

/**
 * The engines of the other cars (Web Audio side of rivalSound.ts).
 *
 * A few voices, each playing the nearest rivals: the same physical engine as
 * the player's (engineDsp.ts in an AudioWorklet, built from that rival's own
 * engine; an electric car gets the partials of its motor) without the extras
 * (turbo whistle, blow-off), then the air (low-pass), the distance (gain) and
 * the side (pan). The Doppler shift scales the revs sent to the engine. A
 * voice without a car in range stops computing.
 *
 * Without AudioWorklet the combustion rivals are silent.
 */

/** what a rival sounds like and where it is, refreshed by the game every frame */
export interface RivalSource extends Mover {
  /** same key = same engine (the voice is rebuilt when it changes) */
  key: string;
  sound: EngineSound;
  cfg: EngineDspConfig;
  rpm: number;
  /** engine load 0..1 */
  load: number;
  shifting: boolean;
}

/** what a voice is doing (debug hook, browser tests) */
export interface VoiceState {
  /** index of the rival played, −1 = free */
  rival: number;
  dist: number;
  gain: number;
  pan: number;
  doppler: number;
}

/** no two engines turn at exactly the same speed: without it four identical cars idling on the grid beat against each other */
const DETUNE = 0.006;

class Voice {
  readonly state: VoiceState = { rival: -1, dist: 0, gain: 0, pan: 0, doppler: 1 };
  private lp: BiquadFilterNode;
  private gain: GainNode;
  private pan: StereoPannerNode | null;
  private key = '';
  private node: AudioWorkletNode | null = null;
  private stage: GainNode | null = null;
  private motor: { osc: OscillatorNode; gain: GainNode }[] = [];
  private idle = false;

  constructor(private ctx: AudioContext, dest: AudioNode, private index: number, private worklet: () => Promise<boolean>) {
    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.Q.value = 0.5;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    this.lp.connect(this.gain);
    if (this.pan) this.gain.connect(this.pan).connect(dest);
    else this.gain.connect(dest);
  }

  /** build the sound source for this engine (once per engine) */
  private setEngine(src: RivalSource): void {
    if (src.key === this.key) return;
    this.key = src.key;
    this.node?.disconnect();
    this.stage?.disconnect();
    this.node = this.stage = null;
    for (const m of this.motor) { m.osc.stop(); m.gain.disconnect(); }
    this.motor = [];
    this.idle = false;
    const ctx = this.ctx;
    if (src.sound.electric) {
      for (let i = 0; i < motorPartials(src.sound, 0, 0).length; i++) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const gain = ctx.createGain();
        gain.gain.value = 0;
        osc.connect(gain).connect(this.lp);
        osc.start();
        this.motor.push({ osc, gain });
      }
      return;
    }
    const { key, cfg, sound } = src;
    void this.worklet().then((ok) => {
      if (!ok || this.key !== key) return;
      // its own noise and crank phase: identical engines must not play the same samples
      this.node = new AudioWorkletNode(ctx, 'linee-engine', {
        numberOfInputs: 0, outputChannelCount: [2], processorOptions: { cfg, seed: 1000 + 7919 * (this.index + 1) },
      });
      this.stage = ctx.createGain();
      this.stage.gain.value = engineStageGain(sound);
      this.node.connect(this.stage).connect(this.lp);
      if (this.state.rival < 0) this.rest();
    });
  }

  play(rival: number, src: RivalSource, mix: RivalMix, t: number): void {
    this.setEngine(src);
    const s = this.state;
    s.rival = rival; s.dist = mix.dist; s.gain = mix.gain; s.pan = mix.pan; s.doppler = mix.doppler;
    this.gain.gain.setTargetAtTime(mix.gain, t, 0.06);
    this.pan?.pan.setTargetAtTime(mix.pan, t, 0.06);
    this.lp.frequency.setTargetAtTime(Math.min(mix.cutoff, this.ctx.sampleRate * 0.45), t, 0.1);
    const heard = src.rpm * mix.doppler * (1 + DETUNE * (this.index + 1));
    if (this.node) {
      if (this.idle) { this.idle = false; this.node.port.postMessage({ idle: false }); }
      this.node.port.postMessage({ rpm: heard, throttle: src.load, limiter: onLimiter(src.sound, src.rpm, src.load), shifting: src.shifting });
    }
    if (this.motor.length) {
      const partials = motorPartials(src.sound, src.rpm, src.load);
      for (let i = 0; i < this.motor.length; i++) {
        this.motor[i].osc.frequency.setTargetAtTime(Math.max(1, partials[i].hz * mix.doppler), t, 0.02);
        this.motor[i].gain.gain.setTargetAtTime(partials[i].gain, t, 0.04);
      }
    }
  }

  /** no car to play: fade out */
  free(t: number): void {
    if (this.state.rival < 0) return;
    this.state.rival = -1;
    this.state.gain = 0;
    this.gain.gain.setTargetAtTime(0, t, 0.03);
    this.rest();
  }

  /** stop computing (the engine fades out by itself) */
  rest(): void {
    if (this.node && !this.idle) { this.idle = true; this.node.port.postMessage({ idle: true }); }
    for (const m of this.motor) m.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
  }
}

export class RivalAudio {
  private alloc = new VoiceAllocator();
  private voices: Voice[] = [];
  private bus: GainNode;
  private dist: number[] = [];
  private mix: RivalMix = { dist: 0, gain: 0, pan: 0, doppler: 1, cutoff: 0 };

  /** `worklet` resolves to true once the engine worklet module is loaded */
  constructor(private ctx: AudioContext, dest: AudioNode, worklet: () => Promise<boolean>) {
    this.bus = ctx.createGain();
    this.bus.connect(dest);
    for (let v = 0; v < RIVAL.voices; v++) this.voices.push(new Voice(ctx, this.bus, v, worklet));
  }

  /** where the rivals come out (level probes) */
  get output(): AudioNode {
    return this.bus;
  }

  get state(): VoiceState[] {
    return this.voices.map((v) => v.state);
  }

  /** one frame: who is heard, how loud, from where */
  update(listener: Listener, rivals: readonly RivalSource[]): void {
    const t = this.ctx.currentTime;
    this.dist.length = rivals.length;
    for (let r = 0; r < rivals.length; r++) this.dist[r] = Math.hypot(rivals[r].x - listener.x, rivals[r].z - listener.z);
    const slots = this.alloc.assign(this.dist);
    for (let v = 0; v < this.voices.length; v++) {
      const r = slots[v];
      if (r < 0) this.voices[v].free(t);
      else this.voices[v].play(r, rivals[r], rivalMix(listener, rivals[r], this.mix), t);
    }
  }

  /** nobody to hear (a replay, the cars back on the grid) */
  silence(): void {
    this.alloc.clear();
    const t = this.ctx.currentTime;
    for (const v of this.voices) v.free(t);
  }

  /** game paused: the engines stop computing until the next `update` */
  rest(): void {
    for (const v of this.voices) v.rest();
  }
}
