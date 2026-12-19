import type { CarPerformance } from './carStats';

/**
 * The five 1–100 ratings, derived only from what the physics measured
 * (never assigned by hand). Fixed scales, so adding a car never changes the
 * others' ratings. Log scales where the human feel is proportional
 * (halving the 0-100 time is a big step at any level).
 */
export interface CarScores {
  /** 0-100 and 0-200 km/h */
  acceleration: number;
  /** measured top speed */
  topSpeed: number;
  /** step-steer yaw response, mechanical grip and mass to move: how readily it changes direction */
  handling: number;
  /** mean deceleration 100-0 and 200-0 */
  braking: number;
  /** steady cornering at low and high speed (downforce counts here) */
  grip: number;
}

export const SCORE_NAMES: Record<keyof CarScores, string> = {
  acceleration: 'Accelerazione',
  topSpeed: 'Velocità massima',
  handling: 'Maneggevolezza',
  braking: 'Frenata',
  grip: 'Aderenza',
};

const clamp = (x: number) => Math.max(1, Math.min(100, Math.round(x)));
/** 1 at `worst`, 100 at `best`, logarithmic in between (works for "lower is better" too) */
const logScore = (x: number, worst: number, best: number) =>
  isNaN(x) ? 1 : clamp(1 + (99 * Math.log(x / worst)) / Math.log(best / worst));
const linScore = (x: number, worst: number, best: number) => clamp(1 + (99 * (x - worst)) / (best - worst));

/** average deceleration (g) stopping from v (km/h) in d metres */
const decelG = (vKmh: number, d: number) => (vKmh / 3.6) ** 2 / (2 * d * 9.81);

export function carScores(p: CarPerformance): CarScores {
  const acceleration = clamp(0.5 * logScore(p.zeroTo100, 12, 2.2) + 0.5 * logScore(p.zeroTo200, 45, 5));
  const topSpeed = linScore(p.topSpeed, 140, 450);
  const b100 = decelG(100, p.brake100);
  const b200 = isNaN(p.brake200) ? b100 : decelG(200, p.brake200);
  const braking = logScore((b100 + b200) / 2, 0.7, 2.6);
  const grip = logScore((p.lateralG + p.lateralFastG) / 2, 0.65, 2.6);
  // the tyre model scales cornering stiffness with each axle's own load, so the
  // step response alone hides how much mass has to be thrown around: weigh it in
  const handling = clamp(
    0.45 * logScore(p.yawResponse, 0.15, 0.025) + 0.3 * logScore(p.lateralG, 0.65, 1.7) + 0.25 * logScore(p.massKg, 2500, 600),
  );
  return { acceleration, topSpeed, handling, braking, grip };
}
