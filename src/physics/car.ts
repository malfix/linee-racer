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
  /** LSD: locking torque always available, the difference |ML - MR| between the two wheels (Nm) */
  lsdPreload: number;
  /** LSD: locking value S = |ML - MR| / (ML + MR), added to the preload: 0.35 = 35% (road units are 25-50%) */
  lsdRamp: number;
  /** driven wheels */
  drive: 'RWD' | 'FWD' | 'AWD';
  /** AWD: share of torque sent to the front axle */
  awdFrontShare: number;
  /** aero downforce coefficient (N per (m/s)²) and its front share */
  downforce: number;
  aeroFront: number;
  /**
   * Downforce of fans that draw the air from under a skirted car (N), and its front share.
   * The fans have an engine of their own: the same at any speed, standing still included, and
   * no other car's wake takes from it. 0 = no fans. It is always there: it does not fade
   * when a wheel or a skirt leaves the ground.
   */
  suction: number;
  suctionFront: number;
  /** electronic speed limiter (m/s); Infinity = none */
  speedLimit: number;
  /** load sensitivity relative to each axle's static load (tyres sized for it) instead of the mean wheel load */
  axleLoadRef: boolean;
  /** engine rpm held while the clutch slips at launch (launch control / skilled driver); 0 = launchClutchRpm */
  launchRpm: number;

  chassisTau: number;
  /** 0..1: share of the grip lost on grass/kerbs that the driver recovers (0 = none) */
  offroadGrip: number;
  /** grip multiplier while braking (late-braking skill); 1 = none */
  brakeGrip: number;
}

/**
 * Most torque a limited-slip differential can move from one wheel to the other (Nm).
 * Its data are the DIFFERENCE between the two wheels, as locking values are published:
 * moving x takes x from one side and gives x to the other, a difference of 2x.
 */
export function lsdTransfer(p: Pick<CarParams, 'lsdPreload' | 'lsdRamp'>, axleTorque: number): number {
  return 0.5 * (p.lsdPreload + p.lsdRamp * Math.abs(axleTorque));
}

/**
 * Torque of the left and right wheel of a driven axle from the torque of the axle and the
 * speeds of the two wheels (rad/s). `kMax`: stiffest coupling the time step can hold (Nm per rad/s).
 */
