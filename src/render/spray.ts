import * as THREE from 'three';
import { BEAM_UNIFORMS, BEAMS_GLSL, lit } from './nightLight';
import { SPRAY_VEIL_MAX } from './lightRules';

/**
 * The water a car lifts off a wet road, in lines: short streaks thrown up and
 * out from the rear wheels, carried along for a moment and then left hanging
 * behind as they slow down and fall. How many, how high and how far depends
 * on `amount` (src/render/lightRules.ts sprayAmount): nothing at walking
 * pace, a plume as long as the straight at full speed. Around the streaks
 * hangs the mist: a few soft, pale puffs that grow and thin out as they are
 * left behind (the one thing here that is not a line: fine water is a cloud).
 *
 * Plus the veil: what that mist does to the view of whoever drives into it
 * (lightRules.sprayVeil), as a pale wash over the picture that never reaches
 * the road right ahead of the car.
 *
 * Fixed pools, no allocation while driving.
 */

/** streaks alive at once, at full quality */
const MAX = 720;
/** streaks a second from one car at full spray */
const RATE = 300;
/** numbers of a streak in the pool: position, velocity, age, life */
const STRIDE = 8;
/** how hard the air stops a droplet (1/s) and how fast the mist sinks (m/s²) */
const DRAG = 2.6;
const SINK = 3.2;
/** how much more than a painted line the mist sends back of the headlights */
const SPRAY_GAIN = 1.8;
/** puffs of mist alive at once, and how many a second one car leaves at full spray */
const PUFFS = 96;
const PUFF_RATE = 13;
/** numbers of a puff in the pool: position, velocity, age, life, strength */
const PSTRIDE = 9;
/** the most a single puff hides */
const PUFF_ALPHA = 0.2;
/** streaks nearer the camera than this are not drawn (m) */
const NEAR = 4.5;

export class Spray {
  readonly object: THREE.LineSegments;
  /** share of the streaks to draw, 0..1: a quality step (src/render/quality.ts) */
  density = 1;
  private readonly pool = new Float32Array(MAX * STRIDE);
  private readonly pos = new Float32Array(MAX * 6);
  private next = 0;
  private readonly owed = new Float32Array(8);
  /** the mist: soft puffs facing the camera; hidden under full spray quality */
  readonly mist: THREE.Mesh;
  private readonly puffs = new Float32Array(PUFFS * PSTRIDE);
  private readonly puffPos = new Float32Array(PUFFS * 12);
  private readonly puffFade = new Float32Array(PUFFS * 4);
  private nextPuff = 0;
  private readonly puffOwed = new Float32Array(8);
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();

