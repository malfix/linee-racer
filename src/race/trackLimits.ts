/**
 * Track limits and direction of travel, from the car's pose. Pure logic.
 *
 * The rule is the real one: a lap is void when all four wheels are beyond the
 * white line at the same time (kerbs are part of the track). Street circuits
 * have barriers instead of a line and are not checked.
 */
export interface LimitsTrack {
  samples: { x: number; z: number; nx: number; nz: number; hw: number }[];
  hasWalls: boolean;
  kerbWidth: number;
  hasKerb(i: number): boolean;
}

export interface LimitsCar {
  x: number;
  z: number;
  heading: number;
  /** wheel positions in the car's frame: x forward, y left (m) */
  wheels: { x: number; y: number }[];
}

/** how many wheels are beyond the track's edge at centerline sample `index` (the one closest to the car) */
export function wheelsOff(track: LimitsTrack, car: LimitsCar, index: number): number {
  if (track.hasWalls) return 0;
  const smp = track.samples[index];
  if (!smp) return 0;
  const edge = smp.hw + (track.hasKerb(index) ? track.kerbWidth : 0);
  const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
  let off = 0;
  for (const w of car.wheels) {
    const wx = car.x + sin * w.x + cos * w.y;
    const wz = car.z + cos * w.x - sin * w.y;
    const lateral = (wx - smp.x) * smp.nx + (wz - smp.z) * smp.nz;
    if (Math.abs(lateral) > edge) off++;
  }
  return off;
}

/** A condition that must hold for a while before it counts, and stay away for a while before it clears. */
export class Held {
  on = false;
  private time = 0;

  constructor(private setAfter: number, private clearAfter: number) {}

  /** feed the raw condition; returns true on the frame it switches on */
  update(dt: number, raw: boolean): boolean {
    if (raw === this.on) { this.time = 0; return false; }
    this.time += dt;
    if (this.time < (raw ? this.setAfter : this.clearAfter)) return false;
    this.on = raw;
    this.time = 0;
    return raw;
  }

  reset(): void {
    this.on = false;
    this.time = 0;
  }
}

/** all four wheels off for this long (s) voids the lap: longer than a blip of the track data, far shorter than any real excursion */
export const OFF_TRACK_HOLD = 0.2;

/**
 * Driving against the direction of the track: the car points backwards
 * (more than 120° from the track's direction) and moves forwards.
 * A spin or reversing out of a wall is not "wrong way" (use with `Held`).
 */
export function againstTrack(carHeading: number, trackHeading: number, forwardSpeed: number): boolean {
  return Math.cos(carHeading - trackHeading) < -0.5 && forwardSpeed > 3;
}

/**
 * How visible the ghost is (0..1). It fades out near the camera, and near the
 * player's car when it is level with it or behind: a ghost a few tenths
 * behind would otherwise be drawn through the car and across the screen.
 */
export function ghostOpacity(toCamera: number, toCar: number, aheadOfCar: number): number {
  const ramp = (d: number, from: number, to: number) => Math.max(0, Math.min(1, (d - from) / (to - from)));
  const cam = ramp(toCamera, 6, 20);
  return aheadOfCar < 2 ? Math.min(cam, ramp(toCar, 4, 15)) : cam;
}
