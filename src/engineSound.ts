import type { CarParams } from './physics/car';

/**
 * Engine sound derived from what the engine is (no samples, no per-car
 * hand tuning). A new car only declares its `EngineSpec`; everything the
 * synthesizer needs comes out of `engineSound(spec, params)`:
 *
 *  - cylinders + layout + crank → the firing pulses in one engine cycle
 *    (720°). Their Fourier series is the oscillator's waveform: even firing
 *    puts all the energy on multiples of the firing frequency (smooth),
 *    uneven firing or unequal exhaust pulses add the in-between orders
 *    (V8 burble, boxer rumble).
 *  - displacement → pitch of the exhaust "body" resonance (bigger = deeper)
 *  - exhaust (0 road .. 1 race) → brightness, rasp, loudness, overrun pops
 *  - aspiration turbo → whistle that spools from the rpm where the torque
 *    curve reaches its plateau, and a blow-off when you lift; a supercharger
 *    ('compressore') is driven by the crank: a whine tied to the revs, no lag
 *    and no blow-off; an electric motor ('elettrico') has no firing at all:
 *    a few sine partials at motor orders (see `motorPartials`)
 *  - redline / idle from the physics → limiter cut and idle roughness
 *
 * Everything here is pure (testable); `audio.ts` turns it into Web Audio nodes.
 */

export type EngineLayout = 'linea' | 'V' | 'boxer';

export interface EngineSpec {
  cylinders: number;
  layout: EngineLayout;
  /** V8 only: crossplane crank (uneven per bank, burbles). false/absent = flat-plane */
  crossplane?: boolean;
  aspiration: 'aspirato' | 'turbo' | 'compressore' | 'elettrico';
  /** litres */
  displacement: number;
  /** 0 = quiet road exhaust … 1 = open race exhaust */
  exhaust: number;
}

export interface FiringPulse {
  /** crank angle in the 720° cycle */
  angle: number;
  /** relative strength of this pulse as heard at the tailpipe(s) */
  amp: number;
}

export interface EngineSound {
  cylinders: number;
  /** PeriodicWave coefficients over the cycle frequency (rpm/120), index 0 = DC */
  real: Float32Array;
  imag: Float32Array;
  /** exhaust body resonance (Hz) and its boost (dB) */
  bodyHz: number;
  bodyDb: number;
  /** rasp resonance (Hz) and its boost (dB) */
  raspHz: number;
  raspDb: number;
  /** low-pass opening with throttle (Hz) */
  throttleOpen: number;
  loudness: number;
  /** 0 = silky … 1 = lumpy at idle */
  roughness: number;
  /** rpm where a turbo is spooled (torque plateau), null without a turbo */
  turboSpoolRpm: number | null;
  /** crank-driven supercharger: whine tied to the revs */
  supercharged: boolean;
  /** electric motor: no combustion engine sound at all */
  electric: boolean;
  /** afterfire pops on overrun per second at high revs (0 = none) */
  popRate: number;
  idleRpm: number;
  redlineRpm: number;
}

/** harmonics of the cycle frequency in the waveform */
export const HARMONICS = 64;

/** Bank of each firing for the classic crossplane V8 order 1-8-4-3-6-5-7-2 (L = 0, R = 1). */
const CROSSPLANE_BANKS = [0, 1, 0, 0, 1, 1, 1, 0];

/** firing pulses of one 720° cycle */
export function firingPulses(spec: EngineSpec): FiringPulse[] {
  const n = spec.cylinders;
  const out: FiringPulse[] = [];
  for (let i = 0; i < n; i++) {
    const angle = (i * 720) / n; // every layout here fires evenly on the crank
    let amp = 1;
    if (spec.layout === 'V' && n === 8 && spec.crossplane) {
      // each bank exhausts on its own side with an uneven rhythm: one bank is heard louder
      amp = CROSSPLANE_BANKS[i] === 0 ? 1 : 0.62;
    } else if (spec.layout === 'boxer') {
      // unequal-length headers: pulses arrive in uneven pairs
      amp = 1 - 0.32 * (i % 2) - 0.12 * (Math.floor(i / 2) % 2);
    } else if (spec.layout === 'V') {
      // two banks, slightly different pipes
      amp = i % 2 === 0 ? 1 : 0.9;
    } else {
      // inline: one manifold, tiny cylinder-to-cylinder differences
      amp = 1 - 0.05 * ((i * 3) % n) / n;
    }
    out.push({ angle, amp });
  }
  return out;
}

