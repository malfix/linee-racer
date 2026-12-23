import type { EngineSpec } from './engineSound';

/**
 * Physical engine sound, sample by sample (runs in an AudioWorklet; pure, so
 * it is also tested offline).
 *
 * A virtual crankshaft turns at the engine's rpm. Each cylinder fires at its
 * own crank angle of the 720° four-stroke cycle; the firing is a short
 * pressure pulse (stronger with load, a little different every cycle, like a
 * real engine) sent into the exhaust of its bank. Each exhaust is a digital
 * waveguide: a header and a tailpipe are delay lines whose round trips, with
 * the inverted reflection at the open end and the losses of a one-pole
 * low-pass, give the pipe resonances that make an engine sound like an
 * engine and not like an oscillator. Then a muffler (low-pass that opens
 * with the throttle and with a freer exhaust) and the body resonance.
 *
 * On top: intake roar (band-passed noise puffs at each intake stroke, with
 * the throttle), mechanical noise rising with rpm, afterfire pops on a closed
 * throttle at high revs (free exhausts), ignition cut at the rev limiter and
 * during gear changes. Bank 0 is panned left, bank 1 right.
 *
 * The pressure pulse lasts as long as the exhaust valve lets it: 6 ms at low
 * revs, a fixed share of the cycle once the cycle gets shorter than that
 * (otherwise the pulses of a 19000 rpm V10 pile up into a constant level and
 * the note drowns in its own combustion noise). After the soft clip the level
 * rises with revs, as a real engine at wide-open throttle does.
 */

export interface EngineDspConfig {
  cylinders: number;
  /** firing angle (0..1 of the 720° cycle) and bank of each cylinder, in firing order */
  firings: { phase: number; bank: 0 | 1; amp: number }[];
  /** engine displacement, litres */
  displacement: number;
  /** 0 quiet road … 1 open race exhaust */
  exhaust: number;
  idleRpm: number;
  redlineRpm: number;
  /** two separate exhausts (V and boxer engines) */
  twoBanks: boolean;
  /** afterfire pops per second at high revs on a closed throttle (0 = none) */
  popRate: number;
  /** body resonance (Hz) */
  bodyHz: number;
}

export interface EngineInput {
  rpm: number;
  /** 0..1 */
  throttle: number;
  /** ignition being cut at the limiter */
  limiter?: boolean;
  /** clutch out / ignition cut for a gear change */
  shifting?: boolean;
}

/** pressure pulses that can sound at once (a V16 at its redline overlaps about ten) */
const MAX_VOICES = 64;

/** longest pressure pulse (s): the blowdown of a slow-turning engine */
const PULSE_SECONDS = 0.006;
/** the pulse never lasts longer than this share of the 720° cycle (the exhaust valve is open about a third of it) */
const PULSE_CYCLE_SHARE = 0.3;

/** how fast the pulse table is read at this rpm (1 = the full 6 ms pulse) */
export function pulseRate(rpm: number): number {
  const cycle = 120 / Math.max(1, rpm);
  return Math.max(1, PULSE_SECONDS / (PULSE_CYCLE_SHARE * cycle));
}

const REV_FLOOR = 0.4;
const REV_POWER = 3;
/**
 * Loudness with revs (0..1, applied after the soft clip so the timbre does
 * not change): a real engine at full throttle gains several dB from mid revs
 * to the redline; `rev` is rpm / redline.
 */
export function revLevel(rev: number): number {
  const r = Math.max(0, Math.min(1, rev));
  return REV_FLOOR + (1 - REV_FLOOR) * Math.pow(r, REV_POWER);
}

/**
 * The controls arrive once per rendered frame; each new value is reached with
 * a straight ramp as long as the time since the previous message, so the
 * pitch glides instead of moving in frame-sized steps, whatever the display
 * rate (30, 60, 120 Hz).
 */
export class ControlRamp {
  value: number;
  private step = 0;
  private left = 0;
  constructor(initial: number) { this.value = initial; }
  /** head for `target` over `samples` samples */
  to(target: number, samples: number): void {
    this.left = Math.max(1, Math.round(samples));
    this.step = (target - this.value) / this.left;
  }
  /** advance one sample */
  tick(): number {
    if (this.left > 0) { this.value += this.step; this.left--; }
    return this.value;
  }
}
/** shortest and longest control ramp, in samples (one audio block … 0.1 s at 48 kHz) */
export const RAMP_MIN = 128, RAMP_MAX = 4800;

/** fade to and from silence when the game pauses (s) */
const IDLE_FADE = 0.04;

/** level into the final soft clip */
export let DRIVE = 0.35;
/** tests: try another drive */
export function setDrive(d: number): void { DRIVE = d; }

