import { describe, expect, it } from 'vitest';
import { CARS, carById } from '../src/realCars/catalogue';
import {
  BlowOff, boostTarget, engineLabel, engineSound, engineTone, firingPulses, harmonics, HARMONICS, motorPartials, onLimiter,
  popsPerSecond, superchargerWhine, type EngineSpec,
} from '../src/engineSound';

// stand-ins for the retired Linea cars, one per engine kind
const V8 = 'mustang-boss-302'; // V8 aspirated, open exhaust
const FIVE = 'audi-s1-e2'; // 5 cylinders turbo
const V12 = 'mclaren-f1';
const SMALL_TURBO = 'alpine-a110'; // 4 cylinders turbo, quiet exhaust

const mag = (h: { real: Float32Array; imag: Float32Array }, k: number) => Math.hypot(h.real[k], h.imag[k]);

/** share of the waveform's energy that is NOT on multiples of the firing frequency */
function unevenness(spec: EngineSpec): number {
  const h = harmonics(spec);
  let on = 0, off = 0;
  for (let k = 1; k <= HARMONICS; k++) {
    const e = mag(h, k) ** 2;
    if (k % spec.cylinders === 0) on += e; else off += e;
  }
  return off / (on + off);
}

const sound = (id: string) => { const c = carById(id); return engineSound(c.engine, c.params); };

