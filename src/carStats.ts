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
  /** s, NaN when the car never gets there */
  zeroTo100: number;
  /** s (NaN if the car can't reach 200) */
  zeroTo200: number;
  /** km/h */
  topSpeed: number;
  /** m */
  brake100: number;
  /** m (NaN for cars slower than ~215 km/h) */
  brake200: number;
  /** steady cornering at 72 km/h (g) */
  lateralG: number;
  /** steady cornering at fastSpeed (g): downforce shows here */
  lateralFastG: number;
  /** km/h of the fast cornering test */
  fastSpeed: number;
  /** s to reach 63% of the steady yaw rate after a step steer at 80 km/h */
  yawResponse: number;
  gears: number;
}

/**
 * The 100-0 braking distance to show (m): NaN for a car that never reaches
 * 100 km/h by itself. The bench starts it at that speed, the road never does.
 */
export const shownBrake100 = (p: Pick<CarPerformance, 'zeroTo100' | 'brake100'>): number => (isNaN(p.zeroTo100) ? NaN : p.brake100);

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

  // 0-100, 0-200 and top speed
  let car = new Car(params);
  let t = 0, zeroTo100 = NaN, zeroTo200 = NaN;
  for (; t < 120; t += DT) {
    car.step(DT, { ...idle, throttle: 1 });
    if (isNaN(zeroTo100) && car.vx >= 100 / 3.6) zeroTo100 = t;
    if (isNaN(zeroTo200) && car.vx >= 200 / 3.6) zeroTo200 = t;
  }
  const topSpeed = car.vx * 3.6;

  // braking 100-0 and 200-0 (where downforce helps)
  const brake = (v: number) => {
    const c = new Car(params);
    c.setSpeed(v);
    c.gear = gearFor(c);
    let tt = 0;
    for (; tt < 15 && c.vx > 0.1; tt += DT) c.step(DT, { ...idle, brake: 1 });
    return c.z;
  };
  const brake100 = brake(100 / 3.6);
  const brake200 = topSpeed > 215 ? brake(200 / 3.6) : NaN;

  // steady cornering at low and high speed
  const lateralG = skidpad(params, 20);
  const fastSpeed = Math.min(55, (0.75 * topSpeed) / 3.6);
  const lateralFastG = skidpad(params, fastSpeed);
  const yaw = yawResponse(params);

  const L = params.a + params.b;
  return {
    powerKw, powerRpm, torqueNm, torqueRpm,
    massKg: params.mass,
    frontWeight: (params.b / L) * 100,
    zeroTo100, zeroTo200, topSpeed, brake100, brake200,
    lateralG, lateralFastG, fastSpeed: fastSpeed * 3.6,
    yawResponse: yaw,
    gears: params.gears.length,
  };
}

/** gear a driver would use at the car's current speed */
function gearFor(car: Car): number {
  const n = car.p.gears.length;
  for (let g = 1; g <= n; g++) if (car.wheelRpm(g) < car.p.shiftUpRpm * 0.9) return g;
  return n;
}

/**
 * Steady cornering: hold the speed, wind the steering on slowly (slip-angle
 * limiter on, like a test driver at the limit) and keep the highest lateral
 * acceleration reached without spinning.
 */
function skidpad(params: CarParams, v: number): number {
  const car = new Car(params);
  car.setSpeed(v);
  car.gear = gearFor(car);
  let best = 0;
  const T = 7;
  for (let t = 0; t < T; t += DT) {
    const err = v - car.vx;
    const raw = Math.min(1, t / (T * 0.8));
    car.step(DT, { throttle: Math.max(0, Math.min(1, err * 0.6)), brake: Math.max(0, Math.min(1, -err * 0.3 - 0.1)), steer: car.assistSteer(raw), handbrake: 0 });
    const beta = Math.abs(Math.atan2(car.vy, Math.max(1, car.vx)));
    if (beta > 0.17 || car.vx < 0.85 * v) break; // spun or scrubbed off: the limit is behind us
    if (Math.abs(err) < 0.06 * v) best = Math.max(best, Math.abs(car.ay));
  }
  return best / 9.81;
}

/**
 * Agility: step steer at 80 km/h aimed at ~0.3 g, time for the yaw rate to
 * reach 63% of its steady value (lower = the car turns in quicker).
 */
function yawResponse(params: CarParams): number {
  const car = new Car(params);
  const v = 22;
  car.setSpeed(v);
  car.gear = gearFor(car);
  const L = params.a + params.b;
  const raw = Math.min(1, (L * 0.3 * 9.81) / (v * v) / params.maxSteer);
  const rs: number[] = [];
  for (let t = 0; t < 2.5; t += DT) {
    const err = v - car.vx;
    car.step(DT, { throttle: Math.max(0, Math.min(1, err * 0.6)), brake: 0, steer: raw, handbrake: 0 });
    rs.push(car.yawRate);
  }
  const ss = rs.slice(-300).reduce((a, x) => a + x, 0) / 300;
  const i = rs.findIndex((r) => r >= 0.63 * ss);
  return i < 0 ? NaN : i * DT;
}
