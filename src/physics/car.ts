import { combineAxle, magicFormula } from './tyre';

/**
 * Car physics — "bicycle model" (tappa 2).
 *
 * Each axle is treated as one wheel. Includes:
 *  - Pacejka lateral tyre force per axle
 *  - friction circle (brake/throttle steal lateral grip)
 *  - longitudinal load transfer (braking loads the front)
 *  - engine torque curve + automatic gearbox + reverse
 *  - aero drag, rolling resistance, engine braking
 *  - TC / ABS assists
 *
 * Conventions (vehicle frame): x = forward, y = LEFT, yaw rate positive = turning left.
 * World: plane (x, z) of Three.js. heading h → forward = (sin h, cos h), left = (cos h, -sin h).
 * Units: SI (m, s, kg, N, rad).
 */

export interface CarParams {
  mass: number;
  /** CoG → front axle (m) */
  a: number;
  /** CoG → rear axle (m) */
  b: number;
  /** CoG height (m) */
  h: number;
  /** yaw inertia (kg m²) */
  Iz: number;
  wheelRadius: number;
  trackWidth: number;

  mu: number;
  tyreB: number;
  tyreC: number;
  tyreE: number;
  /** rear tyre stiffness multiplier (wider rear tyres → stable car) */
  rearStiffness: number;
  /** rear tyre grip multiplier */
  rearGrip: number;
  /** tyre load sensitivity: grip coefficient drops as load rises above nominal */
  loadSensitivity: number;
  /** fraction of roll stiffness at the front (anti-roll bars). >0.5 = more understeer */
  rollStiffnessFront: number;
  /** below this speed slip angles use this as denominator (m/s) */
  lowSpeed: number;

  /** 0.5 * rho * Cd * A */
  dragCoef: number;
  rollingCoef: number;

  brakeForce: number;
  /** fraction of brake force on the front axle */
  brakeBias: number;
  handbrakeForce: number;
  /** max road-wheel steering angle (rad) */
  maxSteer: number;

  torqueCurve: [rpm: number, nm: number][];
  idleRpm: number;
  redlineRpm: number;
  gears: number[];
  reverseRatio: number;
  finalDrive: number;
  drivetrainEff: number;
  shiftUpRpm: number;
  shiftDownRpm: number;
  shiftTime: number;
  /** engine braking torque at redline, throttle closed (Nm) */
  engineBrake: number;

  /** time constant of chassis pitch/roll (s) — filters load transfer */
  chassisTau: number;
}

export const DEFAULT_CAR: CarParams = {
  mass: 1250,
  a: 1.25,
  b: 1.35,
  h: 0.48,
  Iz: 2100,
  wheelRadius: 0.32,
  trackWidth: 1.8,

  mu: 1.2,
  tyreB: 13,
  tyreC: 1.4,
  tyreE: 0,
  rearStiffness: 1.3,
  rearGrip: 1.05,
  loadSensitivity: 0.2,
  rollStiffnessFront: 0.65,
  lowSpeed: 2,

  dragCoef: 0.42,
  rollingCoef: 0.015,

  brakeForce: 16000,
  brakeBias: 0.72,
  handbrakeForce: 9000,
  maxSteer: 0.55,

  torqueCurve: [
    [1000, 180],
    [2500, 240],
    [4500, 300],
    [6000, 290],
    [7200, 250],
    [7600, 0],
  ],
  idleRpm: 1000,
  redlineRpm: 7400,
  gears: [3.4, 2.2, 1.6, 1.25, 1.0, 0.82],
  reverseRatio: 3.2,
  finalDrive: 3.9,
  drivetrainEff: 0.88,
  shiftUpRpm: 7000,
  shiftDownRpm: 3000,
  shiftTime: 0.15,
  engineBrake: 60,

  chassisTau: 0.08,
};

/**
 * Tyre compounds. mu = peak grip; B = stiffness (higher → peak at smaller
 * slip angle, sharper response); C = shape (lower → more grip kept when sliding).
 */
export interface TyrePreset {
  name: string;
  mu: number;
  B: number;
  C: number;
}

export const TYRES: TyrePreset[] = [
  { name: 'strada', mu: 1.0, B: 11, C: 1.5 },
  { name: 'sportiva', mu: 1.2, B: 13, C: 1.4 },
  { name: 'semi-slick', mu: 1.4, B: 15, C: 1.35 },
];

