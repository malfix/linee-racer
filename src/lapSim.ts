import { Car, type CarParams } from './physics/car';
import { AI_TICK_STEPS, Autopilot } from './ai/autopilot';
import { Sim } from './sim';
import type { Track } from './track/track';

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
 * `tune` adjusts the driver after `aiPace` (e.g. an opponent of a difficulty level).
 */
export function aiLap(params: CarParams, track: Track, aiPace = 1, maxSimSeconds = 900, rain = false, tune?: (ai: Autopilot) => void): AiLap {
  const car = new Car(params);
  car.rain = rain;
  const sim = new Sim(car, track);
  // an AI car pinned against a wall backs away by itself (never set on the player's Sim)
  sim.autoReverse = true;
  const i0 = track.indexAtS(track.length - 40);
  car.reset(track.samples[i0].x, track.samples[i0].z, track.headingAt(i0));
  const ai = new Autopilot(track);
  ai.aggression *= aiPace;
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
