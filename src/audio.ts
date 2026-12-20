import {
  boostTarget, engineTone, idleWobble, onLimiter, popsPerSecond, whistleHz, type EngineSound,
} from './engineSound';
import type { EngineDspConfig } from './engineDsp';
import engineWorkletUrl from './engineWorklet.ts?worker&url';

/**
 * Synthesized car sound (Web Audio, no samples):
 *  - engine: one oscillator at the cycle frequency (rpm/120) whose waveform is
 *    the car's own firing pulse train (see engineSound.ts), soft-clipped,
 *    through the exhaust body and rasp resonances and a low-pass that opens
 *    with throttle; turbo whistle + blow-off, overrun pops, limiter cut and
 *    idle lumpiness when the engine has them
 *  - tyres: band-passed noise when a tyre goes past its grip peak
 *  - wind: low-passed noise rising with speed²
 *  - impacts: noise burst + low thump on wall hits
 *  - gear shifts: short dip of the engine
 *
 * Browsers only allow audio after a user gesture (key, click or touch); a
 * gamepad press doesn't count. Chrome/Edge carry a gesture made in the menu
 * over to the race page, so there it starts at once; until it runs `started`
 * is false.
 */

export interface SoundState {
  rpm: number;
  /** 0..1 */
  throttle: number;
  gear: number;
  shifting: boolean;
  /** m/s */
  speed: number;
  /** worst tyre combined slip (1 = peak) */
  slip: number;
  /** speed of a wall hit this frame (m/s), 0 if none */
  impact: number;
  /** wheels on a kerb, 0..1 */
  kerb: number;
}

/** events that count as a user gesture for the browser's autoplay policy */
const GESTURES = ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click'] as const;

export function squealGain(slip: number, speed: number): number {
  return Math.max(0, Math.min(1, (slip - 0.95) * 2.2)) * Math.min(1, speed / 8) * 0.28;
}

