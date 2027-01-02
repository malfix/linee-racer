import type { Car, CarParams, DriftAid } from './physics/car';
import { alphaPeakOf } from './physics/tyre';
import type { Sim } from './sim';

/**
 * THE ARCADE STYLE, a trial (`?stile=arcade`, src/style.ts).
 *
 * It is the car of the simulation with other numbers: the same four wheels, tyres, gearbox and suspension,
 * with more grip, more push, longer gears and quicker hands, and an aid that holds a slide (DriftAid in
 * src/physics/car.ts). Nothing of the simulation is changed by it: a car that is not made arcade drives as ever.
 *
 * Every number that makes its feel is here, for the owner to tune. They are of two kinds:
 *
 *  - the pace, of every car, the opponents' too: grip, brakes, torque, gearing, drag. Measured with the autopilot
 *    on the whole garage: laps 19% shorter at Monza and 18% at Monaco, top speeds a quarter higher, and clean
 *    laps with all the cars but one at Monza (Audi S1 E2) and two at Monaco (Chaparral 2J, Mercedes G 63 6x6);
 *  - the handling, of the player's car alone: the tyre past its peak, the steering lock, the yaw inertia, the
 *    hands on the keys, the slide. A first guess, to be driven. The autopilot was taught on the tyres and the
 *    inertia of the simulation: given these it touches the walls of Monaco with 30 cars of 107, the tyre and
 *    the inertia together being what does it. So it does not get them: it races with the same grip and the
 *    same engine, and that is what decides a lap.
 *
 * One thing is left alone on purpose: how the grip of a tyre falls with its load (`loadSensitivity`). Without it
 * the balance of the cars changes and the autopilot leaves the road.
 *
 * What this trial does not have: records, ghosts and points (nothing is saved), tyre wear, fuel, damage and
 * weather that turns (the rules of a race are the plain ones), reference laps of its own (the opponents plan
 * with the car they are given; how long a race lasts is still worked out on the simulation's laps).
 */
export const ARCADE = {
  // ---------- the pace: every car
  /** grip of the tyres, in every direction and on any road (dry or wet) */
  grip: 1.6,
  /** force of the brakes, and of the handbrake: as much as the grip, or they would not reach it (nor lock the rear wheels) */
  brakes: 1.6,
  /** torque of the engine at every speed of the crank */
  torque: 1.8,
  /** how much longer every gear is: the top speed of most cars is where the engine runs out of revs */
  gearing: 1.3,
  /** drag of the air, as a share of the real one */
  drag: 0.7,
  /** share of the grip lost on the grass that is given back */
  offroadGrip: 0.5,
  /** friction of the body along a barrier (0.45 in the simulation): less, and a wall is slid along */
  wallScrub: 0.2,

  // ---------- the handling: the player's car
  /** steering lock, as a multiple of the real one and never over `steerMost` (rad) */
  steer: 1.25,
  steerMost: 0.7,
  /** yaw inertia, as a share of the real one: less, and the car changes direction sooner */
  yawInertia: 0.7,
  /** shape of the tyre curve (Pacejka C): near 1 a tyre past its peak keeps its grip, and sliding costs little */
  tyreShape: 1.15,
  /** how fast the keys turn the wheel (full locks per second; 2.2, 5 and 8 in the simulation) */
  keys: { turn: 4.5, back: 9, reverse: 12 },
  /** the view a session starts in, as a place in CAMERA_PRESETS: from high above (C changes it as ever) */
  camera: 3,
  /** the slide: steer and pull the handbrake to start it, steer to hold it, let go to end it */
  drift: {
    minSpeed: 12,
    startSteer: 0.25,
    maxAngle: (35 * Math.PI) / 180,
    hold: 36,
    damp: 11,
    maxYaw: 25,
    own: 0.8,
    keep: 1,
    endAngle: (4 * Math.PI) / 180,
    blend: 0.25,
  } satisfies DriftAid,
};

/**
 * The tyre of the player's arcade car: the same slip angle at its peak, and past it the grip stays. It touches
 * only what a change of tyres writes over (Car.setTyres), like a driver's bonus on the tyres: to be applied
 * again after one.
 */
export function arcadeTyres(p: CarParams): CarParams {
  const peak = alphaPeakOf(p.tyreB, p.tyreC);
  return { ...p, tyreC: ARCADE.tyreShape, tyreB: Math.tan(Math.PI / (2 * ARCADE.tyreShape)) / peak };
}

/** the parameters of any car in the arcade style: its pace (its grip is not one of them: see `makeArcade`) */
export function arcadeParams(p: CarParams): CarParams {
  const A = ARCADE;
  return {
    ...p,
    torqueCurve: p.torqueCurve.map(([rpm, nm]) => [rpm, nm * A.torque] as [number, number]),
    finalDrive: p.finalDrive / A.gearing,
    dragCoef: p.dragCoef * A.drag,
    speedLimit: Infinity,
    brakeForce: p.brakeForce * A.brakes,
    handbrakeForce: p.handbrakeForce * A.brakes,
    offroadGrip: Math.max(p.offroadGrip, A.offroadGrip),
    // the tyres neither warm up nor cool down: they stay in their window, where they start
    tyreHeatCapacity: Infinity,
  };
}

/** what the player's car has besides: its handling */
export function arcadeHandling(p: CarParams): CarParams {
  const A = ARCADE;
  return arcadeTyres({ ...p, maxSteer: Math.max(p.maxSteer, Math.min(A.steerMost, p.maxSteer * A.steer)), Iz: p.Iz * A.yawInertia });
}

/**
 * Makes a car, and the physics it is in, arcade: to be called once, after setup and driver have had their say.
 * `driven`: it is the player's, with the handling and the aid to the slides; the autopilot's has the pace alone.
 * The grip is a number of the car, not of its tyres, so that the rain still takes from each compound what it takes.
 */
export function makeArcade(car: Car, sim: Sim | null, driven: boolean): void {
  car.p = arcadeParams(car.p);
  if (driven) car.p = arcadeHandling(car.p);
  car.grip = ARCADE.grip;
  car.startTemp = null;
  for (const w of car.wheels) w.temp = car.p.tyreTempLo;
  car.drift = driven ? ARCADE.drift : null;
  if (sim) sim.scrub = ARCADE.wallScrub;
}