describe('engine sound from the engine spec', () => {
  it('pitch: one firing per cylinder every two revolutions', () => {
    expect(engineTone(sound(V8), 3000, 0).firingHz).toBe(200);
    expect(engineTone(sound(FIVE), 3000, 0).firingHz).toBe(125);
    expect(engineTone(sound(V12), 3000, 0).firingHz).toBe(300);
  });

  it('every layout fires evenly on the crank, one pulse per cylinder', () => {
    for (const n of [3, 4, 5, 6, 8, 10, 12]) {
      const p = firingPulses({ cylinders: n, layout: 'linea', aspiration: 'aspirato', displacement: 2, exhaust: 0.5 });
      expect(p).toHaveLength(n);
      expect(p[1].angle - p[0].angle).toBeCloseTo(720 / n);
    }
  });

  it('inline and flat-plane engines are smooth, a crossplane V8 and a boxer burble', () => {
    const base = { aspiration: 'aspirato', displacement: 3, exhaust: 0.5 } as const;
    const inline4 = unevenness({ ...base, cylinders: 4, layout: 'linea' });
    const flatV8 = unevenness({ ...base, cylinders: 8, layout: 'V' });
    const crossV8 = unevenness({ ...base, cylinders: 8, layout: 'V', crossplane: true });
    const boxer = unevenness({ ...base, cylinders: 4, layout: 'boxer' });
    expect(inline4).toBeLessThan(0.02);
    expect(crossV8).toBeGreaterThan(flatV8 * 3);
    expect(crossV8).toBeGreaterThan(0.05);
    expect(boxer).toBeGreaterThan(inline4 * 5);
  });

  it('a bigger engine has a deeper exhaust note, an open exhaust is louder and raspier', () => {
    const p = carById('ferrari-f2004').params;
    const small = engineSound({ cylinders: 4, layout: 'linea', aspiration: 'aspirato', displacement: 1.2, exhaust: 0.2 }, p);
    const big = engineSound({ cylinders: 4, layout: 'linea', aspiration: 'aspirato', displacement: 2.5, exhaust: 0.9 }, p);
    expect(big.bodyHz).toBeLessThan(small.bodyHz);
    expect(big.raspDb).toBeGreaterThan(small.raspDb);
    expect(big.loudness).toBeGreaterThan(small.loudness);
  });

  it('turbo: whistles only with throttle and revs, spools where the torque reaches its plateau', () => {
    const turbo = sound(SMALL_TURBO), gt = sound(V8);
    const spool = turbo.turboSpoolRpm!;
    expect(spool).toBeGreaterThan(1000);
    expect(spool).toBeLessThan(turbo.redlineRpm);
    expect(sound(FIVE).turboSpoolRpm).toBeGreaterThan(1000);
    expect(gt.turboSpoolRpm).toBeNull();
    expect(boostTarget(gt, 6000, 1)).toBe(0);
    expect(boostTarget(turbo, 0.4 * spool, 1)).toBe(0);
    expect(boostTarget(turbo, spool, 1)).toBe(1);
    expect(boostTarget(turbo, spool, 0)).toBe(0);
  });

  it('pops only on a closed throttle at high revs, and only with a sporty exhaust', () => {
    const gt = sound(V8), quiet = sound(SMALL_TURBO);
    expect(popsPerSecond(gt, 0.95 * gt.redlineRpm, 0)).toBeGreaterThan(1);
    expect(popsPerSecond(gt, 0.95 * gt.redlineRpm, 1)).toBe(0);
    expect(popsPerSecond(gt, 1500, 0)).toBe(0);
    expect(popsPerSecond(quiet, 0.95 * quiet.redlineRpm, 0)).toBe(0);
  });

  it('limiter cuts in at the redline with the throttle open', () => {
    const r4 = sound(FIVE), red = r4.redlineRpm;
    expect(onLimiter(r4, red, 1)).toBe(true);
    expect(onLimiter(r4, red - 700, 1)).toBe(false);
    expect(onLimiter(r4, red, 0)).toBe(false);
  });

  it('different engines sound different', () => {
    const sig = (c: (typeof CARS)[number]) => {
      const s = engineSound(c.engine, c.params);
      return `${c.engine.cylinders}${c.engine.layout}${c.engine.crossplane ? 'x' : ''}${s.turboSpoolRpm ? 't' : ''}${Math.round(s.bodyHz / 15)}`;
    };
    const sample = [V8, FIVE, V12, SMALL_TURBO].map(carById);
    expect(new Set(sample.map(sig)).size).toBe(sample.length);
  });

  it('real cars: the engine comes from the published spec and gives a usable sound', () => {
    const spec = (id: string) => carById(id).engine;
    expect(spec('bugatti-veyron-ss')).toMatchObject({ cylinders: 16, layout: 'V', aspiration: 'turbo' });
    expect(spec('ferrari-f40')).toMatchObject({ cylinders: 8, layout: 'V', crossplane: false, aspiration: 'turbo' });
    expect(spec('porsche-911-gt3-rs')).toMatchObject({ cylinders: 6, layout: 'boxer', aspiration: 'aspirato' });
    expect(spec('dodge-viper-gts')).toMatchObject({ cylinders: 10, layout: 'V', aspiration: 'aspirato' });
    // a supercharger whines, an electric motor has no exhaust: neither is a turbo
    expect(spec('dodge-challenger-redeye')).toMatchObject({ cylinders: 8, aspiration: 'compressore' });
    expect(spec('camaro-zl1-1le')).toMatchObject({ aspiration: 'compressore' });
    expect(spec('rimac-nevera')).toMatchObject({ aspiration: 'elettrico' });
    expect(spec('tesla-model-s-plaid')).toMatchObject({ aspiration: 'elettrico' });
    for (const c of CARS) {
      const s = engineSound(c.engine, c.params);
      const ok = [...s.real, ...s.imag].every(Number.isFinite) && Number.isFinite(s.bodyHz);
      expect(ok, c.id).toBe(true);
      expect(c.engine.exhaust).toBeGreaterThanOrEqual(0);
      expect(c.engine.exhaust).toBeLessThanOrEqual(1);
    }
  });
});

