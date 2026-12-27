import { axleRoll, launchClutchRpm, lsdTransfer, type CarParams } from '../physics/car';

/**
 * What a car can do at each speed, worked out from its parameters the way the
 * physics does (src/physics/car.ts): load on each wheel from weight, downforce
 * and load transfer, grip of each tyre falling with its load. Steady state: no
 * transients, tyres in their temperature window. It is the limit a driver plans
 * against, not a setting: the AI uses a share of it.
 */
export interface Envelope {
  /** speeds the tables are sampled at: 0, STEP, 2 STEP... (m/s) */
  readonly step: number;
  /** steady cornering (m/s²) */
  readonly lat: Float32Array;
  /** braking by the tyres and brakes, without drag (m/s²) */
  readonly brake: Float32Array;
  /** braking in a bend (m/s²): TRAIL values per speed, for 0, 1/4... 4/4 of the cornering limit in use */
  readonly trail: Float32Array;
  /** acceleration the driven tyres can put down, before drag (m/s²) */
  readonly traction: Float32Array;
  /** the same in a bend: TRAIL values per speed, as for `trail` */
  readonly drive: Float32Array;
  /** acceleration the engine gives in the best gear, before drag (m/s²) */
  readonly engine: Float32Array;
  /** deceleration from drag and rolling resistance (m/s²) */
  readonly drag: Float32Array;
  /** downforce over mass, the suction of fans included (m/s²): what it adds to gravity in pressing the car on the road */
  readonly down: Float32Array;
  /** the part of `down` that is the suction of fans (m/s²): the same at any speed, and in any wake */
  readonly suction: number;
  /** top of the tables (m/s): the speed limiter, or where the engine no longer beats the drag */
  readonly vMax: number;
}

const G = 9.81;
const STEP = 2;
const N = 76; // to 150 m/s
/** columns of the braking-in-a-bend table */
const TRAIL = 5;
/** share of each axle's grip the plan lets braking and cornering use together */
const FRONT_KEPT = 0.9;
const REAR_KEPT = 0.9;
/** track width over bend radius from which a differential's lock is felt in full (see `resist`) */
const DIFF_BINDS = 0.03;

/** engine torque at a speed of the crank (Nm) */
export function torqueAt(curve: [number, number][], rpm: number): number {
  if (rpm <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    if (rpm <= curve[i][0]) {
      const [x0, y0] = curve[i - 1], [x1, y1] = curve[i];
      return y0 + ((y1 - y0) * (rpm - x0)) / (x1 - x0);
    }
  }
  return curve[curve.length - 1][1];
}

/**
 * Acceleration the engine gives a car in a gear at a speed, before drag
 * (m/s²): none past the shift point. The engine has to spin itself and the
 * wheels up as well as push the car: in the low gears that takes a good part
 * of its torque. In first the clutch slips below the launch revs.
 */
export function gearPull(p: CarParams, gear: number, v: number): number {
  const ratio = p.gears[gear - 1] * p.finalDrive;
  let rpm = ((v / p.wheelRadius) * ratio * 60) / (2 * Math.PI);
  if (rpm > p.shiftUpRpm && gear < p.gears.length) return 0;
  if (rpm >= p.redlineRpm) return 0;
  if (gear === 1) rpm = Math.max(rpm, launchClutchRpm(p, 1), p.launchRpm);
  const force = (torqueAt(p.torqueCurve, Math.max(rpm, p.idleRpm)) * ratio * p.drivetrainEff) / p.wheelRadius;
  const spinning = (4 * p.wheelInertia + p.engineInertia * ratio * ratio * p.drivetrainEff) / (p.wheelRadius * p.wheelRadius);
  return force / (p.mass + spinning);
}

const cache = new WeakMap<CarParams, Map<number, Envelope>>();

/** the envelope of a car on its tyres; `grip`: the weather's multiplier (Car.weatherGrip) */
export function envelopeOf(p: CarParams, grip = 1): Envelope {
  let byGrip = cache.get(p);
  if (!byGrip) cache.set(p, (byGrip = new Map()));
  let e = byGrip.get(grip);
  if (!e) byGrip.set(grip, (e = build(p, grip)));
  return e;
}