export function splitAxleTorque(
  p: Pick<CarParams, 'diff' | 'lsdPreload' | 'lsdRamp'>, t: number, omegaL: number, omegaR: number, kMax = Infinity,
): [number, number] {
  if (p.diff === 'aperto') return [t / 2, t / 2];
  // torque flows from the faster to the slower wheel
  const locked = p.diff === 'bloccato';
  let moved = Math.min(locked ? 800 : 400, kMax) * (omegaR - omegaL);
  if (!locked) {
    const cap = lsdTransfer(p, t);
    moved = Math.max(-cap, Math.min(cap, moved));
  }
  return [t / 2 + moved, t / 2 - moved];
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
  suction: 0,
  suctionFront: 0.45,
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

/**
 * Revs at which the clutch, slipping in first, holds the engine for a throttle.
 * Never over 0.9 of the redline: an engine that ends below idle + 2500 (a Ford
 * Model T) would be held where it gives no torque, and would never start. The
 * AI's envelope (src/ai/envelope.ts) plans with the same revs.
 */
export function launchClutchRpm(p: Pick<CarParams, 'idleRpm' | 'redlineRpm'>, throttle: number): number {
  return Math.min(p.idleRpm + throttle * 2500, 0.9 * p.redlineRpm);
}

const G = 9.81;
/** suspension travel from static ride height to the bump stop (m) */
const BUMP_TRAVEL = 0.2;
/** largest load one corner can carry, in car weights incl. downforce and suction (bump stop / damper blow-off) */
const BUMP_STOP_LOAD = 4;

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
  /**
   * What the engine was really asked for in the last step, 0..1 (for the
   * sound): the pedal after the reverse swap, the speed limiter and the
   * traction-control cut. Not the driver's pedal.
   */
  engineLoad = 0;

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
    this.shiftTimer = 0; this.reverseTimer = 0; this.tcCut = 1; this.engineLoad = 0;
    for (const w of this.wheels) {
      w.omega = 0; w.abs = 1; w.temp = this.startTemp ?? this.p.tyreTempLo;
      if (!Number.isFinite(w.angle)) w.angle = 0;
    }
    this.settle();
  }

  /** false when the state has been corrupted (NaN / Infinity): see Sim.step, which puts the car back */
  get finite(): boolean {
    let sum = this.x + this.z + this.heading + this.vx + this.vy + this.yawRate + this.bodyY + this.bodyVy + this.pitch + this.roll;
    for (const w of this.wheels) sum += w.omega + w.temp;
    return Number.isFinite(sum);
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
    const Fs = this.staticLoad(w);
    w.Fz = Fs; w.comp = 0;
    return Fs;
  }

  /**
   * What a wheel carries at rest on flat ground (N): weight and the suction of the fans. The
   * springs are set for both, so with the fans running the car stands level at its ride height.
   */
  private staticLoad(w: Wheel): number {
    const p = this.p, L = p.a + p.b;
    return (p.mass * G * (w.front ? p.b : p.a)) / (2 * L) + (p.suction * (w.front ? p.suctionFront : 1 - p.suctionFront)) / 2;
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
    const m = p.mass;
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
      const Fs = this.staticLoad(w);
      comp.push(c);
      force.push(Fs + k * c + d * cRate);
    }
    // anti-roll bars: resist left/right travel difference
    const arbF = p.arbFront * (comp[0] - comp[1]);
    const arbR = p.arbRear * (comp[2] - comp[3]);
    force[0] += arbF; force[1] -= arbF;
    force[2] += arbR; force[3] -= arbR;

    let heave = -m * G - p.suction, pitchM = m * this.axRaw * p.h, rollM = m * this.ayRaw * p.h;
    let aeroLoad = 0;
    // aero downforce pushes the body down at the axles (∝ speed²) → more load, more grip
    if (p.downforce !== 0) {
      // negative = lift (1960s–70s bodies)
      // in another car's wake the turbulent air costs downforce (dirty air)
      const D = p.downforce * this.vx * this.vx * (1 - DIRTY_AIR * this.draft);
      heave -= D;
      aeroLoad = Math.max(0, D);
      pitchM -= D * p.aeroFront * p.a - D * (1 - p.aeroFront) * p.b;
    }
    // bump stop, part 1: no corner pushes with more than BUMP_STOP_LOAD times what the
    // car weighs on the road (weight + downforce + suction). Far above anything the road or a
    // kerb produces, far below what a linear spring and damper give on a step in the
    // ground (hundreds of times the weight)
    const fzCap = BUMP_STOP_LOAD * (m * G + aeroLoad + p.suction);
    ws.forEach((w, i) => {
      w.comp = comp[i];
      w.Fz = Math.min(fzCap, Math.max(0, force[i]));
      heave += w.Fz;
      const Fs = this.staticLoad(w); // weight and suction balance: only what differs from them turns the body
      pitchM += (w.Fz - Fs) * w.x;
      rollM += (w.Fz - Fs) * w.y;
    });

    this.bodyVy += (heave / m) * dt;
    this.pitchRate += (pitchM / p.Iy) * dt;
    this.rollRate += (rollM / p.Ix) * dt;
    this.bodyY += this.bodyVy * dt;
    this.pitch += this.pitchRate * dt;
    this.roll += this.rollRate * dt;

    // bump stop, part 2: bottomed out. The body cannot sit more than the suspension
    // travel below the ground under a wheel: it is carried there (a spring working
    // across metres of penetration is what used to throw the car into the sky) and
    // loses its downward speed (bottoming is not elastic)
    let lift = 0;
    for (const w of ws) lift = Math.max(lift, w.ground - (this.bodyY + this.pitch * w.x + this.roll * w.y) - BUMP_TRAVEL);
    if (lift > 0) {
      this.bodyY += lift;
      if (this.bodyVy < 0) this.bodyVy = 0;
    }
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
    // at rest: not just slow along the car (a sideways slide has vx near zero too)
    const stopped = Math.hypot(this.vx, this.vy) < 0.5 && Math.abs(this.drivenOmega()) * R < 1;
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

    this.engineLoad = throttle * this.tcCut;

    const ratio = this.ratio();
    const dir = this.gear > 0 ? 1 : -1;
    // wheels turning against the selected gear (rolling back in a forward gear, or
    // forwards in reverse): the clutch slips, the engine is not driven by the wheels.
    // Without this the engine "brake" pushed the car along and it gained speed.
    const engaged = this.drivenOmega() * dir >= 0;
    const wheelRpm = engaged ? this.wheelRpm(this.gear) : 0;

    if (this.shiftTimer > 0) {
      this.shiftTimer -= dt;
    } else if (this.gear > 0 && !this.manual) {
      // upshift only when the car's road speed is near the shift point too: on
      // wheelspin (a full-throttle launch without TC) the spinning wheels would
      // otherwise trigger the upshift, the next gear lands far below the
      // downshift point and the box hunts 1↔2 with the car stuck at ~20 km/h
      const roadRpm = (Math.max(0, this.vx * dir) / R) * ratio * 60 / (2 * Math.PI);
      if (wheelRpm > p.shiftUpRpm && roadRpm > p.shiftUpRpm * 0.85 && this.gear < p.gears.length) {
        this.gear++; this.shiftTimer = p.shiftTime;
      } else if (this.gear > 1 && Math.max(wheelRpm, roadRpm) < p.shiftDownRpm) {
        // the road speed counts too: driven wheels locked by the brakes or the
        // handbrake are not a reason to go down to first at 200 km/h
        this.gear--; this.shiftTimer = p.shiftTime;
      }
    }

    const launch = this.gear === 1 || this.gear === -1;
    const clutchRpm = launch ? Math.max(launchClutchRpm(p, throttle), throttle * p.launchRpm) : p.idleRpm;
    this.rpm = Math.max(wheelRpm, clutchRpm);

    let engineTorque = 0;
    if (this.shiftTimer <= 0) {
      if (this.rpm < p.redlineRpm) engineTorque = interp(p.torqueCurve, this.rpm) * throttle * this.tcCut;
      if (throttle < 0.05 && wheelRpm > p.idleRpm) engineTorque -= p.engineBrake * Math.min(1.1, wheelRpm / p.redlineRpm);
    }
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
    const nDriven = p.drive === 'AWD' ? 4 : 2;
    const clutchIn = this.shiftTimer <= 0;
    const drivenInertia = p.wheelInertia + (p.engineInertia * ratio * ratio * p.drivetrainEff) / nDriven;
    // the coupling is explicit: it is stable only while k dt / I stays under 1 for the
    // wheels it joins. Light wheels (Mini: 0.52 kg m2) with the old fixed 800 Nm s/rad
    // diverged to NaN in two seconds; half the limit removes the speed difference in one step
    const kMax = (0.5 * (clutchIn ? drivenInertia : p.wheelInertia)) / dt;
    // only a driven axle has a differential to limit or lock
    const axleDiff = (t: number, wl: Wheel, wr: Wheel): [number, number] =>
      wl.driven ? splitAxleTorque(p, t, wl.omega, wr.omega, kMax) : [t / 2, t / 2];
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
    const mu = p.mu * this.surfaceMu * this.weatherGrip;
    // braking skill (brakeGrip > 1): more grip for the braking part of the tyre force
    // only, fading in with the pedal. Not for cornering, and no step at a threshold
    const brakeSkill = (p.brakeGrip - 1) * Math.min(1, brake / 0.3);
    const aPkF = alphaPeakOf(p.tyreB, p.tyreC);
    const aPkR = alphaPeakOf(p.tyreB * p.rearStiffness, p.tyreC);

    let Fx = 0, Fy = 0, Mz = 0;
    let maxDriveSlip = 0;
    // for the static hold below: grip and brake force of the wheels the brakes keep locked
    let heldWheels = 0, holdGrip = 0, holdBrake = 0;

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

      const tf = combinedSlip(w.kappa, w.alpha, p.kappaPeak, w.front ? aPkF : aPkR, p.tyreC);
      // share of the slip that is braking (0 = pure cornering or drive, 1 = straight-line braking)
      const brakeShare = brakeSkill !== 0 && w.kappa * vl < 0 && tf.s > 1e-9 ? (w.kappa / p.kappaPeak / tf.s) ** 2 : 0;
      const muW = mu * (1 + brakeSkill * brakeShare) * w.surfMu * tyreTempFactor(w.temp, p.tyreTempLo, p.tyreTempHi) * (w.front ? 1 : p.rearGrip) * Math.max(0.4, 1 - p.loadSensitivity * (w.Fz / (w.front ? Fz0F : Fz0R) - 1));
      w.maxF = muW * w.Fz;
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
      if (omega === 0 && tBrake > 0) { heldWheels++; holdGrip += w.maxF; holdBrake += tBrake / R; }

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

    // ---------- static friction: locked wheels hold a stopped car ----------
    // the tyre model divides slip by max(|v|, lowSpeed), so near rest a locked wheel
    // only gives a force proportional to speed and a braked car crept down a slope.
    // When the car has stopped on locked wheels and what pushes it (gravity on the
    // slope) is within their grip and within the brakes' hold, it stays put: the
    // tyres supply exactly the force needed.
    if (heldWheels > 0 && throttle < 0.05 && speed < 0.2 && Math.abs(this.yawRate) < 0.2) {
      const push = Math.hypot(m * G * slopeX, m * G * slopeY);
      if (push < Math.min(holdGrip, holdBrake)) {
        this.vx = this.vy = this.yawRate = 0;
        Fx = Fy = Mz = 0;
      }
    }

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
