import { Car, type CarInput } from './physics/car';
import { Sim } from './sim';
import { AI_TICK_STEPS, Autopilot } from './ai/autopilot';
import type { CarEntry } from './cars';
import { applyDriver, DRIVERS, type DriverEntry } from './drivers';
import type { Track } from './track/track';
import { applySlipstream } from './slipstream';
import { TimingLine } from './track/timing';

/**
 * A race against AI cars: grid + countdown, overtaking decisions,
 * car-to-car contacts, laps, positions and the finish.
 * Racer 0 is the player (its controls come from outside).
 */
export interface Racer {
  name: string;
  entry: CarEntry;
  driver: DriverEntry;
  car: Car;
  sim: Sim;
  ai: Autopilot | null;
  ctl: CarInput;
  hint: number;
  s: number;
  lateral: number;
  lastS: number;
  crossedStart: boolean;
  halfway: boolean;
  laps: number;
  lapStart: number;
  best: number | null;
  /** race time at the finish, penalty included; null while racing */
  finished: number | null;
  /** seconds added to the race time for shortcuts (the player; see RaceField.penalise) */
  penalty: number;
  /** the start line, watched at every physics step: laps and the finish are timed inside the step, not at the frame */
  line: TimingLine;
  /** line offset this AI prefers (variety) */
  baseOffset: number;
  /** AI skill, 0..1 of the autopilot's full pace (null = the player) */
  skill: number | null;
  /** line colour of the opponent's car (they all drive the player's model) */
  color?: number;
  /** racecraft 0..1 (difficulty) */
  craft: number;
}

// waiting on the grid: handbrake (holding the brake at a standstill would engage reverse)
const IDLE: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
export const COUNTDOWN = 3.5;

export type Difficulty = 'facile' | 'medio' | 'difficile';

export interface Level {
  /** grip share of the slowest and of the fastest opponent (of the autopilot's theoretical grip) */
  min: number;
  max: number;
  /** racecraft 0..1: how far ahead they plan a pass, how quickly they change line, how close they follow */
  craft: number;
  /** deceleration planned on a straight (g at the reference grip): lower = brakes earlier */
  straightBrakingG: number;
}

/**
 * Difficulty: what it takes to win, measured against the car's reference AI
 * lap of that track (the one in CLASSIFICHE, grip share 0.68). The lap time
 * moves slowly with the grip share, so the levels are far apart on purpose.
 * Laps alone on the track at Zandvoort, Monaco, Monza and Albert Park, from
 * the Mini to the F2004, slower than the reference by:
 *
 *   facile      0.34-0.42   15-25% the slowest, 10-16% the fastest (to 31% and
 *                           21% with a Formula 1 car at Zandvoort): a tidy,
 *                           unhurried lap wins; they brake early
 *   medio       0.48-0.58   7-11% the slowest, 3-5% the fastest (to 15% and
 *                           7%): it takes a good lap
 *   difficile   0.60-0.70   2-5% the slowest; the fastest is 1% quicker than
 *                           the reference: it takes a lap at the reference
 *
 * Each level is a pack, not a procession: the slowest car laps within 8% of
 * the fastest one, so in a short race the leader stays in sight. One lap with
 * the F40 from the back of the grid, the player a driver of the field at a
 * 0.50 share (a lap about 8% off the reference): the win by 3 s at Monaco, 7
 * at Monza, 11 at Suzuka, the last car 9, 15 and 26 s behind; with the bands
 * of before (facile 0.26-0.38, medio 0.42-0.58) by 13 s at Monaco, the last
 * car 32 s behind. FACILE does not go faster than 0.42: from 0.44 that same
 * driver is held behind the pack for the whole lap of Monaco and comes third.
 * The pace of a rival is fixed for the race: nobody waits for the player or
 * is pulled along behind them.
 *
 * The hard level stops at the reference's own pace and braking on purpose:
 * past it the autopilot crashes more than it gains (at 0.74 with later
 * braking 9 cars of 50 touch a wall at Albert Park, 24 at Jeddah, 29 leave the
 * road at Spa, for 1% of lap time), and a rival in the wall is not a harder
 * race. What makes it hard besides the pace is racecraft.
 * tests/difficulty.test.ts keeps these bands true.
 */
