import { wheelSizes, type RealCarSpec } from './spec';

/**
 * The published sizes of a car, for whoever draws it: how big it is, and
 * where its wheels are. What it looks like is in its line drawing
 * (src/render/lineModel.ts); its wheels are not, because the physics places
 * them and the tyre sizes of the specs give them their measures.
 *
 * Frame: metres, z forward, z = 0 half way between the axles.
 */
export interface CarSize {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  /** between the middles of the two wheels of an axle */
  track: number;
  /** the front end of the car (the tail is `length` behind it) */
  nose: number;
  /** tyres: radius and width, front and rear */
  wheels: { rF: number; rR: number; wF: number; wR: number };
  /** a single-seater: its wheels are in the open */
  openWheel: boolean;
  /** the rear axles of a car that has more than one (6x6): drawn in place of the one of the physics, which is half way between them */
  rears?: number[];
  /** how far down from its place at rest the suspension lets a wheel hang (m) */
  droop: number;
}

/**
 * ESTIMATES, all of them: rebound travel is hardly ever published. A road car
 * has 16-20 cm of wheel travel in all, a third to a half of it downwards; an
 * off-roader more, to keep its wheels on broken ground; the Citroens on their
 * long soft arms as much. Racing cars need no figure of their own: their springs
 * are stiff enough to stop pushing well before (1-5 cm: src/render/wheelHang.ts).
 */
const DROOP_ROAD = 0.09, DROOP_LONG = 0.17;
const LONG_TRAVEL = new Set(['citroen-2cv', 'citroen-ds']);

export function carSize(s: RealCarSpec): CarSize {
  const d = s.dims;
  return {
    length: d.length, width: d.width, height: d.height, wheelbase: d.wheelbase, track: d.track,
    nose: d.wheelbase / 2 + d.frontOverhang,
    wheels: wheelSizes(s),
    openWheel: !!s.openWheel,
    // 1.10 m apart
    rears: s.id === 'mercedes-g63-6x6' ? [-d.wheelbase / 2 - 0.55, -d.wheelbase / 2 + 0.55] : undefined,
    droop: s.tyres.cls === 'tassellate' || LONG_TRAVEL.has(s.id) ? DROOP_LONG : DROOP_ROAD,
  };
}

/**
 * A car is drawn around the middle of its wheelbase, the wheels stand around
 * its centre of mass: how far ahead of the second the first is, from the
 * distances of the two axles from the centre of mass.
 */
export function bodyOffset(a: number, b: number): number {
  return (a - b) / 2;
}
