import * as THREE from 'three';
import type { Track } from '../track/track';

/**
 * The view from high above (DALL'ALTO): the camera looks down on the car at
 * ABOVE.angle degrees, with the road ahead towards the top of the picture, and
 * climbs with the speed, so that the picture takes in more road the sooner it
 * comes. What is cut away so that nothing hides the road is in ./sightCut.
 *
 * Every number that makes its feel is here, for the owner to tune. Lengths on
 * the ground are for a window 720 px high; see `room` for the others.
 */
export const ABOVE = {
  /** how far down it looks (degrees from the horizontal; 90 = a map) */
  angle: 80,
  /** vertical field of view (degrees): fixed, the view widens by climbing and never distorts */
  fov: 50,
  /** where the car is: share of the picture's height, from the bottom */
  place: 0.14,
  /** height over the road (m) up to `slow`... */
  low: 55,
  /** ...and from `fast` on */
  high: 220,
  /** the speeds between which it climbs (km/h) */
  slow: 20,
  fast: 320,
  /** how the climb is spread between the two: 1 = evenly, less = sooner (more road already at middling speeds) */
  early: 0.5,
  /** how much lower it flies in a window less high than 720 px: 0 = as high (the same road, a tiny car), 1 = in proportion (the same car, little road) */
  small: 0.35,
  /** seconds it takes to get (most of the way) to the height of a new speed: gear changes and dabs of the brake do not show */
  climbTime: 2.6,
  /** the direction of the picture is the mean direction of the road over the next so many seconds... */
  turnAhead: 1.5,
  /** ...at least and at most so many metres: S bends are averaged out, a hairpin turns the picture before the car */
  turnNear: 30,
  turnFar: 130,
  /** seconds the picture takes to follow that direction, and the fastest it ever turns (degrees per second) */
  turnTime: 1,
  turnMost: 100,
  /** driving against the track for this long (s), faster than this (m/s)... */
  againstAfter: 1.5,
  againstSpeed: 6,
  /** ...and for this many metres, the picture turns round to the way the car goes: circles on full lock do not turn it */
  againstFar: 35,
};

/** the way the car moves over the ground, as this camera reads it */
export interface AboveSubject {
  x: number;
  /** height of the car's body (m) */
  y: number;
  z: number;
  /** speed over the ground, by components (m/s) */
  vx: number;
  vz: number;
  /** where the nose points (rad), for a car standing off any track */
  heading: number;
  /** driven backwards: not the direction to look in */
  reversing: boolean;
}

const RAD = Math.PI / 180;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * How much more (or less) ground a window shows than one 720 px high. The size
 * of the car on the screen and the road ahead share the pixels there are: a
 * phone gives up some of both, more of the car (the ring keeps it found) than of the road, a big window gains a little of both. A
 * narrow window (held upright) goes higher, or it would show a slit.
 */
export function room(height: number, aspect: number): number {
  const tall = (Math.max(1, height) / 720) ** (height < 720 ? ABOVE.small : 0.5);
  const narrow = aspect > 0 && aspect < 1 ? Math.sqrt(1 / aspect) : 1;
  return Math.max(0.7, Math.min(1.5, tall * narrow));
}

/** height of the camera over the road (m) at a steady speed (m/s), for a window (see `room`) */
export function aboveHeight(speed: number, windowRoom = 1): number {
  const u = Math.max(0, Math.min(1, (speed * 3.6 - ABOVE.slow) / (ABOVE.fast - ABOVE.slow)));
  return (ABOVE.low + (ABOVE.high - ABOVE.low) * u ** ABOVE.early) * windowRoom;
}

/** the angle between the middle of the picture and the car (rad, downwards) */
const carAngle = (): number => Math.atan((1 - 2 * ABOVE.place) * Math.tan((ABOVE.fov * RAD) / 2));

/** metres of the ground a pixel of a window `px` high takes, near the car, from this height */
export const metresPerPx = (height: number, px: number): number => (2 * Math.tan((ABOVE.fov * RAD) / 2) * height) / Math.max(1, px);

/** level ground seen ahead of the car and behind it (m) from this height, and the pixels a metre at the car takes in a window `px` high */
export function aboveReach(height: number, px = 720): { ahead: number; behind: number; pxPerMetre: number } {
  const half = (ABOVE.fov * RAD) / 2, a = ABOVE.angle * RAD, car = a + carAngle();
  const at = (depression: number): number => height / Math.tan(depression);
  return {
    ahead: at(a - half) - at(car),
    behind: at(car) - at(a + half),
    pxPerMetre: (px / 2 / Math.tan(half)) / ((height / Math.sin(car)) * Math.cos(carAngle())),
  };
}

