import * as THREE from 'three';
import { FLICK_MAX } from './markRules';

/**
 * What flies off the cars for a moment, in lines (no transparency):
 *  - smoke puffs from tyres that slide: octagonal rings facing the camera
 *    that grow, rise and "dissolve" by dropping segments as they age
 *  - streaks with gravity: sparks from wall contacts, grass and earth thrown
 *    up by a wheel off the road, the flick of a wheel striking a kerb
 *
 * Fixed pools, the oldest written over by the newest; one draw call; nothing
 * is allocated while driving.
 */

/** puffs alive at once: the field of a race can smoke together */
const MAX_PUFFS = 320;
const MAX_STREAKS = 480;
const RING = 8;
/** numbers of a puff in the pool: x, y, z, radius, age, life (0 = free), seed */
const PUFF = 7;
/** numbers of a streak: x, y, z, vx, vy, vz, age, life (0 = free), floor, kind */
const STREAK = 10;
/** height of a wall contact above the road (m), as Sim reports it */
const CONTACT_HEIGHT = 0.4;
/** wheels that can smoke or throw grass at once: eight cars */
const WHEELS = 32;
/** puffs a second from a wheel in full smoke, tufts a second from a wheel on the grass at full speed */
const SMOKE_RATE = 28;
const TUFT_RATE = 46;

/** kinds of streak, and their colours (linear): a spark is white hot, the smoke a pale grey, grass and earth their own */
const SPARK = 0;
const TUFT = 1;
const EARTH = 2;
const FLICK = 3;
const SMOKE_COLOR = [0.62, 0.62, 0.62];
const STREAK_COLOR = [[1, 1, 1], [0.2, 0.55, 0.24], [0.42, 0.3, 0.17], [0.8, 0.8, 0.8]];

export class Particles {
  readonly object: THREE.LineSegments;
  private readonly pos: Float32Array;
  private readonly color: Float32Array;
  private readonly puffs = new Float32Array(MAX_PUFFS * PUFF);
  private readonly streaks = new Float32Array(MAX_STREAKS * STREAK);
  private nextPuff = 0;
  private nextStreak = 0;
  private readonly smokeOwed = new Float32Array(WHEELS);
  private readonly tuftOwed = new Float32Array(WHEELS);
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly ranges = [{ start: 0, count: 0 }, { start: 0, count: 0 }];

