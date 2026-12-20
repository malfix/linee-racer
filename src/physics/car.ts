import { DIRTY_AIR } from '../slipstream';
import { alphaPeakOf, combinedSlip, tyreTempFactor } from './tyre';

/**
 * Car physics — four independent wheels (tappa 3).
 *
 * Chassis: planar rigid body (x, z, heading) with 3 DOF.
 * Each wheel: own spin (omega), load, slip ratio + slip angle, combined Pacejka.
 * Driveline: engine torque curve → gearbox → differential (open / LSD / locked)
 * → rear wheels. Engine inertia is reflected onto the driven wheels.
 * Loads: static + longitudinal and lateral transfer (quasi-static, filtered),
 * lateral split by roll stiffness, load-sensitive grip per wheel.
 * Assists: TC (cuts torque on wheelspin), ABS (per-wheel brake modulation),
 * both acting on slip ratio like real systems.
 *
 * Conventions (vehicle frame): x = forward, y = LEFT, yaw rate positive = turning left.
 * World: plane (x, z) of Three.js. heading h → forward = (sin h, cos h), left = (cos h, -sin h).
 * Units: SI.
 */

export type DiffType = 'aperto' | 'autobloccante' | 'bloccato';
export const DIFFS: DiffType[] = ['aperto', 'autobloccante', 'bloccato'];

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
  /** wheel + tyre + brake disc inertia (kg m²) */
  wheelInertia: number;
  /** engine flywheel + crank inertia (kg m²), reflected through the gear ratio */
  engineInertia: number;

  mu: number;
  tyreB: number;
  tyreC: number;
  /** slip ratio at peak longitudinal force */
  kappaPeak: number;
  /** tyre working window (°C): full grip inside, less when cold or overheated */
  tyreTempLo: number;
  tyreTempHi: number;
  /** heat capacity of the tyre surface layer (J/K) */
  tyreHeatCapacity: number;
  ambientTemp: number;
  rearStiffness: number;
  rearGrip: number;
  loadSensitivity: number;
  lowSpeed: number;

  /** spring rate at the wheel (N/m) */
  springFront: number;
  springRear: number;
  /** damper rate at the wheel (N s/m) */
  damperFront: number;
  damperRear: number;
  /** anti-roll bar rate (N/m of left-right travel difference) */
  arbFront: number;
  arbRear: number;
  /** pitch and roll inertia of the sprung mass (kg m²) */
  Iy: number;
  Ix: number;

  dragCoef: number;
  rollingCoef: number;

  /** total brake force at the road (N) */
  brakeForce: number;
  brakeBias: number;
  handbrakeForce: number;
  maxSteer: number;
  /** 0 = parallel steer, 1 = full Ackermann */
  ackermann: number;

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
  engineBrake: number;

  diff: DiffType;
  /** LSD: locking torque always available (Nm) */
  lsdPreload: number;
  /** LSD: extra locking torque per Nm of drive torque */
  lsdRamp: number;
  /** driven wheels */
  drive: 'RWD' | 'FWD' | 'AWD';
  /** AWD: share of torque sent to the front axle */
  awdFrontShare: number;
  /** aero downforce coefficient (N per (m/s)²) and its front share */
  downforce: number;
  aeroFront: number;
  /** electronic speed limiter (m/s); Infinity = none */
  speedLimit: number;
  /** load sensitivity relative to each axle's static load (tyres sized for it) instead of the mean wheel load */
  axleLoadRef: boolean;
  /** engine rpm held while the clutch slips at launch (launch control / skilled driver); 0 = idle + 2500 */
  launchRpm: number;

  chassisTau: number;
  /** 0..1: share of the grip lost on grass/kerbs that the driver recovers (0 = none) */
  offroadGrip: number;
  /** grip multiplier while braking (late-braking skill); 1 = none */
  brakeGrip: number;
}

