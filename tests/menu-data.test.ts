import { describe, expect, it } from 'vitest';
import { measureCar } from '../src/carStats';
import { trackStats } from '../src/trackStats';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { CARS } from '../src/cars';
import { Car } from '../src/physics/car';
import { applySetup, DEFAULT_SETUP } from '../src/setup';

describe('menu data', () => {
  it('car performance is measured from the physics', () => {
    const t0 = performance.now();
    const p = measureCar(CARS[0].params);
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
    const car = new Car(CARS[0].params);
    applySetup(car, { ...DEFAULT_SETUP, tyres: 2, springs: 'rigide', balance: 2, brakeBias: 0.65 });
    expect(car.p.mu).toBe(1.4);
    expect(car.p.springFront).toBeGreaterThan(CARS[0].params.springFront);
    expect(car.p.arbRear).toBeGreaterThan(CARS[0].params.arbRear);
    expect(car.p.brakeBias).toBe(0.65);
  });
});
