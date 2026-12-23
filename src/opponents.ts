import { Car, type CarInput } from './physics/car';
import { Sim } from './sim';
import { Autopilot } from './ai/autopilot';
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
  /** race time at the finish, null while racing */
  finished: number | null;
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

/**
 * Difficulty: the opponents' pace (share of the theoretical grip they use,
 * spread from the slowest to the fastest) and their racecraft (0..1): how
 * far ahead they plan an overtake, how quickly they change line, how close
 * they follow. Past ~0.82 the autopilot only crashes more (measured: laps
 * get slower, wall hits multiply), so the hard level is mostly racecraft
 * and later straight-line braking.
 */
export const DIFFICULTY: Record<Difficulty, { min: number; max: number; craft: number; straightBrakingG: number }> = {
  facile: { min: 0.56, max: 0.72, craft: 0, straightBrakingG: 0.85 },
  medio: { min: 0.64, max: 0.78, craft: 0.5, straightBrakingG: 0.9 },
  difficile: { min: 0.72, max: 0.82, craft: 1, straightBrakingG: 0.98 },
};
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

  constructor(
    readonly track: Track,
    player: { car: Car; sim: Sim; entry: CarEntry; driver?: DriverEntry },
    opponents: number,
    readonly totalLaps: number,
    /** AI drivers in grid order; default: random, all different from the player's */
    aiDrivers?: DriverEntry[],
    readonly difficulty: Difficulty = 'facile',
  ) {
    const level = DIFFICULTY[difficulty] ?? DIFFICULTY.facile;
    const mk = (name: string, entry: CarEntry, driver: DriverEntry, car: Car, sim: Sim, ai: Autopilot | null, baseOffset: number): Racer => ({
      name, entry, driver, car, sim, ai, ctl: IDLE, hint: -1, s: 0, lateral: 0, lastS: 0, crossedStart: false,
      halfway: false, laps: 0, lapStart: 0, best: null, finished: null, baseOffset, skill: null, craft: 0,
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
      const skill = level.min + (level.max - level.min) * (opponents > 1 ? k / (opponents - 1) : 0.5);
      ai.aggression = skill * (entry.aiPace ?? 1);
      ai.straightBrakingG = level.straightBrakingG;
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

  standings(): Racer[] {
    return [...this.racers].sort((a, b) => this.progress(b) - this.progress(a));
  }

  /** per rendered frame: AI decisions + lap bookkeeping. Returns events for the HUD. */
  frame(dt: number): string[] {
    const events: string[] = [];
    const L = this.track.length;
    for (const r of this.racers) {
      const q = this.track.closest(r.car.x, r.car.z, r.hint);
      r.hint = q.index;
      r.s = q.s;
      r.lateral = q.lateral;
      if (r.lastS > 0.8 * L && q.s < 0.2 * L && this.started) {
        // the instant the timing line saw, when it belongs to this crossing; else the frame's clock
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
            r.finished = at;
            events.push(r === this.player ? 'player-finish' : `finish:${r.name}`);
          } else if (r === this.player) {
            events.push(`lap:${r.laps + 1}`);
          }
        }
        r.halfway = false;
      }
      if (q.s > 0.4 * L && q.s < 0.6 * L) r.halfway = true;
      r.lastS = q.s;
    }
    for (const r of this.racers) if (r.ai) this.decide(r, dt);
    return events;
  }

  /** overtaking: move aside from a slower car ahead, or follow it if there's no room */
  private decide(r: Racer, dt: number): void {
    const ai = r.ai!;
    const L = this.track.length;
    const hw = this.track.samples[r.hint].hw;
    let target = r.baseOffset;
    ai.speedCap = Infinity;
    for (const o of this.racers) {
      if (o === r) continue;
      let ahead = o.s - r.s;
      if (ahead < -L / 2) ahead += L;
      if (ahead > L / 2) ahead -= L;
      // better racecraft: sees the move coming from further back
      if (ahead <= 2 || ahead > 28 + 17 * r.craft) continue;
      if (Math.abs(o.lateral - ai.offset) > 2.6) continue; // not in our way
      if (o.car.speed > r.car.speed + 1.5) continue; // pulling away anyway
      // pass on the side with more room
      const passLeft = o.lateral - 3.2, passRight = o.lateral + 3.2;
      const roomRight = passLeft > -hw + 1.4, roomLeft = passRight < hw - 1.4;
      if (roomLeft && (o.lateral <= 0 || !roomRight)) target = passRight;
      else if (roomRight) target = passLeft;
      else ai.speedCap = Math.max(5, o.car.speed - 0.5 + 0.4 * r.craft); // no room: follow (closer with racecraft, in the slipstream)
    }
    const rate = (1.2 + 1.2 * r.craft) * dt; // m per frame: smooth lane change, quicker with racecraft
    ai.offset += Math.max(-rate, Math.min(rate, target - ai.offset));
    r.ctl = this.started && r.finished === null ? ai.drive(r.car, r.hint, dt) : r.finished !== null ? ai.drive(r.car, r.hint, dt) : IDLE;
  }

  /** one physics step for the AI cars (the player is stepped by the game) + contacts */
  step(dt: number): void {
    if (this.started) this.t += dt;
    for (const r of this.racers) if (r.ai) r.sim.step(dt, r.ctl);
    const cars = this.racers.map((r) => r.car);
    const me = this.player.car;
    collideCars(cars, (a, b, dv) => { if (a === me || b === me) this.playerHit = Math.max(this.playerHit, dv); });
    applySlipstream(cars);
    if (this.started) for (const r of this.racers) r.line.step(r.car.x, r.car.z, this.t);
  }

  /** advance the countdown clock while nobody moves */
  tickCountdown(dt: number): void {
    if (!this.started) this.t = Math.min(0, this.t + dt);
  }
}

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