export const DEFAULT_CAR: CarParams = {
  mass: 1250,
  a: 1.25,
  b: 1.35,
  h: 0.48,
  Iz: 2100,
  wheelRadius: 0.32,
  trackWidth: 1.8,
  wheelInertia: 1.2,
  engineInertia: 0.2,

  mu: 1.2,
  tyreB: 13,
  tyreC: 1.4,
  kappaPeak: 0.1,
  tyreTempLo: 70,
  tyreTempHi: 100,
  tyreHeatCapacity: 3000,
  ambientTemp: 20,
  rearStiffness: 1.3,
  rearGrip: 1.05,
  loadSensitivity: 0.2,
  lowSpeed: 2,

  // ~1.5 Hz ride, ~30% critical damping, front-biased roll stiffness (≈ 65% front)
  springFront: 28000,
  springRear: 26000,
  damperFront: 2000,
  damperRear: 1900,
  arbFront: 24000,
  arbRear: 6000,
  Iy: 1900,
  Ix: 500,

  dragCoef: 0.42,
  rollingCoef: 0.015,

  brakeForce: 16000,
  brakeBias: 0.72,
  handbrakeForce: 9000,
  maxSteer: 0.55,
  ackermann: 0.6,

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

  diff: 'autobloccante',
  lsdPreload: 80,
  lsdRamp: 0.35,
  drive: 'RWD',
  awdFrontShare: 0.4,
  downforce: 0,
  aeroFront: 0.45,
  speedLimit: Infinity,
  launchRpm: 0,
  axleLoadRef: false,

  chassisTau: 0.08,
  offroadGrip: 0,
  brakeGrip: 1,
};

/**
 * Tyre compounds. mu = peak grip; B = cornering stiffness (higher → peak at
 * smaller slip angle); C = shape (lower → more grip kept when sliding).
 */
export interface TyrePreset {
  name: string;
  mu: number;
  B: number;
  C: number;
  kappaPeak: number;
  /** working temperature window (°C) */
  tempLo: number;
  tempHi: number;
}

export const TYRES: TyrePreset[] = [
  { name: 'strada', mu: 1.0, B: 11, C: 1.5, kappaPeak: 0.12, tempLo: 60, tempHi: 90 },
  { name: 'sportiva', mu: 1.2, B: 13, C: 1.4, kappaPeak: 0.1, tempLo: 70, tempHi: 100 },
  { name: 'semi-slick', mu: 1.4, B: 15, C: 1.35, kappaPeak: 0.08, tempLo: 85, tempHi: 110 },
];

export interface CarInput {
  throttle: number;
  brake: number;
  /** -1..1, positive = left */
  steer: number;
  handbrake: number;
}

export interface Assists {
  tc: boolean;
  abs: boolean;
}

export interface Wheel {
  readonly name: string;
  /** local position: forward (m) */
  readonly x: number;
  /** local position: left (m) */
  readonly y: number;
  readonly front: boolean;
  driven: boolean;
  omega: number;
  /** visual rotation (rad) */
  angle: number;
  /** road-wheel steer angle (rad) */
  steer: number;
  Fz: number;
  kappa: number;
  alpha: number;
  /** wheel-frame forces (N) */
  fx: number;
  fy: number;
  /** available grip (N) */
  maxF: number;
  /** 0..1 grip used (1 = at or past the peak) */
  usage: number;
  sliding: boolean;
  /** combined normalized slip (1 = peak grip, >1 sliding) */
  slip: number;
  /** ABS pressure modulation 0..1 */
  abs: number;
  /** ground height under the wheel (m) and its previous value */
  ground: number;
  /** surface under the wheel: grip multiplier, extra rolling resistance, kerb */
  surfMu: number;
  surfRoll: number;
  kerb: number;
  /** tyre surface temperature (°C) */
  temp: number;
  groundPrev: number;
  /** suspension compression from static (m, + = compressed) */
  comp: number;
}

export interface Telemetry {
  alphaF: number;
  alphaR: number;
  FzF: number;
  FzR: number;
  gripF: number;
  gripR: number;
  slideF: boolean;
  slideR: boolean;
  /** TC torque cut factor (1 = no cut) */
  tc: number;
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

function makeWheel(name: string, x: number, y: number, front: boolean): Wheel {
  return {
    name, x, y, front, driven: !front,
    omega: 0, angle: 0, steer: 0, Fz: 0, kappa: 0, alpha: 0,
    fx: 0, fy: 0, maxF: 1, usage: 0, sliding: false, slip: 0, abs: 1,
    ground: 0, groundPrev: 0, comp: 0, surfMu: 1, surfRoll: 0, kerb: 0, temp: 70,
  };
}

/**
 * Share of the dry grip left on a wet track. Treaded road tyres clear the
 * water and keep about 3/4 of their grip; the stickier the compound (the
 * fewer the grooves) the more it loses: semi-slicks keep about half, racing
 * slicks well under half. So in the rain every compound ends up close, and
 * road tyres are the safe choice.
 */
export function wetFactor(mu: number): number {
  return 0.75 - 0.35 * Math.max(0, Math.min(1, (mu - 1.0) / 0.6)) - 0.1 * Math.max(0, Math.min(1, (mu - 1.6) / 0.4));
}

export class Car {
  x = 0;
  z = 0;
  heading = 0;
  vx = 0;
  vy = 0;
  yawRate = 0;
  /** mean road-wheel steer angle (rad) */
  steerAngle = 0;

