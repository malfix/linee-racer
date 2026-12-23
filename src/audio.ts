import {
  BlowOff, boostTarget, engineStageGain, engineTone, idleWobble, motorPartials, onLimiter, popsPerSecond,
  superchargerWhine, whistleHz, type EngineSound,
} from './engineSound';
import { createLimiter } from './audioLimiter';
import type { EngineDspConfig } from './engineDsp';
import { CuePlayer, type CueName } from './cues';
import { RivalAudio, type RivalSource, type VoiceState } from './rivalAudio';
import type { Listener } from './rivalSound';
import engineWorkletUrl from './engineWorklet.ts?worker&url';

/**
 * Synthesized car sound (Web Audio, no samples):
 *  - engine: the physical model of engineDsp.ts in an AudioWorklet. Until it
 *    has loaded (or where there is no AudioWorklet) one oscillator at the
 *    cycle frequency (rpm/120) whose waveform is the car's own firing pulse
 *    train (see engineSound.ts), soft-clipped, through the exhaust body and
 *    rasp resonances and a low-pass that opens with throttle. Turbo whistle +
 *    blow-off, supercharger whine, overrun pops, limiter cut and idle
 *    lumpiness when the engine has them; an electric car gets the partials of
 *    its motor instead of an engine
 *  - tyres: band-passed noise when a tyre goes past its grip peak
 *  - wind: low-passed noise rising with speed²
 *  - impacts: noise burst + low thump on wall hits
 *  - gear shifts: short dip of the engine
 *  - the other cars of a race: the engines of the nearest ones, by distance,
 *    side and Doppler (rivalAudio.ts), and the knock of a contact with them
 *  - event cues: start lights, best lap, flag, menu blips (cues.ts)
 *
 * Output: every car sound goes into the `sfx` bus (faded out while the game
 * is paused), then the master volume, then the limiter of audioLimiter.ts.
 * The cues join at the master volume: the pause menu and the results can
 * make them while the cars are silent.
 * The music joins at `musicInput`, after the master volume (it has its own
 * slider) and before the limiter, through a duck (quieter and duller) that
 * closes while the pause or the results are on screen.
 *
 * Browsers only allow audio after a user gesture (key, click or touch); a
 * gamepad press doesn't count. Chrome/Edge carry a gesture made in the menu
 * over to the race page, so there it starts at once; until it runs `started`
 * is false. The browser can also stop the context later (a phone call, an
 * app switch): every later gesture, and the page coming back into view, try
 * to start it again.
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

/*
 * Mix levels, set against the engine stage (engineStageGain): at a full slide
 * the squeal sits a few dB under an engine on throttle, and at 250 km/h the
 * wind about 10 dB under it.
 */
const SQUEAL_LEVEL = 0.9;
const WIND_LEVEL = 0.4;
/** music while the pause or the results are up: half as loud, low-passed */
const DUCK_GAIN = 0.5;
const DUCK_HZ = 800;

export function squealGain(slip: number, speed: number): number {
  return Math.max(0, Math.min(1, (slip - 0.95) * 2.2)) * Math.min(1, speed / 8) * SQUEAL_LEVEL;
}

export function windGain(speed: number): number {
  return Math.min(1, (speed / 70) ** 2) * WIND_LEVEL;
}