/** Bank of each firing for the classic crossplane V8 order 1-8-4-3-6-5-7-2 (L = 0, R = 1). */
const CROSSPLANE_BANKS: (0 | 1)[] = [0, 1, 0, 0, 1, 1, 1, 0];

/** the DSP configuration of an engine, from what it is */
export function engineDspConfig(spec: EngineSpec, idleRpm: number, redlineRpm: number): EngineDspConfig {
  const n = spec.cylinders;
  const twoBanks = spec.layout !== 'linea' && n >= 4;
  const firings: EngineDspConfig['firings'] = [];
  for (let i = 0; i < n; i++) {
    let bank: 0 | 1 = 0, amp = 1;
    if (spec.layout === 'V' && n === 8 && spec.crossplane) bank = CROSSPLANE_BANKS[i];
    else if (twoBanks) bank = (i % 2) as 0 | 1;
    if (spec.layout === 'boxer') amp = 1 - 0.22 * (i % 2) - 0.1 * (Math.floor(i / 2) % 2); // unequal headers
    else amp = 1 - 0.04 * (((i * 3) % n) / n);
    firings.push({ phase: i / n, bank, amp });
  }
  return {
    cylinders: n,
    firings,
    displacement: spec.displacement,
    exhaust: spec.exhaust,
    idleRpm,
    redlineRpm,
    twoBanks,
    popRate: spec.exhaust >= 0.5 ? 2 + 10 * (spec.exhaust - 0.5) : 0,
    bodyHz: Math.max(55, Math.min(220, 115 / Math.sqrt(spec.displacement / 2))),
  };
}

