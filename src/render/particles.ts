import * as THREE from 'three';
import { LINE } from './vector';

/**
 * Line particles in the 1-bit style (no transparency):
 *  - smoke puffs: octagonal rings facing the camera that grow, rise and
 *    "dissolve" by dropping segments as they age
 *  - sparks: short streaks with gravity, from wall contacts
 */
interface Puff { x: number; y: number; z: number; r: number; age: number; life: number; seed: number }
interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; floor: number }

const MAX_PUFFS = 160;
const MAX_SPARKS = 260;
const RING = 8;
/** height of a wall contact above the road (m), as Sim reports it */
const CONTACT_HEIGHT = 0.4;

export class Particles {
  readonly object: THREE.LineSegments;
  private pos: Float32Array;
  private puffs: Puff[] = [];
  private sparks: Spark[] = [];
  private emitAcc = [0, 0, 0, 0];

  constructor() {
    this.pos = new Float32Array((MAX_PUFFS * RING + MAX_SPARKS) * 6);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geom.setDrawRange(0, 0);
    this.object = new THREE.LineSegments(geom, LINE);
    this.object.frustumCulled = false;
  }

  /** wheel i is sliding with `amount` (0..1): emits puffs at a rate ∝ amount */
  smoke(i: number, x: number, y: number, z: number, amount: number, dt: number): void {
    this.emitAcc[i] += amount * 28 * dt;
    while (this.emitAcc[i] >= 1) {
      this.emitAcc[i] -= 1;
      if (this.puffs.length >= MAX_PUFFS) this.puffs.shift();
      this.puffs.push({
        x: x + (Math.random() - 0.5) * 0.3, y: y + 0.15, z: z + (Math.random() - 0.5) * 0.3,
        r: 0.15, age: 0, life: 0.9 + Math.random() * 0.6, seed: Math.random() * 1000,
      });
    }
  }

  /**
   * wall hit at (x,y,z), wall normal (nx,nz) pointing at the wall, impact speed v.
   * `floorY`: height of the road under the hit, where the sparks bounce (the
   * contact point is given 0.4 m above the car's ground: see Sim.impactPoint).
   */
  sparksAt(x: number, y: number, z: number, nx: number, nz: number, v: number, floorY = y - CONTACT_HEIGHT): void {
    const n = Math.min(60, Math.round(v * 5));
    for (let k = 0; k < n; k++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const sp = 3 + Math.random() * v * 0.8;
      const a = Math.random() * Math.PI * 2;
      // bounce away from the wall, spread along it
      this.sparks.push({
        x, y, z,
        vx: -nx * sp * 0.6 + Math.cos(a) * sp * 0.5,
        vy: 1 + Math.random() * 3,
        vz: -nz * sp * 0.6 + Math.sin(a) * sp * 0.5,
        age: 0, life: 0.3 + Math.random() * 0.4, floor: floorY,
      });
    }
  }

  update(dt: number, camera: THREE.Camera): void {
    // camera-facing basis for the rings
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    let o = 0;
    const p = this.pos;

    this.puffs = this.puffs.filter((f) => (f.age += dt) < f.life);
    for (const f of this.puffs) {
      const t = f.age / f.life;
      f.r += dt * 1.1;
      f.y += dt * 0.6;
      // dissolve: keep fewer segments as the puff ages
      const keep = Math.ceil(RING * (1 - t * t));
      for (let s = 0; s < RING; s++) {
        if (((s * 37 + Math.floor(f.seed)) % RING) >= keep) continue;
        const a0 = (s / RING) * Math.PI * 2, a1 = ((s + 1) / RING) * Math.PI * 2;
        const c0 = Math.cos(a0) * f.r, s0 = Math.sin(a0) * f.r, c1 = Math.cos(a1) * f.r, s1 = Math.sin(a1) * f.r;
        p[o++] = f.x + right.x * c0 + up.x * s0; p[o++] = f.y + right.y * c0 + up.y * s0; p[o++] = f.z + right.z * c0 + up.z * s0;
        p[o++] = f.x + right.x * c1 + up.x * s1; p[o++] = f.y + right.y * c1 + up.y * s1; p[o++] = f.z + right.z * c1 + up.z * s1;
      }
    }

    this.sparks = this.sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of this.sparks) {
      s.vy -= 9.81 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < s.floor) { s.y = s.floor; s.vy *= -0.3; }
      p[o++] = s.x; p[o++] = s.y; p[o++] = s.z;
      p[o++] = s.x - s.vx * 0.035; p[o++] = s.y - s.vy * 0.035; p[o++] = s.z - s.vz * 0.035;
    }

    const geom = this.object.geometry;
    // upload only the live part of the buffer, and nothing while it stays empty
    if (o > 0) {
      const attr = geom.attributes.position as THREE.BufferAttribute;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, o);
      attr.needsUpdate = true;
    }
    geom.setDrawRange(0, o / 3);
  }
}
