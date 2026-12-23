import * as THREE from 'three';
import type { Car } from '../physics/car';

export interface CameraPreset {
  name: string;
  /** distance behind the car (m) */
  dist: number;
  /** height above ground (m) */
  height: number;
  /** look-at point ahead of the car (m) */
  lookAhead: number;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  { name: 'alta 40°', dist: 7, height: 6, lookAhead: 10 },
  { name: 'bassa', dist: 7, height: 2.8, lookAhead: 6 },
  { name: 'cofano', dist: -0.4, height: 1.25, lookAhead: 20 },
];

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

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  cycle(): string {
    this.preset = (this.preset + 1) % CAMERA_PRESETS.length;
    return CAMERA_PRESETS[this.preset].name;
  }

  snap(car: Car): void {
    this.init = false;
    this.update(car, 0);
  }

  /** the camera is inside the car (bonnet view): the car's own body must not be drawn */
  get inside(): boolean {
    return CAMERA_PRESETS[this.preset].dist < 0;
  }

  /** max camera height above the car (e.g. tunnel ceiling); Infinity = free */
  ceiling = Infinity;

  update(car: Car, dt: number): void {
    const p = CAMERA_PRESETS[this.preset];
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
    const height = Math.min(p.height, this.ceiling);
    const dist = hood ? p.dist : p.dist + Math.min(PULL_BACK_MAX, car.speed * PULL_BACK_PER_SPEED);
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
    const lookY = baseY + slope * p.lookAhead + (hood ? 1.0 : 0.6);
    this.camera.lookAt(car.x + fx * p.lookAhead, lookY, car.z + fz * p.lookAhead);

    // widen FOV with speed; a narrow window gets a taller one
    const fov = fovForAspect(FOV_BASE + Math.min(car.speed * FOV_PER_SPEED, FOV_WIDEN_MAX), this.camera.aspect);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