  constructor(night: boolean, color: THREE.Color) {
    for (let i = 0; i < MAX; i++) this.pool[i * STRIDE + 7] = 0; // life 0 = free
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geom.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false });
    this.object = new THREE.LineSegments(geom, lit(mat, { night, gain: SPRAY_GAIN }));
    this.object.frustumCulled = false;
    this.object.renderOrder = 24;

    // the mist: one quad a puff, corners placed each frame to face the camera
    const mg = new THREE.BufferGeometry();
    const corner = new Float32Array(PUFFS * 8);
    const index: number[] = [];
    for (let k = 0; k < PUFFS; k++) {
      corner.set([-1, -1, 1, -1, 1, 1, -1, 1], k * 8);
      index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    }
    mg.setAttribute('position', new THREE.BufferAttribute(this.puffPos, 3).setUsage(THREE.DynamicDrawUsage));
    mg.setAttribute('fade', new THREE.BufferAttribute(this.puffFade, 1).setUsage(THREE.DynamicDrawUsage));
    mg.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    mg.setIndex(index);
    mg.setDrawRange(0, 0);
    this.mist = new THREE.Mesh(mg, new THREE.ShaderMaterial({
      uniforms: { ...(night ? BEAM_UNIFORMS : {}), uColor: { value: color } },
      vertexShader: /* glsl */ `
        attribute float fade;
        attribute vec2 corner;
        varying vec2 vCorner;
        varying float vFade;
        ${night ? BEAMS_GLSL : ''}
        void main() {
          vCorner = corner;
          vec4 w = modelMatrix * vec4(position, 1.0);
          // at night the mist is what the headlights make of it
          vFade = fade${night ? ' * min(0.3, uNlAmbient + nlBeams(w.xyz) * 0.3)' : ''};
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec2 vCorner;
        varying float vFade;
        void main() {
          float r = dot(vCorner, vCorner);
          float soft = (1.0 - smoothstep(0.1, 1.0, r));
          gl_FragColor = vec4(uColor, vFade * soft);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    }));
    this.mist.frustumCulled = false;
    this.mist.renderOrder = 23;
  }

  /**
   * Car `k` throws spray for `dt` seconds: its rear axle is at (x, y, z) on
   * the road, it moves at (vx, vz) m/s, (rx, rz) is the unit vector to its
   * right and `half` half its rear track. `left`, `right`: that rear wheel is
   * on the road; one in the air lifts no water.
   */
  emit(k: number, x: number, y: number, z: number, vx: number, vz: number, rx: number, rz: number, half: number, amount: number, dt: number, left = true, right = true): void {
    if (amount <= 0 || !(left || right)) return;
    // the mist, where the quality step keeps it
    if (this.density >= 1) {
      this.puffOwed[k] += Math.sqrt(amount) * PUFF_RATE * dt;
      const q = this.puffs;
      while (this.puffOwed[k] >= 1) {
        this.puffOwed[k] -= 1;
        const i = this.nextPuff * PSTRIDE;
        this.nextPuff = (this.nextPuff + 1) % PUFFS;
        const back = Math.random() * dt;
        q[i] = x - vx * back + rx * (Math.random() - 0.5) * half;
        q[i + 1] = y + 0.45;
        q[i + 2] = z - vz * back + rz * (Math.random() - 0.5) * half;
        q[i + 3] = vx * 0.16; q[i + 4] = 0.5 + amount * 1.1; q[i + 5] = vz * 0.16;
        q[i + 6] = 0;
        q[i + 7] = 0.9 + amount * 1.5;
        q[i + 8] = amount;
      }
    }
    this.owed[k] += amount * RATE * this.density * dt;
    const p = this.pool;
    const speed = Math.hypot(vx, vz);
    while (this.owed[k] >= 1) {
      this.owed[k] -= 1;
      const i = this.next * STRIDE;
      this.next = (this.next + 1) % MAX;
      // behind either rear wheel, or (one in three) from under the middle of the car
      const u = Math.random();
      const side = u < 0.36 ? -1 : u < 0.72 ? 1 : (Math.random() - 0.5) * 1.2;
      if ((u < 0.36 && !left) || (u >= 0.36 && u < 0.72 && !right)) continue;
      const lat = side * half + (Math.random() - 0.5) * 0.3;
      // somewhere along this frame's travel: the plume is a ribbon, not a string of beads
      const back = Math.random() * dt;
      p[i] = x + rx * lat - vx * back;
      p[i + 1] = y + 0.08;
      p[i + 2] = z + rz * lat - vz * back;
      // the tyre flings the water up and back (it leaves the tread near the car's own speed, so over the ground it trails slowly)
      const carry = 0.18 + Math.random() * 0.3;
      const out = (Math.random() - 0.5) * (1.5 + 3.5 * amount) + side * 0.8;
      p[i + 3] = vx * carry + rx * out;
      p[i + 4] = (1.2 + Math.random() * 2.2) * (0.5 + amount) + speed * 0.03 * Math.random();
      p[i + 5] = vz * carry + rz * out;
      p[i + 6] = 0;
      p[i + 7] = (0.35 + Math.random() * 0.75) * (0.45 + 0.8 * amount);
    }
  }

  /** age the streaks and the mist and redraw them for this camera; dt = 0 leaves the picture as it is */
  update(dt: number, camera: THREE.Camera): void {
    if (dt <= 0) return;
    this.updateMist(dt, camera);
    const cam = camera.position;
    const p = this.pool, o = this.pos;
    const drag = Math.exp(-DRAG * dt);
    let n = 0;
    for (let k = 0; k < MAX; k++) {
      const i = k * STRIDE;
      if (p[i + 7] <= 0) continue;
      p[i + 6] += dt;
      if (p[i + 6] >= p[i + 7]) { p[i + 7] = 0; continue; }
      p[i + 3] *= drag; p[i + 5] *= drag;
      p[i + 4] = p[i + 4] * drag - SINK * dt;
      p[i] += p[i + 3] * dt; p[i + 1] += p[i + 4] * dt; p[i + 2] += p[i + 5] * dt;
      // a streak along its own motion, never shorter than a droplet you can see
      // a streak right in front of the lens would be a bar across the picture
      const cx = p[i] - cam.x, cy = p[i + 1] - cam.y, cz = p[i + 2] - cam.z;
      if (cx * cx + cy * cy + cz * cz < NEAR * NEAR) continue;
      const t = p[i + 6] / p[i + 7];
      const len = 0.07 + 0.04 * (1 - t);
      o[n++] = p[i]; o[n++] = p[i + 1]; o[n++] = p[i + 2];
      o[n++] = p[i] - p[i + 3] * len; o[n++] = p[i + 1] - p[i + 4] * len + 0.12 + 0.25 * t; o[n++] = p[i + 2] - p[i + 5] * len;
    }
    const geom = this.object.geometry;
    if (n > 0) {
      const attr = geom.attributes.position as THREE.BufferAttribute;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n);
      attr.needsUpdate = true;
    }
    geom.setDrawRange(0, n / 3);
  }

  private updateMist(dt: number, camera: THREE.Camera): void {
    const q = this.puffs, o = this.puffPos, f = this.puffFade;
    const right = this.right.setFromMatrixColumn(camera.matrixWorld, 0), up = this.up.setFromMatrixColumn(camera.matrixWorld, 1);
    const cam = camera.position;
    const drag = Math.exp(-1.4 * dt);
    let n = 0;
    for (let k = 0; k < PUFFS; k++) {
      const i = k * PSTRIDE;
      if (q[i + 7] <= 0) continue;
      q[i + 6] += dt;
      if (q[i + 6] >= q[i + 7]) { q[i + 7] = 0; continue; }
      q[i + 3] *= drag; q[i + 5] *= drag; q[i + 4] *= drag;
      q[i] += q[i + 3] * dt; q[i + 1] += q[i + 4] * dt; q[i + 2] += q[i + 5] * dt;
      const t = q[i + 6] / q[i + 7], amount = q[i + 8];
      // it swells as it is left behind, comes up quickly and thins out slowly
      const r = 0.55 + (1.2 + 2.6 * amount) * Math.sqrt(t) * q[i + 7] * 0.6;
      // a puff the camera is inside of would wash the whole picture: that is the veil's job
      const near = Math.min(1, Math.max(0, (Math.hypot(q[i] - cam.x, q[i + 1] - cam.y, q[i + 2] - cam.z) - r - 1.5) / 6));
      const a = PUFF_ALPHA * amount * Math.min(1, t * 9) * (1 - t) * near;
      for (let c = 0; c < 4; c++) {
        const sx = c === 0 || c === 3 ? -r : r, sy = c < 2 ? -r : r;
        o[n * 3] = q[i] + right.x * sx + up.x * sy;
        o[n * 3 + 1] = Math.max(q[i + 1] + right.y * sx + up.y * sy, q[i + 1] - 0.4);
        o[n * 3 + 2] = q[i + 2] + right.z * sx + up.z * sy;
        f[n] = a;
        n++;
      }
    }
    const g = this.mist.geometry;
    if (n > 0) {
      const pos = g.attributes.position as THREE.BufferAttribute, fade = g.attributes.fade as THREE.BufferAttribute;
      pos.clearUpdateRanges(); pos.addUpdateRange(0, n * 3); pos.needsUpdate = true;
      fade.clearUpdateRanges(); fade.addUpdateRange(0, n); fade.needsUpdate = true;
    }
    g.setDrawRange(0, (n / 4) * 6);
  }

  /** forget every streak (the cars were moved: a restart, a replay) */
  clear(): void {
    for (let i = 0; i < PUFFS; i++) this.puffs[i * PSTRIDE + 7] = 0;
    this.puffOwed.fill(0);
    this.mist.geometry.setDrawRange(0, 0);
    for (let i = 0; i < MAX; i++) this.pool[i * STRIDE + 7] = 0;
    this.owed.fill(0);
    this.object.geometry.setDrawRange(0, 0);
  }
}

/**
 * The wash of spray over the view: a full-screen sheet in the colour of the
 * mist, clear at the bottom of the picture (the road right ahead stays
 * readable) and densest around the horizon, where the car ahead is.
 */
export class SprayVeil {
  readonly object: THREE.Mesh;
  private readonly level: { value: number };
  /** eased, so a car crossing ahead does not make the picture blink */
  private shown = 0;

  constructor(color: THREE.Color) {
    this.level = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { uLevel: this.level, uColor: { value: color } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uLevel; uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float band = smoothstep(0.16, 0.52, vUv.y) * (1.0 - 0.45 * smoothstep(0.62, 1.0, vUv.y));
          gl_FragColor = vec4(uColor, uLevel * band);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthTest: false, depthWrite: false,
    });
    this.object = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.object.frustumCulled = false;
    this.object.renderOrder = 30;
    this.object.visible = false;
  }

  /** `target` = the veil wanted now (lightRules.sprayVeil, the most of the cars ahead) */
  update(target: number, dt: number): void {
    const want = Math.max(0, Math.min(SPRAY_VEIL_MAX, target));
    this.shown += (want - this.shown) * Math.min(1, dt * 5);
    this.level.value = this.shown;
    this.object.visible = this.shown > 0.01;
  }

  /** off at once: the view it was over is gone */
  clear(): void {
    this.shown = this.level.value = 0;
    this.object.visible = false;
  }
}