/** a value that follows another without a step in its speed (a critically damped spring), whatever the frame rate */
class Eased {
  value = 0;
  private rate = 0;
  set(v: number): void { this.value = v; this.rate = 0; }
  /** `time` = seconds to come most of the way (nine tenths); `most` = fastest change per second */
  follow(target: number, time: number, dt: number, most = Infinity): void {
    if (!(dt > 0)) return;
    const w = 3.9 / time, off = this.value - target, e = Math.exp(-w * dt), k = this.rate + w * off;
    const wanted = (off + k * dt) * e + target - this.value;
    const step = Math.max(-most * dt, Math.min(most * dt, wanted));
    this.rate = step === wanted ? (this.rate - w * k * dt) * e : step / dt;
    this.value += step;
  }
}

export class AboveCamera {
  /** the road: its direction, and not the car's, is the one the picture is turned by */
  track: Track | null = null;
  /** sample of the lap the car is at: the place the next search starts from */
  index = -1;
  private readonly yaw = new Eased();
  private readonly height = new Eased();
  private readonly ground = new Eased();
  /** 1 = along the lap, -1 = against it */
  private way = 1;
  private against = 0;
  private againstBy = 0;
  private readonly aim = new THREE.Vector3();

  /** the way the picture is turned (rad, like a car's heading) */
  get direction(): number { return this.yaw.value; }
  /** height over the road now (m) */
  get altitude(): number { return this.height.value; }

  /**
   * Put the camera over the car, `dt` seconds after the last time; `cut`: at
   * once where it belongs. `px` = height of the window (CSS pixels).
   */
  place(camera: THREE.PerspectiveCamera, car: AboveSubject, dt: number, cut: boolean, px = 720): void {
    const speed = Math.hypot(car.vx, car.vz);
    const target = this.lookDirection(car, speed, dt, cut);
    const height = aboveHeight(speed, room(px, camera.aspect));
    if (cut) {
      this.yaw.set(target);
      this.height.set(height);
      this.ground.set(car.y);
    } else {
      this.yaw.follow(this.yaw.value + wrap(target - this.yaw.value), ABOVE.turnTime, dt, ABOVE.turnMost * RAD);
      this.height.follow(height, ABOVE.climbTime, dt);
      // the land's rise and fall, not the kerbs and the springs
      this.ground.follow(car.y, 1.2, dt);
    }
    const yaw = this.yaw.value, h = this.height.value;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    // over the car itself, so that it never moves on the screen: only the ground does
    const back = h / Math.tan(ABOVE.angle * RAD + carAngle());
    camera.position.set(car.x - fx * back, this.ground.value + h, car.z - fz * back);
    const down = Math.sin(ABOVE.angle * RAD), on = Math.cos(ABOVE.angle * RAD);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.aim.set(camera.position.x + fx * on, camera.position.y - down, camera.position.z + fz * on));
    if (Math.abs(camera.fov - ABOVE.fov) > 1e-3) {
      camera.fov = ABOVE.fov;
      camera.updateProjectionMatrix();
    }
  }

  private lookDirection(car: AboveSubject, speed: number, dt: number, cut: boolean): number {
    const t = this.track;
    if (!t) {
      // no road to go by: the way the car goes, and where it goes nowhere, the way the picture already is
      if (speed > ABOVE.againstSpeed && !car.reversing) return Math.atan2(car.vx, car.vz);
      return cut ? car.heading : this.yaw.value;
    }
    const S = t.samples, n = S.length;
    this.index = t.closest(car.x, car.z, this.index).index;
    // a car that spins still goes on along the road; one that is driven back to front does not
    const s = S[this.index], along = car.vx * s.tx + car.vz * s.tz;
    if (cut) { this.way = 1; this.against = this.againstBy = 0; }
    if (!car.reversing && along * this.way < -ABOVE.againstSpeed) {
      this.against += dt;
      this.againstBy -= along * this.way * dt;
      if (this.against > ABOVE.againstAfter && this.againstBy > ABOVE.againstFar) { this.way = -this.way; this.against = this.againstBy = 0; }
    } else this.against = this.againstBy = 0;
    // the mean direction of the road from here to the end of the stretch
    const reach = Math.max(ABOVE.turnNear, Math.min(ABOVE.turnFar, speed * ABOVE.turnAhead));
    const count = Math.max(1, Math.round(reach / (t.length / n)));
    const first = t.headingAt(this.index);
    let turned = 0, sum = 0, last = first;
    for (let k = 1; k <= count; k++) {
      const a = t.headingAt((((this.index + k * this.way) % n) + n) % n);
      turned += wrap(a - last);
      last = a;
      sum += turned;
    }
    return first + sum / count + (this.way < 0 ? Math.PI : 0);
  }
}
