import { Car, type CarInput } from './physics/car';
import { Sim } from './sim';
import { AI_TICK_STEPS, Autopilot, REFERENCE_BRAKING, REFERENCE_SHARE } from './ai/autopilot';
import type { Difficulty } from './difficulty';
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
  /** how fast it is moving across the road (m/s, + = left) */
  drift: number;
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
  /** AI skill, 0..1 of the autopilot's full pace (null = the player) */
  skill: number | null;
  /** line colour of the opponent's car (they all drive the player's model) */
  color?: number;
  /** racecraft 0..1 (difficulty) */
  craft: number;
  /** the furthest point of the road it has got to (m along the lap), and how long ago (s): see RaceField.recover */
  furthest: number;
  stranded: number;
  /** times it had to be put back on the road */
  resets: number;
}

// waiting on the grid: handbrake (holding the brake at a standstill would engage reverse)
const IDLE: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
export const COUNTDOWN = 3.5;

export { DIFFICULTIES, type Difficulty } from './difficulty';

export interface Level {
  /** pace of the slowest and of the fastest opponent: the share of the car's limit they plan with (Autopilot.aggression) */
  min: number;
  max: number;
  /** racecraft 0..1: how far ahead they plan a pass, how quickly they change line, how close they follow */
  craft: number;
  /** share of the car's braking limit they plan with: lower = they brake earlier */
  braking: number;
}

/**
 * Difficulty: what it takes to win, measured against the LIMIT of the car on
 * that track: the lap of a point mass with the car's grip and power on the
 * racing line (limitLap in lapSim.ts). The autopilot at the whole of the limit
 * laps 1 to 3% off it, a little more between the walls of Monaco. It is a mark,
 * not a wall: worked out another way (the car measured on a skid pad, the line
 * searched for the shortest time) the limit comes out within about 1% of this one for most cars,
 * and somebody using the kerbs has another 1% to find.
 * A level is the band of the limit its rivals plan with, the fastest on pole and
 * the slowest right ahead of the player. Laps alone on the track, seven cars from
 * the Mini to the F2004 at Monza, Monaco, Spa, Suzuka, Albert Park, Jeddah and
 * Zandvoort, slower than the limit by:
 *
 *   facile      the fastest 24 to 54% (most pairs 32 to 46%), the slowest 34 to 71%
 *   medio       the fastest  7 to 16% (most pairs  9 to 15%), the slowest 11 to 25%
 *   difficile   the fastest  2 to 6.5% (most pairs 3 to 5.5%), the slowest  4 to  8%
 *   esperto     the fastest  1 to 6% (most pairs 2 to 4%), the slowest  1 to  6%
 *
 * (the widest gaps are the cars with wings, whose grip grows with the speed
 * they are not using, and Monaco, where the walls take a margin from everybody:
 * the F2004 there is the furthest off of the fastest, 6.5% on DIFFICILE and 5.7% on ESPERTO.)
 * In player terms: FACILE is won from the back by a tidy lap in no hurry, 20 to
 * 30% off the limit; MEDIO is a race for a player who laps 5 to 9% off it and has
 * to get past them; DIFFICILE for one within 2 to 4%, whose three laps on a clear
 * road take what the winner's take, give or take 4 seconds: the traffic on the way
 * from the back of the grid decides. ESPERTO's fastest driver is the one of the
 * reference laps (CLASSIFICHE), as fast as the autopilot laps clean with every
 * car on every track.
 *
 * The pace of a rival is fixed for the race: nobody waits for the player or is
 * pulled along behind them.
 * tests/difficulty.test.ts keeps these bands true.
 */