export class CarAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  /** all the car's sounds; closed while the game is paused */
  private sfx!: GainNode;
  private musicDuck!: GainNode;
  private musicLp!: BiquadFilterNode;
  private out!: AudioNode;
  private probes = new Map<AudioNode, AnalyserNode>();
  private rivals: RivalAudio | null = null;
  private cues: CuePlayer | null = null;
  /** the engine worklet module, loaded once for the player and the rivals */
  private workletLoad: Promise<boolean> | null = null;
  /** MIDI root of the song playing (the cues tune to it); set by the game */
  cueKey: () => number | null = () => null;
  /** electric car: one oscillator and gain per motor partial */
  private motor: { osc: OscillatorNode; gain: GainNode }[] = [];
  private blowOff = new BlowOff();
  /** the page is hidden and the game asked for silence: gestures do not restart the context */
  private hidden = false;
  /** called when the context starts or stops running (for an "audio off" hint) */
  onStateChange: ((running: boolean) => void) | null = null;
  private engineOsc!: OscillatorNode;
  private engineGain!: GainNode;
  private limiterDepth!: GainNode;
  private whistle!: OscillatorNode;
  private whistleGain!: GainNode;
  private boost = 0;
  private lastT = 0;
  private engineFilter!: BiquadFilterNode;
  private squeal!: GainNode;
  private squealFilter!: BiquadFilterNode;
  private wind!: GainNode;
  private kerbGain!: GainNode;
  private kerbLfo!: OscillatorNode;
  private noise!: AudioBuffer;
  private lastGear = 1;
  private lastKnock = -1;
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
    // The listeners stay for the life of the page: the browser can stop the
    // context again at any time, and only a gesture may restart it.
    const unlock = () => {
      if (!this.ctx) { try { this.init(); } catch { return; } }
      this.wake();
    };
    for (const ev of GESTURES) addEventListener(ev, unlock, true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    // hooks for the browser smoke test
    const w = window as unknown as {
      __lineeAudioState?: () => string; __lineeEnginePhysical?: () => boolean; __lineeAudioPeak?: () => number;
    };
    w.__lineeAudioState = () => this.ctx?.state ?? 'none';
    w.__lineeEnginePhysical = () => this.physical !== null;
    w.__lineeAudioPeak = () => this.outputPeak();
  }

  /** start the context again if the browser stopped it (works only inside a gesture on most browsers) */
  private wake(): void {
    const ctx = this.ctx;
    if (!ctx || this.hidden || ctx.state === 'running' || ctx.state === 'closed') return;
    void ctx.resume().catch(() => { /* not allowed yet: the next gesture tries again */ });
  }

  /** largest sample (absolute) at the output over the last few milliseconds; above 1 is clipping */
  outputPeak(): number {
    return this.ctx ? this.peakAt(this.out) : 0;
  }

  /** peak of the last 43 ms at a node of the graph (an analyser is attached at the first call) */
  private peakAt(node: AudioNode): number {
    let probe = this.probes.get(node);
    if (!probe) {
      probe = this.ctx!.createAnalyser();
      probe.fftSize = 2048;
      node.connect(probe);
      this.probes.set(node, probe);
    }
    const buf = new Float32Array(probe.fftSize);
    probe.getFloatTimeDomainData(buf);
    let m = 0;
    for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
    return m;
  }

  /** what the browser tests read: voices of the rivals, cues played, peaks at the three buses */
  debug(): { state: string; voices: VoiceState[]; cues: number; lastCue: CueName | null; peak: { out: number; rivals: number; cues: number } } {
    return {
      state: this.ctx?.state ?? 'none',
      voices: this.rivals?.state ?? [],
      cues: this.cues?.played ?? 0,
      lastCue: this.cues?.lastCue ?? null,
      peak: {
        out: this.outputPeak(),
        rivals: this.rivals ? this.peakAt(this.rivals.output) : 0,
        cues: this.cues ? this.peakAt(this.cues.output) : 0,
      },
    };
  }

  /** an event cue (cues.ts): heard also while the cars are held silent, never while muted */
  cue(name: CueName): void {
    this.cues?.play(name);
  }

  /**
   * The other cars, once per frame: `listener` is the player's car. Not
   * called in a replay (see `silenceRivals`).
   */
  updateRivals(listener: Listener, rivals: readonly RivalSource[]): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.paused) return;
    this.rivals?.update(listener, rivals);
  }

  /** no rival is heard until the next `updateRivals` (replays, the restart) */
  silenceRivals(): void {
    this.rivals?.silence();
  }

  /**
   * Contact with another car: `dv` is the speed change it gave (m/s). Two
   * cars leaning on each other touch at every frame: one knock, then quiet
   * for a quarter of a second.
   */
  knock(dv: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.paused || ctx.currentTime - this.lastKnock < 0.25) return;
    this.lastKnock = ctx.currentTime;
    this.bang(dv * 2); // as hard as the gamepad's rumble takes it
  }

  private loadWorklet(): Promise<boolean> {
    const ctx = this.ctx;
    if (!ctx || !ctx.audioWorklet) return Promise.resolve(false);
    this.workletLoad ??= ctx.audioWorklet.addModule(engineWorkletUrl).then(() => true, () => false);
    return this.workletLoad;
  }

  /**
   * Where the music connects (`new Music(ctx, audio.musicInput)`): it then
   * shares the output limiter and is ducked while the game is paused. Null
   * when there is no Web Audio.
   */
  get musicInput(): AudioNode | null {
    return this.ctx ? this.musicDuck : null;
  }

  /** the audio context (music plays on it too); null before the first gesture on old browsers */
  get context(): AudioContext | null {
    return this.ctx;
  }

  get started(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** nothing can be heard: muted by the player, or the browser has not let the sound start yet */
  get silent(): boolean {
    return this.muted || !this.started;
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

  /**
   * Pause or results on screen (true) and back (false): the car goes silent
   * in about 40 ms and its engine stops computing, the music plays on,
   * ducked. The context keeps running, so the pause menu can make sounds and
   * a song chosen there is heard.
   */
  suspend(on: boolean): void {
    this.paused = on;
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.sfx.gain.setTargetAtTime(on ? 0 : 1, t, 0.012);
    this.physical?.port.postMessage({ idle: on });
    if (on) this.rivals?.rest();
    this.musicDuck.gain.setTargetAtTime(on ? DUCK_GAIN : 1, t, 0.08);
    this.musicLp.frequency.setTargetAtTime(on ? DUCK_HZ : this.openHz(), t, 0.08);
    if (!on) this.wake();
  }

  /**
   * Page hidden (true): stop the whole context, music included, since the
   * game is frozen; shown again (false): restart it.
   */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else this.wake();
  }

  /** cutoff of the music low-pass when it is not ducking: out of the way */
  private openHz(): number {
    return Math.min(20000, (this.ctx?.sampleRate ?? 44100) * 0.45);
  }

  private masterGain(): number {
    return this.muted ? 0 : (this.volume / 10) ** 2;
  }

  private applyVolume(): void {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(this.masterGain(), this.ctx.currentTime, 0.05);
  }

  private init(): void {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    ctx.onstatechange = () => this.onStateChange?.(ctx.state === 'running');
    // output stage: sfx → master volume → limiter ← duck ← music
    const limiter = createLimiter(ctx);
    this.out = limiter.output;
    this.out.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.masterGain(); // at once: no glide from 1 at the start
    this.master.connect(limiter.input);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.paused ? 0 : 1;
    this.sfx.connect(this.master);
    this.musicDuck = ctx.createGain();
    this.musicDuck.gain.value = this.paused ? DUCK_GAIN : 1;
    this.musicLp = ctx.createBiquadFilter();
    this.musicLp.type = 'lowpass';
    this.musicLp.Q.value = 0.7;
    this.musicLp.frequency.value = this.paused ? DUCK_HZ : this.openHz();
    this.musicDuck.connect(this.musicLp).connect(limiter.input);
    this.cues = new CuePlayer(ctx, this.master);
    this.cues.key = () => this.cueKey();
    this.rivals = new RivalAudio(ctx, this.sfx, () => this.loadWorklet());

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
    // rev limiter: a square LFO chops the level while the ignition is being cut
    const revLimiter = ctx.createGain();
    const limiterLfo = ctx.createOscillator();
    limiterLfo.type = 'square';
    limiterLfo.frequency.value = 17;
    this.limiterDepth = ctx.createGain();
    this.limiterDepth.gain.value = 0;
    limiterLfo.connect(this.limiterDepth).connect(revLimiter.gain);
    limiterLfo.start();
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(shaper).connect(body).connect(rasp).connect(this.engineFilter)
      .connect(revLimiter).connect(this.engineGain).connect(this.sfx);

    // ---- electric motor: a few sine partials instead of an engine ----
    if (this.sound.electric) {
      for (let i = 0; i < motorPartials(this.sound, 0, 0).length; i++) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const gain = ctx.createGain();
        gain.gain.value = 0;
        osc.connect(gain).connect(this.sfx);
        osc.start();
        this.motor.push({ osc, gain });
      }
    }

    // ---- the physical engine (engineDsp.ts) in the audio thread; it takes over when loaded ----
    if (this.dspCfg && !this.sound.electric) {
      const cfg = this.dspCfg;
      void this.loadWorklet().then((ok) => {
        if (!ok) return; // no AudioWorklet: the oscillator engine stays
        const node = new AudioWorkletNode(ctx, 'linee-engine', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { cfg } });
        const g = ctx.createGain();
        g.gain.value = engineStageGain(this.sound);
        node.connect(g).connect(this.sfx);
        this.physical = node;
        if (this.paused) node.port.postMessage({ idle: true });
        this.engineGain.gain.cancelScheduledValues(ctx.currentTime);
        this.engineGain.gain.setValueAtTime(0, ctx.currentTime);
      });
    }

    // ---- turbo whistle (silent on aspirated engines) ----
    this.whistle = ctx.createOscillator();
    this.whistle.type = 'sine';
    this.whistle.frequency.value = 2000;
    this.whistleGain = ctx.createGain();
    this.whistleGain.gain.value = 0;
    this.whistle.connect(this.whistleGain).connect(this.sfx);
    this.whistle.start();

    // ---- tyres ----
    this.squealFilter = ctx.createBiquadFilter();
    this.squealFilter.type = 'bandpass';
    this.squealFilter.frequency.value = 1400;
    this.squealFilter.Q.value = 7;
    this.squeal = ctx.createGain();
    this.squeal.gain.value = 0;
    noiseSrc().connect(this.squealFilter).connect(this.squeal).connect(this.sfx);

    // ---- wind ----
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 700;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    noiseSrc().connect(windFilter).connect(this.wind).connect(this.sfx);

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
    noiseSrc().connect(kerbFilter).connect(kerbMod).connect(this.kerbGain).connect(this.sfx);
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
    src.connect(lp).connect(g).connect(this.sfx);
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
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random());
    src.stop(t + length + 0.05);
  }

  update(s: SoundState): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.paused) return;
    const t = ctx.currentTime;
    const dt = Math.min(0.1, Math.max(0, t - this.lastT));
    this.lastT = t;
    const snd = this.sound;
    const tone = engineTone(snd, s.rpm, s.throttle);
    const wobble = idleWobble(snd, s.rpm) * (Math.random() * 2 - 1);
    this.engineOsc.frequency.setTargetAtTime(tone.cycleHz * (1 + wobble), t, 0.015);
    this.engineFilter.frequency.setTargetAtTime(tone.cutoff, t, 0.04);
    this.limiterDepth.gain.setTargetAtTime(onLimiter(snd, s.rpm, s.throttle) ? 0.45 : 0, t, 0.01);

    if (snd.supercharged) {
      // supercharger: driven by the crank, so the whine follows the revs at once
      const whine = superchargerWhine(snd, s.rpm, s.throttle);
      this.whistle.frequency.setTargetAtTime(whine.hz, t, 0.02);
      this.whistleGain.gain.setTargetAtTime(whine.gain, t, 0.03);
    } else {
      // turbo: spools up slowly, drops fast; lifting on boost dumps it through the blow-off valve
      const target = boostTarget(snd, s.rpm, s.throttle);
      const tau = target > this.boost ? 0.45 : 0.12;
      const dumped = this.blowOff.step(t, s.throttle, this.boost, s.shifting);
      this.boost += (target - this.boost) * Math.min(1, dt / tau);
      if (snd.turboSpoolRpm !== null && dumped > 0) this.burst(0.22 * dumped, 'bandpass', 3200, 0.3);
      this.whistle.frequency.setTargetAtTime(whistleHz(snd, s.rpm, this.boost), t, 0.05);
      this.whistleGain.gain.setTargetAtTime(0.045 * this.boost ** 2, t, 0.05);
    }

    if (snd.electric) {
      const partials = motorPartials(snd, s.rpm, s.throttle);
      for (let i = 0; i < this.motor.length; i++) {
        this.motor[i].osc.frequency.setTargetAtTime(Math.max(1, partials[i].hz), t, 0.02);
        this.motor[i].gain.gain.setTargetAtTime(partials[i].gain, t, 0.04);
      }
    }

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
    this.engineGain.gain.setTargetAtTime(this.physical || snd.electric ? 0 : tone.gain * dip, t, s.shifting ? 0.01 : 0.05);

    this.squeal.gain.setTargetAtTime(squealGain(s.slip, s.speed), t, 0.04);
    this.squealFilter.frequency.setTargetAtTime(1150 + Math.min(1, s.slip - 0.9) * 700, t, 0.05);

    this.wind.gain.setTargetAtTime(windGain(s.speed), t, 0.2);

    if (s.impact > 1.5) this.bang(s.impact);

    // kerb: rumble pulsing at the rib rate (ribs every 1.2 m)
    this.kerbGain.gain.setTargetAtTime(Math.min(1, s.kerb) * Math.min(1, s.speed / 6) * 0.35, t, 0.02);
    this.kerbLfo.frequency.setTargetAtTime(Math.max(2, s.speed / 1.2), t, 0.05);
  }
}
