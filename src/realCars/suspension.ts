import type { CarParams } from '../physics/car';

/**
 * How the suspension of a car is set up, by the kind of car it is.
 *
 * What is published is little, so nearly everything here is an ESTIMATE, reasoned from what each kind
 * of car is known to do. What was found and read:
 *  - FIA homologation forms (historicdb.fia.com, group N) give springs and bars of the Golf GTI (5096),
 *    Uno Turbo (5278), M3 (5327), Delta integrale (5448) and Skyline R32 (5405): from their
 *    dimensions the rear bar of the Golf is 2.8 times as stiff as the front one, that of the
 *    R32 twice; on the M3 the front one is 2.4 times the rear, on the Delta 9 times
 *  - McLaren F1 (Autocar): 90 mm up, 80 down, 84.5 and 105 cycles a minute front and rear
 *  - Hummer H1 (Machine Design): 3.5 in up, 4.5 in down, a bar at the front only
 *  - Porsche 953, sister of the 959 of the Dakar (Porsche): 270 mm in all
 *  - racing cars (OptimumG's notes on springs and dampers): 3 to 5 Hz with much downforce, 1.5 to 2 for
 *    saloons, dampers near two thirds of critical, a front share of the load transfer a few points over that of the weight
 *
 * The front share of the roll stiffness decides which wheel comes up first in a bend, and how the car
 * leans on its tyres at the limit. This physics has no roll centres: what the arms carry of the roll by
 * themselves is folded into the share. The Golf: from the form's springs and bars, on ESTIMATED lever
 * arms, 35 to 51% at the front. Its struts roll about a point some 9 cm off the road and its trailing arms about
 * one on it (ESTIMATES), so the front carries (0.61 * 0.09 + share * 0.485) / 0.54 of the whole: 42 to 56%.
 *
 * Within what is known, the share is the smallest one with which a car does not spin when it is only steered, at a
 * steady throttle, nor when the throttle is then lifted and nothing else is done, up to 130 km/h
 * (tests/suspensionKinds.test.ts): that is what makers set their cars up for. Not so for some old ones on
 * tyres narrow for their weight or their power (they are named there), which would need more than anybody gave
 * them. The tail comes out with the power, or with the brakes in a bend.
 */
export type SuspensionKind =
  | 'hatch' // front-wheel drive, soft at the front to pull out of a bend, held up by its stiff rear: known on three wheels
  | 'frontDrive' // front-wheel drive without that vice
  | 'longTravel' // 2CV, DS: very soft, no bars to speak of
  | 'frontEngine' // rear-wheel drive, independent rear
  | 'liveAxle' // rear-wheel drive, rigid rear axle
  | 'swingAxle' // swing rear axles, with soft springs and a stiff front to keep them in hand: the front wheel comes up
  | 'midSport'
  | 'midSuper'
  | 'rearEngine'
  | 'fourWheel' // road car with the engine at the front
  | 'electric'
  | 'offroad'
  | 'raceGt' // racing saloons and GTs up to the group B
  | 'racer' // single-seaters and prototypes before the ground effect
  | 'prototype' // with downforce: closed bodies
  | 'formula' // with downforce: single-seaters
  | 'vintage'; // beam axles at both ends, friction dampers

interface Kind {
  /** front share of the roll stiffness, over the front share of the weight (points of a hundred) */
  over: number;
  /** wheel travel up, crushed bump stop included, and down, from the place at rest (mm) */
  up: number;
  down: number;
  /** damping ratio, mean of the two ways */
  damping: number;
  /** share of the travel up at which the bump stop is touched */
  stop?: number;
}

export const SUSPENSION_KINDS: Record<SuspensionKind, Kind> = {
  hatch: { over: -9, up: 80, down: 100, damping: 0.3 },
  frontDrive: { over: -3, up: 85, down: 100, damping: 0.28 },
  longTravel: { over: -3, up: 150, down: 150, damping: 0.25 },
  frontEngine: { over: 12, up: 80, down: 80, damping: 0.3 },
  liveAxle: { over: 12, up: 90, down: 100, damping: 0.27 },
  swingAxle: { over: 12, up: 80, down: 90, damping: 0.27 },
  midSport: { over: 12, up: 75, down: 70, damping: 0.3 },
  midSuper: { over: 8, up: 65, down: 60, damping: 0.33, stop: 0.5 },
  rearEngine: { over: 11, up: 80, down: 75, damping: 0.3 },
  fourWheel: { over: 8, up: 80, down: 85, damping: 0.3 },
  electric: { over: 6, up: 75, down: 75, damping: 0.32 },
  offroad: { over: 11, up: 120, down: 140, damping: 0.27 },
  raceGt: { over: 7, up: 65, down: 60, damping: 0.5, stop: 0.5 },
  racer: { over: 6, up: 60, down: 55, damping: 0.55, stop: 0.5 },
  prototype: { over: 5, up: 35, down: 25, damping: 0.6, stop: 0.5 },
  formula: { over: 5, up: 25, down: 15, damping: 0.6, stop: 0.5 },
  vintage: { over: 10, up: 80, down: 80, damping: 0.2 },
};