/** Fourier series of the pulse train, with a roll-off set by how bright the engine is. */
export function harmonics(spec: EngineSpec): { real: Float32Array; imag: Float32Array } {
  const pulses = firingPulses(spec);
  const n = spec.cylinders;
  const cylLitres = spec.displacement / n;
  // brightness = firing orders before the roll-off: open exhaust brighter, fat cylinders rounder
  const bright = 1.6 + 2.4 * spec.exhaust - 0.8 * Math.min(1, cylLitres / 0.6);
  const corner = n * Math.max(0.8, bright);
  const real = new Float32Array(HARMONICS + 1);
  const imag = new Float32Array(HARMONICS + 1);
  for (let k = 1; k <= HARMONICS; k++) {
    let re = 0, im = 0;
    for (const p of pulses) {
      const th = (k * p.angle * Math.PI) / 360; // k-th harmonic of the 720° cycle
      re += p.amp * Math.cos(th);
      im -= p.amp * Math.sin(th);
    }
    const shape = 1 / (1 + (k / corner) ** 2); // pulse spectrum: ~flat, then 12 dB/oct
    real[k] = (re / n) * shape;
    imag[k] = (im / n) * shape;
  }
  return { real, imag };
}

/** rpm where the torque curve first reaches 95% of its peak (where a turbo is on boost) */
export function plateauRpm(params: CarParams): number {
  const peak = Math.max(...params.torqueCurve.map(([, t]) => t));
  return params.torqueCurve.find(([, t]) => t >= 0.95 * peak)![0];
}

export function engineSound(spec: EngineSpec, params: CarParams): EngineSound {
  const { real, imag } = harmonics(spec);
  const n = spec.cylinders;
  const uneven = (spec.layout === 'V' && n === 8 && spec.crossplane) || spec.layout === 'boxer';
  return {
    cylinders: n,
    real,
    imag,
    bodyHz: Math.max(55, Math.min(220, 115 / Math.sqrt(spec.displacement / 2))),
    bodyDb: 4 + 5 * spec.exhaust,
    raspHz: 900 + 1600 * spec.exhaust + 40 * n,
    raspDb: 2 + 7 * spec.exhaust,
    throttleOpen: 1700 + 1900 * spec.exhaust,
    loudness: 0.8 + 0.4 * spec.exhaust,
    roughness: Math.min(1, 1.4 / Math.sqrt(n) + (uneven ? 0.35 : 0)),
    turboSpoolRpm: spec.aspiration === 'turbo' ? plateauRpm(params) : null,
    supercharged: spec.aspiration === 'compressore',
    electric: spec.aspiration === 'elettrico',
    popRate: spec.aspiration !== 'elettrico' && spec.exhaust >= 0.5 ? 2 + 8 * (spec.exhaust - 0.5) : 0,
    idleRpm: params.idleRpm,
    redlineRpm: params.redlineRpm,
  };
}

/** Engine state → tone: oscillator at the cycle frequency, filter and level. */
export function engineTone(s: EngineSound, rpm: number, throttle: number): { cycleHz: number; firingHz: number; cutoff: number; gain: number } {
  const cycleHz = Math.max(4, rpm / 120); // 4-stroke: one cycle every two revolutions
  const firingHz = cycleHz * s.cylinders;
  const cutoff = 250 + firingHz * 2.5 + throttle * s.throttleOpen;
  const gain = (0.14 + 0.2 * throttle + 0.06 * Math.min(1, rpm / s.redlineRpm)) * s.loudness;
  return { cycleHz, firingHz, cutoff, gain };
}

/** Turbo boost the engine is heading for (0..1): needs throttle and revs near the plateau. */
export function boostTarget(s: EngineSound, rpm: number, throttle: number): number {
  if (s.turboSpoolRpm === null) return 0;
  const spool = Math.max(0, Math.min(1, (rpm - 0.5 * s.turboSpoolRpm) / (0.5 * s.turboSpoolRpm)));
  return throttle * spool;
}

/** turbo whistle pitch (Hz): shaft speed rises with boost and revs */
export function whistleHz(s: EngineSound, rpm: number, boost: number): number {
  return 1800 + 5200 * boost * Math.min(1, rpm / s.redlineRpm);
}

/**
 * Turbo blow-off valve: decides when it opens. A lift is followed over time
 * and not over one frame: a keyboard or a trigger takes several frames to go
 * from open to closed. It fires once when the throttle, last above `HIGH`
 * less than `WINDOW` seconds ago with the turbo on boost, falls below `LOW`;
 * and once in a gear change that keeps the engine cut for `SHIFT` seconds on
 * boost. Nothing fires again until the throttle has been opened again.
 */
export class BlowOff {
  static readonly HIGH = 0.6;
  static readonly LOW = 0.2;
  static readonly WINDOW = 0.25;
  static readonly SHIFT = 0.1;
  static readonly MIN_BOOST = 0.45;
  private highT = -Infinity;
  private highBoost = 0;
  private armed = false;
  private shiftT: number | null = null;
  private shiftBoost = 0;
  private shiftDone = false;

