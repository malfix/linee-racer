import { gripInWet, rainTyre, wearFactor, type Car, type TyrePreset } from './physics/car';
import type { Racer } from './opponents';
import { PIT_SPEED, PitLane } from './pitLane';
import type { FuelLoad } from './raceRules';
import type { RaceWeather } from './raceWeather';
import type { Track } from './track/track';

/**
 * What a race takes out of a car and what a pit stop gives back: tyres, fuel,
 * damage. The same for the player and for the opponents. The race is short, so
 * everything is on its scale: a set of tyres lasts a share of the distance and
 * a full tank is the fuel of the race, not of the real car.
 */

/** a set of the car's own tyres is finished after this share of the race (at the pace of a good driver) */
export const TYRE_LIFE = 0.62;
/** a stickier compound lasts less, a harder one more, with the square of the grip; within these shares of the race */
const LIFE_RANGE = [0.35, 1.1];
/** the fuel of the whole race weighs this share of the car */
export const FUEL_WEIGHT = 0.06;
/** laps of fuel at the start: all of the race and a margin, or a little over half */
const LOAD: Record<FuelLoad, number> = { tutta: 1.15, mezza: 0.6 };
/** without fuel the car crawls on what is left in the pipes */
const DRY_POWER = 0.15;
/** time stopped (s): the four tyres; the fuel, for a whole race of it, with the hose to join; the repair of a wreck */
const TYRES_TIME = 4.5, HOSE_TIME = 2, FUEL_TIME = 8, REPAIR_TIME = 9;
/** a knock spoils the car from this speed into the wall, or speed taken in a contact, on (m/s); this much more is a wreck */
const HARMLESS_WALL = 4, HARMLESS_CAR = 2.5, WRECK = 28;
/** acceleration and braking of a car in the lane (m/s²) */
const LANE_ACCEL = 5, LANE_BRAKE = 7;
/** a stop for repairs alone is worth it when the damage times the laps left is more than this: what it costs in the lane, in laps of a wreck */
const WORTH_REPAIR = 1.7;
/** what a lap gains from a tyre with more grip (share of the lap for each share of grip): measured, 0.42 for the tyres of the rain in the dry */
const LAP_FOR_GRIP = 0.4;
/** speed on the start straight, over that of the whole lap; and the time lost after the lane: getting back to speed, on cold tyres (s) */
const STRAIGHT = 1.25, OUT_LAP = 8.5;
/** the pace of a car that has not driven enough to tell (m/s), and after how long it has (s) */
const USUAL_PACE = 45, PACE_AFTER = 20;
/** some opponents come in a little early and some a little late: worth this to them (s) */
const TASTE = 1.5;
/** a tyre for the rain on a dry road is torn to pieces: it lasts this much of the car's own */
const RAIN_TYRE_LIFE = 0.45;
/** a player who drives onto the lane is taken in: up to this far into it (m), and no faster than this (m/s) */
const DRIVE_IN = 34, DRIVE_IN_SPEED = 45;

/** the state of a car in a race with these rules */
export interface ServiceState {
  /** laps of fuel aboard; Infinity where fuel does not burn */
  fuel: number;
  /** 0 = sound, 1 = a wreck */
  damage: number;
  stops: number;
  /** a stop has been asked for */
  wanted: boolean;
  /** on the road, carried along the lane, or standing at the box */
  phase: 'pista' | 'corsia' | 'box';
  /** metres into the lane, where across the road it came in, speed there, time left to stand */
  u: number;
  from: number;
  v: number;
  left: number;
  /** the compound to fit at the next stop, null = a new set of the same */
  next: TyrePreset | null;
  /** the tyres for a dry road, and for the rain (races with changeable weather) */
  dry: TyrePreset;
  wets: TyrePreset;
  /** the grip of the compound on the car, and of the car's own */
  mu: number;
  ownMu: number;
  /** metres driven on the road, and the time they took (s) */
  metres: number;
  time: number;
  /** laps driven on this set, and how many hits of the wall have been counted */
  setLaps: number;
  hits: number;
}