export const DIFFICULTY: Record<Difficulty, Level> = {
  facile: { min: 0.38, max: 0.46, craft: 0, braking: 0.55 },
  medio: { min: 0.64, max: 0.74, craft: 0.4, braking: 0.82 },
  difficile: { min: 0.86, max: 0.92, craft: 0.75, braking: 0.93 },
  esperto: { min: 0.94, max: REFERENCE_SHARE, craft: 1, braking: REFERENCE_BRAKING },
};
/**
 * Pace of opponent `k` of `n` on the grid: as after a qualifying, the fastest on pole and the slowest
 * right ahead of the player. The cars are identical, so a faster driver behind a slower one stays there:
 * the other way round the whole field laps at the pace of its slowest, and the level is a softer one
 * than its laps say.
 */
export function rivalSkill(level: Level, k: number, n: number): number {
  return level.max - (level.max - level.min) * (n > 1 ? k / (n - 1) : 0.5);
}
/** the driver of an opponent: the autopilot at that pace (`pace`: see rivalPace) */
export function tuneRival(ai: Autopilot, level: Level, skill: number, pace = 1): void {
  ai.aggression = skill * pace;
  ai.braking = level.braking;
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
/** pace of a car that has taken the flag and is driving round (share of the limit) */
const COOL_DOWN = 0.35;
/** nose to tail of a car, and how far apart two cars must be sideways to pass each other (m) */
const CAR_LENGTH = 4.4;
const CAR_CLEAR = 2.3;
/** the room kept between two cars side by side, centre to centre (m) */
const ALONGSIDE = 3.2;
/** slower than this nobody waits for anybody: two cars leaning on each other would stop there (m/s) */
const CRAWL = 10;
/** two cars side by side at the edge of the road can do with this much less than that (m) */
const SQUEEZE = 0.6;
/** from how much further to the side than that a car beside us is watched (m) */
const ALONGSIDE_WATCH = 1.5;
/** how much quicker a car changes line where there is no bend about */
const ON_STRAIGHT = 1.8;
/** and how much slower while it brakes: a car moved across with the weight on its nose loses the rear */
const ON_THE_BRAKES = 0.3;
/** how fast a car moves over to keep that room (m/s) */
const GIVE_ROOM = 6;
/** nearer than this a car ahead is in the way where it is on the road, whatever line it is on (m) */
const NEARBY = 12;
/** how far ahead in time two cars coming together are seen (s) */
const SOON = 0.5;
/** a car this far ahead of us or more is ahead, not alongside (m, centre to centre) */
const OVERLAP = 2.2;
/** a bend that takes more than this share of the car's grip at the speed of the lap is taken one car at a time */
const ONE_AT_A_TIME = 0.5;
/** a car that takes a bend this much slower than we would is passed there too, not only where the road is straight */
const MUCH_SLOWER = 1.06;
/** a car right ahead holds us up when our own lap would be this much faster there (m/s) */
const HELD_UP = 1.5;
/**
 * A rival that has got nowhere for this long (s) is put back on the road like the player who presses R. By then it
 * has tried what a driver can: turning round and backing away from a wall take 5 to 10 seconds, and a car that is
 * crawling back over the grass is getting somewhere.
 */
const STRANDED_AFTER = 12;
/** getting somewhere: this much further round the lap than before (m) */
const GETTING_ON = 3;
/** nobody is put down in front of a car: the road there has to be free this far behind, for this many seconds of the car that comes, and ahead (m) */
const CLEAR_BEHIND = 15;
const CLEAR_TIME = 5;
const CLEAR_AHEAD = 12;
/** the fastest pace of any level (100% in the results) */
export const SKILL_MAX = DIFFICULTY.esperto.max;
/** opponents' line colours: bright and different from each other */
export const RIVAL_COLORS = [0x7fd0ff, 0xffd23f, 0xb6ff4a, 0xc58bff, 0xff9a3c, 0xff7ab8];

export class RaceField {
  readonly racers: Racer[] = [];
  /** race clock (s); negative during the countdown */
  t = -COUNTDOWN;
  /** hardest contact the player took since last read (m/s of speed change) */
  playerHit = 0;
  /** hardest contact between any two cars since last read (m/s of speed change) */
  hardestHit = 0;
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
    const mk = (name: string, entry: CarEntry, driver: DriverEntry, car: Car, sim: Sim, ai: Autopilot | null): Racer => ({
      name, entry, driver, car, sim, ai, ctl: IDLE, hint: -1, s: 0, lateral: 0, drift: 0, lastS: 0, crossedStart: false,
      halfway: false, laps: 0, lapStart: 0, best: null, finished: null, penalty: 0, skill: null, craft: 0,
      furthest: 0, stranded: 0, resets: 0,
      line: new TimingLine(track, 0),
    });
    // AI cars: all the player's own model, so the race is about the drivers:
    // each with a different skill (the share of the car's limit it drives at),
    // spread from the fastest to the slowest, and its own colour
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
      tuneRival(ai, level, skill, pace);
      const r = mk(driver.short, entry, driver, car, sim, ai);
      r.skill = skill;
      r.craft = level.craft;
      r.color = RIVAL_COLORS[k % RIVAL_COLORS.length];
      this.racers.push(r);
    }
    this.racers.push(mk('TU', player.entry, playerDriver, player.car, player.sim, null));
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
      r.furthest = smp.s;
      r.stranded = 0;
      // an opponent leaves its grid slot straight ahead, and comes over to the racing line from there
      if (r.ai) r.ai.offset = lat - r.ai.line.offset[i];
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
      r.drift = this.started ? (q.lateral - r.lateral) / dt : 0;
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
    for (const r of this.racers) if (r.ai) {
      if (this.started) this.recover(r, dt);
      this.decide(r, dt);
    }
  }

  /**
   * A rival that cannot get back by itself (off the road beside the Suzuka crossover it can end up in the cutting
   * under the deck, with its own road above it) does what the player does: back on the road at the same point of the
   * lap, standing still, facing the right way, the tyres as they were. It has lost the time it was stuck and starts
   * from nothing; it waits for a gap in the traffic.
   */
  private recover(r: Racer, dt: number): void {
    const L = this.track.length;
    /** how far along the lap from here a place is (m, - = behind) */
    const from = (here: number, there: number) => ((((there - here) % L) + 1.5 * L) % L) - L / 2;
    if (from(r.furthest, r.s) > GETTING_ON) {
      r.furthest = r.s;
      r.stranded = 0;
      return;
    }
    r.stranded += dt;
    if (r.stranded < STRANDED_AFTER) return;
    const i = r.hint, smp = this.track.samples[i];
    for (const o of this.racers) {
      if (o === r) continue;
      const ahead = from(smp.s, o.s);
      if (ahead > -CLEAR_BEHIND - CLEAR_TIME * Math.max(0, o.car.vx) && ahead < CLEAR_AHEAD) return;
    }
    const temps = r.car.wheels.map((w) => w.temp);
    r.sim.seedGround(i);
    r.car.reset(smp.x, smp.z, this.track.headingAt(i));
    r.car.wheels.forEach((w, k) => { w.temp = temps[k]; });
    r.ai!.offset = -r.ai!.line.offset[i];
    r.s = r.lastS = smp.s;
    r.lateral = r.drift = 0;
    r.furthest = smp.s;
    r.stranded = 0;
    r.resets++;
  }

  /**
   * Traffic, in this order of importance:
   *  - never drive into the back of a car on our path: brake down to its speed
   *    within the gap, keeping a driver's reaction time in hand;
   *  - side by side, hold our side of the other car instead of turning in on it;
   *  - behind a car we are catching or that holds us up, pick a way past clear
   *    of every such car ahead (all of them at once: the way round one must not
   *    end in the back of another), where the road has the room for it beside
   *    them; if there is none, follow. A car ahead at our own pace is followed
   *    on the racing line, in its slipstream.
   * Every car drives the racing line, which crosses the road from corner to
   * corner: where the cars are is compared as how far each is to the side of
   * the line at its own place (and across the road itself when side by side).
   */
  private decide(r: Racer, dt: number): void {
    const ai = r.ai!;
    const L = this.track.length;
    const line = ai.line;
    const lineHere = line.offset[r.hint], lim = line.room[r.hint];
    const v = r.car.speed;
    // the deceleration to count on behind another car: well inside the one planned for a corner
    const decel = 0.7 * ai.plannedBraking(r.car);
    // better racecraft follows closer (in the slipstream) and sees a pass coming from further back
    const headway = 0.3 - 0.12 * r.craft;
    const sight = 28 + 17 * r.craft;
    /** how far to the side of the line this car is */
    const mine = r.lateral - lineHere;
    /** the speed the lap would have here with nobody ahead */
    const free = ai.plannedSpeed(r.car, r.hint);
    // beside another car: the side of it we are on, and how near it we may come (offsets from the line)
    let atLeast = -Infinity, atMost = Infinity;
    /** the cars to get past: how far to the side of the line each is, and the line and the room of the road there */
    const slower: { side: number; line: number; room: number }[] = [];
    ai.speedCap = Infinity;
    // a bend in the next second and a half: the line crosses the road there, there is room for one
    let bend = false;
    for (let j = 0, reach = Math.round((v * 1.5 * line.k.length) / L); j <= reach && !bend; j += 2) bend = ai.cornering(r.car, (r.hint + j) % line.k.length) > ONE_AT_A_TIME;
    for (const o of this.racers) {
      if (o === r) continue;
      let ahead = o.s - r.s;
      if (ahead < -L / 2) ahead += L;
      if (ahead > L / 2) ahead -= L;
      // its speed along the road (a car spun across the track is a standing obstacle)
      const vo = Math.max(0, o.car.vx);
      const across = r.lateral - o.lateral;
      // alongside, about to be (the faster of the two arrives in half a second), or just past it
      // (its nose is still there): our side of it is ours, a car's width apart and no nearer.
      // A limit, not a line to drive: looked at from ALONGSIDE_WATCH further away, so that two
      // cars whose lines come together (one back to the racing line, one out to the kerb) stop in time
      // (across the road the two are watched where they are and where they will be in SOON seconds)
      const soon = across + SOON * (r.drift - o.drift);
      if (ahead < CAR_LENGTH + 1.5 + SOON * Math.max(0, v - vo) && ahead > -CAR_LENGTH - 3 - SOON * Math.max(0, vo - v)
        && (Math.abs(across) < ALONGSIDE + ALONGSIDE_WATCH || Math.abs(soon) < ALONGSIDE || soon * across < 0)) {
        // (where it is going to be: the player says nothing of what they mean to do, but the car moving over does)
        const coming = o.lateral + (o.ai ? 0 : SOON * (across >= 0 ? Math.max(0, o.drift) : Math.min(0, o.drift)));
        if (across >= 0) atLeast = Math.max(atLeast, Math.min(lim, coming + ALONGSIDE) - lineHere);
        else atMost = Math.min(atMost, Math.max(-lim, coming - ALONGSIDE) - lineHere);
        // into a bend the line crosses the road and there is room for one: the car that has not
        // got its nose up to the other's doors by then lets it go (wheel to wheel, both keep their side)
        // (not if it is much the slower of the two: the pass goes on through the bend)
        if (ahead > OVERLAP && bend && free < MUCH_SLOWER * vo) ai.speedCap = Math.min(ai.speedCap, Math.max(3, vo - 1.5));
        // it is coming over and the road has no room left for both: the one that is not in front lifts and drops
        // in behind, instead of being squeezed against the edge. The player is given the benefit of the doubt:
        // nobody knows whether they have looked
        const squeezed = across >= 0 ? coming + ALONGSIDE - SQUEEZE > lim : coming - ALONGSIDE + SQUEEZE < -lim;
        if (squeezed && ahead > (o.ai ? 0 : -1) && vo > CRAWL) ai.speedCap = Math.min(ai.speedCap, Math.max(3, vo - 2));
      }
      if (ahead <= 0.5) continue;
      const closing = Math.max(0, v - vo);
      if (ahead > sight + (closing * closing) / (2 * decel) + 2.5 * closing) continue;
      const theirs = o.lateral - line.offset[o.hint];
      // on our path right now (further away: where each is against the line, which is where both
      // will be; close by: where they are on the road): the speed from which we can still slow to
      // its own within the gap. With no gap left, less than its own: its corner is in front of ours
      // (and a car that is making for the lane we are making for is on our path too, wherever a
      // slide or a wide exit has put it for now)
      const sameWay = o.ai !== null && Math.abs(o.ai.offset - ai.offset) < CAR_CLEAR && ahead < 3 * NEARBY;
      if (Math.abs(theirs - mine) < CAR_CLEAR || sameWay || (ahead < NEARBY && Math.abs(across) < CAR_CLEAR)) {
        const gap = ahead - CAR_LENGTH - 1 - headway * v;
        ai.speedCap = Math.min(ai.speedCap, Math.max(3, gap > 0 ? Math.sqrt(vo * vo + 2 * decel * gap) : vo - 1.5));
      }
      // a car to get past: one we are catching, one right ahead that is slower than our lap here,
      // or one we have already pulled out on and are not losing ground to (a pass begun is carried on:
      // out of its slipstream the closing speed fades, and going back behind it would start it all again)
      const near = ahead < 12 + 0.5 * v;
      const heldUp = free > vo + HELD_UP && near;
      // A pass is not begun with a bend coming (a car braking for it earlier than we do is not a
      // slower car: pulling out there only spoils our own corner), unless the car ahead is hardly moving
      const open = !bend || free > MUCH_SLOWER * vo;
      const begun = near && Math.abs(theirs - mine) >= 0.6 * CAR_CLEAR && v > vo - 1 && (open || ahead < CAR_LENGTH + 2);
      if (ahead > 2 && ahead <= sight + 2.5 * closing && (begun || (open && (closing > 0.5 || heldUp)))) slower.push({ side: theirs, line: line.offset[o.hint], room: line.room[o.hint] });
    }
    // the line: the racing line if it is clear, else the clear way past nearest to where we are
    // (a pass once begun is carried on), else behind the cars ahead, where the gap rule above holds us
    const clear = (x: number) => slower.every((o) => Math.abs(o.side - x) >= ALONGSIDE - 0.3);
    let target = 0;
    if (!clear(0)) {
      target = ai.offset;
      let best = Infinity;
      for (const o of slower) {
        for (const x of [o.side - ALONGSIDE, o.side + ALONGSIDE]) {
          const d = Math.abs(x - mine);
          if (Math.abs(o.line + x) <= o.room && clear(x) && d < best) { best = d; target = x; }
        }
      }
    }
    // m per tick: smooth lane change, quicker with racecraft, and where the tyres have nothing else to do
    const rate = (1.2 + 1.2 * r.craft) * (r.ctl.brake > 0.05 ? ON_THE_BRAKES : bend ? 1 : ON_STRAIGHT) * dt;
    let offset = ai.offset + Math.max(-rate, Math.min(rate, target - ai.offset));
    // beside a car the room is kept whatever the line does (it crosses the road at every bend),
    // as fast as a driver moves over: between two cars, the middle of what they leave
    const give = GIVE_ROOM * dt;
    if (atLeast > atMost) offset += Math.max(-give, Math.min(give, (atLeast + atMost) / 2 - ai.offset));
    else if (offset < atLeast) offset = Math.min(atLeast, Math.max(offset, ai.offset + give));
    else if (offset > atMost) offset = Math.max(atMost, Math.min(offset, ai.offset - give));
    ai.offset = offset;
    ai.beside = atLeast > -Infinity || atMost < Infinity;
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
    collideCars(cars, (a, b, dv) => {
      this.hardestHit = Math.max(this.hardestHit, dv);
      if (a === me || b === me) this.playerHit = Math.max(this.playerHit, dv);
    });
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
