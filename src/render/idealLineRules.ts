/**
 * The choices and the thresholds of the racing line drawn on the road
 * (./idealLine), as plain data: no three.js here, the menu lists them too.
 */
export const IDEAL_LINE_MODES = ['off', 'frenate', 'intera'] as const;
/** off, only where there is something to do (amber and red), or all of it */
export type IdealLineMode = (typeof IDEAL_LINE_MODES)[number];
export const IDEAL_LINE_LABEL: Record<IdealLineMode, string> = { off: 'OFF', frenate: 'SOLO FRENATE', intera: 'INTERA' };
export const nextIdealLine = (m: IdealLineMode, d = 1): IdealLineMode =>
  IDEAL_LINE_MODES[(IDEAL_LINE_MODES.indexOf(m) + d + IDEAL_LINE_MODES.length) % IDEAL_LINE_MODES.length];

/** share of the car's limit the speeds are worked out with: under the opponents' best, so that following the line leaves a margin */
export const LINE_SHARE = 0.9;
/** faster than the point allows by this share: from here amber, from there red */
export const LIFT_FROM = 0;
export const BRAKE_FROM = 0.06;

/** what to do at a point that allows `there` (m/s) for a car doing `now` */
export function lineAdvice(now: number, there: number): 'gas' | 'alza' | 'frena' {
  const over = now / Math.max(there, 1) - 1;
  return over >= BRAKE_FROM ? 'frena' : over > LIFT_FROM ? 'alza' : 'gas';
}