export const DIFFICULTY: Record<Difficulty, Level> = {
  facile: { min: 0.34, max: 0.42, craft: 0, straightBrakingG: 0.6 },
  medio: { min: 0.48, max: 0.58, craft: 0.5, straightBrakingG: 0.8 },
  difficile: { min: 0.60, max: 0.70, craft: 1, straightBrakingG: 0.85 },
};
/** grip share of opponent `k` of `n` on the grid: the slowest starts in front, the fastest right ahead of the player */
export function rivalSkill(level: Level, k: number, n: number): number {
  return level.min + (level.max - level.min) * (n > 1 ? k / (n - 1) : 0.5);
}
/** the driver of an opponent: the autopilot at that grip share (times the car's own caution) */
export function tuneRival(ai: Autopilot, level: Level, skill: number, aiPace = 1): void {
  ai.aggression = skill * aiPace;
  ai.straightBrakingG = level.straightBrakingG;
}
/**
 * How much of the level's pace the opponents use with a car on a track: all of
 * it, or 85% where the car's own reference lap there left the road or touched
 * a wall (measured: easing off cleans up more than half of those laps; the
 * others are cars the autopilot cannot drive tidily at any pace).
 */
export function rivalPace(referenceLap: { lap: number | null; clean: boolean } | undefined): number {
  return referenceLap && (referenceLap.lap === null || !referenceLap.clean) ? 0.85 : 1;
}
/** pace of a car that has taken the flag and is driving round (grip share) */
const COOL_DOWN = 0.35;
/** nose to tail of a car, and how far apart two cars must be sideways to pass each other (m) */
const CAR_LENGTH = 4.4;
const CAR_CLEAR = 2.3;
/** the room kept between two cars side by side, centre to centre (m) */
const ALONGSIDE = 3.2;
/** the fastest pace of any level (100% in the results) */
export const SKILL_MAX = DIFFICULTY.difficile.max;
/** opponents' line colours: bright and different from each other */
export const RIVAL_COLORS = [0x7fd0ff, 0xffd23f, 0xb6ff4a, 0xc58bff, 0xff9a3c, 0xff7ab8];

export class RaceField {
  readonly racers: Racer[] = [];
  /** race clock (s); negative during the countdown */
  t = -COUNTDOWN;
  /** hardest contact the player took since last read (m/s of speed change) */
  playerHit = 0;
  private events: string[] = [];
  /** physics steps left before the next tick */
  private sinceTick = 0;