/** the suspension of a car, in its spec: its kind, and what is known (or reasoned) of this one alone */
export interface SuspensionSpec {
  kind: SuspensionKind;
  /** front share of the roll stiffness (%) */
  front?: number;
  /** lean of the body in a bend (degrees per g) */
  roll?: number;
  /** ride frequency of the rear over that of the front */
  rear?: number;
  /** wheel travel (mm) */
  up?: number;
  down?: number;
}

/** rear springs a little stiffer than the front ones: over a bump the car stays level */
const FLAT_RIDE = 1.06;
/** a floor that must not strike the road at every compression: racing cars run on packers that stop them before (share of the clearance) */
const PACKERS = 0.7;

/**
 * Stiffness of a tyre (N/m). ESTIMATE: about 175 kN/m for a road tyre 175 mm wide, more as it gets wider,
 * more for a racing carcass; and never squeezed by more than 3 cm by the most it carries for long
 * (`load`, N): heavy cars, and those with much downforce, are given tyres and pressures for it.
 */
export function tyreRate(width: number, load: number, race: boolean): number {
  return Math.max(175_000 * Math.sqrt(width / 0.175) * (race ? 1.25 : 1), load / 0.03);
}

type SuspensionParams = Pick<CarParams, 'springFront' | 'springRear' | 'damperFront' | 'damperRear' | 'arbFront' | 'arbRear'
  | 'tyreRateFront' | 'tyreRateRear' | 'bumpTravel' | 'droop' | 'stopAt' | 'stopLoadFront' | 'stopLoadRear' | 'clearance'>;

/**
 * Springs, bars, dampers, tyres and travel of a car. `restF`, `restR`: what a wheel carries at rest (N), `pressF`,
 * `pressR`: what the downforce adds to it at top speed;
 * `ride`: front ride frequency (Hz); `lean`: the moment that rolls the car at 1 g (N m).
 */
export function buildSuspension(s: SuspensionSpec, c: {
  restF: number; restR: number; pressF: number; pressR: number; ride: number; race: boolean; frontPct: number; lean: number; track: number; widthF: number; widthR: number; clearance: number;
}): SuspensionParams {
  const k = SUSPENSION_KINDS[s.kind], G = 9.81, w = 2 * Math.PI * c.ride, mF = c.restF / G, mR = c.restR / G;
  const kF = mF * w * w, kR = mR * (w * (s.rear ?? FLAT_RIDE)) ** 2;
  const tyreRateFront = tyreRate(c.widthF, c.restF + c.pressF, c.race), tyreRateRear = tyreRate(c.widthR, c.restR + c.pressR, c.race);
  // roll stiffness of the two axles together, in N per metre of difference between the two sides (a spring counts for
  // half its rate, a bar for all of it). Springs and bars together about twice the springs alone, as road cars have it,
  // unless the lean of this car is known
  const usual = (0.75 * kR) / (1 - Math.min(0.8, c.frontPct / 100 + (c.race ? 0.06 : 0.12)));
  let total = s.roll ? c.lean / ((s.roll * Math.PI) / 180) / (c.track * c.track) : usual;
  // the lean of a road car is that of the car on the road, tyres included; a racing car leans on its tyres as much again
  if (c.race && !s.roll) total = 1 / (1 / total + 2 / (tyreRateFront + tyreRateRear));
  const share = (s.front ?? c.frontPct + k.over) / 100;
  /** what the bar adds: the springs and it, with the tyre under them, make the stiffness the axle needs on the road */
  const bar = (road: number, spring: number, tyre: number) => (road * tyre) / (tyre - 2 * road) - spring / 2;
  const up = (s.up ?? k.up) / 1000;
  return {
    springFront: kF,
    springRear: kR,
    damperFront: 2 * k.damping * Math.sqrt(kF * mF),
    damperRear: 2 * k.damping * Math.sqrt(kR * mR),
    arbFront: Math.max(0, bar(total * share, kF, tyreRateFront)),
    arbRear: Math.max(0, bar(total * (1 - share), kR, tyreRateRear)),
    tyreRateFront,
    tyreRateRear,
    bumpTravel: c.race ? Math.min(up, PACKERS * c.clearance) : up,
    droop: (s.down ?? k.down) / 1000,
    stopAt: k.stop ?? 0.6,
    // rubbers and packers are chosen for the load at speed: it is they that keep a wing car off the road
    stopLoadFront: c.restF + c.pressF,
    stopLoadRear: c.restR + c.pressR,
    clearance: c.clearance,
  };
}