  gear = 1;
  rpm: number;
  private shiftTimer = 0;
  /** true while a gear change cuts the drive (for sound / HUD) */
  get shifting(): boolean {
    return this.shiftTimer > 0;
  }
  private reverseTimer = 0;
  private tcCut = 1;

  /** filtered body accelerations (for display) */
  ax = 0;
  ay = 0;
  /** last-step accelerations (drive the body's pitch/roll) */
  private axRaw = 0;
  private ayRaw = 0;

  // sprung body: height of the reference plane at the CoG (m, world), pitch (+ nose up), roll (+ left side up)
  bodyY = 0;
  bodyVy = 0;
  pitch = 0;
  pitchRate = 0;
  roll = 0;
  rollRate = 0;

  /** ground height function (world x, z) → y. Flat by default. */
  ground: (x: number, z: number) => number = () => 0;
  /** full surface under a wheel; defaults to plain asphalt at `ground` height */
  terrain: (x: number, z: number) => { y: number; mu: number; roll: number; kerb: number } = (x, z) => ({ y: this.ground(x, z), mu: 1, roll: 0, kerb: 0 });

  surfaceMu = 1;
  surfaceRoll = 0;

  assists: Assists = { tc: true, abs: true };

  /** FL, FR, RL, RR */
  readonly wheels: Wheel[];

  readonly tel: Telemetry = {
    alphaF: 0, alphaR: 0, FzF: 0, FzR: 0, gripF: 0, gripR: 0,
    slideF: false, slideR: false, tc: 1,
  };

  constructor(public p: CarParams = DEFAULT_CAR) {
    this.rpm = p.idleRpm;
    const hw = p.trackWidth / 2;
    this.wheels = [
      makeWheel('FL', p.a, hw, true),
      makeWheel('FR', p.a, -hw, true),
      makeWheel('RL', -p.b, hw, false),
      makeWheel('RR', -p.b, -hw, false),
    ];
    for (const w of this.wheels) {
      w.temp = p.tyreTempLo;
      w.driven = p.drive === 'AWD' || (p.drive === 'FWD' ? w.front : !w.front);
    }
    this.settle();
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }

  setTyres(t: TyrePreset): void {
    this.p = { ...this.p, mu: t.mu, tyreB: t.B, tyreC: t.C, kappaPeak: t.kappaPeak, tyreTempLo: t.tempLo, tyreTempHi: t.tempHi };
  }

  setDiff(d: DiffType): void {
    this.p = { ...this.p, diff: d };
  }

  /** front slip angle (rad) at peak lateral force */
  get alphaPeak(): number {
    return alphaPeakOf(this.p.tyreB, this.p.tyreC);
  }

  /** set forward speed with wheels rolling (no slip) — for tests/spawning */
  setSpeed(v: number): void {
    this.vx = v;
    for (const w of this.wheels) w.omega = v / this.p.wheelRadius;
  }

  /**
   * Steering assist (slip-angle limiter): keeps the front tyres at or below
   * peak slip. Window centred on the front axle velocity direction → counter-steer works.
   */
  assistSteer(raw: number): number {
    const p = this.p;
    if (this.vx < 2) return raw;
    const kin = Math.atan2(this.vy + p.a * this.yawRate, this.vx);
    const lim = this.alphaPeak * 0.9;
    const limited = Math.max(kin - lim, Math.min(kin + lim, raw * p.maxSteer)) / p.maxSteer;
    const w = Math.min(1, (this.vx - 2) / 6);
    return raw + (limited - raw) * w;
  }