export interface CarInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  /** -1..1, positive = left. Already scaled by steering assist. */
  steer: number;
  /** 0..1 */
  handbrake: number;
}

export interface Assists {
  /** traction control */
  tc: boolean;
  abs: boolean;
}

export interface Telemetry {
  alphaF: number;
  alphaR: number;
  FzF: number;
  FzR: number;
  /** grip usage 0..1 */
  gripF: number;
  gripR: number;
  slideF: boolean;
  slideR: boolean;
  /** body-frame forces for debug */
  FyF: number;
  FyR: number;
  FxR: number;
}

const G = 9.81;

function interp(curve: [number, number][], x: number): number {
  if (x <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    if (x <= x1) {
      const [x0, y0] = curve[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return curve[curve.length - 1][1];
}

/** Total grip (N) of an axle: two wheels with Fz/2 ± dFz, load-sensitive mu. */
function axleGrip(Fz: number, dFz: number, mu: number, ls: number, mass: number): number {
  const Fz0 = (mass * G) / 4; // nominal wheel load
  const inner = Math.max(0, Fz / 2 - dFz);
  const outer = Fz - inner;
  const w = (fz: number) => mu * Math.max(0.4, 1 - ls * (fz / Fz0 - 1)) * fz;
  return w(inner) + w(outer);
}

export class Car {
  // state
  x = 0;
  z = 0;
  heading = 0;
  /** body-frame velocity: forward */
  vx = 0;
  /** body-frame velocity: left */
  vy = 0;
  yawRate = 0;
  steerAngle = 0;

  gear = 1;
  rpm: number;
  private shiftTimer = 0;
  private reverseTimer = 0;

  /** filtered body accelerations (m/s²), used for load transfer and visual pitch/roll */
  ax = 0;
  ay = 0;

  /** visual wheel rotation (rad) */
  wheelAngle = 0;

  /** set by the track each frame: grip multiplier and extra rolling resistance */
  surfaceMu = 1;
  surfaceRoll = 0;

  assists: Assists = { tc: true, abs: true };

  readonly tel: Telemetry = {
    alphaF: 0, alphaR: 0, FzF: 0, FzR: 0, gripF: 0, gripR: 0,
    slideF: false, slideR: false, FyF: 0, FyR: 0, FxR: 0,
  };

  constructor(public p: CarParams = DEFAULT_CAR) {
    this.rpm = p.idleRpm;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }

  setTyres(t: TyrePreset): void {
    this.p = { ...this.p, mu: t.mu, tyreB: t.B, tyreC: t.C };
  }

  /** front slip angle (rad) at which the tyre gives peak lateral force */
  get alphaPeak(): number {
    return Math.tan(Math.PI / (2 * this.p.tyreC)) / this.p.tyreB;
  }

  /**
   * Steering assist (slip-angle limiter): maps the raw -1..1 input onto the
   * range of road-wheel angles that keeps the front tyres at or below their
   * peak slip angle. Full input = maximum grip, never "past the limit".
   * The window is centred on the front axle's velocity direction, so
   * counter-steering in a slide still works.
   */
  assistSteer(raw: number): number {
    const p = this.p;
    if (this.vx < 2) return raw;
    // road-wheel angle at which front slip is zero
    const kin = Math.atan2(this.vy + p.a * this.yawRate, this.vx);
    const lim = this.alphaPeak * 0.9;
    const limited = Math.max(kin - lim, Math.min(kin + lim, raw * p.maxSteer)) / p.maxSteer;
    // blend in between 2 and 8 m/s so parking manoeuvres keep full lock
    const w = Math.min(1, (this.vx - 2) / 6);
    return raw + (limited - raw) * w;
  }

  /** world-space velocity (x, z) */
  velocityWorld(): [number, number] {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    // forward (s, c) * vx + left (c, -s) * vy
    return [s * this.vx + c * this.vy, c * this.vx - s * this.vy];
  }

  reset(x: number, z: number, heading: number): void {
    this.x = x; this.z = z; this.heading = heading;
    this.vx = 0; this.vy = 0; this.yawRate = 0;
    this.ax = 0; this.ay = 0;
    this.gear = 1; this.rpm = this.p.idleRpm;
    this.shiftTimer = 0; this.reverseTimer = 0;
  }

  private ratio(): number {
    const g = this.gear > 0 ? this.p.gears[this.gear - 1] : this.p.reverseRatio;
    return g * this.p.finalDrive;
  }

  step(dt: number, input: CarInput): void {
    const p = this.p;
    const m = p.mass;
    const L = p.a + p.b;

    // ---------- automatic gearbox incl. reverse ----------
    let throttle = input.throttle;
    let brake = input.brake;
    const stopped = Math.abs(this.vx) < 0.5;

    if (this.gear > 0) {
      // hold brake while stopped → engage reverse
      if (stopped && brake > 0.1 && throttle < 0.05) this.reverseTimer += dt;
      else this.reverseTimer = 0;
      if (this.reverseTimer > 0.25) { this.gear = -1; this.reverseTimer = 0; }
    } else if (throttle > 0.1 && this.vx > -0.5) {
      this.gear = 1;
    }
    if (this.gear < 0) {
      // in reverse the pedals swap roles
      const t = throttle; throttle = brake; brake = t;
    }

    const ratio = this.ratio();
    const wheelRpm = (Math.abs(this.vx) / p.wheelRadius) * ratio * 60 / (2 * Math.PI);

    if (this.shiftTimer > 0) {
      this.shiftTimer -= dt;
    } else if (this.gear > 0) {
      if (wheelRpm > p.shiftUpRpm && this.gear < p.gears.length) {
        this.gear++; this.shiftTimer = p.shiftTime;
      } else if (this.gear > 1 && wheelRpm < p.shiftDownRpm) {
        this.gear--; this.shiftTimer = p.shiftTime;
      }
    }

    // clutch slips in first/reverse so the engine can rev at launch
    const launch = this.gear === 1 || this.gear === -1;
    const clutchRpm = launch ? p.idleRpm + throttle * 2500 : p.idleRpm;
    this.rpm = Math.max(wheelRpm, clutchRpm);

    let engineTorque = 0;
    if (this.shiftTimer <= 0) {
      if (this.rpm < p.redlineRpm) engineTorque = interp(p.torqueCurve, this.rpm) * throttle;
      if (throttle < 0.05 && wheelRpm > p.idleRpm) engineTorque -= p.engineBrake * (wheelRpm / p.redlineRpm);
    }
    const dir = this.gear > 0 ? 1 : -1;
    // engine braking always opposes motion; drive follows gear direction
    let driveForce = (engineTorque * ratio * p.drivetrainEff) / p.wheelRadius * dir;

    // ---------- vertical loads (longitudinal load transfer) ----------
    const minFz = 0.05 * m * G;
    const FzF = Math.max(minFz, (m * G * p.b) / L - (m * this.ax * p.h) / L);
    const FzR = Math.max(minFz, (m * G * p.a) / L + (m * this.ax * p.h) / L);

    // ---------- kinematics at the contact patches ----------
    const d = (this.steerAngle = input.steer * p.maxSteer);
    const cd = Math.cos(d), sd = Math.sin(d);
    const vyF = this.vy + p.a * this.yawRate;
    const vyR = this.vy - p.b * this.yawRate;
    // front wheel frame
    const vlF = this.vx * cd + vyF * sd;
    const vtF = -this.vx * sd + vyF * cd;

    const alphaF = Math.atan2(vtF, Math.max(Math.abs(vlF), p.lowSpeed));
    const alphaR = Math.atan2(vyR, Math.max(Math.abs(this.vx), p.lowSpeed));

    // Lateral load transfer split by roll stiffness, then each wheel gets a
    // load-sensitive mu (grip grows less than load). The axle that takes more
    // transfer loses more grip → front-biased roll stiffness = understeer.
    const dFzTotal = (m * Math.abs(this.ay) * p.h) / p.trackWidth;
    const mu = p.mu * this.surfaceMu;
    const maxF = axleGrip(FzF, dFzTotal * p.rollStiffnessFront, mu, p.loadSensitivity, m);
    const maxR = axleGrip(FzR, dFzTotal * (1 - p.rollStiffnessFront), mu * p.rearGrip, p.loadSensitivity, m);

    const fyPureF = -maxF * magicFormula(alphaF, p.tyreB, p.tyreC, p.tyreE);
    const fyPureR = -maxR * magicFormula(alphaR, p.tyreB * p.rearStiffness, p.tyreC, p.tyreE);

    // ---------- longitudinal demands ----------
    let brakeF = brake * p.brakeForce * p.brakeBias;
    let brakeR = brake * p.brakeForce * (1 - p.brakeBias);
    // ABS/TC keep the tyre below the peak of the *combined* friction circle:
    // longitudinal force only gets what the lateral force leaves free.
    // Past the slip-angle peak the pure lateral force *drops*, but the tyre is
    // sliding: treat lateral grip as fully used, otherwise TC would allow more
    // throttle the more the rear slides.
    const peakX = Math.tan(Math.PI / (2 * p.tyreC));
    const pastPeakF = Math.abs(alphaF) * p.tyreB > peakX;
    const pastPeakR = Math.abs(alphaR) * p.tyreB * p.rearStiffness > peakX;
    const freeF = pastPeakF ? 0 : Math.sqrt(Math.max(0, maxF * maxF - fyPureF * fyPureF));
    const freeR = pastPeakR ? 0 : Math.sqrt(Math.max(0, maxR * maxR - fyPureR * fyPureR));
    if (this.assists.abs) {
      brakeF = Math.min(brakeF, 0.95 * Math.max(freeF, 0.3 * maxF));
      brakeR = Math.min(brakeR, 0.95 * Math.max(freeR, 0.2 * maxR));
    }
    const handbrake = input.handbrake * p.handbrakeForce;
    const tcLimit = 0.95 * Math.max(freeR, 0.1 * maxR);
    if (this.assists.tc && driveForce * dir > 0 && Math.abs(driveForce) > tcLimit) {
      driveForce = Math.sign(driveForce) * tcLimit;
    }

    // smooth sign → brakes don't jitter at standstill
    const sgnF = Math.tanh(vlF * 4);
    const sgnR = Math.tanh(this.vx * 4);

    const front = combineAxle(-brakeF * sgnF, fyPureF, maxF, brakeF, vlF, vtF);
    const rearBrake = brakeR + handbrake;
    const rear = combineAxle(driveForce - rearBrake * sgnR, fyPureR, maxR, rearBrake, this.vx, vyR);

    // front wheel forces → body frame
    const FxF = front.fx * cd - front.fy * sd;
    const FyF = front.fx * sd + front.fy * cd;

    // ---------- resistances ----------
    const speed = Math.hypot(this.vx, this.vy);
    const dragX = -p.dragCoef * this.vx * speed;
    const dragY = -p.dragCoef * this.vy * speed;
    const roll = -(p.rollingCoef + this.surfaceRoll) * m * G * Math.tanh(this.vx * 2);

    const Fx = FxF + rear.fx + dragX + roll;
    const Fy = FyF + rear.fy + dragY;
    const Mz = p.a * FyF - p.b * rear.fy;

    // ---------- integrate (semi-implicit Euler, rotating frame) ----------
    const r = this.yawRate;
    this.vx += (Fx / m + r * this.vy) * dt;
    this.vy += (Fy / m - r * this.vx) * dt;
    this.yawRate += (Mz / p.Iz) * dt;
    this.heading += this.yawRate * dt;

    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    this.x += (s * this.vx + c * this.vy) * dt;
    this.z += (c * this.vx - s * this.vy) * dt;

    const k = Math.min(1, dt / p.chassisTau);
    this.ax += (Fx / m - this.ax) * k;
    this.ay += (Fy / m - this.ay) * k;

    this.wheelAngle += (this.vx / p.wheelRadius) * dt;

    // ---------- telemetry ----------
    const t = this.tel;
    t.alphaF = alphaF; t.alphaR = alphaR;
    t.FzF = FzF; t.FzR = FzR;
    t.gripF = front.usage; t.gripR = rear.usage;
    t.slideF = front.sliding || Math.abs(alphaF) > 0.2;
    t.slideR = rear.sliding || Math.abs(alphaR) > 0.2;
    t.FyF = FyF; t.FyR = rear.fy; t.FxR = rear.fx;
  }
}