/** the car as it was before the race touched it, so a new race starts from there */
const sound = new WeakMap<Car, { mass: number; downforce: number; dragCoef: number; dry: TyrePreset }>();

export interface ServiceRules { wear: boolean; fuel: FuelLoad; damage: boolean }

export type TyreKind = 'asciutto' | 'pioggia';
/** what brings a car in */
export type StopReason = 'gomme' | 'benzina' | 'danni' | 'meteo';
const kindOf = (car: Car): TyreKind => (car.p.rainTyre ? 'pioggia' : 'asciutto');

export class RaceService {
  readonly lane: PitLane | null;

  constructor(
    readonly track: Track, readonly rules: ServiceRules, readonly totalLaps: number, cars: number, private readonly length = track.length,
    /** the weather that turns during the race, null where it does not */
    readonly weather: RaceWeather | null = null,
  ) {
    this.lane = rules.wear || rules.damage || weather ? new PitLane(track, cars) : null;
  }

  /** tyres are changed at the stops */
  get changes(): boolean {
    return this.rules.wear || this.weather !== null;
  }

  /** a car at the start of the race: new tyres, the fuel chosen, nothing broken */
  enlist(r: Racer): ServiceState {
    const { car } = r;
    const was = sound.get(car);
    // (the last race may have ended on tyres for the rain)
    if (was && car.p.rainTyre) car.setTyres(was.dry);
    const dry = car.tyres, wets = rainTyre(dry);
    const base = { ...(was ?? { mass: car.p.mass, downforce: car.p.downforce, dragCoef: car.p.dragCoef }), dry };
    sound.set(car, base);
    // everybody starts on the right tyres
    if (this.weather?.wetStart) car.setTyres(wets);
    const st: ServiceState = {
      fuel: this.rules.wear ? this.totalLaps * LOAD[r.ai ? 'tutta' : this.rules.fuel] : Infinity,
      damage: 0, stops: 0, wanted: false, phase: 'pista', u: 0, from: 0, v: 0, left: 0, next: null, dry, wets,
      mu: car.p.mu, ownMu: r.entry.params.mu, metres: 0, time: 0, setLaps: 0, hits: r.sim.hits,
    };
    for (const w of car.wheels) w.wear = 0;
    r.service = st;
    this.wearRateOf(r);
    this.refresh(r);
    return st;
  }

  /** laps a new set lasts at a good pace */
  life(st: ServiceState): number {
    const share = TYRE_LIFE * (st.mu === st.wets.mu ? ((this.weather?.wet ?? 0) > 0.4 ? 1 : RAIN_TYRE_LIFE) : (st.ownMu / Math.max(0.1, st.mu)) ** 2);
    return this.totalLaps * Math.max(LIFE_RANGE[0], Math.min(LIFE_RANGE[1], share));
  }

  private wearRateOf(r: Racer): void {
    r.car.wearRate = this.rules.wear ? 1 / (this.life(r.service!) * this.length * (r.character?.tyreLife ?? 1)) : 0;
  }

  /** the car's parameters from what it carries and what is broken; the speeds the AI plans follow (worked out again) */
  refresh(r: Racer): void {
    const { car } = r, st = r.service!, base = sound.get(car)!, d = st.damage;
    const mass = base.mass * (1 + (Number.isFinite(st.fuel) ? (FUEL_WEIGHT * st.fuel) / this.totalLaps : 0));
    // (downforce can be lift on an old body: a broken one has more of it, not less)
    const downforce = base.downforce - 0.45 * d * Math.abs(base.downforce), dragCoef = base.dragCoef * (1 + 0.45 * d);
    car.p = { ...car.p, mass, downforce, dragCoef };
    car.power = (st.fuel > 0 ? 1 : DRY_POWER) * (1 - 0.4 * d);
    // the way it pulls comes with the first hard knock and stays: a wheel out of line
    car.bent = d > 0.25 ? 0.012 * (d - 0.25) * (st.hits % 2 ? 1 : -1) : 0;
  }

  /** the water on the road has changed: how long the tyres last with it */
  soaked(r: Racer): void {
    if (r.car.p.rainTyre) this.wearRateOf(r);
  }

