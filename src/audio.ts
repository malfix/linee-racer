/**
 * Synthesized car sound (Web Audio, no samples):
 *  - engine: sawtooth at the 4-cylinder firing frequency (rpm/30 Hz) + a
 *    sub-octave for body + an octave for bite, soft-clipped, through a
 *    low-pass that opens with throttle (full and raspy on power, dull on overrun)
 *  - tyres: band-passed noise when a tyre goes past its grip peak
 *  - wind: low-passed noise rising with speed²
 *  - impacts: noise burst + low thump on wall hits
 *  - gear shifts: short dip of the engine
 *
 * Browsers only allow audio after a user gesture (key or click on the page);
 * a gamepad press doesn't count. Until then `started` is false.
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

/** Pure mapping engine state → tone parameters (testable). */
export function engineTone(rpm: number, throttle: number): { freq: number; cutoff: number; gain: number } {
  const freq = Math.max(20, rpm / 30); // 4-stroke 4-cylinder: 2 firings per rev
  const cutoff = 250 + freq * 2.5 + throttle * 2600;
  const gain = 0.14 + 0.2 * throttle + 0.06 * Math.min(1, rpm / 7000);
  return { freq, cutoff, gain };
}

export function squealGain(slip: number, speed: number): number {
  return Math.max(0, Math.min(1, (slip - 0.95) * 2.2)) * Math.min(1, speed / 8) * 0.28;
}

export class CarAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private oscs: OscillatorNode[] = [];
  private engineGain!: GainNode;
  private engineFilter!: BiquadFilterNode;
  private squeal!: GainNode;
  private squealFilter!: BiquadFilterNode;
  private wind!: GainNode;
  private kerbGain!: GainNode;
  private kerbLfo!: OscillatorNode;
  private noise!: AudioBuffer;
  private lastGear = 1;
  private muted = false;

  constructor(private volume: number) {
    const start = () => this.init();
    addEventListener('keydown', start, { once: true });
    addEventListener('pointerdown', start, { once: true });
    // hook for the browser smoke test
    (window as unknown as { __lineeAudioState?: () => string }).__lineeAudioState = () => this.ctx?.state ?? 'none';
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

    // ---- engine ----
    const mix = ctx.createGain();
    const parts: [OscillatorType, number, number][] = [['sawtooth', 1, 0.5], ['square', 0.5, 0.35], ['sawtooth', 2.003, 0.18]];
    for (const [type, mult, g] of parts) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = 33 * mult;
      (o as OscillatorNode & { mult?: number }).mult = mult;
      const gn = ctx.createGain();
      gn.gain.value = g;
      o.connect(gn).connect(mix);
      o.start();
      this.oscs.push(o);
    }
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(2.2 * x);
    }
    shaper.curve = curve;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.Q.value = 1.2;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    mix.connect(shaper).connect(this.engineFilter).connect(this.engineGain).connect(this.master);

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

  update(s: SoundState): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const tone = engineTone(s.rpm, s.throttle);
    for (const o of this.oscs) {
      const mult = (o as OscillatorNode & { mult?: number }).mult ?? 1;
      o.frequency.setTargetAtTime(tone.freq * mult, t, 0.015);
    }
    this.engineFilter.frequency.setTargetAtTime(tone.cutoff, t, 0.04);
    // gear change: brief dip, the next gear comes in at lower revs
    const dip = s.shifting || s.gear !== this.lastGear ? 0.35 : 1;
    this.lastGear = s.gear;
    this.engineGain.gain.setTargetAtTime(tone.gain * dip, t, s.shifting ? 0.01 : 0.05);

    this.squeal.gain.setTargetAtTime(squealGain(s.slip, s.speed), t, 0.04);
    this.squealFilter.frequency.setTargetAtTime(1150 + Math.min(1, s.slip - 0.9) * 700, t, 0.05);

    this.wind.gain.setTargetAtTime(Math.min(0.25, (s.speed / 70) ** 2 * 0.25), t, 0.2);

    if (s.impact > 1.5) this.bang(s.impact);

    // kerb: rumble pulsing at the rib rate (ribs every 1.2 m)
    this.kerbGain.gain.setTargetAtTime(Math.min(1, s.kerb) * Math.min(1, s.speed / 6) * 0.35, t, 0.02);
    this.kerbLfo.frequency.setTargetAtTime(Math.max(2, s.speed / 1.2), t, 0.05);
  }
}
