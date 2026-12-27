import * as THREE from 'three';

/**
 * The view from high above (DALL'ALTO): the camera looks down on the car at
 * ABOVE.angle degrees and climbs with the speed, so that the picture takes in
 * more road the sooner it comes. It comes in two kinds (./cameraPresets):
 *
 *  - following the car: the way the car travels is towards the top of the
 *    picture, which turns a little after the car does. The nose shows a bend
 *    first, against a picture that is still; then the ground comes round.
 *    Never by the road: a picture that turns before the car, and with nobody
 *    steering, is one the player steers against.
 *  - north up: the picture never turns, and the car stands off the middle, on
 *    the side it comes from, so that there is room ahead of it.
 *
 * What is cut away so that nothing hides the road is in ./sightCut.
 *
 * Every number that makes its feel is here, for the owner to tune. Lengths on
 * the ground are for a window 720 px high; see `room` for the others.
 */
export const ABOVE = {
  /** how far down it looks (degrees from the horizontal; 90 = a map) */
  angle: 80,
  /** vertical field of view (degrees): fixed, the view widens by climbing and never distorts */
  fov: 50,
  /** where the car is, when the picture follows it: share of the picture's height, from the bottom */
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

  // ---- the picture that follows the car
  /**
   * Seconds the picture takes to come (most of the way) to where the car goes. In a steady bend it trails by half of
   * this: 0.36 s, 14 degrees at 40 degrees a second. Less, and the nose hardly shows the turn; more, and the car stands
   * askew and is harder to place. Where to look first if it feels nervous (up to 0.9) or late (down to 0.5).
   */
  turnTime: 0.7,
  /** the fastest it ever turns (degrees per second): a little more than the fastest car does in the tightest hairpin */
  turnMost: 70,
  /** it does not turn for a car slower than this (m/s), and does in full from the other on: standing, a car goes nowhere */
  stillBelow: 1.5,
  fullFrom: 5,
  /** ...nor for a car that goes backwards, after a spin or off a wall: in full while the nose is within this many degrees of its way, not at all from the other on */
  slideFull: 100,
  slideNone: 150,

  // ---- north up
  /** how far from the middle the car stands, against the way it goes: share of half the picture's height... */
  northUp: 0.72,
  /** ...and of half its width; in a window narrower than it is high, as far as `northUp` */
  northAcross: 0.4,
  /** it stands so far from this speed on (km/h), and in the middle at rest */
  northSpeed: 90,
  /** seconds it takes to get there after a bend, by way of the middle: quicker, and the car slides about under the eye */
  northTime: 1.95,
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
  /** where the nose points (rad) */
  heading: number;
  /** in reverse gear: the way it goes is not the one to look in, its nose is */
  reversing: boolean;
}

const RAD = Math.PI / 180;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** 0 up to `from`, 1 from `to` on, without a corner at either */
const ramp = (v: number, from: number, to: number): number => THREE.MathUtils.smoothstep(v, from, to);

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
  /** north up: the picture never turns (else it follows the car) */
  north = false;
  private readonly yaw = new Eased();
  private readonly height = new Eased();
  private readonly ground = new Eased();
  /** where the car stands in the picture, from the middle: shares of half its width (to the right) and of half its height (up) */
  private readonly across = new Eased();
  private readonly up = new Eased();
  /** the picture placed last had north up */
  private was: boolean | null = null;
  private readonly aim = new THREE.Vector3();

  /** the way the picture is turned (rad, like a car's heading): north is 0 */
  get direction(): number { return this.yaw.value; }
  /** height over the road now (m) */
  get altitude(): number { return this.height.value; }

  /**
   * Put the camera over the car, `dt` seconds after the last time; `cut`: at
   * once where it belongs. `px` = height of the window (CSS pixels).
   */
  place(camera: THREE.PerspectiveCamera, car: AboveSubject, dt: number, cut: boolean, px = 720): void {
    const speed = Math.hypot(car.vx, car.vz), height = aboveHeight(speed, room(px, camera.aspect));
    if (this.was !== this.north) cut = true;
    this.was = this.north;
    if (cut) {
      this.height.set(height);
      this.ground.set(car.y);
    } else {
      this.height.follow(height, ABOVE.climbTime, dt);
      // the land's rise and fall, not the kerbs and the springs
      this.ground.follow(car.y, 1.2, dt);
    }
    if (this.north) this.stand(car, speed, camera.aspect, dt, cut);
    else this.turn(car, speed, dt, cut);

    const yaw = this.yaw.value, h = this.height.value, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const down = Math.sin(ABOVE.angle * RAD), on = Math.cos(ABOVE.angle * RAD), half = Math.tan((ABOVE.fov * RAD) / 2);
    // back up from the car along the line of sight through its place in the picture: it is seen there from any height
    const u = this.up.value * half, r = this.across.value * half * camera.aspect;
    const rx = fx * (on + u * down) - r * fz, ry = u * on - down, rz = fz * (on + u * down) + r * fx;
    camera.position.set(car.x + (rx / ry) * h, this.ground.value + h, car.z + (rz / ry) * h);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.aim.set(camera.position.x + fx * on, camera.position.y - down, camera.position.z + fz * on));
    if (Math.abs(camera.fov - ABOVE.fov) > 1e-3) {
      camera.fov = ABOVE.fov;
      camera.updateProjectionMatrix();
    }
  }

  /**
   * The picture goes after the way the car travels, which a slide or a spin
   * hardly changes: the nose stands across on the screen, and says so. What
   * fades out with the speed is how far there is to turn, not how fast.
   */
  private turn(car: AboveSubject, speed: number, dt: number, cut: boolean): void {
    this.across.set(0);
    this.up.set(2 * ABOVE.place - 1);
    const way = car.reversing ? car.heading : Math.atan2(car.vx, car.vz);
    const astray = Math.abs(wrap(way - car.heading)) / RAD;
    // (a way it would not turn to is not one to start from either: the nose is where the car will go)
    if (cut) { this.yaw.set(speed < ABOVE.fullFrom || astray > ABOVE.slideNone ? car.heading : way); return; }
    const heed = ramp(speed, ABOVE.stillBelow, ABOVE.fullFrom) * (1 - ramp(astray, ABOVE.slideFull, ABOVE.slideNone));
    this.yaw.follow(this.yaw.value + wrap(way - this.yaw.value) * heed, ABOVE.turnTime, dt, ABOVE.turnMost * RAD);
  }

  /** the picture stays, and the car stands in it opposite to where it goes */
  private stand(car: AboveSubject, speed: number, aspect: number, dt: number, cut: boolean): void {
    this.yaw.set(0);
    const off = ramp(speed * 3.6, 0, ABOVE.northSpeed) / Math.max(speed, 0.1);
    // (east, to the right of the picture, is -x)
    const across = car.vx * off * (aspect < 1 ? ABOVE.northUp : ABOVE.northAcross), up = -car.vz * off * ABOVE.northUp;
    if (cut) { this.across.set(across); this.up.set(up); return; }
    this.across.follow(across, ABOVE.northTime, dt);
    this.up.follow(up, ABOVE.northTime, dt);
  }
}