function build(p: CarParams, grip: number): Envelope {
  const m = p.mass, L = p.a + p.b, W = m * G;
  const mu = p.mu * grip;
  const Fz0 = W / 4;
  const refF = p.axleLoadRef ? (W * p.b) / (2 * L) : Fz0;
  const refR = p.axleLoadRef ? (W * p.a) / (2 * L) : Fz0;
  /** grip of one tyre under a load (N) */
  const tyre = (Fz: number, front: boolean, k = 1) =>
    Fz <= 0 ? 0 : mu * k * (front ? 1 : p.rearGrip) * Math.max(0.4, 1 - p.loadSensitivity * (Fz / (front ? refF : refR) - 1)) * Fz;
  // share of the roll moment the front axle takes (springs, anti-roll bars and tyres)
  const rollF = axleRoll(p, true), rollR = axleRoll(p, false);
  const frontRoll = rollF / (rollF + rollR || 1);
  /**
   * Load that goes from the inside wheel of the front axle to the outside one (N) when the two axles
   * have to move `all` between them: its share, until a wheel has no more to give and is off the
   * road. From there on the other axle takes the rest.
   */
  const toFront = (all: number, loadF: number, loadR: number) => {
    const d = Math.max(all * frontRoll, all - loadR / 2);
    return Math.min(d, loadF / 2);
  };
  /** grip of an axle (N) under its load, with `dF` moved from the inside wheel to the outside one */
  const axle = (load: number, dF: number, front: boolean, k = 1) => {
    const half = load / 2, d = Math.min(dF, half);
    return tyre(half + d, front, k) + tyre(half - d, front, k);
  };

  const alphaPeak = Math.tan(Math.PI / (2 * p.tyreC)) / p.tyreB;
  /**
   * A limited-slip or locked differential resists the two wheels of its axle turning at different
   * speeds, as they must in a bend: a moment against the turn (N m), which the front tyres pay for.
   * `force`: what the axle pushes or holds back with (N), which loads the limited-slip one.
   * In a tight bend, that is: in a wide one the difference (track width / radius) is lost in
   * the slip of the driven tyres, and the inside wheel is as likely to be the faster one.
   */
  const resist = (v: number, ay: number, force: number) => {
    if (p.diff === 'aperto' || force === 0 || v < 1) return 0;
    const tight = Math.min(1, ((p.trackWidth * ay) / Math.max(v * v, 25)) / DIFF_BINDS);
    const apart = (ay * p.trackWidth) / (v * p.wheelRadius); // rad/s between the two wheels
    const locked = p.diff === 'bloccato';
    const bias = (locked ? 800 : 400) * apart;
    return (((locked ? bias : Math.min(bias, lsdTransfer(p, force * p.wheelRadius))) / p.wheelRadius) * p.trackWidth) * tight;
  };
  const down = new Float32Array(N);
  const lat = new Float32Array(N), brake = new Float32Array(N), traction = new Float32Array(N);
  const engine = new Float32Array(N), drag = new Float32Array(N), trail = new Float32Array(N * TRAIL), drive = new Float32Array(N * TRAIL);
  let vMax = Math.min((N - 1) * STEP, p.speedLimit);
  let topFound = false;
  for (let i = 0; i < N; i++) {
    const v = i * STEP;
    const D = p.downforce * v * v;
    down[i] = (Math.max(0, D) + p.suction) / m;
    const loadF = Math.max(0, (W * p.b) / L + D * p.aeroFront + p.suction * p.suctionFront);
    const loadR = Math.max(0, (W * p.a) / L + D * (1 - p.aeroFront) + p.suction * (1 - p.suctionFront));

    // cornering: the largest lateral acceleration both axles can hold (bisection)
    const dragHere = p.dragCoef * v * v + p.rollingCoef * (W + Math.max(0, D) + p.suction);
    let lo = 0, hi = 60;
    for (let it = 0; it < 22; it++) {
      const ay = (lo + hi) / 2;
      const transfer = (m * ay * p.h) / p.trackWidth;
      const sideF = (m * ay * p.b) / L, sideR = (m * ay * p.a) / L;
      // holding the speed: the driven wheels push against the drag and against the front tyres, which
      // drag as they steer (their slip angle and the lock for the bend)
      const lock = Math.min(0.5, alphaPeak + (L * ay) / Math.max(v * v, 25));
      const push = dragHere + sideF * lock;
      const pushF = p.drive === 'FWD' ? push : p.drive === 'AWD' ? push * p.awdFrontShare : 0;
      const pushR = push - pushF;
      const against = (resist(v, ay, pushF) + resist(v, ay, pushR)) / L;
      const dF = toFront(transfer, loadF, loadR);
      const gripF = axle(loadF, dF, true), gripR = axle(loadR, transfer - dF, false);
      const okF = gripF >= Math.hypot(sideF + against, pushF);
      const okR = gripR >= Math.hypot(Math.max(0, sideR - against), pushR);
      if (okF && okR) lo = ay; else hi = ay;
    }
    lat[i] = lo;

    // braking: every wheel at the lesser of its brake and (with ABS) its grip, the load going forward
    let d = G;
    for (let it = 0; it < 12; it++) {
      const shift = (m * d * p.h) / L;
      const f = Math.min(p.brakeForce * p.brakeBias, axle(Math.max(0, loadF + shift), 0, true, p.brakeGrip));
      const r = Math.min(p.brakeForce * (1 - p.brakeBias), axle(Math.max(0, loadR - shift), 0, false, p.brakeGrip));
      d = 0.5 * d + 0.5 * ((f + r) / m);
    }
    brake[i] = d;

    // traction: the driven wheels, the load going backwards
    let a = 0.5 * G;
    for (let it = 0; it < 12; it++) {
      const shift = (m * a * p.h) / L;
      const f = p.drive === 'RWD' ? 0 : axle(Math.max(0, loadF - shift), 0, true);
      const r = p.drive === 'FWD' ? 0 : axle(Math.max(0, loadR + shift), 0, false);
      a = 0.5 * a + 0.5 * ((f + r) / m);
    }
    traction[i] = a;

    // engine: in the gear the automatic gearbox has at this speed. It depends on where the car comes
    // from: the lowest gear not past its shift point when it has been accelerating through the gears,
    // the gear it was left in by the last downshift when it has just braked. The mean of the two
    const rpmIn = (g: number) => ((v / p.wheelRadius) * p.gears[g - 1] * p.finalDrive * 60) / (2 * Math.PI);
    let up = 1, low = p.gears.length;
    while (up < p.gears.length && rpmIn(up) > p.shiftUpRpm) up++;
    while (low > 1 && rpmIn(low) < p.shiftDownRpm) low--;
    engine[i] = (gearPull(p, up, v) + gearPull(p, Math.max(up, low), v)) / 2;

    // braking in a bend, for each quarter of the cornering limit in use: as hard as leaves
    // each axle the grip for its share of the cornering. The rear one above all: unloaded by the
    // braking, held back by the engine too, it is the one that lets go (and the car spins)
    const engineBrake = (p.engineBrake * p.gears[Math.max(up, low) - 1] * p.finalDrive * p.drivetrainEff) / p.wheelRadius;
    const ebF = p.drive === 'FWD' ? engineBrake : p.drive === 'AWD' ? engineBrake * p.awdFrontShare : 0;
    const ebR = engineBrake - ebF;
    trail[i * TRAIL] = brake[i];
    for (let j = 1; j < TRAIL; j++) {
      const u = j / (TRAIL - 1);
      const ay = u * lat[i];
      const transfer = (m * ay * p.h) / p.trackWidth;
      const against = (resist(v, ay, ebF) + resist(v, ay, ebR)) / L;
      let x0 = 0, x1 = brake[i] * m * Math.sqrt(1 - u * u);
      for (let it = 0; it < 16 && j < TRAIL - 1; it++) {
        const X = (x0 + x1) / 2;
        const shift = (X * p.h) / L;
        const nowF = Math.max(0, loadF + shift), nowR = Math.max(0, loadR - shift), dF = toFront(transfer, nowF, nowR);
        const gripF = axle(nowF, dF, true, p.brakeGrip), gripR = axle(nowR, transfer - dF, false, p.brakeGrip);
        const okF = Math.hypot((m * ay * p.b) / L + against, X * p.brakeBias + ebF) <= gripF * FRONT_KEPT;
        const okR = Math.hypot(Math.max(0, (m * ay * p.a) / L - against), X * (1 - p.brakeBias) + ebR) <= gripR * REAR_KEPT;
        if (okF && okR) x0 = X; else x1 = X;
      }
      trail[i * TRAIL + j] = j === TRAIL - 1 ? 0 : x0 / m;
    }

    // and accelerating in a bend: as hard as the driven tyres can push with their share of the
    // cornering, and as the front ones can still turn the car against a differential that the
    // push locks up (a limited-slip one under power pushes the nose wide out of a hairpin)
    for (let j = 0; j < TRAIL; j++) {
      const u = j / (TRAIL - 1);
      const ay = u * lat[i];
      const transfer = (m * ay * p.h) / p.trackWidth;
      const sideF = (m * ay * p.b) / L, sideR = (m * ay * p.a) / L;
      let x0 = 0, x1 = traction[i] * m;
      for (let it = 0; it < 16 && j < TRAIL - 1; it++) {
        const X = (x0 + x1) / 2;
        const shift = (X * p.h) / L;
        const XF = p.drive === 'FWD' ? X : p.drive === 'AWD' ? X * p.awdFrontShare : 0;
        const against = (resist(v, ay, XF) + resist(v, ay, X - XF)) / L;
        const nowF = Math.max(0, loadF - shift), nowR = Math.max(0, loadR + shift), dF = toFront(transfer, nowF, nowR);
        const gripF = axle(nowF, dF, true), gripR = axle(nowR, transfer - dF, false);
        const okF = Math.hypot(sideF + against, XF) <= gripF;
        const okR = Math.hypot(Math.max(0, sideR - against), X - XF) <= gripR;
        if (okF && okR) x0 = X; else x1 = X;
      }
      drive[i * TRAIL + j] = j === TRAIL - 1 ? 0 : j === 0 ? traction[i] : x0 / m;
    }
    drag[i] = (p.dragCoef * v * v) / m + p.rollingCoef * (G + (Math.max(0, D) + p.suction) / m);
    if (!topFound && v > 20 && engine[i] <= drag[i]) {
      topFound = true;
      vMax = Math.min(vMax, v);
    }
  }
  return { step: STEP, lat, brake, trail, traction, drive, engine, drag, down, suction: p.suction / m, vMax };
}