  /** the tyres with more grip on this much water */
  private best(st: ServiceState, wet: number): TyreKind {
    return st.wets.mu * gripInWet(st.wets, wet) > st.dry.mu * gripInWet(st.dry, wet) ? 'pioggia' : 'asciutto';
  }

  /** the other kind of tyres, when the road as it is now asks for them; null when the car is on the right ones */
  wrongTyres(r: Racer): TyreKind | null {
    if (!this.weather) return null;
    const best = this.best(r.service!, this.weather.wet);
    return best === kindOf(r.car) ? null : best;
  }

  /** what goes on at a stop made now: what was asked for, or what the laps to come want */
  private toFit(r: Racer): TyrePreset | null {
    const st = r.service!;
    if (st.next || !this.weather) return st.next;
    return this.best(st, this.weather.outlook(r.laps + 1, this.totalLaps)) === 'pioggia' ? st.wets : st.dry;
  }

  /** whether tyres for the other weather are worth the stop at the end of this lap (`k` as in shouldStop) */
  private worthChanging(r: Racer, k: number): boolean {
    const st = r.service!, after = this.totalLaps - r.laps - 1, weather = this.weather;
    if (!weather || after <= 0) return false;
    const wet = weather.outlook(r.laps + 1, this.totalLaps), onRain = r.car.p.rainTyre === true;
    if ((this.best(st, wet) === 'pioggia') === onRain) return false;
    const now = onRain ? st.wets : st.dry, other = onRain ? st.dry : st.wets;
    const gain = LAP_FOR_GRIP * ((other.mu * gripInWet(other, wet)) / (now.mu * gripInWet(now, wet)) - 1) * after;
    // (some are quick to come in, some wait to see)
    return gain * (this.length / this.pace(r)) > this.stopLoss(r) * (1 + 0.2 * ((k % 3) - 1));
  }

  /**
   * Whether the end of this lap is the one to change worn tyres at: what the
   * laps to come would lose on the old set, against the stop and the laps on
   * a new one; and the same with the stop put off by a lap or more.
   */
  private timeForTyres(r: Racer, k: number, rest: number): boolean {
    const after = this.totalLaps - r.laps - 1, lap = this.length / this.pace(r);
    // (the grip is that of the four tyres together: the most worn of them is not the measure of it)
    const mean = r.car.wheels.reduce((a, w) => a + w.wear, 0) / 4, perLap = mean / this.lapsOnSet(r), worn = mean + perLap * rest;
    const lost = (wear: number) => lap * LAP_FOR_GRIP * (1 / wearFactor(wear) - 1);
    const stopAfter = (n: number): number => {
      let sum = n < after ? this.stopLoss(r) : 0;
      for (let i = 0; i < after; i++) sum += lost(perLap * ((i < n ? i : i - n) + 0.5) + (i < n ? worn : 0));
      return sum;
    };
    const now = stopAfter(0) + TASTE * ((k % 3) - 1);
    for (let n = 1; n <= after; n++) if (stopAfter(n) < now) return false;
    return true;
  }

  wear(r: Racer): number {
    return Math.max(...r.car.wheels.map((w) => w.wear));
  }

  private lapsOnSet(r: Racer): number {
    return Math.max(0.5, r.service!.setLaps + r.s / this.length);
  }

  /** the speed of a car over the lap, stops apart (m/s) */
  private pace(r: Racer): number {
    const { metres, time } = r.service!;
    return time > PACE_AFTER ? Math.max(PIT_SPEED / STRAIGHT, metres / time) : USUAL_PACE;
  }

  /** how much of the set a lap takes, from the laps done on it */
  private wearPerLap(r: Racer): number {
    return this.wear(r) / this.lapsOnSet(r);
  }

  /** the laps left in the set at this pace; null when it has not done enough of them to say */
  tyreLaps(r: Racer): number | null {
    if (!r.crossedStart || r.service!.setLaps + r.s / this.length < 0.5) return null;
    return Math.max(0, 1 - this.wear(r)) / Math.max(1e-6, this.wearPerLap(r));
  }

