import { describe, expect, it } from 'vitest';
import { CARS, carById } from '../src/cars';
import {
  boostTarget, engineSound, engineTone, firingPulses, harmonics, HARMONICS, onLimiter, popsPerSecond,
  type EngineSpec,
} from '../src/engineSound';

const LINEA = CARS.filter((c) => c.category === 'linea');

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
    expect(engineTone(sound('linea-gt'), 3000, 0).firingHz).toBe(200); // V8
    expect(engineTone(sound('linea-r4'), 3000, 0).firingHz).toBe(125); // 5 cylinders
    expect(engineTone(sound('linea-500'), 3000, 0).firingHz).toBe(300); // V12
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
    const p = CARS[0].params;
    const small = engineSound({ cylinders: 4, layout: 'linea', aspiration: 'aspirato', displacement: 1.2, exhaust: 0.2 }, p);
    const big = engineSound({ cylinders: 4, layout: 'linea', aspiration: 'aspirato', displacement: 2.5, exhaust: 0.9 }, p);
    expect(big.bodyHz).toBeLessThan(small.bodyHz);
    expect(big.raspDb).toBeGreaterThan(small.raspDb);
    expect(big.loudness).toBeGreaterThan(small.loudness);
  });

  it('turbo: whistles only with throttle and revs, spools where the torque reaches its plateau', () => {
    const hatch = sound('linea-hatch'), gt = sound('linea-gt');
    expect(hatch.turboSpoolRpm).toBe(1800);
    expect(sound('linea-r4').turboSpoolRpm).toBe(2500);
    expect(gt.turboSpoolRpm).toBeNull();
    expect(boostTarget(gt, 6000, 1)).toBe(0);
    expect(boostTarget(hatch, 800, 1)).toBe(0);
    expect(boostTarget(hatch, 4000, 1)).toBe(1);
    expect(boostTarget(hatch, 4000, 0)).toBe(0);
  });

  it('pops only on a closed throttle at high revs, and only with a sporty exhaust', () => {
    const gt = sound('linea-gt'), hatch = sound('linea-hatch');
    expect(popsPerSecond(gt, 6500, 0)).toBeGreaterThan(1);
    expect(popsPerSecond(gt, 6500, 1)).toBe(0);
    expect(popsPerSecond(gt, 1500, 0)).toBe(0);
    expect(popsPerSecond(hatch, 6000, 0)).toBe(0);
  });

  it('limiter cuts in at the redline with the throttle open', () => {
    const r4 = sound('linea-r4');
    expect(onLimiter(r4, 7200, 1)).toBe(true);
    expect(onLimiter(r4, 6500, 1)).toBe(false);
    expect(onLimiter(r4, 7200, 0)).toBe(false);
  });

  it('every Linea car sounds different', () => {
    const sig = (c: (typeof CARS)[number]) => {
      const s = engineSound(c.engine, c.params);
      return `${c.engine.cylinders}${c.engine.layout}${c.engine.crossplane ? 'x' : ''}${s.turboSpoolRpm ? 't' : ''}${Math.round(s.bodyHz / 15)}`;
    };
    expect(new Set(LINEA.map(sig)).size).toBe(LINEA.length);
  });

  it('real cars: the engine comes from the published spec and gives a usable sound', () => {
    const spec = (id: string) => carById(id).engine;
    expect(spec('bugatti-veyron-ss')).toMatchObject({ cylinders: 16, layout: 'V', aspiration: 'turbo' });
    expect(spec('ferrari-f40')).toMatchObject({ cylinders: 8, layout: 'V', crossplane: false, aspiration: 'turbo' });
    expect(spec('porsche-911-gt3-rs')).toMatchObject({ cylinders: 6, layout: 'boxer', aspiration: 'aspirato' });
    expect(spec('dodge-viper-gts')).toMatchObject({ cylinders: 10, layout: 'V', aspiration: 'aspirato' });
    for (const c of CARS) {
      const s = engineSound(c.engine, c.params);
      const ok = [...s.real, ...s.imag].every(Number.isFinite) && Number.isFinite(s.bodyHz);
      expect(ok, c.id).toBe(true);
      expect(c.engine.exhaust).toBeGreaterThanOrEqual(0);
      expect(c.engine.exhaust).toBeLessThanOrEqual(1);
    }
  });

  it('displacement is believable for the torque the physics gives (rule for invented cars)', () => {
    for (const c of LINEA) {
      const peak = Math.max(...c.params.torqueCurve.map(([, t]) => t));
      const perLitre = peak / c.engine.displacement;
      const [lo, hi] = c.engine.aspiration === 'turbo' ? [130, 210] : [80, 120];
      expect(perLitre, `${c.id}: ${perLitre.toFixed(0)} Nm/l`).toBeGreaterThanOrEqual(lo);
      expect(perLitre, `${c.id}: ${perLitre.toFixed(0)} Nm/l`).toBeLessThanOrEqual(hi);
      expect(c.engine.exhaust).toBeGreaterThanOrEqual(0);
      expect(c.engine.exhaust).toBeLessThanOrEqual(1);
    }
  });
});