  setVelocityWorld(X: number, Z: number): void {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    this.vx = s * X + c * Z;
    this.vy = c * X - s * Z;
  }

  velocityWorld(): [number, number] {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    return [s * this.vx + c * this.vy, c * this.vx - s * this.vy];
  }

  reset(x: number, z: number, heading: number): void {
    this.x = x; this.z = z; this.heading = heading;
    this.vx = 0; this.vy = 0; this.yawRate = 0;
    this.ax = 0; this.ay = 0;
    this.gear = 1; this.rpm = this.p.idleRpm;
    this.shiftTimer = 0; this.reverseTimer = 0; this.tcCut = 1;
    for (const w of this.wheels) { w.omega = 0; w.abs = 1; w.temp = this.startTemp ?? this.p.tyreTempLo; }
    this.settle();
  }

  /** world (x, z) of a wheel's contact patch */
  private wheelWorld(w: Wheel): [number, number] {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    return [this.x + s * w.x + c * w.y, this.z + c * w.x - s * w.y];
  }

  /** place the body at rest on the ground under the wheels (spawn/reset) */
  settle(): void {
    for (const w of this.wheels) {
      const [wx, wz] = this.wheelWorld(w);
      const t = this.terrain(wx, wz);
      w.ground = w.groundPrev = t.y;
    }
    const [FL, FR, RL, RR] = this.wheels;
    const L = this.p.a + this.p.b;
    this.pitch = ((FL.ground + FR.ground) - (RL.ground + RR.ground)) / (2 * L);
    this.roll = ((FL.ground + RL.ground) - (FR.ground + RR.ground)) / (2 * this.p.trackWidth);
    // reference plane through the wheels at the CoG
    this.bodyY = (this.p.b * (FL.ground + FR.ground) + this.p.a * (RL.ground + RR.ground)) / (2 * L);
    this.bodyVy = this.pitchRate = this.rollRate = 0;
    this.axRaw = this.ayRaw = 0;
    for (const w of this.wheels) this.loadStatic(w);
  }

  private loadStatic(w: Wheel): number {
    const p = this.p, L = p.a + p.b;
    const Fs = (p.mass * G * (w.front ? p.b : p.a)) / (2 * L);
    w.Fz = Fs; w.comp = 0;
    return Fs;
  }

  /**
   * Sprung body with heave, pitch and roll. Each corner: spring + damper
   * between the body and the ground under the wheel, plus an anti-roll bar
   * per axle. Wheel load = corner force (≥ 0: the wheel can lift).
   * Inertial forces (from tyres/drag of the previous step) act at CoG height
   * → dive under braking, squat on throttle, roll in corners — with real dynamics.
   */
  private suspension(dt: number): void {
    const p = this.p;
    const m = p.mass, L = p.a + p.b;
    const ws = this.wheels;

    for (const w of ws) {
      const [wx, wz] = this.wheelWorld(w);
      w.groundPrev = w.ground;
      const t = this.terrain(wx, wz);
      // tyre envelope: the tyre "wraps" small steps over ~12 cm of road, so a
      // kerb edge is a quick ramp for the suspension, not an instant jump
      const tau = Math.max(0.002, 0.12 / Math.max(1, Math.abs(this.vx)));
      w.ground += (t.y - w.ground) * Math.min(1, dt / tau);
      w.surfMu = t.mu < 1 ? 1 - (1 - t.mu) * (1 - this.p.offroadGrip) : t.mu;
      w.surfRoll = t.roll;
      w.kerb = t.kerb;
    }

    const force: number[] = [];
    const comp: number[] = [];
    for (const w of ws) {
      const bodyAt = this.bodyY + this.pitch * w.x + this.roll * w.y;
      const bodyVel = this.bodyVy + this.pitchRate * w.x + this.rollRate * w.y;
      const groundVel = (w.ground - w.groundPrev) / dt;
      const c = w.ground - bodyAt; // + = compressed
      const cRate = groundVel - bodyVel;
      const k = w.front ? p.springFront : p.springRear;
      const d = w.front ? p.damperFront : p.damperRear;
      const Fs = (m * G * (w.front ? p.b : p.a)) / (2 * L);
      comp.push(c);
      force.push(Fs + k * c + d * cRate);
    }
    // anti-roll bars: resist left/right travel difference
    const arbF = p.arbFront * (comp[0] - comp[1]);
    const arbR = p.arbRear * (comp[2] - comp[3]);
    force[0] += arbF; force[1] -= arbF;
    force[2] += arbR; force[3] -= arbR;

    let heave = -m * G, pitchM = m * this.axRaw * p.h, rollM = m * this.ayRaw * p.h;
    // aero downforce pushes the body down at the axles (∝ speed²) → more load, more grip
    if (p.downforce !== 0) {
      // negative = lift (1960s–70s bodies)
      // in another car's wake the turbulent air costs downforce (dirty air)
      const D = p.downforce * this.vx * this.vx * (1 - DIRTY_AIR * this.draft);
      heave -= D;
      pitchM -= D * p.aeroFront * p.a - D * (1 - p.aeroFront) * p.b;
    }
    ws.forEach((w, i) => {
      w.comp = comp[i];
      w.Fz = Math.max(0, force[i]);
      heave += w.Fz;
      const Fs = (m * G * (w.front ? p.b : p.a)) / (2 * L);
      pitchM += (w.Fz - Fs) * w.x;
      rollM += (w.Fz - Fs) * w.y;
    });

    this.bodyVy += (heave / m) * dt;
    this.pitchRate += (pitchM / p.Iy) * dt;
    this.rollRate += (rollM / p.Ix) * dt;
    this.bodyY += this.bodyVy * dt;
    this.pitch += this.pitchRate * dt;
    this.roll += this.rollRate * dt;
  }