/** RBJ biquad, direct form I */
class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0;
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  constructor(private sr: number) {}
  set(type: 'lowpass' | 'bandpass' | 'peaking' | 'highpass', f: number, q: number, db = 0): this {
    const w = (2 * Math.PI * Math.min(f, this.sr * 0.45)) / this.sr;
    const cs = Math.cos(w), sn = Math.sin(w), alpha = sn / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lowpass') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; }
    else if (type === 'highpass') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; }
    else if (type === 'bandpass') { b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; }
    else {
      const A = Math.pow(10, db / 40);
      b0 = 1 + alpha * A; b1 = -2 * cs; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cs; a2 = 1 - alpha / A;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** a pipe: delay line with an inverting, lossy reflection at the open end */
class Pipe {
  private buf: Float32Array;
  private i = 0;
  private lp = 0;
  constructor(lengthSamples: number, private reflect: number, private damp: number) {
    this.buf = new Float32Array(Math.max(2, Math.round(lengthSamples)));
  }
  run(x: number): number {
    const out = this.buf[this.i];
    // losses: one-pole low-pass on the returning wave (high frequencies die first)
    this.lp += (out - this.lp) * this.damp;
    this.buf[this.i] = x + this.reflect * this.lp;
    this.i = (this.i + 1) % this.buf.length;
    return out;
  }
}

/** one exhaust: header → tailpipe → muffler → body */
class Exhaust {
  private header: Pipe;
  private tail: Pipe;
  private muffler: Biquad;
  private body: Biquad;
  private rasp: Biquad;
  private hp: Biquad;
  constructor(sr: number, cfg: EngineDspConfig, variant: number) {
    const c = 343; // speed of sound (hot gas is faster, but this sounds right)
    const headerLen = (0.55 + 0.25 * variant) * (1 + 0.3 * Math.min(1, cfg.displacement / 6));
    const tailLen = 2.1 + 1.6 * (1 - cfg.exhaust) + 0.15 * variant;
    this.header = new Pipe((2 * headerLen / c) * sr, -0.42, 0.55);
    this.tail = new Pipe((2 * tailLen / c) * sr, -0.45 - 0.12 * cfg.exhaust, 0.32 + 0.3 * cfg.exhaust);
    this.muffler = new Biquad(sr).set('lowpass', 900, 0.7);
    this.body = new Biquad(sr).set('peaking', cfg.bodyHz * (1 + 0.04 * variant), 1.1, 5 + 5 * cfg.exhaust);
    this.rasp = new Biquad(sr).set('peaking', 1100 + 1500 * cfg.exhaust, 1.4, 2 + 6 * cfg.exhaust);
    this.hp = new Biquad(sr).set('highpass', 28, 0.7);
  }
  setMuffler(cutoff: number): void {
    this.muffler.set('lowpass', cutoff, 0.8);
  }
  run(x: number): number {
    const h = this.header.run(x) + 0.6 * x;
    const t = this.tail.run(h) + 0.35 * h;
    return this.hp.run(this.rasp.run(this.body.run(this.muffler.run(t))));
  }
}

export class EngineDsp {
  private phase = 0;
  private rpm: ControlRamp;
  private throttle = new ControlRamp(0);
  /** samples since the last control message; -1 before the first */
  private sinceMsg = -1;
  private idle = false;
  private fade = 1;
  private target: Required<EngineInput>;
  private exhausts: Exhaust[];
  private intake: Biquad;
  private mech: Biquad;
  private pulse: Float32Array; // pulse shape
  // pulses being played: a fixed pool, so the audio thread never allocates
  private voicePos = new Float32Array(MAX_VOICES);
  private voiceRate = new Float32Array(MAX_VOICES);
  private voiceAmp = new Float32Array(MAX_VOICES);
  private voiceBank = new Uint8Array(MAX_VOICES);
  private voices = 0;
  private intakeEnv = 0;
  private cutPhase = 0;
  private pop = 0;
  private popLp = 0;
  private seed = 12345;
  private mufflerTimer = 0;
  private gain = 0;

  /**
   * `seed` (optional): another engine of the same kind playing at the same
   * time gets its own noise and crank phase, or the two would play the same
   * samples and sound like one engine through a comb filter.
   */
  constructor(private sr: number, private cfg: EngineDspConfig, seed?: number) {
    if (seed !== undefined) {
      this.seed = (seed | 0) || 1;
      this.phase = (Math.abs(this.seed) % 997) / 997;
    }
    this.rpm = new ControlRamp(cfg.idleRpm);
    this.target = { rpm: cfg.idleRpm, throttle: 0, limiter: false, shifting: false };
    this.exhausts = cfg.twoBanks ? [new Exhaust(sr, cfg, 0), new Exhaust(sr, cfg, 1)] : [new Exhaust(sr, cfg, 0)];
    this.intake = new Biquad(sr).set('bandpass', 520 + 180 * Math.min(1, 2 / Math.max(0.6, cfg.displacement)), 1.2);
    this.mech = new Biquad(sr).set('bandpass', 3200, 0.9);
    // pressure pulse: quick rise, exponential fall (~2.5 ms), a little ringing
    const len = Math.round(PULSE_SECONDS * sr);
    this.pulse = new Float32Array(len + 1); // one extra zero: the table is read with interpolation
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      this.pulse[i] = (1 - Math.exp(-t / 0.00025)) * Math.exp(-t / 0.0022) * (1 + 0.25 * Math.sin(2 * Math.PI * 900 * t));
    }
  }

  setTarget(input: EngineInput): void {
    this.target = { limiter: false, shifting: false, ...input };
    const span = this.sinceMsg < 0 ? RAMP_MIN : Math.max(RAMP_MIN, Math.min(RAMP_MAX, this.sinceMsg));
    this.sinceMsg = 0;
    this.rpm.to(input.rpm, span);
    this.throttle.to(input.throttle, span);
  }

  /** game paused: fade out and stop computing (true), or come back (false) */
  setIdle(on: boolean): void {
    this.idle = on;
  }

  /** the rpm being played right now (tests) */
  get currentRpm(): number {
    return this.rpm.value;
  }

  /** start a pressure pulse (dropped when the pool is full: never in practice) */
  private fire(amp: number, bank: number, pos: number, rate: number): void {
    if (this.voices >= MAX_VOICES) return;
    const v = this.voices++;
    this.voicePos[v] = pos;
    this.voiceRate[v] = rate;
    this.voiceAmp[v] = amp;
    this.voiceBank[v] = bank;
  }

  private rand(): number {
    // xorshift: deterministic noise (tests), no Math.random in the audio thread
    let x = this.seed;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.seed = x;
    return ((x >>> 0) / 4294967296) * 2 - 1;
  }

  /** fill one block; mono if right === left */
  process(left: Float32Array, right: Float32Array): void {
    const cfg = this.cfg, sr = this.sr, tg = this.target;
    const n = cfg.firings.length;
    const fadeStep = 1 / (IDLE_FADE * sr);
    const last = this.pulse.length - 1;
    if (this.idle && this.fade <= 0) {
      // paused: silence, and nothing to compute
      left.fill(0);
      if (right !== left) right.fill(0);
      return;
    }
    for (let s = 0; s < left.length; s++) {
      // glide to the controls of the last message
      if (this.sinceMsg >= 0) this.sinceMsg++;
      const rpm = Math.max(cfg.idleRpm * 0.6, this.rpm.tick());
      const load = this.throttle.tick();
      const rev = Math.min(1.1, rpm / cfg.redlineRpm);
      this.fade = this.idle ? Math.max(0, this.fade - fadeStep) : Math.min(1, this.fade + fadeStep);

      // muffler opens with throttle and revs (every 64 samples: coefficients are not free)
      if (--this.mufflerTimer <= 0) {
        this.mufflerTimer = 64;
        const cut = 380 + 900 * cfg.exhaust + load * (900 + 2200 * cfg.exhaust) + rev * 900;
        for (const e of this.exhausts) e.setMuffler(cut);
        this.gain = (0.8 + 0.4 * load) * (1.4 - 0.5 * rev) * (0.8 + 0.4 * cfg.exhaust);
      }

      // ignition cut: limiter (about 14 Hz, mostly off) and gear changes
      this.cutPhase = (this.cutPhase + 14 / sr) % 1;
      const cut = tg.shifting || (tg.limiter && this.cutPhase < 0.55);

      // crank: one cycle = two revolutions
      const prev = this.phase;
      const dPhase = rpm / 120 / sr;
      this.phase += dPhase;
      const wrapped = this.phase >= 1;
      if (wrapped) this.phase -= 1;
      for (let k = 0; k < n; k++) {
        const f = cfg.firings[k];
        const crossed = wrapped ? f.phase >= prev || f.phase < this.phase : f.phase >= prev && f.phase < this.phase;
        if (!crossed) continue;
        // the firing fell between two samples: start the pulse that far in
        const rate = pulseRate(rpm);
        const since = ((wrapped ? this.phase + 1 : this.phase) - (f.phase < prev ? f.phase + 1 : f.phase)) / dPhase;
        const pos = Math.max(0, Math.min(1, since)) * rate;
        // intake stroke of this cylinder: a puff of intake roar (faint while the ignition is cut)
        this.intakeEnv = Math.min(1.5, this.intakeEnv + (cut ? 0.1 : 0.5 + load));
        if (cut) {
          // unburnt fuel in a hot exhaust: the odd bang while the ignition is cut
          if (cfg.popRate > 0 && this.rand() > 0.8) this.fire(0.9 + this.rand() * 0.2, f.bank, pos, rate);
          continue;
        }
        // combustion: stronger with load; small cycle-to-cycle variation
        const amp = f.amp * (0.45 + 0.55 * load) * (1 + 0.07 * this.rand());
        this.fire(amp, f.bank, pos, rate);
      }

      // afterfire on overrun: closed throttle, high revs, free exhaust
      if (cfg.popRate > 0 && load < 0.05 && rev > 0.45) {
        const rate = cfg.popRate * Math.min(1, (rev - 0.45) / 0.4);
        if ((this.rand() + 1) / 2 < rate / sr) this.pop = 1.4 + 0.6 * this.rand();
      }

      // excitation of each bank
      let x0 = 0, x1 = 0;
      for (let a = this.voices - 1; a >= 0; a--) {
        const pos = this.voicePos[a];
        const i = pos | 0;
        const v = (this.pulse[i] + (this.pulse[i + 1] - this.pulse[i]) * (pos - i)) * this.voiceAmp[a];
        if (this.voiceBank[a] === 0) x0 += v; else x1 += v;
        // rounded as the pool stores it (32-bit floats): a position just short of the end
        // would otherwise round up to the end itself and read past the table next time
        const next = Math.fround(pos + this.voiceRate[a]);
        if (next >= last) {
          // done: the last voice takes its slot
          const end = --this.voices;
          this.voicePos[a] = this.voicePos[end];
          this.voiceRate[a] = this.voiceRate[end];
          this.voiceAmp[a] = this.voiceAmp[end];
          this.voiceBank[a] = this.voiceBank[end];
        } else this.voicePos[a] = next;
      }
      // combustion noise rides on the pulses
      const noise = this.rand();
      x0 += x0 * 0.35 * noise;
      x1 += x1 * 0.35 * noise;
      // pops: a burst of noise straight into the exhaust
      if (this.pop > 0.01) {
        this.popLp += (this.rand() - this.popLp) * 0.3;
        x0 += this.pop * this.popLp; x1 += this.pop * this.popLp * 0.8;
        this.pop *= 0.996;
      }

      // one exhaust (inline engines) or one per bank
      const e0 = this.exhausts[0].run(cfg.twoBanks ? x0 : x0 + x1);
      const e1 = cfg.twoBanks ? this.exhausts[1].run(x1) : e0;

      // intake roar and mechanical noise
      this.intakeEnv *= 0.9985;
      const intake = this.intake.run(this.rand()) * this.intakeEnv * (0.03 + 0.2 * load) * (0.4 + 0.6 * rev);
      const mech = this.mech.run(this.rand()) * 0.025 * rev * rev;

      // soft clip: gentle saturation on the peaks only (a hot drive turns it into a square wave)
      const level = revLevel(rev) * this.fade;
      left[s] = level * Math.tanh(DRIVE * (this.gain * (0.75 * e0 + 0.25 * e1) + intake + mech));
      if (right !== left) right[s] = level * Math.tanh(DRIVE * (this.gain * (0.25 * e0 + 0.75 * e1) + intake + mech));
    }
  }
}
