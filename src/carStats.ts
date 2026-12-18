import { Car, type CarParams } from './physics/car';

export interface CarPerformance {
  /** peak power (kW) and the rpm where it happens */
  powerKw: number;
  powerRpm: number;
  /** peak torque (Nm) and rpm */
  torqueNm: number;
  torqueRpm: number;
  massKg: number;
  /** % of weight on the front axle */
  frontWeight: number;
  /** s */
  zeroTo100: number;
  /** km/h */
  topSpeed: number;
  /** m */
  brake100: number;
  /** steady cornering on a skidpad (g) */
  lateralG: number;
  gears: number;
}

const DT = 1 / 1000;
const idle = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

/**
 * Measured, not declared: every figure comes from running the same physics
 * used in the race (headless). Assists on, as a road test would.
 */
export function measureCar(params: CarParams): CarPerformance {
  // engine curve → peak torque / power
  let torqueNm = 0, torqueRpm = 0, powerKw = 0, powerRpm = 0;
  const curve = params.torqueCurve;
  for (let rpm = curve[0][0]; rpm <= params.redlineRpm; rpm += 50) {
    let tq = curve[curve.length - 1][1];
    for (let i = 1; i < curve.length; i++) {
      if (rpm <= curve[i][0]) {
        const [x0, y0] = curve[i - 1], [x1, y1] = curve[i];
        tq = y0 + ((y1 - y0) * (rpm - x0)) / (x1 - x0);
        break;
      }
    }
    if (tq > torqueNm) { torqueNm = tq; torqueRpm = rpm; }
    const kw = (tq * rpm * 2 * Math.PI) / 60 / 1000;
    if (kw > powerKw) { powerKw = kw; powerRpm = rpm; }
  }

  // 0-100 and top speed
  let car = new Car(params);
  let t = 0, zeroTo100 = NaN;
  for (; t < 120; t += DT) {
    car.step(DT, { ...idle, throttle: 1 });
    if (isNaN(zeroTo100) && car.vx >= 100 / 3.6) zeroTo100 = t;
  }
  const topSpeed = car.vx * 3.6;

  // braking 100-0
  car = new Car(params);
  car.setSpeed(100 / 3.6);
  car.gear = 3;
  for (t = 0; t < 10 && car.vx > 0.1; t += DT) car.step(DT, { ...idle, brake: 1 });
  const brake100 = car.z;

  // skidpad: hold ~20 m/s with the slip-angle limiter at full lock
  car = new Car(params);
  car.setSpeed(20);
  car.gear = 3;
  let ay = 0;
  for (let i = 0; i < 5000; i++) {
    const thr = Math.max(0, Math.min(1, (20 - car.vx) * 0.5));
    car.step(DT, { ...idle, throttle: thr, steer: car.assistSteer(1) });
    if (i > 3000) ay = Math.max(ay, Math.abs(car.yawRate * car.speed));
  }

  const L = params.a + params.b;
  return {
    powerKw, powerRpm, torqueNm, torqueRpm,
    massKg: params.mass,
    frontWeight: (params.b / L) * 100,
    zeroTo100, topSpeed, brake100,
    lateralG: ay / 9.81,
    gears: params.gears.length,
  };
}
