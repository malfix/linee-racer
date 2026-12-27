import * as THREE from 'three';
import type { Car } from '../physics/car';

import type { Track } from '../track/track';
import { AboveCamera } from './aboveCamera';
import type { BonnetSeat } from './bonnetView';
import { CAMERA_PRESETS } from './cameraPresets';

export { CAMERA_PRESETS } from './cameraPresets';

/**
 * Feel of the chase views, for the owner to tune.
 * The camera is carried along with the car (see update), so these two are the
 * only things that change the size of the car on screen with speed.
 */
/** the camera drops back by this many metres per m/s of speed... */
export const PULL_BACK_PER_SPEED = 0.02;
/** ...up to this many metres (reached at 270 km/h) */
export const PULL_BACK_MAX = 1.5;
/** vertical field of view at rest, and how much it widens with speed (degrees) */
const FOV_BASE = 60;
const FOV_PER_SPEED = 0.25;
const FOV_WIDEN_MAX = 14;
/** in a narrow window keep at least this horizontal field of view (degrees)... */
const FOV_MIN_HORIZONTAL = 75;
/** ...without ever opening the vertical one beyond this */
const FOV_MAX_VERTICAL = 100;

/**
 * Vertical field of view (degrees) to use for a camera of the given aspect
 * ratio: `fov` as it is on a wide screen; on a narrow one (a phone held
 * upright, a tall window) wider, so that the view to the sides does not shrink
 * to a slit and the corner ahead stays in the picture.
 */
export function fovForAspect(fov: number, aspect: number): number {
  if (!(aspect > 0)) return fov;
  const need = (2 * Math.atan(Math.tan((FOV_MIN_HORIZONTAL * Math.PI) / 360) / aspect) * 180) / Math.PI;
  return Math.max(fov, Math.min(FOV_MAX_VERTICAL, need));
}

/** the bonnet camera looks at a point this much lower than itself, at the look-ahead distance of its preset (m) */
const BONNET_DIP = 0.25;
/** the bonnet camera further than this from its place on the car (it is still coming down from above the circuit) sees the car from outside (m) */
const BONNET_NEAR = 3;

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * Spring-damped chase camera. Follows the *velocity* direction (not the nose),
 * so when the car drifts you see it sideways — drift is readable.
 *
 * The camera moves with the car and the spring only absorbs changes of
 * direction and of height: a spring on the absolute position would trail a
 * fast car by metres (0.075 m per m/s at 60 Hz), shrinking it on screen just
 * when its attitude matters, and close in again under braking. The small
 * pull-back with speed is deliberate and bounded (PULL_BACK_*).
 */
export class ChaseCamera {
  preset = 0;
  private yaw = 0;
  private pos = new THREE.Vector3();
  private desired = new THREE.Vector3();
  private init = false;
  /** where the bonnet view stands on this car (src/render/bonnetView.ts); without it, where the preset says */
  seat: BonnetSeat | null = null;

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  cycle(): string {
    this.preset = (this.preset + 1) % CAMERA_PRESETS.length;
    return CAMERA_PRESETS[this.preset].name;
  }

  snap(car: Car): void {
    this.init = false;
    this.update(car, 0);
  }

  /**
   * The camera is on the car (bonnet view): of the car's own body only what is
   * ahead of it can be drawn. Not while something else holds the camera away
   * from its place (the entrance of a race, a debug view): the car is whole then.
   */
  get inside(): boolean {
    return CAMERA_PRESETS[this.preset].dist < 0 && this.camera.position.distanceTo(this.pos) < BONNET_NEAR;
  }

  /** the view from high above, which has a camera of its own */
  readonly overhead = new AboveCamera();
  /** that camera placed the last picture */
  private wasAbove = false;
  /** where the car is along the lap, for that view: the sample to start looking from */
  private where: () => number = () => -1;
  /** height of the window (CSS pixels): how high that view climbs depends on it */
  viewHeight = 720;

  /** the road the view from above is turned by, and what knows where on it the car is */
  follow(track: Track, where: () => number): void {
    this.overhead.track = track;
    this.where = where;
  }

  /** the view chosen is the one from high above */
  get above(): boolean {
    return CAMERA_PRESETS[this.preset].above === true;
  }

  /** max camera height above the car (e.g. tunnel ceiling); Infinity = free */
  ceiling = Infinity;

  update(car: Car, dt: number): void {
    const p = CAMERA_PRESETS[this.preset];
    if (p.above) { this.placeAbove(car, dt); return; }
    if (this.wasAbove) { this.wasAbove = false; this.init = false; } // back down in one cut, not in a dive
    const hood = p.dist < 0;
    const [vx, vz] = car.velocityWorld();

    // target yaw: velocity direction when moving forward, otherwise heading
    let target = car.heading;
    if (!hood && car.vx > 3) target = Math.atan2(vx, vz);
    if (!this.init) this.yaw = target;
    const k = hood ? 1 : 1 - Math.exp(-dt * 4);
    this.yaw = wrapAngle(this.yaw + wrapAngle(target - this.yaw) * k);

    const yaw = hood ? car.heading : this.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    // follow the road up and down: base height = body height, look along the slope
    const baseY = car.bodyY;
    const slope = car.pitch - car.bodyPitch; // ground slope only, not the dive/squat
    const seat = hood ? this.seat : null;
    const height = Math.min(seat ? seat.y : p.height, this.ceiling);
    // on a slope the car leans with the road, and the eye above it leans with the car
    const dist = seat ? height * slope - seat.z : hood ? p.dist : p.dist + Math.min(PULL_BACK_MAX, car.speed * PULL_BACK_PER_SPEED);
    const desired = this.desired.set(car.x - fx * dist, baseY - slope * dist + height, car.z - fz * dist);
    if (!this.init || hood) this.pos.copy(desired);
    else {
      // carried with the car, then eased towards its place behind it
      this.pos.x += vx * dt;
      this.pos.z += vz * dt;
      this.pos.lerp(desired, 1 - Math.exp(-dt * 12));
    }
    this.init = true;

    this.camera.position.copy(this.pos);
    const lookY = baseY + slope * p.lookAhead + (hood ? height - BONNET_DIP : 0.6);
    this.camera.lookAt(car.x + fx * p.lookAhead, lookY, car.z + fz * p.lookAhead);

    // widen FOV with speed; a narrow window gets a taller one
    const fov = fovForAspect(FOV_BASE + Math.min(car.speed * FOV_PER_SPEED, FOV_WIDEN_MAX), this.camera.aspect);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  private placeAbove(car: Car, dt: number): void {
    const [vx, vz] = car.velocityWorld();
    const cut = !this.wasAbove || !this.init;
    if (cut) this.overhead.index = this.where();
    this.wasAbove = this.init = true;
    this.overhead.place(this.camera, { x: car.x, y: car.bodyY, z: car.z, vx, vz, heading: car.heading, reversing: car.gear < 0 }, dt, cut, this.viewHeight);
    this.pos.copy(this.camera.position);
  }
}
