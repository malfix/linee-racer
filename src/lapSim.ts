import { Car, type CarParams } from './physics/car';
import { AI_TICK_STEPS, Autopilot } from './ai/autopilot';
import { envelopeOf } from './ai/envelope';
import { racingLine } from './ai/racingLine';
import { profileLap, speedProfile } from './ai/speedProfile';
import { Sim } from './sim';
import type { Track } from './track/track';

/**
 * The limit of a car on a track (s): the lap of a point mass with the car's
 * grip, brakes, power and drag on the racing line, using all of them all the
 * time. No car with tyres, a gearbox and a driver does it: it is the mark the
 * difficulty levels and the reference laps are measured against. Worked out in
 * a few milliseconds, no simulation.
 */
export function limitLap(params: CarParams, track: Track): number {
  const line = racingLine(track);
  return profileLap(line, speedProfile(track, line, line.k, envelopeOf(params), 1, 1));
}

export interface AiLap {
  /** flying lap time (s), NaN if the car never completed it */
  lap: number;
  /** largest distance from the centreline during the timed lap (m) */
  maxLateral: number;
  /** top speed reached in the timed lap (km/h) */
  vmax: number;
  /** wall hits (> 3 m/s) in the timed lap */
  wallHits: number;
  /** stayed on the road: lap completed, never more than 1 m off the asphalt */
  clean: boolean;
}

/**
 * Headless AI lap: starts just before the line, drives an out-lap and times
 * the next (flying) lap. Same physics, track surface, walls and AI driver as the race.
 * `pace` scales the driver's reference pace; `tune` adjusts the driver after it (e.g. an opponent of a difficulty level);
 * `prepare` is done to the car and its physics before it is driven (a driving style: src/arcade.ts).
 */
export function aiLap(params: CarParams, track: Track, pace = 1, maxSimSeconds = 900, rain = false, tune?: (ai: Autopilot) => void, prepare?: (car: Car, sim: Sim) => void): AiLap {
  const car = new Car(params);
  car.rain = rain;
  const sim = new Sim(car, track);
  // an AI car pinned against a wall backs away by itself (never set on the player's Sim)
  sim.autoReverse = true;
  prepare?.(car, sim);
  const i0 = track.indexAtS(track.length - 40);
  car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
  const ai = new Autopilot(track);
  ai.aggression *= pace;
  tune?.(ai);
  const dt = 1 / 1000;
  let hint = i0, ctl = ai.drive(car, hint, 0.016);
  let lastS = track.length, crossings = 0, t = 0, t0 = 0, lap = NaN, maxLat = 0, vmax = 0, hits0 = 0, off = false;
  const steps = maxSimSeconds / dt;
  for (let i = 0; i < steps && crossings < 3; i++) {
    if (i % AI_TICK_STEPS === 0) {
      const q = track.closest(car.x, car.z, hint);
      hint = q.index;
      if (crossings === 2) {
        maxLat = Math.max(maxLat, Math.abs(q.lateral));
        if (Math.abs(q.lateral) > track.halfWidth(q.index) + 1) off = true;
      }
      if (lastS > 0.8 * track.length && q.s < 0.2 * track.length) {
        crossings++;
        if (crossings === 2) { t0 = t; hits0 = sim.hits; }
        if (crossings === 3) lap = t - t0;
      }
      lastS = q.s;
      ctl = ai.drive(car, hint, 0.016);
    }
    sim.step(dt, ctl);
    if (crossings === 2) vmax = Math.max(vmax, car.vx);
    t += dt;
  }
  const wallHits = sim.hits - hits0;
  return { lap, maxLateral: maxLat, vmax: vmax * 3.6, wallHits, clean: !isNaN(lap) && !off && wallHits === 0 };
}
