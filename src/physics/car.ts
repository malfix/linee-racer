import { DIRTY_AIR } from '../slipstream';
import { alphaPeakOf, combinedSlip, tyreTempFactor } from './tyre';

/**
 * Car physics — four independent wheels (tappa 3).
 *
 * Chassis: planar rigid body (x, z, heading) with 3 DOF.
 * Each wheel: own spin (omega), load, slip ratio + slip angle, combined Pacejka.
 * Driveline: engine torque curve → gearbox → differential (open / LSD / locked)
 * → rear wheels. Engine inertia is reflected onto the driven wheels.
 * Suspension: spring, damper, anti-roll bar and stops at each corner, with the tyre
 * as a spring of its own under them. A wheel has a travel, with an end up and an end
 * down, and carries nothing while it is off the road. Load-sensitive grip per wheel.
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

  /** spring rate at the wheel (N/m), without the tyre */
  springFront: number;
  springRear: number;
  /** damper rate at the wheel (N s/m), mean of the two ways: see BUMP_DAMPING */
  damperFront: number;
  damperRear: number;
  /** anti-roll bar rate (N/m of left-right travel difference) */
  arbFront: number;
  arbRear: number;
  /** vertical stiffness of a tyre (N/m) */
  tyreRateFront: number;
  tyreRateRear: number;
  /** wheel travel from the place at rest: up to where the bump stop is crushed, and down to where the wheel hangs (m) */
  bumpTravel: number;
  droop: number;
  /** share of the travel upwards after which the bump stop is touched, and the load it is made for (N): crushed it pushes with three times as much */
  stopAt: number;
  stopLoadFront: number;
  stopLoadRear: number;
  /** height of the floor over the road at rest (m): lower than that it strikes it */
  clearance: number;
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
   * no other car's wake takes from it. 0 = no fans. It is lost as the skirts leave the road (SKIRT).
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
  /** the tyres fitted are for the rain (rainTyre) */
  rainTyre?: boolean;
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
 * Torque a differential takes from the right wheel and gives to the left one (Nm), from the torque
 * that goes through it (`t`) and the speeds of the two wheels (rad/s): it flows from the faster to
 * the slower. `kMax`: stiffest coupling the time step can hold (Nm per rad/s).
 */