export class CarAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engineOsc!: OscillatorNode;
  private engineGain!: GainNode;
  private limiterDepth!: GainNode;
  private whistle!: OscillatorNode;
  private whistleGain!: GainNode;
  private boost = 0;
  private lastThrottle = 0;
  private lastT = 0;
  private engineFilter!: BiquadFilterNode;
  private squeal!: GainNode;
  private squealFilter!: BiquadFilterNode;
  private wind!: GainNode;
  private kerbGain!: GainNode;
  private kerbLfo!: OscillatorNode;
  private noise!: AudioBuffer;
  private lastGear = 1;
  private muted = false;
  /** the physical engine (AudioWorklet), once loaded; until then the oscillator engine plays */
  private physical: AudioWorkletNode | null = null;
  private paused = false;

  constructor(private volume: number, private sound: EngineSound, private dspCfg?: EngineDspConfig) {
    // Build the graph right away: Chrome/Edge remember a click or key in the
    // menu across the same-site navigation that starts the race, so the
    // context is already running. Elsewhere it starts suspended and the first
    // gesture on this page resumes it.
    try { this.init(); } catch { /* no Web Audio */ }
    const resume = () => {
      if (!this.ctx) { try { this.init(); } catch { return; } }
      const ctx = this.ctx!;
      if (ctx.state === 'running') { stop(); return; }
      if (this.paused) return;
      void ctx.resume().then(() => { if (ctx.state === 'running') stop(); });
    };
    const stop = () => { for (const ev of GESTURES) removeEventListener(ev, resume, true); };
    for (const ev of GESTURES) addEventListener(ev, resume, true);
    // hook for the browser smoke test
    (window as unknown as { __lineeAudioState?: () => string }).__lineeAudioState = () => this.ctx?.state ?? 'none';
    (window as unknown as { __lineeEnginePhysical?: () => boolean }).__lineeEnginePhysical = () => this.physical !== null;
  }

  /** the audio context (music plays on it too); null before the first gesture on old browsers */
  get context(): AudioContext | null {
    return this.ctx;
  }

  get started(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyVolume();
    return this.muted;
  }

  setVolume(v: number): void {
    this.volume = v;
    this.applyVolume();
  }

  /** pause: silence everything (keeps the graph) */
  suspend(on: boolean): void {
    this.paused = on;
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private applyVolume(): void {
    if (!this.ctx) return;
    const v = this.muted ? 0 : (this.volume / 10) ** 2;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  private init(): void {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.applyVolume();

    // white noise, 2 s loop
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noiseSrc = () => {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      s.start();
      return s;
    };

    // ---- engine: the car's own firing pulse train ----
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.setPeriodicWave(ctx.createPeriodicWave(this.sound.real, this.sound.imag));
    this.engineOsc.frequency.value = this.sound.idleRpm / 120;
    this.engineOsc.start();
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(2.2 * x);
    }
    shaper.curve = curve;
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = this.sound.bodyHz;
    body.Q.value = 1.1;
    body.gain.value = this.sound.bodyDb;
    const rasp = ctx.createBiquadFilter();
    rasp.type = 'peaking';
    rasp.frequency.value = this.sound.raspHz;
    rasp.Q.value = 1.6;
    rasp.gain.value = this.sound.raspDb;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.Q.value = 1.2;
    // limiter: a square LFO chops the level while the ignition is being cut
    const limiter = ctx.createGain();
    const limiterLfo = ctx.createOscillator();
    limiterLfo.type = 'square';
    limiterLfo.frequency.value = 17;
    this.limiterDepth = ctx.createGain();
    this.limiterDepth.gain.value = 0;
    limiterLfo.connect(this.limiterDepth).connect(limiter.gain);
    limiterLfo.start();
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(shaper).connect(body).connect(rasp).connect(this.engineFilter)
      .connect(limiter).connect(this.engineGain).connect(this.master);

    // ---- the physical engine (engineDsp.ts) in the audio thread; it takes over when loaded ----
    if (this.dspCfg && ctx.audioWorklet) {
      const cfg = this.dspCfg;
      ctx.audioWorklet.addModule(engineWorkletUrl).then(() => {
        const node = new AudioWorkletNode(ctx, 'linee-engine', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { cfg } });
        const g = ctx.createGain();
        g.gain.value = 2.2 * this.sound.loudness;
        node.connect(g).connect(this.master);
        this.physical = node;
        this.engineGain.gain.cancelScheduledValues(ctx.currentTime);
        this.engineGain.gain.setValueAtTime(0, ctx.currentTime);
      }).catch(() => { /* no AudioWorklet: the oscillator engine stays */ });
    }

    // ---- turbo whistle (silent on aspirated engines) ----
    this.whistle = ctx.createOscillator();
    this.whistle.type = 'sine';
    this.whistle.frequency.value = 2000;
    this.whistleGain = ctx.createGain();
    this.whistleGain.gain.value = 0;
    this.whistle.connect(this.whistleGain).connect(this.master);
    this.whistle.start();

    // ---- tyres ----
    this.squealFilter = ctx.createBiquadFilter();
    this.squealFilter.type = 'bandpass';
    this.squealFilter.frequency.value = 1400;
    this.squealFilter.Q.value = 7;
    this.squeal = ctx.createGain();
    this.squeal.gain.value = 0;
    noiseSrc().connect(this.squealFilter).connect(this.squeal).connect(this.master);

    // ---- wind ----
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 700;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    noiseSrc().connect(windFilter).connect(this.wind).connect(this.master);

    // ---- kerb rumble: low noise, amplitude-modulated at the rib rate ----
    const kerbFilter = ctx.createBiquadFilter();
    kerbFilter.type = 'lowpass';
    kerbFilter.frequency.value = 260;
    const kerbMod = ctx.createGain();
    kerbMod.gain.value = 0.5;
    this.kerbLfo = ctx.createOscillator();
    this.kerbLfo.type = 'square';
    this.kerbLfo.frequency.value = 10;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.5;
    this.kerbLfo.connect(lfoDepth).connect(kerbMod.gain);
    this.kerbLfo.start();
    this.kerbGain = ctx.createGain();
    this.kerbGain.gain.value = 0;
    noiseSrc().connect(kerbFilter).connect(kerbMod).connect(this.kerbGain).connect(this.master);
  }

  private bang(strength: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(1, strength / 12) * 0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    src.connect(lp).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + 0.4);
    const thump = ctx.createOscillator();
    thump.frequency.setValueAtTime(90, t);
    thump.frequency.exponentialRampToValueAtTime(35, t + 0.25);
    thump.connect(g);
    thump.start(t);
    thump.stop(t + 0.3);
  }

  /** short filtered noise burst: turbo blow-off (high, hissy) or exhaust pop (low, punchy) */
  private burst(gain: number, type: BiquadFilterType, freq: number, length: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + length);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = type === 'bandpass' ? 1.5 : 0.8;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + length + 0.05);
  }

  update(s: SoundState): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const dt = Math.min(0.1, Math.max(0, t - this.lastT));
    this.lastT = t;
    const snd = this.sound;
    const tone = engineTone(snd, s.rpm, s.throttle);
    const wobble = idleWobble(snd, s.rpm) * (Math.random() * 2 - 1);
    this.engineOsc.frequency.setTargetAtTime(tone.cycleHz * (1 + wobble), t, 0.015);
    this.engineFilter.frequency.setTargetAtTime(tone.cutoff, t, 0.04);
    this.limiterDepth.gain.setTargetAtTime(onLimiter(snd, s.rpm, s.throttle) ? 0.45 : 0, t, 0.01);

    // turbo: spools up slowly, drops fast; lifting on boost dumps it through the blow-off valve
    const target = boostTarget(snd, s.rpm, s.throttle);
    const tau = target > this.boost ? 0.45 : 0.12;
    const boostBefore = this.boost;
    this.boost += (target - this.boost) * Math.min(1, dt / tau);
    if (snd.turboSpoolRpm !== null && this.lastThrottle > 0.6 && s.throttle < 0.2 && boostBefore > 0.45) {
      this.burst(0.22 * boostBefore, 'bandpass', 3200, 0.3);
    }
    this.whistle.frequency.setTargetAtTime(whistleHz(snd, s.rpm, this.boost), t, 0.05);
    this.whistleGain.gain.setTargetAtTime(0.045 * this.boost ** 2, t, 0.05);
    this.lastThrottle = s.throttle;

    if (this.physical) {
      this.physical.port.postMessage({ rpm: s.rpm, throttle: s.throttle, limiter: onLimiter(snd, s.rpm, s.throttle), shifting: s.shifting });
    }
    // overrun pops (random, Poisson-like); the physical engine makes its own
    if (!this.physical && Math.random() < popsPerSecond(snd, s.rpm, s.throttle) * dt) {
      this.burst(0.3 + 0.3 * Math.random(), 'lowpass', 700 + Math.random() * 900, 0.09);
    }
    // gear change: brief dip, the next gear comes in at lower revs
    const dip = s.shifting || s.gear !== this.lastGear ? 0.35 : 1;
    this.lastGear = s.gear;
    this.engineGain.gain.setTargetAtTime(this.physical ? 0 : tone.gain * dip, t, s.shifting ? 0.01 : 0.05);

    this.squeal.gain.setTargetAtTime(squealGain(s.slip, s.speed), t, 0.04);
    this.squealFilter.frequency.setTargetAtTime(1150 + Math.min(1, s.slip - 0.9) * 700, t, 0.05);

    this.wind.gain.setTargetAtTime(Math.min(0.25, (s.speed / 70) ** 2 * 0.25), t, 0.2);

    if (s.impact > 1.5) this.bang(s.impact);

    // kerb: rumble pulsing at the rib rate (ribs every 1.2 m)
    this.kerbGain.gain.setTargetAtTime(Math.min(1, s.kerb) * Math.min(1, s.speed / 6) * 0.35, t, 0.02);
    this.kerbLfo.frequency.setTargetAtTime(Math.max(2, s.speed / 1.2), t, 0.05);
  }
}
