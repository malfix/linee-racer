import { describe, expect, it } from 'vitest';
import { CARS } from '../src/realCars/catalogue';
import type { CarEntry } from '../src/cars';
import { Car } from '../src/physics/car';
import { aidOn, applySetup, DEFAULT_SETUP, loadSetup, saveSetup, type Setup } from '../src/setup';
import { sanitizeSetup } from '../src/menu/safe';

/**
 * A first-time player on a keyboard: the pedals are keys, which go to 100%
 * (src/input.ts: throttle 5 /s, brake 6 /s, steering 2.2 /s through the
 * steering assist). With the default setup every car of the garage must still
 * turn under the brake key and pull away under the throttle key. Nothing of
 * the cars is changed for this: the default aid mode switches on the car's
 * own simulated ABS and traction control while the pedals are digital.
 */
const DT = 1 / 1000;

function carWith(e: CarEntry, setup: Setup, digitalPedals: boolean): Car {
  const car = new Car(e.params);
  applySetup(car, setup, e.aids, digitalPedals);
  return car;
}

/** brake key and left key held from 162 km/h */
function brakeAndSteer(car: Car): { headingDeg: number; lockedMs: number } {
  car.setSpeed(45);
  const n = car.p.gears.length;
  let gear = n;
  for (let g = 1; g <= n; g++) if (car.wheelRpm(g) < car.p.shiftUpRpm * 0.9) { gear = g; break; }
  car.gear = gear;
  let brake = 0, key = 0, lockedMs = 0;
  for (let i = 0; i < 2500 && car.speed > 8; i++) {
    brake = Math.min(1, brake + 6 * DT);
    key = Math.min(1, key + 2.2 * DT);
    car.step(DT, { throttle: 0, brake, steer: car.assistSteer(key), handbrake: 0 });
    if (car.wheels[0].omega === 0 && car.wheels[1].omega === 0) lockedMs++;
  }
  return { headingDeg: (car.heading * 180) / Math.PI, lockedMs };
}

/** throttle key held from rest for 6 s, with the left key from 0.3 s if `steer` */
function launch(car: Car, steer: boolean): { spinMs: number; maxSlideDeg: number; metres: number } {
  let throttle = 0, key = 0, spinMs = 0, maxSlideDeg = 0, metres = 0;
  for (let t = 0; t < 6; t += DT) {
    throttle = Math.min(1, throttle + 5 * DT);
    if (steer && t > 0.3) key = Math.min(1, key + 2.2 * DT);
    car.step(DT, { throttle, brake: 0, steer: car.assistSteer(key), handbrake: 0 });
    metres += car.speed * DT;
    if (car.wheels.some((w) => w.driven && w.kappa > car.p.kappaPeak * 2)) spinMs++;
    if (car.speed > 3) maxSlideDeg = Math.max(maxSlideDeg, (Math.abs(Math.atan2(car.vy, Math.abs(car.vx))) * 180) / Math.PI);
  }
  return { spinMs, maxSlideDeg, metres };
}

describe('default setup on a keyboard, all the cars', () => {
  it('the default aid mode is the automatic one', () => {
    expect(DEFAULT_SETUP.tcMode).toBe('auto');
    expect(DEFAULT_SETUP.absMode).toBe('auto');
  });

  it('brake key + steering key: every car turns, no car locks its front wheels', () => {
    const bad: string[] = [];
    for (const e of CARS) {
      const r = brakeAndSteer(carWith(e, DEFAULT_SETUP, true));
      if (r.headingDeg < 12 || r.lockedMs > 100) bad.push(`${e.id}: ${r.headingDeg.toFixed(0)} deg, fronts locked ${r.lockedMs} ms`);
    }
    expect(bad).toEqual([]);
  });

  it('the problem it solves is real: as built, most cars without ABS go straight on', () => {
    const serie = { ...DEFAULT_SETUP, absMode: 'serie' as const };
    const straight = CARS.filter((e) => !e.aids.abs && brakeAndSteer(carWith(e, serie, true)).headingDeg < 5);
    expect(straight.length).toBeGreaterThan(15);
  });

  it('throttle key from rest: no car sits in wheelspin', () => {
    const bad: string[] = [];
    for (const e of CARS) {
      const r = launch(carWith(e, DEFAULT_SETUP, true), false);
      // 18 CV for 595 kg: 30 m is all the Fiat 500 has, with its tyres gripping all the way
      // 29 CV for 660 kg, and a first gear that ends at 33 km/h: 37 m for the 2CV, with no wheelspin either
      // 55 CV for 1113 kg, and a slow three-speed gearbox: just under 40 m for the Jeep, with no wheelspin at all
      // 20 CV for 961 kg with a driver, and two gears: the Ford Model T goes 24 m, with no wheelspin
      const slow: Record<string, number> = { 'ford-model-t': 23, 'fiat-500': 28, 'citroen-2cv': 35, 'jeep-willys': 38 };
      const least = slow[e.id] ?? 40;
      if (r.spinMs > 500 || r.metres < least) bad.push(`${e.id}: wheelspin ${r.spinMs} ms, ${r.metres.toFixed(0)} m in 6 s`);
    }
    expect(bad).toEqual([]);
  });

  it('throttle key + steering key from rest: a turn, not a spin', () => {
    const bad: string[] = [];
    for (const e of CARS) {
      const r = launch(carWith(e, DEFAULT_SETUP, true), true);
      if (r.spinMs > 800 || r.maxSlideDeg > 30) bad.push(`${e.id}: wheelspin ${r.spinMs} ms, slide ${r.maxSlideDeg.toFixed(0)} deg`);
    }
    expect(bad).toEqual([]);
  });
});