export function diffTransfer(p: Pick<CarParams, 'diff' | 'lsdPreload' | 'lsdRamp'>, t: number, omegaL: number, omegaR: number, kMax = Infinity): number {
  if (p.diff === 'aperto') return 0;
  const locked = p.diff === 'bloccato';
  const moved = Math.min(locked ? 800 : 400, kMax) * (omegaR - omegaL);
  if (locked) return moved;
  const cap = lsdTransfer(p, t);
  return Math.max(-cap, Math.min(cap, moved));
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
  tyreRateFront: 200_000,
  tyreRateRear: 200_000,
  bumpTravel: 0.08,
  droop: 0.09,
  stopAt: 0.6,
  stopLoadFront: 3200,
  stopLoadRear: 3000,
  clearance: 0.14,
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
  /** a tyre for the rain (rainTyre) */
  rain?: boolean;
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

/**
 * The aid to the slides of the arcade style (its numbers are in src/arcade.ts). The simulation has none.
 *
 * Above `minSpeed` the handbrake does not brake: pulled with the steering turned it starts a slide. So do the
 * brake with the steering well over, and the steering held right over on the throttle: a narrower one, which the
 * handbrake widens. From there the hand on the steering says how far out the tail is (`maxAngle`, or `easyAngle`,
 * at the end of its travel), on either side,
 * and the car is turned to that angle whatever its tyres would do; on the throttle the speed the sliding tyres
 * take is given back. The slide ends when the hand is back in the middle and the car is straight.
 * With no slide asked for, the tail is not let out further than `gripAngle`, and the whole travel of the steering
 * is spread over what the front tyres can use at that speed (Car.assistSteer).
 */
export interface DriftAid {
  /** under this speed (m/s) the handbrake is a handbrake; a slide in progress is let go a little under it */
  minSpeed: number;
  /** steering (0..1 of the hand's travel) that starts a slide with the handbrake; under it, with the car straight, the slide is over */
  startSteer: number;
  /** angle between where the car points and where it goes, with the hand at the end of its travel (rad) */
  maxAngle: number;
  /** the same in a slide started without the handbrake (rad) */
  easyAngle: number;
  /** steering (0..1) that starts a slide with the brake */
  brakeSteer: number;
  /** steering (0..1) that starts one on the throttle alone, held for `heldFor` seconds on one side, over `heldSpeed` (m/s) */
  heldSteer: number;
  heldFor: number;
  heldSpeed: number;
  /** how hard the car is turned towards that angle (rad/s² per rad) and how much its turning is damped (1/s) */
  hold: number;
  damp: number;
  /** the most it is turned (rad/s²) */
  maxYaw: number;
  /** share of the turning moment of the tyres taken away while sliding (0..1): at 1 every car slides alike */
  own: number;
  /** share of the speed the sliding tyres take that is given back on the throttle (0..1) */
  keep: number;
  /** nearer to straight than this (rad), with the hand in the middle, the slide is over */
  endAngle: number;
  /** lock left over the one of the tightest bend, as a share of the slip the front tyres can use: more, and the travel ends sooner in a full bend */
  steerMargin: number;
  /** out of a slide the car is held straight: past this angle (rad) it is turned back, as hard as `hold` and `damp` say */
  gripAngle: number;
  /** seconds the aid takes to come in and to go */
  blend: number;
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
  /** ground height under the wheel (m) */
  ground: number;
  /** surface under the wheel: grip multiplier, extra rolling resistance, kerb */
  surfMu: number;
  surfRoll: number;
  kerb: number;
  /** tyre surface temperature (°C) */
  temp: number;
  /** 0 = new, 1 = finished: see Car.wearRate */
  wear: number;
  /** travel of the wheel from its place at rest (m, + = up into the body) */
  comp: number;
  /** how far its tyre is off the road (m): over 0 only when it carries nothing */
  gap: number;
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
/**
 * Largest load one corner can carry, in car weights incl. downforce and suction: six times what it
 * carries at rest. ESTIMATE: wheels and arms are made for three to five times; past half of the largest they
 * give way, and what gives way does not throw the car back up (GIVES_BACK).
 */
const LOAD_CAP = 1.5;
/**
 * A damper resists less as the wheel goes up than as it goes down, and past a certain speed its
 * valves open and it grows more slowly. ESTIMATES: one to two, as road and racing dampers are commonly
 * set, and half the slope past 0.13 m/s.
 */
const BUMP_DAMPING = 2 / 3, REBOUND_DAMPING = 4 / 3, KNEE = 0.13, PAST_KNEE = 0.5;
/** damping of a tyre's carcass, in seconds of its stiffness (ESTIMATE: some hundred N s/m, under a tenth of critical) */
const TYRE_DAMPING = 1 / 400;
/** rubber at the end of the travel downwards: the spring's push fades over this much instead of dropping (m) */
const TOP_OUT = 0.015;
/** what a crushed bump stop, or a struck floor, gives back of its push as it is let go */
const GIVES_BACK = 0.33;
/**
 * The floor on the road, ESTIMATES: natural frequency of the car on it (rad/s) and damping ratio, half the
 * width it strikes over (share of half the track), friction of metal and wood on asphalt.
 */
const FLOOR_RATE = 100, FLOOR_DAMPING = 0.4, FLOOR_HALF = 0.6, FLOOR_FRICTION = 0.35;
/** the furthest a body leans from the ground under it, either way (rise per metre, 31 degrees) */
const TIPPED = 0.6;
/** the floor never goes deeper than this (m): the ground has jumped by more than a car can climb */
const FLOOR_DEEPEST = 0.08;
/**
 * The skirts of a fan car follow the road while the body is up to the first of these over its height at
 * rest; at the second the air has its way under the car and nothing is left to suck on (m). ESTIMATES.
 */
const SKIRT = [0.04, 0.08];

/** what the step needs to know of the suspension of an axle */
export interface AxleSprings {
  /** what a wheel carries at rest on flat ground (N): weight, and the suction of the fans, for which the springs are set too */
  rest: number;
  /** travel at which the wheel hangs (m, under 0), where the rubber of that end begins, and how stiff it is (N/m) */
  end: number;
  rubber: number;
  rubberRate: number;
  /** squeeze of the tyre at rest (m) */
  squeeze: number;
}

export function axleSprings(p: CarParams, front: boolean): AxleSprings {
  const L = p.a + p.b, k = front ? p.springFront : p.springRear;
  const rest = (p.mass * G * (front ? p.b : p.a)) / (2 * L) + (p.suction * (front ? p.suctionFront : 1 - p.suctionFront)) / 2;
  // stiff springs have nothing left to push with well before the end of the travel
  const e = Math.min(p.droop, rest / k), z = Math.min(TOP_OUT, e / 2);
  return { rest, end: -e, rubber: z - e, rubberRate: (rest + k * (z - e)) / z, squeeze: rest / (front ? p.tyreRateFront : p.tyreRateRear) };
}

/** roll stiffness of an axle on the road (N per m of difference between the two sides): springs and bar, and the tyres under them */
export function axleRoll(p: CarParams, front: boolean): number {
  const s = front ? p.springFront / 2 + p.arbFront : p.springRear / 2 + p.arbRear, t = (front ? p.tyreRateFront : p.tyreRateRear) / 2;
  return (s * t) / (s + t);
}

/** what is left of a load over half of the largest, `cap`, with the wheel pressed at the speed `v`: under 0 it is let go (N) */
function yielding(load: number, cap: number, v: number): number {
  const over = Math.min(cap, load) - cap / 2;
  return cap / 2 + over * (v >= 0 ? 1 : Math.max(GIVES_BACK, 1 + v / 0.1));
}

/**
 * How much higher the ground is under the first wheel of each pair than under the second (m), mean of the two
 * pairs. A pair with a wheel some centimetres off the road counts for less and less.
 */
function slopeUnder(a: Wheel, b: Wheel, c: Wheel, d: Wheel): number {
  const one = 1 / (1 + 20 * (a.gap + b.gap)) ** 2, two = 1 / (1 + 20 * (c.gap + d.gap)) ** 2;
  return (one * (a.ground - b.ground) + two * (c.ground - d.ground)) / Math.max(1, one + two);
}

/**
 * Speed (1/s) at which a body leans, or its nose goes, when it is already at `lean` from the ground: nothing takes it past
 * TIPPED, and from there it comes back. The car has no sides and no roof to lie on.
 */
function tipping(rate: number, lean: number): number {
  const past = Math.abs(lean) - TIPPED;
  if (past <= 0) return rate;
  return lean > 0 ? Math.min(rate, -4 * past) : Math.max(rate, 4 * past);
}

/** push of the floor pressed `depth` into the road and going deeper at `v` (N) */
function floorPush(k: number, c: number, depth: number, v: number, cap: number): number {
  return v >= 0 ? Math.min(cap, k * depth + c * Math.min(10, v)) : Math.min(cap, k * depth) * Math.max(GIVES_BACK, 1 + v / 0.1);
}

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
    ground: 0, comp: 0, gap: 0, surfMu: 1, surfRoll: 0, kerb: 0, temp: 70, wear: 0,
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

/** what a tyre for the rain has in the wet of its grip in the dry: the water keeps it cool and its blocks in shape */
const RAIN_TYRE_WET = 1.02;

/**
 * The tyre for the rain of a car on `own` tyres (races with changeable
 * weather, src/raceWeather.ts): deep grooves, so it hardly minds the water, and
 * soft blocks that move on a dry road, where it gives up 15% of the grip of a
 * road tyre and 29% of that of a slick: nine seconds a lap at Monza, so
 * that when the road dries a stop is worth thinking about. It works colder.
 */
export function rainTyre(own: TyrePreset): TyrePreset {
  const share = 0.85 - 0.14 * Math.max(0, Math.min(1, (own.mu - 1) / 0.8));
  return { ...own, name: 'pioggia', mu: own.mu * share, tempLo: own.tempLo - 20, tempHi: own.tempHi - 15, rain: true };
}

/** share of the dry grip a tyre has with this much water on the road (0..1) */
export function gripInWet(tyre: { mu: number; rain?: boolean }, wet: number): number {
  if (wet <= 0) return 1;
  const soaked = tyre.rain ? RAIN_TYRE_WET : wetFactor(tyre.mu);
  return wet >= 1 ? soaked : 1 - (1 - soaked) * wet;
}

/**
 * Grip left on a worn tyre: it goes little by little for most of its life (6%
 * at 80%), then quickly: 17% gone at 100%, and down to 64% if it is kept on.
 */
export function wearFactor(wear: number): number {
  if (wear <= 0) return 1;
  if (wear <= 0.8) return 1 - 0.075 * wear;
  return Math.max(0.64, 0.94 - 0.55 * (wear - 0.8));
}

/**
 * Sliding work per metre and per newton of static load of a tyre driven hard:
 * the mean over the autopilot's laps (tests/raceService.test.ts keeps it there).
 */
const WEAR_WORK = 0.03;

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
  /** torque that went through the gearbox to the wheels in the last step: what the engine gave less what spun it up (Nm) */
  private geared = 0;
  /** of the four wheels, within a step: acceleration (rad/s²), inertia with the grip of the tyre in it, brake torque */
  private readonly spin = new Float64Array(4);
  private readonly inertia = new Float64Array(4);
  private readonly braked = new Float64Array(4);
  /** the parameters `springs` were worked out for */
  private planned: CarParams | null = null;
  private readonly springs: AxleSprings[] = [];
  /** how much nearer the body than at rest the road is under each wheel (m) */
  private readonly near = new Float64Array(4);
  /** load the floor takes where it strikes the road (N) */
  floorLoad = 0;
  /** the largest of it under the front and the rear axle since whoever draws the sparks last put it back to 0 (N) */
  readonly floorHits = [0, 0];
  /** share of weight, downforce and suction that the road holds up: 0 in the air, 1 on it */
  private footing = 1;
  /** the part of what the road pushes up that holds up the weight, not the push of the air: on a slope it pushes the car down it (N) */
  private held = 0;
  /**
   * What the engine was really asked for in the last step, 0..1 (for the
   * sound): the pedal after the reverse swap, the speed limiter and the
   * traction-control cut. Not the driver's pedal.
   */
  engineLoad = 0;

  /** filtered body accelerations (for display) */
  ax = 0;
  ay = 0;
  /** last-step accelerations that turn the body (pitch/roll) */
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
    this.p = { ...this.p, mu: t.mu, tyreB: t.B, tyreC: t.C, kappaPeak: t.kappaPeak, tyreTempLo: t.tempLo, tyreTempHi: t.tempHi, rainTyre: t.rain === true };
  }

  /** the tyres fitted, as a preset: what setTyres needs to fit them again */
  get tyres(): TyrePreset {
    const { mu, tyreB: B, tyreC: C, kappaPeak, tyreTempLo: tempLo, tyreTempHi: tempHi, rainTyre: rain } = this.p;
    return { name: rain ? 'pioggia' : 'asciutto', mu, B, C, kappaPeak, tempLo, tempHi, rain };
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
    let lock = p.maxSteer;
    if (this.drift) {
      // arcade: the end of the travel is the tightest bend the grip allows at this speed, not a fifth of it
      const most = p.mu * this.weatherGrip * (G / (this.vx * this.vx) + Math.max(0, p.downforce) / p.mass);
      lock = Math.min(lock, this.drift.steerMargin * lim + (p.a + p.b) * most);
    }
    const limited = Math.max(kin - lim, Math.min(kin + lim, raw * lock)) / p.maxSteer;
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
    this.drifting = false; this.driftBlend = this.steerHeld = 0;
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

  /** place the body at rest on the ground under the wheels (spawn/reset) */
  settle(): void {
    const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
    for (const w of this.wheels) w.ground = this.terrain(this.x + sh * w.x + ch * w.y, this.z + ch * w.x - sh * w.y).y;
    const [FL, FR, RL, RR] = this.wheels;
    const L = this.p.a + this.p.b;
    this.pitch = ((FL.ground + FR.ground) - (RL.ground + RR.ground)) / (2 * L);
    this.roll = ((FL.ground + RL.ground) - (FR.ground + RR.ground)) / (2 * this.p.trackWidth);
    // reference plane through the wheels at the CoG
    this.bodyY = (this.p.b * (FL.ground + FR.ground) + this.p.a * (RL.ground + RR.ground)) / (2 * L);
    this.bodyVy = this.pitchRate = this.rollRate = 0;
    this.axRaw = this.ayRaw = 0;
    this.floorLoad = this.geared = this.floorHits[0] = this.floorHits[1] = 0;
    this.plan();
    this.wheels.forEach((w, i) => {
      w.Fz = this.springs[i >> 1].rest;
      w.comp = w.gap = this.near[i] = 0;
    });
  }

  /** the constants of the suspension: worked out once per set of parameters */
  private plan(): void {
    this.planned = this.p;
    this.springs[0] = axleSprings(this.p, true);
    this.springs[1] = axleSprings(this.p, false);
  }

  /**
   * Sprung body with heave, pitch and roll on four corners. At each: spring, damper, anti-roll
   * bar and the rubbers at the two ends of the travel between the body and the wheel, and the tyre
   * between the wheel and the road. The wheel itself has no mass: at every step it stands where what
   * pushes it down and what holds it up are even, and that place (Wheel.comp) is all it remembers.
   * So a wheel off the road carries nothing, comes down as fast as its damper lets it, hangs at the
   * end of its travel, and gives the bar nothing to push against but the pull of its own spring.
   * Solved ahead (implicit), wheel by wheel, twice: stiff tyres and stops do not shake at 1000 Hz.
   * Inertial forces (from tyres/drag of the previous step) act at CoG height
   * → dive under braking, squat on throttle, roll in corners — with real dynamics.
   */
  private suspension(dt: number): void {
    const p = this.p, m = p.mass, ws = this.wheels, near = this.near;
    if (this.planned !== p) this.plan();

    // tyre envelope: the tyre "wraps" small steps over ~12 cm of road, so a
    // kerb edge is a quick ramp for the suspension, not an instant jump
    const follow = Math.min(1, dt / Math.max(0.002, 0.12 / Math.max(1, Math.abs(this.vx))));
    const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
    for (let i = 0; i < 4; i++) {
      const w = ws[i];
      const t = this.terrain(this.x + sh * w.x + ch * w.y, this.z + ch * w.x - sh * w.y);
      w.ground += (t.y - w.ground) * follow;
      w.surfMu = t.mu < 1 ? 1 - (1 - t.mu) * (1 - p.offroadGrip) : t.mu;
      w.surfRoll = t.roll;
      w.kerb = t.kerb;
    }

    // aero downforce pushes the body down at the axles (∝ speed²) → more load, more grip; negative = lift (1960s–70s bodies)
    // in another car's wake the turbulent air costs downforce (dirty air)
    const D = p.downforce * this.vx * this.vx * (1 - DIRTY_AIR * this.draft);
    // the suction holds while the skirts reach the road
    let suction = p.suction;
    if (suction !== 0) {
      const up = this.bodyY - (p.b * (ws[0].ground + ws[1].ground) + p.a * (ws[2].ground + ws[3].ground)) / (2 * (p.a + p.b));
      suction *= Math.max(0, Math.min(1, (SKIRT[1] - up) / (SKIRT[1] - SKIRT[0])));
    }
    let pitchM = m * this.axRaw * p.h - D * p.aeroFront * p.a + D * (1 - p.aeroFront) * p.b - suction * (p.suctionFront * p.a - (1 - p.suctionFront) * p.b);
    let rollM = m * this.ayRaw * p.h;
    // far above anything the road or a kerb produces
    const cap = LOAD_CAP * (m * G + Math.max(0, D) + p.suction);

    let onRoad = 0, strike = 0, deepest = 0;
    for (let axle = 0; axle < 2; axle++) {
      const front = axle === 0, i0 = 2 * axle, { rest, end, rubber, rubberRate, squeeze } = this.springs[axle];
      const k = front ? p.springFront : p.springRear, bar = front ? p.arbFront : p.arbRear, d = (front ? p.damperFront : p.damperRear) / dt;
      const kt = front ? p.tyreRateFront : p.tyreRateRear, ct = (kt * TYRE_DAMPING) / dt;
      const stop = p.stopAt * p.bumpTravel, thick = p.bumpTravel - stop, stopLoad = front ? p.stopLoadFront : p.stopLoadRear, knee = KNEE * dt;
      const L = ws[i0], R = ws[i0 + 1];
      const wasL = near[i0], wasR = near[i0 + 1];
      const nearL = (near[i0] = L.ground - (this.bodyY + this.pitch * L.x + this.roll * L.y));
      const nearR = (near[i0 + 1] = R.ground - (this.bodyY + this.pitch * R.x + this.roll * R.y));
      let xL = L.comp, xR = R.comp, loadL = 0, loadR = 0;
      for (let n = 0; n < 4; n++) {
        const left = (n & 1) === 0, was = left ? L.comp : R.comp, x = left ? xL : xR, other = left ? xR : xL, c = left ? nearL : nearR;
        // the squeeze of the tyre a step ago (a car or a road put somewhere else at once has none to speak of)
        const cWas = left ? wasL : wasR, pre = Math.abs(c - cWas) > 0.05 ? c - was : cWas - was;
        // what pushes the wheel down at the travel `x`, and how much more a little further up (`rate`)
        let push = rest + k * x, rate = k;
        if (x < rubber) { push = rubberRate * (x - end); rate = rubberRate; }
        else if (x > stop) {
          const u = Math.min(2, (x - stop) / thick), back = x >= was ? 1 : Math.max(GIVES_BACK, 1 + (x - was) / (0.1 * dt));
          push += stopLoad * (0.5 * u + 2.5 * u * u * u) * back;
          rate += (stopLoad * (0.5 + 7.5 * u * u) * back) / thick;
        }
        const dx = x - was, side = d * (dx > 0 ? BUMP_DAMPING : REBOUND_DAMPING), fast = Math.abs(dx) > knee;
        const slope = fast ? side * PAST_KNEE : side;
        push += slope * dx + (fast ? Math.sign(dx) * side * knee * (1 - PAST_KNEE) : 0) + bar * (x - other);
        rate += slope + bar;
        // held up by the tyre, or free
        let y = x + (rest + kt * (c - x) + ct * (c - x - pre) - push) / (rate + kt + ct);
        let load = rest + kt * (c - y) + ct * (c - y - pre);
        if (load <= 0 || c - y <= -squeeze) { y = x - push / rate; load = 0; }
        if (left) { xL = y; loadL = load; } else { xR = y; loadR = load; }
      }
      if (loadL > cap / 2) loadL = yielding(loadL, cap, (nearL - wasL) / dt);
      if (loadR > cap / 2) loadR = yielding(loadR, cap, (nearR - wasR) / dt);
      L.comp = xL; R.comp = xR;
      L.Fz = loadL; R.Fz = loadR;
      L.gap = loadL > 0 ? 0 : Math.max(0, xL - nearL - squeeze);
      R.gap = loadR > 0 ? 0 : Math.max(0, xR - nearR - squeeze);

      // the floor comes down on the road: a hard and damped push that gives little back
      const share = (1 + FLOOR_HALF) / 2, deepL = share * nearL + (1 - share) * nearR - p.clearance, deepR = share * nearR + (1 - share) * nearL - p.clearance;
      if (deepL > 0 || deepR > 0) {
        const kf = (m * FLOOR_RATE * FLOOR_RATE) / 4, cf = (m * FLOOR_DAMPING * FLOOR_RATE) / 2, vL = (nearL - wasL) / dt, vR = (nearR - wasR) / dt;
        const hitL = deepL > 0 ? floorPush(kf, cf, deepL, share * vL + (1 - share) * vR, cap) : 0;
        const hitR = deepR > 0 ? floorPush(kf, cf, deepR, share * vR + (1 - share) * vL, cap) : 0;
        strike += hitL + hitR;
        this.floorHits[axle] = Math.max(this.floorHits[axle], hitL + hitR);
        pitchM += (hitL + hitR) * L.x;
        rollM += (hitL - hitR) * FLOOR_HALF * L.y;
        deepest = Math.max(deepest, deepL, deepR);
      }
      onRoad += loadL + loadR;
      pitchM += (loadL + loadR) * L.x;
      rollM += (loadL - loadR) * L.y;
    }
    this.floorLoad = strike;
    onRoad += strike;
    const weight = m * G, all = Math.max(0.2 * weight, weight + D + suction);
    this.footing = Math.min(1, onRoad / all);
    this.held = (onRoad * weight) / all;

    this.bodyVy += ((onRoad - weight - suction - D) / m) * dt;
    this.pitchRate += (pitchM / p.Iy) * dt;
    this.rollRate += (rollM / p.Ix) * dt;
    this.pitchRate = tipping(this.pitchRate, this.bodyPitch);
    this.rollRate = tipping(this.rollRate, this.bodyRoll);
    this.bodyY += this.bodyVy * dt;
    this.pitch += this.pitchRate * dt;
    this.roll += this.rollRate * dt;

    // the ground jumped by more than the floor can take (a metre-high step): the body is carried
    // there and loses its downward speed. A spring across metres would throw it into the sky
    if (deepest > FLOOR_DEEPEST) {
      this.bodyY += deepest - FLOOR_DEEPEST;
      if (this.bodyVy < 0) this.bodyVy = 0;
    }
  }

  /** the drift aid, a step on: whether a slide starts, goes on or is over */
  private slide(dt: number, aid: DriftAid, throttle: number, brake: number, handbrake: number): void {
    const hand = Math.abs(this.steerWish), side = Math.sign(this.steerWish);
    const turned = hand > aid.startSteer, pulled = handbrake > 0.5;
    // how long the steering has been held right over, on one side, on the throttle
    if (hand > aid.heldSteer && side === this.heldSide && throttle > 0.5 && brake < 0.1 && this.vx > aid.heldSpeed) this.steerHeld += dt;
    else this.steerHeld = 0;
    this.heldSide = side;
    if (pulled && turned && this.vx > aid.minSpeed) {
      this.drifting = true;
      this.driftAngle = aid.maxAngle;
    } else if (!this.drifting) {
      this.drifting = (brake > 0.3 && hand > aid.brakeSteer && this.vx > aid.minSpeed) || this.steerHeld >= aid.heldFor;
      if (this.drifting) this.driftAngle = aid.easyAngle;
    } else if (this.vx < 0.7 * aid.minSpeed || (!turned && !pulled && Math.abs(Math.atan2(this.vy, this.vx)) < aid.endAngle)) this.drifting = false;
    const step = dt / aid.blend;
    this.driftBlend += Math.max(-step, Math.min(step, (this.drifting ? 1 : 0) - this.driftBlend));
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
    const [FL, FR, RL, RR] = this.wheels, drive = this.p.drive;
    const front = (FL.omega + FR.omega) / 2, rear = (RL.omega + RR.omega) / 2;
    return drive === 'FWD' ? front : drive === 'RWD' ? rear : (front + rear) / 2;
  }

  /** engine rpm the driven wheels would impose in `gear` */
  wheelRpm(gear = this.gear): number {
    return (Math.abs(this.drivenOmega()) * this.ratio(gear) * 60) / (2 * Math.PI);
  }

  /** manual gearbox (paddles). When false the gearbox is automatic. */
  manual = false;

  /** 0..1 drag reduction from another car's wake, set each step by applySlipstream */
  draft = 0;

  /** water on the road, 0 (dry) to 1 (soaked): grip depends on the tyre, see gripInWet */
  wet = 0;
  /** a wet track, or a dry one */
  get rain(): boolean { return this.wet > 0; }
  set rain(on: boolean) { this.wet = on ? 1 : 0; }

  /** grip multiplier of the driving style (src/arcade.ts): 1 is the simulation, where it changes nothing */
  grip = 1;
  /** the aid to the slides of the arcade style; null = none, the simulation */
  drift: DriftAid | null = null;
  /** the driver's hand on the steering before anything limits it, -1..1, + = left: what the drift aid follows */
  steerWish = 0;
  /** a slide held by the drift aid is in progress */
  drifting = false;
  /** how much of the aid is in, 0..1 */
  private driftBlend = 0;
  /** how wide the slide in progress can get (rad): by the way it was started */
  private driftAngle = 0;
  /** seconds the steering has been held right over on the throttle, and on which side (-1, 1) */
  private steerHeld = 0;
  private heldSide = 0;

  /** grip multiplier for the tyres fitted now: the weather, and the driving style */
  get weatherGrip(): number {
    return this.grip * gripInWet({ mu: this.p.mu, rain: this.p.rainTyre }, this.wet);
  }

  /*
   * What a race with tyre wear, fuel and damage does to the car (src/raceService.ts).
   * Neutral everywhere else: practice, records and the reference laps never see it.
   */
  /** wear per metre rolled at the nominal pace, 0 = the tyres do not wear; at a wear of 1 a tyre is finished */
  wearRate = 0;
  /** share of the engine's push still there (1 = all of it: less without fuel) */
  power = 1;
  /** steering bent by a crash (rad, + = pulls to the left) */
  bent = 0;

  /** grip multiplier a driver plans with: the weather, and the wear of the tyres in steps of 2% */
  get roadGrip(): number {
    if (this.wearRate === 0) return this.weatherGrip;
    let sum = 0;
    for (const w of this.wheels) sum += wearFactor(w.wear);
    return (this.weatherGrip * Math.round((sum / 4) * 50)) / 50;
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
      if (this.rpm < p.redlineRpm) engineTorque = interp(p.torqueCurve, this.rpm) * throttle * this.tcCut * this.power;
      if (throttle < 0.05 && wheelRpm > p.idleRpm) engineTorque -= p.engineBrake * Math.min(1.1, wheelRpm / p.redlineRpm);
    }
    const axleTorque = engineTorque * ratio * p.drivetrainEff * dir;

    // ---------- drivetrain: centre split (AWD) + axle differentials ----------
    // An open differential gives its two wheels the same torque: what the weaker of them can take.
    // The rest spins up the engine and that wheel (see the wheel speeds below), so the clutch of a
    // limited-slip one, and the centre coupling, are pressed by what went through them (last step:
    // `geared`), not by what the engine could give
    const clutchIn = this.shiftTimer <= 0;
    const frontShare = p.drive === 'FWD' ? 1 : p.drive === 'RWD' ? 0 : p.awdFrontShare;
    const through = clutchIn ? this.geared : 0;
    // the couplings are explicit: stable only while k dt / I stays under 1 for the wheels they
    // join, and between the two of an axle there is no more than their own inertia. Half the
    // limit removes the speed difference in one step
    const kMax = (0.5 * p.wheelInertia) / dt;
    // only a driven axle has a differential to limit or lock
    const lockF = frontShare > 0 ? diffTransfer(p, through * frontShare, FL.omega, FR.omega, kMax) : 0;
    const lockR = frontShare < 1 ? diffTransfer(p, through * (1 - frontShare), RL.omega, RR.omega, kMax) : 0;
    // AWD: fixed split + viscous centre coupling (torque to the slower axle)
    const capC = 100 + 0.5 * Math.abs(through);
    const centre = p.drive === 'AWD' ? Math.max(-capC, Math.min(capC, 150 * (RL.omega + RR.omega - FL.omega - FR.omega))) : 0;

    // ---------- suspension: wheel loads come from springs, dampers, anti-roll bars ----------
    this.suspension(dt);

    // ---------- steering (Ackermann: inner wheel turns more) ----------
    const d = (this.steerAngle = input.steer * p.maxSteer + this.bent);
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
    // arcade: at speed the handbrake starts a slide instead of braking (DriftAid)
    const aid = this.drift;
    if (aid) this.slide(dt, aid, throttle, brake, input.handbrake);
    const hb = ((aid && this.vx > aid.minSpeed ? 0 : input.handbrake) * p.handbrakeForce * R) / 2;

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

    const spin = this.spin, inertia = this.inertia, braked = this.braked;
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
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
      const muW = mu * (1 + brakeSkill * brakeShare) * w.surfMu * tyreTempFactor(w.temp, p.tyreTempLo, p.tyreTempHi) * wearFactor(w.wear) * (w.front ? 1 : p.rearGrip) * Math.max(0.4, 1 - p.loadSensitivity * (w.Fz / (w.front ? Fz0F : Fz0R) - 1));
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

      // --- wear (only in a race that has it): by the metre, and faster the more the tyre slides ---
      if (this.wearRate > 0) {
        const work = (slidePower * dt) / ((w.front ? Fz0F : Fz0R) * WEAR_WORK), metres = Math.abs(vl) * dt;
        w.wear += this.wearRate * (0.6 * metres + 0.4 * Math.min(work, 4 * metres + 0.02));
      }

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
      const kOmega = ((w.maxF * tf.secant) / p.kappaPeak) * (R / denom); // dFx/dω
      inertia[i] = p.wheelInertia + dt * R * kOmega;
      const share = (w.front ? frontShare : 1 - frontShare) / 2;
      const moved = w.front ? centre / 2 + (i === 0 ? lockF : -lockF) : -centre / 2 + (i === 2 ? lockR : -lockR);
      const turning = share * axleTorque + moved - R * w.fx;
      // a brake opposes the turning; on a wheel at rest it takes no more than what would turn it
      const held = w.omega === 0 && tBrake > 0 && Math.abs(turning) <= tBrake;
      spin[i] = held ? 0 : (turning - Math.sign(w.omega || turning) * tBrake) / inertia[i];
      if (held) inertia[i] = Infinity;
      braked[i] = tBrake;

      if (w.driven) maxDriveSlip = Math.max(maxDriveSlip, w.kappa * dir);
    }

    // the engine turns at the mean speed of the wheels it drives, so its inertia ties them all: the
    // four are solved together (one equation more than each alone: Sherman-Morrison)
    const Je = clutchIn ? p.engineInertia * ratio * ratio * p.drivetrainEff : 0;
    const cF = frontShare / 2, cR = (1 - frontShare) / 2;
    const free = cF * (spin[0] + spin[1]) + cR * (spin[2] + spin[3]);
    const ease = cF * cF * (1 / inertia[0] + 1 / inertia[1]) + cR * cR * (1 / inertia[2] + 1 / inertia[3]);
    const engineSpin = free / (1 + Je * ease);
    this.geared = axleTorque - Je * engineSpin;
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      let omega = w.omega + dt * (spin[i] - ((i < 2 ? cF : cR) * Je * engineSpin) / inertia[i]);
      // a brake stops a wheel, it does not turn it the other way
      if (braked[i] > 0 && omega * w.omega < 0) omega = 0;
      w.omega = omega;
      w.angle += omega * dt;
      if (omega === 0 && braked[i] > 0) { heldWheels++; holdGrip += w.maxF; holdBrake += braked[i] / R; }
    }

    // --- arcade: on the throttle a slide does not cost the speed its tyres take ---
    if (aid && this.driftBlend > 0) {
      const v = Math.hypot(this.vx, this.vy), along = v > 1 ? (Fx * this.vx + Fy * this.vy) / v : 0;
      if (along < 0) {
        const back = (-along * aid.keep * this.driftBlend * throttle * (1 - brake)) / v;
        Fx += back * this.vx;
        Fy += back * this.vy;
      }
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
    const dragX = cd * this.vx * speed, dragY = cd * this.vy * speed;
    Fx -= dragX + rollF * Math.tanh(this.vx * 2);
    Fy -= dragY;
    // the floor scrapes along the road
    if (this.floorLoad > 0 && speed > 0.1) {
      const scrape = (FLOOR_FRICTION * this.floorLoad) / speed;
      Fx -= scrape * this.vx;
      Fy -= scrape * this.vy;
    }

    // ---------- gravity on slopes (ground plane under the wheels: one in the air tells nothing of the hole below it) ----------
    const slopeX = slopeUnder(FL, RL, FR, RR) / L; // rise per m forward
    const slopeY = slopeUnder(FL, FR, RL, RR) / p.trackWidth; // rise per m left
    // it is the road that pushes a car down a slope, with what it holds up: none in the air
    const pushX = this.held * slopeX, pushY = this.held * slopeY;
    Fx -= pushX;
    Fy -= pushY;

    // ---------- static friction: locked wheels hold a stopped car ----------
    // the tyre model divides slip by max(|v|, lowSpeed), so near rest a locked wheel
    // only gives a force proportional to speed and a braked car crept down a slope.
    // When the car has stopped on locked wheels and what pushes it (gravity on the
    // slope) is within their grip and within the brakes' hold, it stays put: the
    // tyres supply exactly the force needed.
    if (heldWheels > 0 && throttle < 0.05 && speed < 0.2 && Math.abs(this.yawRate) < 0.2) {
      const push = Math.hypot(pushX, pushY);
      if (push < Math.min(holdGrip, holdBrake)) {
        this.vx = this.vy = this.yawRate = 0;
        Fx = Fy = Mz = 0;
      }
    }

    // ---------- arcade: the car is turned to the angle the hand asks for ----------
    if (aid) {
      const v2 = this.vx * this.vx + this.vy * this.vy;
      if (v2 > 1 && this.vx > 0) {
        // the angle from the nose to the way the car goes (+ = it goes to the left of its nose), and how fast it grows
        const beta = Math.atan2(this.vy, this.vx);
        const betaRate = (this.vx * Fy - this.vy * Fx) / (m * v2) - this.yawRate;
        const turn = aid.hold * (beta + this.steerWish * this.driftAngle) + aid.damp * betaRate;
        Mz = Mz * (1 - aid.own * this.driftBlend) + this.driftBlend * p.Iz * Math.max(-aid.maxYaw, Math.min(aid.maxYaw, turn));
        // and with no slide asked for the tail is brought back (not at a walking pace: a car turns on the spot there)
        const past = Math.abs(beta) - aid.gripAngle;
        if (past > 0 && this.vx > 5) {
          const back = aid.hold * Math.sign(beta) * past + aid.damp * betaRate * Math.min(1, past / aid.gripAngle);
          Mz += (1 - this.driftBlend) * p.Iz * Math.max(-aid.maxYaw, Math.min(aid.maxYaw, back));
        }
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
    const ax = (Fx + pushX) / m, ay = (Fy + pushY) / m;
    // what turns the body is the push of the road, at its feet. On the road the drag of the air is counted
    // with it (the published lift of each axle has the moment of the drag in it); in the air it
    // passes near the centre of mass and turns nothing
    const air = (1 - this.footing) / m;
    this.axRaw = ax + air * dragX;
    this.ayRaw = ay + air * dragY;
    const kf = Math.min(1, dt / p.chassisTau);
    this.ax += (ax - this.ax) * kf;
    this.ay += (ay - this.ay) * kf;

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