  /**
   * One frame. `t` seconds (any clock), `boost` 0..1 as it was before this
   * frame. Returns the boost dumped (0..1) when the valve opens now, else 0.
   */
  step(t: number, throttle: number, boost: number, shifting = false): number {
    let dumped = 0;
    // gear change: the throttle plate closes while the pedal stays down
    if (shifting) {
      if (this.shiftT === null) { this.shiftT = t; this.shiftBoost = boost; this.shiftDone = false; }
      if (!this.shiftDone && t - this.shiftT >= BlowOff.SHIFT && this.shiftBoost > BlowOff.MIN_BOOST) {
        this.shiftDone = true;
        this.armed = false;
        dumped = this.shiftBoost;
      }
    } else this.shiftT = null;
    // lift
    if (throttle > BlowOff.HIGH) {
      this.highT = t;
      this.highBoost = boost;
      if (!shifting) this.armed = true;
    } else if (throttle < BlowOff.LOW && this.armed) {
      this.armed = false;
      if (t - this.highT <= BlowOff.WINDOW && this.highBoost > BlowOff.MIN_BOOST) dumped = this.highBoost;
    }
    return dumped;
  }
}

/** supercharger pulses per crank revolution: drive ratio 2.4, four-lobe rotors meshing twice */
const SUPERCHARGER_ORDER = 2.4 * 8;

/** Supercharger whine: pitch tied to the revs (no lag), level with load and revs. */
export function superchargerWhine(s: EngineSound, rpm: number, throttle: number): { hz: number; gain: number } {
  if (!s.supercharged) return { hz: 0, gain: 0 };
  const rev = Math.max(0, Math.min(1, rpm / s.redlineRpm));
  return { hz: (rpm / 60) * SUPERCHARGER_ORDER, gain: 0.05 * (0.2 + 0.8 * throttle) * rev };
}

/** orders of the motor revolution that an electric drive unit sings at: pole pairs, gear mesh, stator slots */
const MOTOR_ORDERS: readonly { order: number; level: number }[] = [
  { order: 4, level: 1 },
  { order: 23, level: 0.5 },
  { order: 48, level: 0.3 },
];

/**
 * Electric motor: sine partials at fixed orders of the motor speed. Level
 * with torque demand (`load` 0..1, either sign of torque) and a little with
 * speed; silent at a standstill (`rpm` at or below idle); partials fade out
 * towards the top of the audible range instead of aliasing.
 */
export function motorPartials(s: EngineSound, rpm: number, load: number): { hz: number; gain: number }[] {
  const turning = Math.max(0, Math.min(1, (rpm - s.idleRpm) / Math.max(1, 0.03 * s.redlineRpm)));
  const rev = Math.max(0, Math.min(1, rpm / s.redlineRpm));
  const level = turning * (0.25 + 0.75 * Math.max(0, Math.min(1, load))) * (0.5 + 0.5 * rev);
  return MOTOR_ORDERS.map(({ order, level: l }) => {
    const hz = (rpm / 60) * order;
    const audible = Math.max(0, Math.min(1, (14000 - hz) / 4000));
    return { hz, gain: 0.09 * l * level * audible };
  });
}

/**
 * Gain of the engine stage in the mix: the loudest engine at its loudest
 * stays below full scale with the volume at 10 (tests/engineDsp.test.ts), so
 * the output limiter only works on bangs and on the sum with the rest.
 */
export const ENGINE_STAGE = 1.25;
export function engineStageGain(s: EngineSound): number {
  return ENGINE_STAGE * s.loudness;
}

/** Expected afterfire pops per second: only on a closed throttle at high revs. */
export function popsPerSecond(s: EngineSound, rpm: number, throttle: number): number {
  if (s.popRate === 0 || throttle > 0.05) return 0;
  const hi = (rpm / s.redlineRpm - 0.45) / 0.4;
  return s.popRate * Math.max(0, Math.min(1, hi));
}

/** at the rev limiter (power is being cut) */
export function onLimiter(s: EngineSound, rpm: number, throttle: number): boolean {
  return !s.electric && throttle > 0.5 && rpm >= s.redlineRpm * 0.99;
}

/** idle lumpiness: how much the pitch wobbles (fraction), fades out above idle */
export function idleWobble(s: EngineSound, rpm: number): number {
  const nearIdle = Math.max(0, Math.min(1, 1 - (rpm - s.idleRpm) / 1500));
  return 0.035 * s.roughness * nearIdle;
}

/** short Italian label for the menu: «V8 3,0 l aspirato» */
export function engineLabel(spec: EngineSpec): string {
  if (spec.aspiration === 'elettrico') return 'motore elettrico';
  const kind = spec.layout === 'linea' ? `${spec.cylinders} cilindri in linea` : spec.layout === 'boxer' ? `boxer ${spec.cylinders} cilindri` : `V${spec.cylinders}`;
  return `${kind} ${spec.displacement.toFixed(1).replace('.', ',')} l ${spec.aspiration}`;
}
