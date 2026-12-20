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

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * Spring-damped chase camera. Follows the *velocity* direction (not the nose),
 * so when the car drifts you see it sideways — drift is readable.
 */
export class ChaseCamera {
  preset = 0;
  private yaw = 0;
  private pos = new THREE.Vector3();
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

    // target yaw: velocity direction when moving forward, otherwise heading
    let target = car.heading;
    if (!hood && car.vx > 3) {
      const [vx, vz] = car.velocityWorld();
      target = Math.atan2(vx, vz);
    }
    if (!this.init) this.yaw = target;
    const k = hood ? 1 : 1 - Math.exp(-dt * 4);
    this.yaw = wrapAngle(this.yaw + wrapAngle(target - this.yaw) * k);

    const yaw = hood ? car.heading : this.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    // follow the road up and down: base height = body height, look along the slope
    const baseY = car.bodyY;
    const slope = car.pitch - car.bodyPitch; // ground slope only, not the dive/squat
    const height = Math.min(p.height, this.ceiling);
    const desired = new THREE.Vector3(car.x - fx * p.dist, baseY - slope * p.dist + height, car.z - fz * p.dist);
    if (!this.init || hood) this.pos.copy(desired);
    else this.pos.lerp(desired, 1 - Math.exp(-dt * 12));
    this.init = true;

    this.camera.position.copy(this.pos);
    const lookY = baseY + slope * p.lookAhead + (hood ? 1.0 : 0.6);
    this.camera.lookAt(car.x + fx * p.lookAhead, lookY, car.z + fz * p.lookAhead);

    // widen FOV with speed
    const fov = 60 + Math.min(car.speed * 0.25, 18);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