describe('aid modes', () => {
  it('automatic: on with digital pedals, as the real car with analogue ones', () => {
    expect(aidOn('auto', false, true)).toBe(true);
    expect(aidOn('auto', false, false)).toBe(false);
    expect(aidOn('auto', true, false)).toBe(true);
    for (const digital of [true, false]) {
      expect(aidOn('serie', false, digital)).toBe(false);
      expect(aidOn('serie', true, digital)).toBe(true);
      expect(aidOn('on', false, digital)).toBe(true);
      expect(aidOn('off', true, digital)).toBe(false);
    }
  });

  it('analogue pedals keep every car as it left the factory', () => {
    for (const e of CARS) {
      const car = carWith(e, DEFAULT_SETUP, false);
      expect(car.assists, e.id).toEqual({ tc: e.aids.tc, abs: e.aids.abs });
    }
  });

  it('the aids never change a car: same parameters with the automatic mode as with the factory one', () => {
    for (const e of CARS) {
      const auto = carWith(e, DEFAULT_SETUP, true);
      const serie = carWith(e, { ...DEFAULT_SETUP, tcMode: 'serie', absMode: 'serie' }, true);
      expect(auto.p, e.id).toEqual(serie.p);
    }
  });

  it('the menu accepts the four modes and repairs anything else', () => {
    for (const m of ['auto', 'serie', 'on', 'off'] as const) expect(sanitizeSetup({ tcMode: m, absMode: m }).tcMode).toBe(m);
    expect(sanitizeSetup({ tcMode: 'boh' }).tcMode).toBe('auto');
  });
});

describe('saved setups and the new default', () => {
  function withStorage(initial: string | null, fn: () => void): void {
    const store = new Map<string, string>();
    if (initial !== null) store.set('linee-racer:setup', initial);
    const g = globalThis as { localStorage?: unknown };
    const before = g.localStorage;
    g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    try { fn(); } finally { g.localStorage = before; }
  }

  it('a new player gets the automatic aids', () => {
    withStorage(null, () => expect(loadSetup()).toMatchObject({ tcMode: 'auto', absMode: 'auto' }));
  });

  it('a setup saved before the automatic mode: the old default moves once, a forced choice stays', () => {
    withStorage(JSON.stringify({ tcMode: 'serie', absMode: 'off', volume: 3, elevationVersion: 2 }), () => {
      const s = loadSetup();
      expect(s).toMatchObject({ tcMode: 'auto', absMode: 'off', volume: 3 });
      expect('aidsVersion' in s).toBe(false);
    });
    withStorage(JSON.stringify({ tcMode: 'on', absMode: 'on' }), () => expect(loadSetup()).toMatchObject({ tcMode: 'on', absMode: 'on' }));
  });

  it('"as the real car" chosen from now on is kept', () => {
    withStorage(null, () => {
      saveSetup({ ...loadSetup(), tcMode: 'serie', absMode: 'serie' });
      expect(loadSetup()).toMatchObject({ tcMode: 'serie', absMode: 'serie' });
    });
  });
});