  constructor(
    readonly track: Track,
    player: { car: Car; sim: Sim; entry: CarEntry; driver?: DriverEntry },
    opponents: number,
    readonly totalLaps: number,
    /** AI drivers in grid order; default: random, all different from the player's */
    aiDrivers?: DriverEntry[],
    readonly difficulty: Difficulty = 'facile',
    /**
     * Share of the level's pace the opponents drive at (1 = all of it): below 1 where
     * the autopilot is known to struggle with this car on this track (see `rivalPace`).
     */
    readonly pace = 1,
    /**
     * The grip share of each opponent, in grid order: a championship round gives its rivals the
     * pace of their form of the day (inside the level's band). Default: spread over the band (rivalSkill).
     */
    skills?: readonly number[],
  ) {
    const level = DIFFICULTY[difficulty] ?? DIFFICULTY.facile;
    const mk = (name: string, entry: CarEntry, driver: DriverEntry, car: Car, sim: Sim, ai: Autopilot | null, baseOffset: number): Racer => ({
      name, entry, driver, car, sim, ai, ctl: IDLE, hint: -1, s: 0, lateral: 0, lastS: 0, crossedStart: false,
      halfway: false, laps: 0, lapStart: 0, best: null, finished: null, penalty: 0, baseOffset, skill: null, craft: 0,
      line: new TimingLine(track, 0),
    });
    // AI cars: all the player's own model, so the race is about the drivers:
    // each with a different skill (share of the autopilot's pace), spread from
    // the slowest to the fastest, and its own colour
    const playerDriver = player.driver ?? DRIVERS[0];
    // each AI gets a different driver (not the player's), with its car bonus
    const drivers = aiDrivers ?? DRIVERS.filter((d) => d !== playerDriver)
      .map((d) => ({ d, r: Math.random() }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.d);
    const entry = player.entry;
    for (let k = 0; k < opponents; k++) {
      const driver = drivers[k % drivers.length];
      const car = new Car(entry.params);
      applyDriver(car, driver);
      const sim = new Sim(car, track);
      sim.autoReverse = true; // AI only: back away from a wall instead of staying pinned
      const ai = new Autopilot(track);
      const skill = skills?.[k] ?? rivalSkill(level, k, opponents);
      tuneRival(ai, level, skill, (entry.aiPace ?? 1) * pace);
      const r = mk(driver.short, entry, driver, car, sim, ai, ((k % 3) - 1) * 1.2);
      r.skill = skill;
      r.craft = level.craft;
      r.color = RIVAL_COLORS[k % RIVAL_COLORS.length];
      this.racers.push(r);
    }
    this.racers.push(mk('TU', player.entry, playerDriver, player.car, player.sim, null, 0));
    // the player starts at the back of the grid
    this.racers.unshift(this.racers.pop()!);
    this.grid();
  }

  get player(): Racer {
    return this.racers[0];
  }

  /** grid behind the line: two columns, 8 m apart, AI ahead, player last */
  grid(): void {
    const order = [...this.racers.slice(1), this.racers[0]];
    order.forEach((r, k) => {
      const i = this.track.indexAtS(this.track.length - 12 - 8 * k);
      const smp = this.track.samples[i];
      const lat = (k % 2 === 0 ? 1 : -1) * smp.hw * 0.45;
      // the car stands on this part of the lap (where the lap passes over itself, the nearest one is a guess)
      r.sim.seedGround(i);
      r.car.reset(smp.x + smp.nx * lat, smp.z + smp.nz * lat, this.track.headingAt(i));
      r.hint = i;
      r.lastS = smp.s;
      r.s = smp.s;
      r.line.reset();
    });
  }

  get started(): boolean {
    return this.t >= 0;
  }

  /** distance covered since the start line (for positions) */
  progress(r: Racer): number {
    if (r.finished !== null) return this.totalLaps * this.track.length + 1e6 - r.finished;
    return r.crossedStart ? r.laps * this.track.length + r.s : r.s - this.track.length;
  }

  /**
   * A time penalty for the player (a shortcut): added to the race time at the
   * flag, so a rival that comes in within it finishes ahead. Nothing before
   * the start or after the flag.
   */
  penalise(seconds: number): void {
    const p = this.player;
    if (this.started && p.finished === null) p.penalty += seconds;
  }

  standings(): Racer[] {
    return [...this.racers].sort((a, b) => this.progress(b) - this.progress(a));
  }

  /** events since the last call, for the HUD: 'lap:N', 'player-finish', 'finish:NAME' */
  frame(): string[] {
    return this.events.splice(0);
  }

  /**
   * The field's own clock tick, every AI_TICK_STEPS physics steps: where each
   * car is, laps and flags, and the AI's decisions. It runs on the simulation
   * clock, not on the rendered frames: the opponents drive the same race at
   * 30, 60 or 144 Hz, and the same way as in the reference laps.
   */
  private tick(dt: number): void {
    const L = this.track.length;
    for (const r of this.racers) {
      const q = this.track.closest(r.car.x, r.car.z, r.hint);
      r.hint = q.index;
      r.s = q.s;
      r.lateral = q.lateral;
      if (r.lastS > 0.8 * L && q.s < 0.2 * L && this.started) {
        // the instant the timing line saw, when it belongs to this crossing; else the tick's clock
        const seen = r.line.crossedAt;
        const at = seen !== null && this.t - seen < 0.25 && (!r.crossedStart || seen > r.lapStart) ? seen : this.t;
        if (!r.crossedStart) {
          r.crossedStart = true;
          r.lapStart = at;
        } else if (r.halfway && r.finished === null) {
          const lap = at - r.lapStart;
          r.best = r.best === null ? lap : Math.min(r.best, lap);
          r.laps++;
          r.lapStart = at;
          if (r.laps >= this.totalLaps) {
            r.finished = at + r.penalty;
            // the race is over for this car: it drives round at an easy pace
            if (r.ai) r.ai.aggression = Math.min(r.ai.aggression, COOL_DOWN);
            this.events.push(r === this.player ? 'player-finish' : `finish:${r.name}`);
          } else if (r === this.player) {
            this.events.push(`lap:${r.laps + 1}`);
          }
        }
        r.halfway = false;
      }
      if (q.s > 0.4 * L && q.s < 0.6 * L) r.halfway = true;
      r.lastS = q.s;
    }
    for (const r of this.racers) if (r.ai) this.decide(r, dt);
  }

  /**
   * Traffic, in this order of importance:
   *  - never drive into the back of a car on our path: brake down to its speed
   *    within the gap, keeping a driver's reaction time in hand;
   *  - side by side, hold our side of the other car instead of turning in on it;
   *  - pick a line clear of every slower car ahead (all of them at once: the way
   *    round one must not end in the back of another); if there is none, follow.
   */
  private decide(r: Racer, dt: number): void {
    const ai = r.ai!;
    const L = this.track.length;
    const lim = this.track.samples[r.hint].hw - 1.4;
    const v = r.car.speed;
    // the deceleration to count on behind another car: well inside the one planned for a corner
    const decel = 0.7 * ai.plannedBraking(r.car);
    // better racecraft follows closer (in the slipstream) and sees a pass coming from further back
    const headway = 0.3 - 0.12 * r.craft;
    const sight = 28 + 17 * r.craft;
    let hold: number | null = null;
    /** lateral positions of the slower cars ahead */
    const slower: number[] = [];
    ai.speedCap = Infinity;
    for (const o of this.racers) {
      if (o === r) continue;
      let ahead = o.s - r.s;
      if (ahead < -L / 2) ahead += L;
      if (ahead > L / 2) ahead -= L;
      // alongside (or just past it: its nose is still there): hold our side, a car's width apart
      if (ahead < CAR_LENGTH + 1.5 && ahead > -CAR_LENGTH - 3 && Math.abs(r.lateral - o.lateral) < ALONGSIDE) {
        const side = r.lateral >= o.lateral ? 1 : -1;
        hold = Math.max(-lim, Math.min(lim, o.lateral + side * ALONGSIDE));
      }
      if (ahead <= 0.5) continue;
      // its speed along the road (a car spun across the track is a standing obstacle)
      const vo = Math.max(0, o.car.vx);
      const closing = Math.max(0, v - vo);
      if (ahead > sight + (closing * closing) / (2 * decel) + 2.5 * closing) continue;
      // on our path right now: the speed from which we can still slow to its own within the gap
      if (Math.abs(o.lateral - r.lateral) < CAR_CLEAR) {
        const gap = ahead - CAR_LENGTH - 1 - headway * v;
        ai.speedCap = Math.min(ai.speedCap, Math.max(3, Math.sqrt(vo * vo + 2 * decel * Math.max(0, gap))));
      }
      // a car to get past, unless it is pulling away anyway
      if (ahead > 2 && ahead <= sight + 2.5 * closing && o.car.speed <= v + 1.5) slower.push(o.lateral);
    }
    // the line: our own if it is clear, else the clear one nearest to where we are (a pass
    // once begun is carried on), else behind the cars ahead, where the gap rule above holds us
    const clear = (x: number) => slower.every((lat) => Math.abs(lat - x) >= ALONGSIDE - 0.3);
    let target = r.baseOffset;
    if (!clear(target)) {
      target = ai.offset;
      let best = Infinity;
      for (const lat of slower) {
        for (const x of [lat - ALONGSIDE, lat + ALONGSIDE]) {
          const d = Math.abs(x - r.lateral);
          if (Math.abs(x) <= lim && clear(x) && d < best) { best = d; target = x; }
        }
      }
    }
    const rate = (1.2 + 1.2 * r.craft) * dt; // m per tick: smooth lane change, quicker with racecraft
    ai.offset += Math.max(-rate, Math.min(rate, (hold ?? target) - ai.offset));
    r.ctl = this.started ? ai.drive(r.car, r.hint, dt) : IDLE;
  }

  /**
   * One physics step of the race: the clock (countdown included), the AI cars
   * (the player's is stepped by the game, before this), contacts, slipstream.
   */
  step(dt: number): void {
    // the countdown ends on a step, not on a frame: everybody leaves at the same instant
    this.t = this.started ? this.t + dt : Math.min(0, this.t + dt);
    if (this.sinceTick <= 0) {
      this.tick(AI_TICK_STEPS * dt);
      this.sinceTick = AI_TICK_STEPS;
    }
    this.sinceTick--;
    for (const r of this.racers) if (r.ai) r.sim.step(dt, r.ctl);
    const cars = this.racers.map((r) => r.car);
    const me = this.player.car;
    collideCars(cars, (a, b, dv) => { if (a === me || b === me) this.playerHit = Math.max(this.playerHit, dv); });
    applySlipstream(cars);
    if (this.started) for (const r of this.racers) r.line.step(r.car.x, r.car.z, this.t);
  }
}

/** cars further apart than this in height are on two levels of a crossing (m): a deck is 0.9 m thick over a car's height */
const LEVEL_APART = 2;

/**
 * Car-to-car contacts: each car is two circles (front/rear). Overlaps are
 * pushed apart and the normal velocities exchanged with low restitution
 * (mass-weighted), plus a small yaw kick from the off-centre hit.
 */
export function collideCars(cars: Car[], onHit?: (a: Car, b: Car, dv: number) => void): number {
  const R = 0.95, OFF = 1.15, e = 0.2;
  let contacts = 0;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 36) continue;
      // one on a bridge, the other on the road under it
      if (Math.abs(a.bodyY - b.bodyY) > LEVEL_APART) continue;
      for (const oa of [OFF, -OFF]) {
        for (const ob of [OFF, -OFF]) {
          const ax = a.x + Math.sin(a.heading) * oa, az = a.z + Math.cos(a.heading) * oa;
          const bx = b.x + Math.sin(b.heading) * ob, bz = b.z + Math.cos(b.heading) * ob;
          const dx = bx - ax, dz = bz - az;
          const d = Math.hypot(dx, dz);
          if (d >= 2 * R || d < 1e-6) continue;
          contacts++;
          const nx = dx / d, nz = dz / d;
          const ma = a.p.mass, mb = b.p.mass;
          const over = 2 * R - d;
          a.x -= nx * over * (mb / (ma + mb)); a.z -= nz * over * (mb / (ma + mb));
          b.x += nx * over * (ma / (ma + mb)); b.z += nz * over * (ma / (ma + mb));
          const [vax, vaz] = a.velocityWorld(), [vbx, vbz] = b.velocityWorld();
          const vrel = (vbx - vax) * nx + (vbz - vaz) * nz;
          if (vrel >= 0) continue;
          const J = (-(1 + e) * vrel) / (1 / ma + 1 / mb);
          a.setVelocityWorld(vax - (J / ma) * nx, vaz - (J / ma) * nz);
          b.setVelocityWorld(vbx + (J / mb) * nx, vbz + (J / mb) * nz);
          // speed change felt by the lighter car (for the gamepad rumble)
          onHit?.(a, b, J / Math.min(ma, mb));
          // yaw kick: lever arm along the car × impulse (scaled down: tyres resist)
          a.yawRate -= (0.3 * oa * J * (Math.sin(a.heading) * nz - Math.cos(a.heading) * nx)) / a.p.Iz;
          b.yawRate += (0.3 * ob * J * (Math.sin(b.heading) * nz - Math.cos(b.heading) * nx)) / b.p.Iz;
        }
      }
    }
  }
  return contacts;
}
