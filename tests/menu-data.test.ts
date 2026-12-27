import { describe, expect, it } from 'vitest';
import { carRecord } from '../src/carData';
import { measureCar, shownBrake100 } from '../src/carStats';
import { braking, seconds } from '../src/menu/screens/shared';
import { trackStats } from '../src/trackStats';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { CARS } from '../src/realCars/catalogue';
import { Car } from '../src/physics/car';
import { applySetup, DEFAULT_SETUP } from '../src/setup';

describe('menu data', () => {
  const NSX = CARS.find((c) => c.id === 'honda-nsx')!; // a road car

  it('car performance is measured from the physics', () => {
    const t0 = performance.now();
    const p = measureCar(NSX.params);
    const ms = performance.now() - t0;
    console.log(
      `measure ${ms.toFixed(0)} ms: ${p.powerKw.toFixed(0)} kW @${p.powerRpm}, ${p.torqueNm} Nm @${p.torqueRpm}, ` +
        `0-100 ${p.zeroTo100.toFixed(1)} s, vmax ${p.topSpeed.toFixed(0)}, 100-0 ${p.brake100.toFixed(1)} m, ${p.lateralG.toFixed(2)} g`,
    );
    expect(p.zeroTo100).toBeGreaterThan(4);
    expect(p.zeroTo100).toBeLessThan(8);
    expect(p.topSpeed).toBeGreaterThan(220);
    expect(p.brake100).toBeGreaterThan(30);
    expect(p.lateralG).toBeGreaterThan(0.85);
    expect(ms).toBeLessThan(1500);
  });

  it('no 100-0 braking distance for a car that never reaches 100 km/h: a dash, like its 0-100', () => {
    let never = 0;
    for (const c of CARS) {
      const p = carRecord(c).perf, slow = p.topSpeed < 100;
      if (slow) never++;
      expect(braking(p) === '—', c.id).toBe(slow);
      expect(seconds(p.zeroTo100) === '—', c.id).toBe(slow);
      if (!slow) expect(braking(p), c.id).toBe(`${p.brake100.toFixed(1)} M`);
    }
    // there is one in the garage today: the Ford Model T
    expect(never).toBeGreaterThan(0);
    expect(shownBrake100({ zeroTo100: NaN, brake100: 48 })).toBeNaN();
    expect(shownBrake100({ zeroTo100: 59.6, brake100: 48 })).toBe(48);
  });

  it('track stats', () => {
    for (const t of TRACKS) {
      const s = trackStats(new Track(t.data));
      console.log(
        `${t.name}: ${s.length.toFixed(0)} m, climb ${s.climb.toFixed(1)} m, +${s.maxGradeUp.toFixed(1)}%/-${s.maxGradeDown.toFixed(1)}%, ` +
          `width ${s.minWidth.toFixed(1)}-${s.maxWidth.toFixed(1)}, ${s.corners} corners, tightest R ${s.tightestRadius.toFixed(0)} m, ` +
          `straight ${s.longestStraight.toFixed(0)} m, tunnel ${s.tunnelLength} m`,
      );
      expect(s.corners).toBeGreaterThan(3);
    }
    const monaco = trackStats(new Track(TRACKS[1].data));
    expect(monaco.corners).toBeGreaterThan(12); // real circuit: 19 corners
    expect(monaco.corners).toBeLessThan(26);
  });

  it('setup changes the car', () => {
    const car = new Car(NSX.params);
    applySetup(car, { ...DEFAULT_SETUP, tyreChoice: 2, springs: 'rigide', balance: 2, brakeShift: -0.06, tcMode: 'off' });
    expect(car.p.mu).toBe(1.4);
    expect(car.p.springFront).toBeGreaterThan(NSX.params.springFront);
    expect(car.p.arbRear).toBeGreaterThan(NSX.params.arbRear);
    expect(car.p.brakeBias).toBeCloseTo(NSX.params.brakeBias - 0.06, 6);
    expect(car.assists.tc).toBe(false);
  });

  it('default setup keeps the real car as it left the factory', () => {
    const f40 = CARS.find((c) => c.id === 'ferrari-f40')!;
    const car = new Car(f40.params);
    // analogue pedals (gamepad triggers): the automatic aids stay as the real car's
    applySetup(car, DEFAULT_SETUP, f40.aids, false);
    expect(car.p.mu).toBe(f40.params.mu);
    expect(car.p.brakeBias).toBe(f40.params.brakeBias);
    expect(car.assists.abs).toBe(false); // the F40 had no ABS nor traction control
    expect(car.assists.tc).toBe(false);
    // keys or on-screen pedals: the same car, with the aids a key cannot replace
    applySetup(car, DEFAULT_SETUP, f40.aids, true);
    expect(car.p.mu).toBe(f40.params.mu);
    expect(car.assists).toEqual({ abs: true, tc: true });
  });
});