  /** what a stop at the end of this lap would cost (s): the lane at its speed, the time stood, the lap out of it */
  stopLoss(r: Racer): number {
    return this.lane!.length * (1 / PIT_SPEED - 1 / (STRAIGHT * this.pace(r))) + OUT_LAP + this.stopTime(r);
  }

  /** a contact took `dv` m/s from this car, or it met a wall at that speed */
  knock(r: Racer, dv: number, harmless = HARMLESS_CAR): void {
    const st = r.service;
    if (!st || !this.rules.damage || dv <= harmless || st.phase !== 'pista') return;
    st.damage = Math.min(1, st.damage + (dv - harmless) / WRECK);
    this.refresh(r);
  }

  /** once per tick of the field, after everybody's place is known */
  tick(r: Racer, dt: number): void {
    const st = r.service!, { car, sim } = r;
    if (sim.hits !== st.hits) {
      st.hits = sim.hits;
      this.knock(r, sim.softHit ? 0.6 * sim.lastImpact : sim.lastImpact, HARMLESS_WALL);
    }
    if (st.phase === 'pista' && r.crossedStart) { st.metres += car.speed * dt; st.time += dt; }
    if (!Number.isFinite(st.fuel) || st.phase !== 'pista') return;
    const had = st.fuel;
    st.fuel = Math.max(0, st.fuel - ((car.speed * dt) / this.length) * (0.75 + 0.38 * car.engineLoad));
    if (had > 0 && st.fuel === 0) this.refresh(r);
  }

  /** the car went over the line: it is lighter by a lap of fuel */
  lap(r: Racer): void {
    const st = r.service!;
    st.setLaps++;
    if (this.totalLaps - r.laps <= 1) st.wanted = false; // the last lap ends at the flag, not in the pits
    if (Number.isFinite(st.fuel)) this.refresh(r);
  }

  /** whether a car can still stop: at the end of a lap that is not the last, the entry of the lane still ahead */
  canStop(r: Racer): boolean {
    if (!this.lane || r.finished !== null) return false;
    const passed = r.crossedStart && r.s > this.lane.entry + 20 ? 1 : 0;
    return this.totalLaps - r.laps - passed > 1;
  }

  /**
   * Why a car should come in at the end of this lap, null when it should not. `k`: its place in the field, so that
   * the opponents do not all come at once; `rest`: how much of the lap is still to be driven (the opponents
   * choose at the end of it, the player is told before).
   */
  reasonToStop(r: Racer, k: number, rest = 0): StopReason | null {
    const st = r.service!, after = this.totalLaps - r.laps - 1;
    if (after <= 0) return null;
    if (st.damage * after > WORTH_REPAIR) return 'danni';
    if (this.worthChanging(r, k)) return 'meteo';
    if (!this.rules.wear) return null;
    if (st.fuel - rest < 1.2 && st.fuel - rest < after) return 'benzina';
    return this.timeForTyres(r, k, rest) ? 'gomme' : null;
  }

  shouldStop(r: Racer, k: number): boolean {
    return this.reasonToStop(r, k) !== null;
  }

  /** how a car on its way in should drive: the speed for where it is, and where across the road; null when it is not */
  approach(r: Racer, braking: number): { speed: number; across: number } | null {
    const st = r.service;
    if (!this.lane || !st?.wanted || st.phase !== 'pista' || !this.canStop(r)) return null;
    const left = this.lane.toEntry(r.s), v = r.car.speed, decel = Math.max(2, Math.min(9, braking));
    if (left > 90 + Math.max(0, v * v - PIT_SPEED * PIT_SPEED) / (2 * decel)) return null;
    const hw = this.track.halfWidth(r.hint);
    return { speed: Math.sqrt(PIT_SPEED * PIT_SPEED + 2 * decel * left), across: this.lane.side * (hw - 2) };
  }