  constructor() {
    const segs = MAX_PUFFS * RING + MAX_STREAKS;
    this.pos = new Float32Array(segs * 6);
    this.color = new Float32Array(segs * 6);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geom.setAttribute('color', new THREE.BufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage));
    geom.setDrawRange(0, 0);
    this.object = new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ vertexColors: true }));
    this.object.frustumCulled = false;
  }

  /** wheel `k` (car x 4 + wheel) is sliding with `amount` (0..1, markRules.smokeAmount): emits puffs at a rate ∝ amount */
  smoke(k: number, x: number, y: number, z: number, amount: number, dt: number): void {
    if (!(amount > 0)) return;
    this.smokeOwed[k] += amount * SMOKE_RATE * dt;
    const q = this.puffs;
    while (this.smokeOwed[k] >= 1) {
      this.smokeOwed[k] -= 1;
      const i = this.nextPuff * PUFF;
      this.nextPuff = (this.nextPuff + 1) % MAX_PUFFS;
      q[i] = x + (Math.random() - 0.5) * 0.3; q[i + 1] = y + 0.15; q[i + 2] = z + (Math.random() - 0.5) * 0.3;
      q[i + 3] = 0.15; q[i + 4] = 0; q[i + 5] = 0.9 + Math.random() * 0.6; q[i + 6] = Math.floor(Math.random() * 1000);
    }
  }

  /**
   * Wheel `k` is on the grass at (x, y, z), moving at (vx, vz) m/s, and
   * throws up `amount` (0..1, markRules.tuftAmount): blades of grass and
   * crumbs of earth, flung up and back from the tread.
   */
  tufts(k: number, x: number, y: number, z: number, vx: number, vz: number, amount: number, dt: number): void {
    if (!(amount > 0)) return;
    this.tuftOwed[k] += amount * TUFT_RATE * dt;
    while (this.tuftOwed[k] >= 1) {
      this.tuftOwed[k] -= 1;
      // the tread lets go of them at a share of the car's own speed, so over the ground they trail behind it
      const carry = 0.25 + Math.random() * 0.4;
      const a = Math.random() * Math.PI * 2, out = 0.4 + Math.random() * 1.6;
      this.streak(
        x + (Math.random() - 0.5) * 0.2, y + 0.05, z + (Math.random() - 0.5) * 0.2,
        vx * carry + Math.cos(a) * out, 1.2 + Math.random() * (1.5 + 2.5 * amount), vz * carry + Math.sin(a) * out,
        0.35 + Math.random() * 0.45, y, Math.random() < 0.6 ? TUFT : EARTH,
      );
    }
  }

  /** a wheel moving at (vx, vz) strikes a kerb at (x, y, z): `n` short streaks off its edge (markRules.kerbFlick) */
  flick(x: number, y: number, z: number, vx: number, vz: number, n: number): void {
    for (let k = Math.min(n, FLICK_MAX); k > 0; k--) {
      const carry = 0.3 + Math.random() * 0.3;
      const a = Math.random() * Math.PI * 2;
      this.streak(x, y + 0.04, z, vx * carry + Math.cos(a) * 1.2, 1 + Math.random() * 2.2, vz * carry + Math.sin(a) * 1.2, 0.15 + Math.random() * 0.2, y, FLICK);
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
      const sp = 3 + Math.random() * v * 0.8;
      const a = Math.random() * Math.PI * 2;
      // bounce away from the wall, spread along it
      this.streak(
        x, y, z,
        -nx * sp * 0.6 + Math.cos(a) * sp * 0.5, 1 + Math.random() * 3, -nz * sp * 0.6 + Math.sin(a) * sp * 0.5,
        0.3 + Math.random() * 0.4, floorY, SPARK,
      );
    }
  }

  private streak(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, floor: number, kind: number): void {
    const s = this.streaks, i = this.nextStreak * STREAK;
    this.nextStreak = (this.nextStreak + 1) % MAX_STREAKS;
    s[i] = x; s[i + 1] = y; s[i + 2] = z; s[i + 3] = vx; s[i + 4] = vy; s[i + 5] = vz;
    s[i + 6] = 0; s[i + 7] = life; s[i + 8] = floor; s[i + 9] = kind;
  }

  update(dt: number, camera: THREE.Camera): void {
    // camera-facing basis for the rings
    const right = this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    const up = this.up.setFromMatrixColumn(camera.matrixWorld, 1);
    let o = 0;
    const p = this.pos, c = this.color;

    const q = this.puffs;
    for (let k = 0; k < MAX_PUFFS; k++) {
      const i = k * PUFF;
      if (q[i + 5] <= 0) continue;
      q[i + 4] += dt;
      if (q[i + 4] >= q[i + 5]) { q[i + 5] = 0; continue; }
      const t = q[i + 4] / q[i + 5];
      q[i + 3] += dt * 1.1;
      q[i + 1] += dt * 0.6;
      const x = q[i], y = q[i + 1], z = q[i + 2], r = q[i + 3];
      // dissolve: keep fewer segments as the puff ages
      const keep = Math.ceil(RING * (1 - t * t));
      for (let s = 0; s < RING; s++) {
        if (((s * 37 + q[i + 6]) % RING) >= keep) continue;
        const a0 = (s / RING) * Math.PI * 2, a1 = ((s + 1) / RING) * Math.PI * 2;
        const c0 = Math.cos(a0) * r, s0 = Math.sin(a0) * r, c1 = Math.cos(a1) * r, s1 = Math.sin(a1) * r;
        for (let v = 0; v < 6; v += 3) { c[o + v] = SMOKE_COLOR[0]; c[o + v + 1] = SMOKE_COLOR[1]; c[o + v + 2] = SMOKE_COLOR[2]; }
        p[o++] = x + right.x * c0 + up.x * s0; p[o++] = y + right.y * c0 + up.y * s0; p[o++] = z + right.z * c0 + up.z * s0;
        p[o++] = x + right.x * c1 + up.x * s1; p[o++] = y + right.y * c1 + up.y * s1; p[o++] = z + right.z * c1 + up.z * s1;
      }
    }

    const s = this.streaks;
    for (let k = 0; k < MAX_STREAKS; k++) {
      const i = k * STREAK;
      if (s[i + 7] <= 0) continue;
      s[i + 6] += dt;
      if (s[i + 6] >= s[i + 7]) { s[i + 7] = 0; continue; }
      s[i + 4] -= 9.81 * dt;
      s[i] += s[i + 3] * dt; s[i + 1] += s[i + 4] * dt; s[i + 2] += s[i + 5] * dt;
      if (s[i + 1] < s[i + 8]) { s[i + 1] = s[i + 8]; s[i + 4] *= -0.3; }
      const col = STREAK_COLOR[s[i + 9]];
      for (let v = 0; v < 6; v += 3) { c[o + v] = col[0]; c[o + v + 1] = col[1]; c[o + v + 2] = col[2]; }
      p[o++] = s[i]; p[o++] = s[i + 1]; p[o++] = s[i + 2];
      p[o++] = s[i] - s[i + 3] * 0.035; p[o++] = s[i + 1] - s[i + 4] * 0.035; p[o++] = s[i + 2] - s[i + 5] * 0.035;
    }

    const geom = this.object.geometry;
    // upload only the live part of the buffers, and nothing while they stay empty
    if (o > 0) {
      for (let k = 0; k < ATTRIBUTES.length; k++) {
        const attr = geom.attributes[ATTRIBUTES[k]] as THREE.BufferAttribute;
        // (one range object each, kept: the renderer only empties the list)
        const range = this.ranges[k];
        range.count = o;
        attr.updateRanges.length = 0;
        attr.updateRanges.push(range);
        attr.needsUpdate = true;
      }
    }
    geom.setDrawRange(0, o / 3);
  }

  /** forget everything in the air (the cars were moved: a restart, a replay) */
  clear(): void {
    for (let k = 0; k < MAX_PUFFS; k++) this.puffs[k * PUFF + 5] = 0;
    for (let k = 0; k < MAX_STREAKS; k++) this.streaks[k * STREAK + 7] = 0;
    this.smokeOwed.fill(0);
    this.tuftOwed.fill(0);
    this.object.geometry.setDrawRange(0, 0);
  }
}

const ATTRIBUTES = ['position', 'color'] as const;