  /** dynamic pitch/roll relative to the ground plane (rad), for display */
  get bodyPitch(): number {
    const [FL, FR, RL, RR] = this.wheels;
    return this.pitch - ((FL.ground + FR.ground) - (RL.ground + RR.ground)) / (2 * (this.p.a + this.p.b));
  }
  get bodyRoll(): number {
    const [FL, FR, RL, RR] = this.wheels;
    return this.roll - ((FL.ground + RL.ground) - (FR.ground + RR.ground)) / (2 * this.p.trackWidth);
  }

  private ratio(gear = this.gear): number {
    const g = gear > 0 ? this.p.gears[gear - 1] : this.p.reverseRatio;
    return g * this.p.finalDrive;
  }

  /** average spin of the driven wheels (rad/s) */
  private drivenOmega(): number {
    const d = this.wheels.filter((w) => w.driven);
    return d.reduce((a, w) => a + w.omega, 0) / d.length;
  }

  /** engine rpm the driven wheels would impose in `gear` */
  wheelRpm(gear = this.gear): number {
    return (Math.abs(this.drivenOmega()) * this.ratio(gear) * 60) / (2 * Math.PI);
  }

  /** manual gearbox (paddles). When false the gearbox is automatic. */
  manual = false;

  /** 0..1 drag reduction from another car's wake, set each step by applySlipstream */
  draft = 0;

  /** wet track (rain): grip depends on the tyre, see wetFactor */
  rain = false;

  /** grip multiplier from the weather for the tyres fitted now */
  get weatherGrip(): number {
    return this.rain ? wetFactor(this.p.mu) : 1;
  }

  /** tyre temperature at spawn/reset (°C). null = warmed (bottom of the working window) */
  startTemp: number | null = null;

  /** manual upshift; from reverse back to first only when (almost) stopped */
  shiftUp(): boolean {
    if (this.gear === -1) {
      if (Math.abs(this.vx) > 1) return false;
      this.gear = 1;
      return true;
    }
    if (this.gear >= this.p.gears.length) return false;
    this.gear++;
    this.shiftTimer = this.p.shiftTime;
    return true;
  }

  /**
   * Manual downshift. Refused if the lower gear would over-rev the engine
   * (money-shift protection). From first to reverse only when stopped.
   */
  shiftDown(): boolean {
    if (this.gear === -1) return false;
    if (this.gear === 1) {
      if (Math.abs(this.vx) > 1) return false;
      this.gear = -1;
      return true;
    }
    if (this.wheelRpm(this.gear - 1) > this.p.redlineRpm + 200) return false;
    this.gear--;
    this.shiftTimer = this.p.shiftTime * 0.7; // downshifts with auto blip are quicker
    return true;
  }