  /** the player has steered onto the strip of the lane without asking for a stop: that is asking for one */
  private drivesIn(r: Racer, into: number): boolean {
    return !r.ai && this.lane!.beside && r.crossedStart && r.finished === null && this.totalLaps - r.laps > 1
      && into < DRIVE_IN && r.car.vx > 3 && r.car.vx < DRIVE_IN_SPEED
      && r.lateral * this.lane!.side > this.track.halfWidth(r.hint) - 0.5;
  }

  /** the seconds this car will stand at the box */
  stopTime(r: Racer): number {
    const st = r.service!, repair = REPAIR_TIME * st.damage;
    if (!this.rules.wear) {
      // (the tyres stay on where they are the ones wanted: nothing has worn them)
      const fit = this.toFit(r), { mu, rainTyre: rain } = r.car.p;
      return Math.max(2, repair + (fit && (!!fit.rain !== !!rain || fit.mu !== mu) ? TYRES_TIME : 0));
    }
    return Math.max(TYRES_TIME, HOSE_TIME + (FUEL_TIME * this.toAdd(r)) / this.totalLaps) + repair;
  }

  /** laps of fuel it takes on: to the flag, and a margin */
  private toAdd(r: Racer): number {
    // (the box is before the line: the lap being ended is still to count)
    return Math.max(0, (this.totalLaps - r.laps - 1) * 1.12 + 0.15 - r.service!.fuel);
  }

  /** the work at the box is done */
  private serve(r: Racer): void {
    const st = r.service!;
    st.stops++;
    if (this.changes) {
      const fit = this.toFit(r);
      if (this.rules.wear) st.fuel += this.toAdd(r);
      st.setLaps = -1; // (the box is before the line: the lap being ended is not one of this set's)
      if (fit) {
        r.car.setTyres(fit);
        // (another compound for the dry: the driver's own touch goes on top, and it is the one to come back to)
        if (fit !== st.dry && !fit.rain) { r.refit?.(); st.dry = r.car.tyres; }
        st.mu = r.car.p.mu;
        st.next = null;
      }
      for (const w of r.car.wheels) { w.wear = 0; w.temp = r.car.p.tyreTempLo; }
      this.wearRateOf(r);
    }
    st.damage = 0;
    this.refresh(r);
  }

  /**
   * After a physics step: a car that has come to the entry is taken along the
   * lane; `k` is its box. True while the car is in the lane.
   */
  carry(r: Racer, k: number, dt: number): boolean {
    const st = r.service, lane = this.lane;
    if (!st || !lane) return false;
    const { car } = r;
    if (st.phase === 'pista') {
      const left = lane.toEntry(r.s), into = left > 3 ? this.length - left : 0;
      if (st.wanted && this.canStop(r) && into < 15) st.from = r.lateral;
      else if (this.drivesIn(r, into)) st.from = lane.origin(into, r.lateral);
      else return false;
      st.phase = 'corsia';
      st.wanted = false;
      st.u = into;
      st.v = car.speed;
      st.left = this.stopTime(r);
    }
    const box = lane.box(k);
    if (st.phase === 'box') {
      st.left -= dt;
      st.v = 0;
      if (st.left <= 0) { this.serve(r); st.phase = 'corsia'; st.left = 0; }
    } else {
      const toBox = box - st.u, stopping = st.left > 0;
      const most = stopping ? Math.min(PIT_SPEED, Math.sqrt(Math.max(0, 2 * LANE_BRAKE * toBox)) + 0.2) : PIT_SPEED;
      st.v = st.v > most ? Math.max(most, st.v - 2 * LANE_BRAKE * dt) : Math.min(most, st.v + LANE_ACCEL * dt);
      st.u += st.v * dt;
      if (stopping && st.u >= box - 0.05) { st.u = box; st.phase = 'box'; }
    }
    const { x, z, heading } = lane.pose(st.u, st.from);
    car.x = x; car.z = z; car.heading = heading;
    car.vx = st.v; car.vy = 0; car.yawRate = 0;
    for (const w of car.wheels) w.omega = st.v / car.p.wheelRadius;
    if (st.phase === 'corsia' && st.u >= lane.length) {
      st.phase = 'pista';
      return false;
    }
    return true;
  }
}
