import type { Car, CarInput } from './physics/car';
import type { Track } from './track/track';

/**
 * Car + track: ground and surface under each wheel (asphalt / kerb / grass), wall collisions.
 * Shared by the game loop and the tests.
 */
export class Sim {
  /** closest-sample hints (kept between calls → cheap local searches) */
  private groundHint = [-1];
  private wallHint = [-1];
  trackIndex = -1;
  onGrass = false;
  /** impact speed of the last wall hit (m/s), for HUD/effects */
  lastImpact = 0;
  /** where the last wall contact happened and the wall normal (towards the wall) */
  impactPoint = { x: 0, y: 0, z: 0, nx: 0, nz: 0 };
  /** wall hits harder than 3 m/s since creation (counted once per contact) */
  hits = 0;
  private touching = false;
  /** car is grinding along a barrier */
  get scraping(): boolean {
    return this.touching;
  }

  constructor(readonly car: Car, readonly track: Track) {
    car.ground = (x, z) => track.heightAt(x, z, this.groundHint);
    // each wheel reads its own surface (grip, rolling resistance, kerb ribs)
    car.terrain = (x, z) => track.terrainAt(x, z, this.groundHint);
  }

  /** call once per rendered frame: where the car is (HUD "ERBA", skid marks) */
  updateSurface(): void {
    const q = this.track.closest(this.car.x, this.car.z, this.trackIndex);
    this.trackIndex = q.index;
    this.onGrass = !this.track.hasWalls && Math.abs(q.lateral) > this.track.halfWidth(q.index) + 0.5;
  }

  /** fraction of wheels on a kerb (0..1) */
  get onKerb(): number {
    return this.car.wheels.reduce((a, w) => a + w.kerb, 0) / 4;
  }

  step(dt: number, input: CarInput): void {
    this.car.step(dt, input);
    if (this.track.hasWalls) this.collideWalls();
  }

  /**
   * Barriers as a continuous wall at a fixed offset from the centerline.
   * Impact: push the car back, low restitution on the normal velocity,
   * friction scrub on the tangential one, kill some yaw.
   */
  private collideWalls(): void {
    const car = this.car;
    const q = this.track.closest(car.x, car.z, this.wallHint[0], 6);
    this.wallHint[0] = q.index;
    const halfWidth = 0.95;
    const over = Math.abs(q.lateral) - (this.track.wallOffset(q.index) - halfWidth);
    if (over <= 0) { this.touching = false; return; }

    const smp = this.track.samples[q.index];
    const side = Math.sign(q.lateral);
    const nx = smp.nx * side, nz = smp.nz * side; // outward (towards the wall)
    car.x -= nx * over;
    car.z -= nz * over;

    const [vx, vz] = car.velocityWorld();
    const vn = vx * nx + vz * nz;
    if (vn <= 0) return;
    const e = 0.25; // restitution
    const mu = 0.45; // scrub friction against the barrier
    let nvx = vx - (1 + e) * vn * nx;
    let nvz = vz - (1 + e) * vn * nz;
    const tx = -nz, tz = nx;
    const vt = nvx * tx + nvz * tz;
    const dvt = Math.sign(vt) * Math.min(Math.abs(vt), mu * (1 + e) * vn);
    nvx -= dvt * tx;
    nvz -= dvt * tz;
    car.setVelocityWorld(nvx, nvz);
    car.yawRate *= 0.6;
    this.lastImpact = vn;
    // contact point on the wall side of the car (for sparks)
    this.impactPoint = { x: car.x + nx * halfWidth, y: car.bodyY + 0.4, z: car.z + nz * halfWidth, nx, nz };
    if (!this.touching && vn > 3) this.hits++;
    this.touching = true;
  }
}