describe('turbo blow-off', () => {
  /** throttle over time at 60 fps → how many times the valve opened */
  const run = (throttle: (t: number) => number, boost: number, seconds: number, shifting: (t: number) => boolean = () => false) => {
    const valve = new BlowOff();
    let fired = 0;
    for (let f = 0; f < seconds * 60; f++) {
      const t = f / 60;
      if (valve.step(t, throttle(t), boost, shifting(t)) > 0) fired++;
    }
    return fired;
  };
  /** the keyboard: the throttle falls at 10 per second from `at` */
  const keyboardLift = (at: number) => (t: number) => Math.max(0, Math.min(1, 1 - (t - at) * 10));

  it('fires once on a keyboard lift (0.1 s from open to closed), which no single frame can show', () => {
    expect(run(keyboardLift(0.5), 0.9, 2)).toBe(1);
  });

  it('fires on an instant lift too, and reports the boost that was dumped', () => {
    const valve = new BlowOff();
    expect(valve.step(0, 1, 0.8)).toBe(0);
    expect(valve.step(1 / 60, 0, 0.7)).toBe(0.8);
    expect(valve.step(2 / 60, 0, 0.5)).toBe(0);
  });

  it('not without boost, not on a slow lift, not while the throttle hovers', () => {
    expect(run(keyboardLift(0.5), 0.3, 2)).toBe(0);
    expect(run((t) => Math.max(0, 1 - t), 0.9, 2)).toBe(0); // one second to close
    expect(run((t) => 0.4 + 0.15 * Math.sin(t * 40), 0.9, 2)).toBe(0); // 0.25 … 0.55
  });

  it('once per lift: again only after the throttle was opened again', () => {
    const twice = (t: number) => (t < 0.5 ? 1 : t < 1 ? 0 : t < 1.5 ? 1 : 0);
    expect(run(twice, 0.9, 2)).toBe(2);
    expect(run((t) => (t < 0.5 ? 1 : t < 1 ? 0 : t < 1.5 ? 0.4 : 0), 0.9, 2)).toBe(1);
  });

  it('a gear change on boost with the pedal down opens it once, a very short one does not', () => {
    expect(run(() => 1, 0.9, 2, (t) => t > 0.5 && t < 0.75)).toBe(1);
    expect(run(() => 1, 0.9, 2, (t) => t > 0.5 && t < 0.55)).toBe(0);
    expect(run(() => 1, 0.2, 2, (t) => t > 0.5 && t < 0.75)).toBe(0);
  });
});

describe('superchargers and electric motors', () => {
  const p = carById('ferrari-f2004').params;
  const base = { cylinders: 8, layout: 'V', crossplane: true, displacement: 6.2, exhaust: 0.6 } as const;
  const sc = engineSound({ ...base, aspiration: 'compressore' }, p);
  const ev = engineSound({ cylinders: 4, layout: 'linea', aspiration: 'elettrico', displacement: 1, exhaust: 0 }, { ...p, idleRpm: 500, redlineRpm: 16000 });

  it('a supercharger whines with the revs, at once: no spool, no blow-off valve to dump', () => {
    expect(sc.supercharged).toBe(true);
    expect(sc.turboSpoolRpm).toBeNull();
    expect(boostTarget(sc, 6000, 1)).toBe(0);
    const lo = superchargerWhine(sc, 2000, 1), hi = superchargerWhine(sc, 6000, 1);
    expect(hi.hz / lo.hz).toBeCloseTo(3, 6);
    expect(hi.hz).toBeGreaterThan(1000);
    expect(hi.hz).toBeLessThan(4000);
    expect(hi.gain).toBeGreaterThan(lo.gain);
    expect(superchargerWhine(sc, 6000, 1).gain).toBeGreaterThan(superchargerWhine(sc, 6000, 0).gain * 2);
    expect(superchargerWhine(engineSound({ ...base, aspiration: 'aspirato' }, p), 6000, 1).gain).toBe(0);
  });

  it('an electric motor: silent at a standstill, pitch with motor speed, level with torque, nothing of an engine', () => {
    expect(ev.electric).toBe(true);
    expect(ev.turboSpoolRpm).toBeNull();
    expect(ev.popRate).toBe(0);
    expect(onLimiter(ev, 16000, 1)).toBe(false);
    for (const part of motorPartials(ev, 500, 1)) expect(part.gain).toBe(0);
    const a = motorPartials(ev, 4000, 1), b = motorPartials(ev, 8000, 1);
    expect(a.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < a.length; i++) expect(b[i].hz / a[i].hz).toBeCloseTo(2, 6);
    expect(a[0].gain).toBeGreaterThan(motorPartials(ev, 4000, 0).reduce((m, x) => Math.max(m, x.gain), 0) * 2);
    // nothing above the audible range
    for (const part of motorPartials(ev, 20000, 1)) if (part.hz > 14000) expect(part.gain).toBe(0);
    expect(engineLabel({ cylinders: 4, layout: 'linea', aspiration: 'elettrico', displacement: 1, exhaust: 0 })).toBe('motore elettrico');
  });
});