  step(dt: number, input: CarInput): void {
    const p = this.p;
    const m = p.mass;
    const L = p.a + p.b;
    const R = p.wheelRadius;
    const [FL, FR, RL, RR] = this.wheels;

    // ---------- automatic gearbox incl. reverse ----------
    let throttle = input.throttle;
    let brake = input.brake;
    const stopped = Math.abs(this.vx) < 0.5;
    if (!this.manual) {
      // automatic: hold the brake at a standstill → reverse, and the pedals swap
      if (this.gear > 0) {
        if (stopped && brake > 0.1 && throttle < 0.05) this.reverseTimer += dt;
        else this.reverseTimer = 0;
        if (this.reverseTimer > 0.25) { this.gear = -1; this.reverseTimer = 0; }
      } else if (throttle > 0.1 && this.vx > -0.5) {
        this.gear = 1;
      }
      if (this.gear < 0) { const t = throttle; throttle = brake; brake = t; }
    }

    // electronic limiter: fades the throttle over the last 2 m/s
    if (this.vx > p.speedLimit - 2) throttle *= Math.max(0, Math.min(1, (p.speedLimit - this.vx) / 2));

    const ratio = this.ratio();
    const wheelRpm = this.wheelRpm(this.gear);

    if (this.shiftTimer > 0) {
      this.shiftTimer -= dt;
    } else if (this.gear > 0 && !this.manual) {
      // upshift only when the car's road speed is near the shift point too: on
      // wheelspin (a full-throttle launch without TC) the spinning wheels would
      // otherwise trigger the upshift, the next gear lands far below the
      // downshift point and the box hunts 1↔2 with the car stuck at ~20 km/h
      const roadRpm = (Math.abs(this.vx) / R) * ratio * 60 / (2 * Math.PI);
      if (wheelRpm > p.shiftUpRpm && roadRpm > p.shiftUpRpm * 0.85 && this.gear < p.gears.length) {
        this.gear++; this.shiftTimer = p.shiftTime;
      } else if (this.gear > 1 && wheelRpm < p.shiftDownRpm) {
        this.gear--; this.shiftTimer = p.shiftTime;
      }
    }

    const launch = this.gear === 1 || this.gear === -1;
    const clutchRpm = launch ? Math.max(p.idleRpm + throttle * 2500, throttle * p.launchRpm) : p.idleRpm;
    this.rpm = Math.max(wheelRpm, clutchRpm);

    let engineTorque = 0;
    if (this.shiftTimer <= 0) {
      if (this.rpm < p.redlineRpm) engineTorque = interp(p.torqueCurve, this.rpm) * throttle * this.tcCut;
      if (throttle < 0.05 && wheelRpm > p.idleRpm) engineTorque -= p.engineBrake * (wheelRpm / p.redlineRpm);
    }
    const dir = this.gear > 0 ? 1 : -1;
    const axleTorque = engineTorque * ratio * p.drivetrainEff * dir;

    // ---------- drivetrain: centre split (AWD) + axle differentials ----------
    const [FLw, FRw] = this.wheels;
    let tFront = 0, tRear = 0;
    if (p.drive === 'FWD') tFront = axleTorque;
    else if (p.drive === 'RWD') tRear = axleTorque;
    else {
      // AWD: fixed split + viscous centre coupling (torque to the slower axle)
      tFront = axleTorque * p.awdFrontShare;
      tRear = axleTorque - tFront;
      const wF = (FLw.omega + FRw.omega) / 2, wR = (RL.omega + RR.omega) / 2;
      const capC = 100 + 0.5 * Math.abs(axleTorque);
      const tc = Math.max(-capC, Math.min(capC, 300 * (wR - wF)));
      tFront += tc; tRear -= tc;
    }
    const axleDiff = (t: number, wl: Wheel, wr: Wheel): [number, number] => {
      let l = t / 2, r = t / 2;
      if (p.diff !== 'aperto') {
        // torque flows from the faster to the slower wheel
        const locked = p.diff === 'bloccato';
        const k = locked ? 800 : 400; // Nm per rad/s (stable at 1 kHz)
        let bias = k * (wr.omega - wl.omega);
        if (!locked) {
          const cap = p.lsdPreload + p.lsdRamp * Math.abs(t);
          bias = Math.max(-cap, Math.min(cap, bias));
        }
        l += bias; r -= bias;
      }
      return [l, r];
    };
    const driveTorque = [...axleDiff(tFront, FLw, FRw), ...axleDiff(tRear, RL, RR)];

    // ---------- suspension: wheel loads come from springs, dampers, anti-roll bars ----------
    this.suspension(dt);

    // ---------- steering (Ackermann: inner wheel turns more) ----------
    const d = (this.steerAngle = input.steer * p.maxSteer);
    if (Math.abs(d) > 1e-6) {
      const t = Math.tan(d), hw = p.trackWidth / 2;
      const dL = Math.atan((L * t) / (L - hw * t));
      const dR = Math.atan((L * t) / (L + hw * t));
      FL.steer = d + (dL - d) * p.ackermann;
      FR.steer = d + (dR - d) * p.ackermann;
    } else {
      FL.steer = FR.steer = 0;
    }

    // ---------- brakes (torque per wheel) ----------
    const bF = (brake * p.brakeForce * p.brakeBias * R) / 2;
    const bR = (brake * p.brakeForce * (1 - p.brakeBias) * R) / 2;
    const hb = (input.handbrake * p.handbrakeForce * R) / 2;

    // ---------- per-wheel tyre forces + spin dynamics ----------
    const Fz0 = (m * G) / 4;
    const Fz0F = p.axleLoadRef ? (m * G * p.b) / (2 * L) : Fz0;
    const Fz0R = p.axleLoadRef ? (m * G * p.a) / (2 * L) : Fz0;
    // braking skill: more grip while the brake pedal is pressed
    const mu = p.mu * this.surfaceMu * this.weatherGrip * (brake > 0.05 ? p.brakeGrip : 1);
    const aPkF = alphaPeakOf(p.tyreB, p.tyreC);
    const aPkR = alphaPeakOf(p.tyreB * p.rearStiffness, p.tyreC);
    const nDriven = this.wheels.filter((w) => w.driven).length;
    const drivenInertia = p.wheelInertia + (p.engineInertia * ratio * ratio * p.drivetrainEff) / nDriven;
    const clutchIn = this.shiftTimer <= 0;

    let Fx = 0, Fy = 0, Mz = 0;
    let maxDriveSlip = 0;

    for (const w of this.wheels) {
      // contact patch velocity (body frame) → wheel frame
      const vxw = this.vx - this.yawRate * w.y;
      const vyw = this.vy + this.yawRate * w.x;
      const c = Math.cos(w.steer), s = Math.sin(w.steer);
      const vl = vxw * c + vyw * s;
      const vt = -vxw * s + vyw * c;
      const denom = Math.max(Math.abs(vl), p.lowSpeed);

      w.kappa = (w.omega * R - vl) / denom;
      w.alpha = Math.atan2(vt, denom);

      const muW = mu * w.surfMu * tyreTempFactor(w.temp, p.tyreTempLo, p.tyreTempHi) * (w.front ? 1 : p.rearGrip) * Math.max(0.4, 1 - p.loadSensitivity * (w.Fz / (w.front ? Fz0F : Fz0R) - 1));
      w.maxF = muW * w.Fz;
      const tf = combinedSlip(w.kappa, w.alpha, p.kappaPeak, w.front ? aPkF : aPkR, p.tyreC);
      w.fx = tf.fx * w.maxF;
      w.fy = tf.fy * w.maxF;
      w.usage = tf.s >= 1 ? 1 : tf.F;
      w.sliding = tf.s > 1.4;
      w.slip = tf.s;

      // --- tyre temperature: sliding power heats the surface, air cools it (faster at speed) ---
      // ~20% of the sliding work goes into the tyre surface (the rest: road, wear);
      // carcass flexing turns the rolling-resistance power into heat
      const slidePower = Math.abs(w.fx * (w.omega * R - vl)) + Math.abs(w.fy * vt);
      const flex = p.rollingCoef * w.Fz * Math.abs(vl);
      const cool = (10 + 1.5 * Math.abs(vl)) * (w.temp - p.ambientTemp);
      w.temp += ((0.2 * slidePower + flex - cool) / p.tyreHeatCapacity) * dt;

      // body-frame force and yaw moment
      const bx = w.fx * c - w.fy * s;
      const by = w.fx * s + w.fy * c;
      Fx += bx; Fy += by;
      Mz += w.x * by - w.y * bx;

      // --- ABS: release brake pressure when this wheel starts to lock ---
      const lockSlip = w.kappa * Math.sign(vl);
      if (this.assists.abs && Math.abs(vl) > 1 && lockSlip < -p.kappaPeak * 1.2) w.abs = Math.max(0.1, w.abs - dt * 30);
      else w.abs = Math.min(1, w.abs + dt * 10);

      let tBrake = (w.front ? bF : bR) * w.abs;
      if (!w.front) tBrake += hb;

      // --- wheel spin: implicit in the tyre force (stiff at low speed) ---
      const I = w.driven && clutchIn ? drivenInertia : p.wheelInertia;
      const kOmega = ((w.maxF * tf.secant) / p.kappaPeak) * (R / denom); // dFx/dω
      const Ieff = I + dt * R * kOmega;
      const tDrive = driveTorque[this.wheels.indexOf(w)];
      let omega = w.omega + (dt * (tDrive - R * w.fx)) / Ieff;
      const dBrake = (tBrake * dt) / Ieff;
      omega = Math.abs(omega) <= dBrake ? 0 : omega - Math.sign(omega) * dBrake;
      w.omega = omega;
      w.angle += omega * dt;

      if (w.driven) maxDriveSlip = Math.max(maxDriveSlip, w.kappa * dir);
    }

    // --- TC: cut engine torque while a driven wheel spins past its peak ---
    // proportional on the slip error: holds the driven tyres just past their peak
    // instead of a cut/recover saw-tooth
    if (this.assists.tc) this.tcCut = Math.max(0, Math.min(1, this.tcCut + dt * 6 * (1.1 - maxDriveSlip / p.kappaPeak)));
    else this.tcCut = 1;

    // ---------- resistances ----------
    const speed = Math.hypot(this.vx, this.vy);
    // rolling resistance per wheel (its load and its surface: grass drags more)
    let rollF = 0;
    for (const w of this.wheels) rollF += (p.rollingCoef + this.surfaceRoll + w.surfRoll) * w.Fz;
    // slipstream: less drag in another car's wake (see slipstream.ts)
    const cd = p.dragCoef * (1 - this.draft);
    Fx += -cd * this.vx * speed - rollF * Math.tanh(this.vx * 2);
    Fy += -cd * this.vy * speed;

    // ---------- gravity on slopes (ground plane under the four wheels) ----------
    const slopeX = ((FL.ground + FR.ground) - (RL.ground + RR.ground)) / (2 * L); // rise per m forward
    const slopeY = ((FL.ground + RL.ground) - (FR.ground + RR.ground)) / (2 * p.trackWidth); // rise per m left
    Fx -= m * G * slopeX;
    Fy -= m * G * slopeY;

    // ---------- integrate chassis ----------
    const r = this.yawRate;
    this.vx += (Fx / m + r * this.vy) * dt;
    this.vy += (Fy / m - r * this.vx) * dt;
    this.yawRate += (Mz / p.Iz) * dt;
    this.heading += this.yawRate * dt;

    const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
    this.x += (sh * this.vx + ch * this.vy) * dt;
    this.z += (ch * this.vx - sh * this.vy) * dt;

    // inertial accelerations (exclude gravity on slopes: the body doesn't "feel" it as pitch/roll)
    this.axRaw = Fx / m + G * slopeX;
    this.ayRaw = Fy / m + G * slopeY;
    const kf = Math.min(1, dt / p.chassisTau);
    this.ax += (this.axRaw - this.ax) * kf;
    this.ay += (this.ayRaw - this.ay) * kf;

    // ---------- telemetry (axle aggregates) ----------
    const t = this.tel;
    t.alphaF = (FL.alpha + FR.alpha) / 2;
    t.alphaR = (RL.alpha + RR.alpha) / 2;
    t.FzF = FL.Fz + FR.Fz;
    t.FzR = RL.Fz + RR.Fz;
    t.gripF = Math.max(FL.usage, FR.usage);
    t.gripR = Math.max(RL.usage, RR.usage);
    t.slideF = FL.sliding || FR.sliding;
    t.slideR = RL.sliding || RR.sliding;
    t.tc = this.tcCut;
  }
}
