import { tyreTempFactor } from './physics/tyre';

/**
 * Is a value in its best range? Green = ok, orange = off by some, red = it is
 * costing a lot. Used to colour the HUD, the telemetry and the tachometer.
 *
 * Thresholds (from the physics, not by eye):
 *  - tyre temperature: green inside the compound's window (±3 °C); orange while the
 *    grip lost to temperature is at most 4% (about 23 °C below or 15 °C
 *    above the window); red beyond
 *  - slip (longitudinal or lateral), as a share of the peak-grip slip: green
 *    up to 110% (at or just past the peak: the fastest), orange up to 160%,
 *    red beyond (spinning, locking, sliding)
 *  - engine: green in the full-torque band (from 90% of the rpm where the
 *    torque reaches its plateau up to just under the redline), orange a
 *    little below it, red lugging or on the limiter
 *  - traction control cut: green up to 5%, orange up to 25%, red beyond
 */
export type Level = 'ok' | 'warn' | 'bad';

export const LEVEL_COLOR: Record<Level, string> = { ok: '#3ddc5a', warn: '#ffa53c', bad: '#ff3b30' };

export function tyreTempLevel(t: number, lo: number, hi: number): Level {
  // a 3 °C margin: tyres sitting on the edge of the window (they start there) stay green
  if (t >= lo - 3 && t <= hi + 3) return 'ok';
  return tyreTempFactor(t, lo, hi) >= 0.96 ? 'warn' : 'bad';
}

/** `ratio` = |slip| / slip at peak grip */
export function slipLevel(ratio: number): Level {
  const r = Math.abs(ratio);
  return r <= 1.1 ? 'ok' : r <= 1.6 ? 'warn' : 'bad';
}

export function rpmLevel(rpm: number, plateauRpm: number, redlineRpm: number): Level {
  if (rpm >= redlineRpm * 0.985) return 'bad';
  if (rpm >= plateauRpm * 0.9) return 'ok';
  return rpm >= plateauRpm * 0.7 ? 'warn' : 'bad';
}

/** `cut` = share of the engine torque the TC is removing, 0..1 */
export function tcLevel(cut: number): Level {
  return cut <= 0.05 ? 'ok' : cut <= 0.25 ? 'warn' : 'bad';
}

/** text wrapped in a span of its level's colour (for the HUD's HTML) */
export function colored(text: string, level: Level): string {
  return `<span style="color:${LEVEL_COLOR[level]}">${text}</span>`;
}