/** braking available at a speed with a share `use` (0..1) of the cornering limit taken (m/s²) */
export function trailAt(e: Envelope, v: number, use: number): number {
  return inBend(e.trail, v, use);
}

/** acceleration the tyres can put down at a speed with a share `use` (0..1) of the cornering limit taken (m/s²) */
export function driveAt(e: Envelope, v: number, use: number): number {
  return inBend(e.drive, v, use);
}

function inBend(table: Float32Array, v: number, use: number): number {
  const x = Math.max(0, Math.min(N - 1.001, v / STEP));
  const i = Math.floor(x);
  const y = Math.max(0, Math.min(TRAIL - 1.001, use * (TRAIL - 1)));
  const j = Math.floor(y);
  const a = table[i * TRAIL + j] + (table[i * TRAIL + j + 1] - table[i * TRAIL + j]) * (y - j);
  const b = table[(i + 1) * TRAIL + j] + (table[(i + 1) * TRAIL + j + 1] - table[(i + 1) * TRAIL + j]) * (y - j);
  return a + (b - a) * (x - i);
}

/** a table of the envelope at a speed (linear between its samples) */
export function at(table: Float32Array, v: number): number {
  const x = Math.max(0, Math.min(table.length - 1.001, v / STEP));
  const i = Math.floor(x);
  return table[i] + (table[i + 1] - table[i]) * (x - i);
}
