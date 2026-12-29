import { AI_TICK_STEPS, Autopilot } from './ai/autopilot';
import type { CarEntry } from './cars';
import { BOX, type Lesson } from './lessons';
import { collideCars } from './opponents';
import { Car, type CarInput } from './physics/car';
import { Sim } from './sim';
import { applySlipstream } from './slipstream';
import { TimingLine } from './track/timing';
import type { Track } from './track/track';

/**
 * A lesson being driven: the lights, the clock, the car to follow where there
 * is one, and how it ended. It moves with the physics and knows nothing of
 * the page (src/race/lessonFlow.ts shows it).
 */

/** seconds of lights before the clock */
export const LIGHTS = 3.5;
/** the car to pass: how far ahead it starts (m), and its engine against the player's */
const AHEAD = 20, POWER = 0.95;
/** slower than this it has stopped (m/s) */
const STOPPED = 0.25;
const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };

/** why a lesson was not passed */
export type LessonFailure = 'fuori' | 'oltre' | 'dietro';
export type LessonEnd = { time: number } | { why: LessonFailure };

export class LessonCourse {
  /** the lesson's clock (s), negative while the lights are on */
  t = -LIGHTS;
  end: LessonEnd | null = null;
  /** the car in front */
  readonly pacer: { car: Car; sim: Sim; ai: Autopilot; ctl: CarInput } | null = null;
  private readonly line: TimingLine;
  private steps = 0;

  constructor(readonly lesson: Lesson, private readonly track: Track, readonly player: Car, entry: CarEntry) {
    this.line = new TimingLine(track, lesson.goal === 'stop' ? lesson.to + BOX : lesson.to);
    if (lesson.goal === 'sorpasso') {
      const car = new Car(entry.params);
      car.power = POWER;
      this.pacer = { car, sim: new Sim(car, track), ai: new Autopilot(track), ctl: ON_GRID };
    }
    this.reset();
  }

  /** from the lights again (the player's car is put back by who has it) */
  reset(): void {
    this.t = -LIGHTS;
    this.end = null;
    this.steps = 0;
    this.line.reset();
    const p = this.pacer;
    if (!p) return;
    const i = this.track.indexAtS(this.lesson.from + AHEAD), smp = this.track.samples[i];
    p.sim.seedGround(i);
    p.sim.trackIndex = i;
    p.car.reset(smp.x, smp.z, this.track.headingAt(i));
    // it keeps to the middle of the road: there is room on both sides
    p.ai.offset = -p.ai.line.offset[i];
    p.ctl = ON_GRID;
  }

  get running(): boolean {
    return this.t >= 0 && !this.end;
  }

  /** what is left, for a car `s` metres along the lap (m) */
  left(s: number): number {
    return Math.max(0, this.lesson.to - s);
  }

  /** all four wheels beyond the line: it ends there */
  off(): void {
    if (this.running) this.end = { why: 'fuori' };
  }

  /** after each physics step of the player's car; `s` = where it is along the lap */
  step(dt: number, s: number): void {
    this.t = this.t < 0 ? Math.min(0, this.t + dt) : this.t + dt;
    const { pacer: p, player, lesson, track } = this;
    if (p) {
      if (this.steps++ % AI_TICK_STEPS === 0) {
        p.sim.updateSurface();
        const i = p.sim.trackIndex;
        p.ai.offset = -p.ai.line.offset[i];
        p.ctl = this.t < 0 ? ON_GRID : p.ai.drive(p.car, i, AI_TICK_STEPS * dt);
      }
      p.sim.step(dt, p.ctl);
      collideCars([player, p.car]);
      applySlipstream([player, p.car]);
    }
    if (!this.running) return;
    const at = this.line.step(player.x, player.z, this.t);
    if (lesson.goal === 'stop') {
      if (at !== null) this.end = { why: 'oltre' };
      else if (player.speed < STOPPED && s >= lesson.to && s <= lesson.to + BOX) this.end = { time: this.t };
    } else if (at !== null) {
      this.end = p && track.closest(p.car.x, p.car.z, p.sim.trackIndex).s > lesson.to ? { why: 'dietro' } : { time: at };
    }
  }
}
