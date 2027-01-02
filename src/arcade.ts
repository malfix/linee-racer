import type { Car, CarParams, DriftAid } from './physics/car';
import { alphaPeakOf } from './physics/tyre';
import type { Sim } from './sim';

/**
 * THE ARCADE STYLE (`?stile=arcade`, src/style.ts).
 *
 * It is the car of the simulation with other numbers: the same four wheels, tyres, gearbox and suspension,
 * with more grip, more push, longer gears and quicker hands, and an aid that holds a slide (DriftAid in
 * src/physics/car.ts). Nothing of the simulation is changed by it: a car that is not made arcade drives as ever.
 *
 * Every number that makes its feel is here, for the owner to tune. They are of two kinds:
 *
 *  - the pace, of every car, the opponents' too: grip, brakes, torque, gearing, drag,
 *    and a centre of mass lower by as much as the grip is higher. Measured with the autopilot
 *    on the whole garage (`ARCADE_GARAGE=1 npm run arcade:measure`): laps 21% shorter at Monza and at Monaco, top
 *    speeds more than a quarter higher, and clean laps with all the 107 cars;
 *  - the handling, of the player's car alone: the tyre past its peak, the steering lock, the yaw inertia, the
 *    hands on the keys, the dampers, a centre of mass lower still, the slide. Driven once, and changed for it: the
 *    car hopped from side to side (a wheel in the air four fifths of a slalom) and slid only with the handbrake. Driven
 *    again: flat out on a straight a touch of the steering span it, hence its own grip and the tail held (`gripAngle`).
 *    The autopilot was taught on the tyres and the inertia of the simulation: given these it touches the walls of Monaco with 30 cars of 107, the tyre and
 *    the inertia together being what does it. So it does not get them: it races with the same grip and the
 *    same engine, and that is what decides a lap.
 *
 * One thing is left alone on purpose: how the grip of a tyre falls with its load (`loadSensitivity`). Without it
 * the balance of the cars changes and the autopilot leaves the road.
 *
 * What it does not have: records, ghosts and points (nothing is saved), tyre wear, fuel, damage and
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
  /** height of the centre of mass, as a share of the real one: lower by as much as the grip is higher, and the load moves from wheel to wheel as in the simulation */
  cgHeight: 1 / 1.6,
  /** share of the grip lost on the grass that is given back */
  offroadGrip: 0.5,
  /** friction of the body along a barrier (0.45 in the simulation): less, and a wall is slid along */
  wallScrub: 0.2,

  // ---------- the handling: the player's car
  /** grip of the player's tyres, on top of the one of every car; and of the rear ones once more, so that the tail follows */
  ownGrip: 1.2,
  rearGrip: 1.1,
  /** steering lock, as a multiple of the real one and never over `steerMost` (rad) */
  steer: 1.25,
  steerMost: 0.7,
  /** yaw inertia, as a share of the real one: less, and the car changes direction sooner */
  yawInertia: 0.7,
  /** dampers, as a multiple of the real ones: the body comes to rest at once instead of swinging back */
  dampers: 2,
  /** height of the centre of mass once more, on top of the one of every car: the four tyres stay on the road and slide, instead of two lifting */
  lower: 0.45,
  /** shape of the tyre curve (Pacejka C): near 1 a tyre past its peak keeps its grip, and sliding costs little */
  tyreShape: 1.15,
  /** how fast the keys turn the wheel (full locks per second; 2.2, 5 and 8 in the simulation) */
  keys: { turn: 4.5, back: 9, reverse: 12 },
  /**
   * The slide. Three ways into it: the handbrake with the steering turned (the widest), the brake with the
   * steering well over, and the steering held right over on the throttle. Steer to hold it, let go to end it.
   * Short touches of the steering never start one: they are how a bend is taken on the grip.
   */
  drift: {
    minSpeed: 12,
    startSteer: 0.25,
    maxAngle: (35 * Math.PI) / 180,
    easyAngle: (22 * Math.PI) / 180,
    brakeSteer: 0.6,
    heldSteer: 0.9,
    heldFor: 0.5,
    heldSpeed: 18,
    hold: 36,
    damp: 11,
    maxYaw: 25,
    own: 0.8,
    keep: 1,
    steerMargin: 0.3,
    gripAngle: (4 * Math.PI) / 180,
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
    h: p.h * A.cgHeight,
    offroadGrip: Math.max(p.offroadGrip, A.offroadGrip),
    // the tyres neither warm up nor cool down: they stay in their window, where they start
    tyreHeatCapacity: Infinity,
  };
}

/** what the player's car has besides: its handling */
export function arcadeHandling(p: CarParams): CarParams {
  const A = ARCADE;
  return arcadeTyres({
    ...p,
    maxSteer: Math.max(p.maxSteer, Math.min(A.steerMost, p.maxSteer * A.steer)),
    Iz: p.Iz * A.yawInertia,
    h: p.h * A.lower,
    rearGrip: p.rearGrip * A.rearGrip,
    brakeForce: p.brakeForce * A.ownGrip,
    handbrakeForce: p.handbrakeForce * A.ownGrip,
    damperFront: p.damperFront * A.dampers,
    damperRear: p.damperRear * A.dampers,
  });
}

/**
 * Makes a car, and the physics it is in, arcade: to be called once, after setup and driver have had their say.
 * `driven`: it is the player's, with the handling and the aid to the slides; the autopilot's has the pace alone.
 * The grip is a number of the car, not of its tyres, so that the rain still takes from each compound what it takes.
 */
export function makeArcade(car: Car, sim: Sim | null, driven: boolean): void {
  car.p = arcadeParams(car.p);
  if (driven) car.p = arcadeHandling(car.p);
  car.grip = ARCADE.grip * (driven ? ARCADE.ownGrip : 1);
  car.startTemp = null;
  for (const w of car.wheels) w.temp = car.p.tyreTempLo;
  car.drift = driven ? ARCADE.drift : null;
  if (sim) sim.scrub = ARCADE.wallScrub;
}
