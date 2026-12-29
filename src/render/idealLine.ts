import * as THREE from 'three';
import { Autopilot } from '../ai/autopilot';
import type { Car } from '../physics/car';
import type { Track } from '../track/track';
import { BRAKE_FROM, LIFT_FROM, LINE_SHARE, type IdealLineMode } from './idealLineRules';

/**
 * The racing line drawn on the road, for who is learning a circuit. It is the
 * line the opponents drive (src/ai/racingLine.ts) and its colour is a question
 * of speed: at every point, the speed the car has NOW against the one the lap
 * allows THERE for this car on these tyres (src/ai/speedProfile.ts).
 *  - green: carry on
 *  - amber: at the limit, lift
 *  - red: too fast for that point, brake
 * So the red comes towards a car that accelerates down a straight, and the
 * place where it reaches the nose is where to brake: earlier for a car that
 * is faster, later in one that brakes better.
 *
 * One mesh for the whole lap, built once; per frame only a few uniforms move.
 */

/** half its width (m), and how far over the road it lies: over the asphalt and the tyre marks, under the painted lines */
const HALF = 0.16;
const LIFT = 0.015;
/** it begins ahead of the car and fades out further on (m) */
const NEAR = 6;
const FAR = 330;
const GREEN = 0x1f9d43, AMBER = 0xe0a020, RED = 0xe02a20;
const glsl = (v: number): string => v.toFixed(3);

export class IdealLine {
  /** in the scene from the start, empty until the line is first wanted: working it out takes a moment, and most drives do without */
  readonly object = new THREE.Group();
  mode: IdealLineMode = 'off';
  private made: ReturnType<IdealLine['make']> | null = null;
  /** what the speeds in the mesh were worked out for */
  private planned: { p: unknown; grip: number } | null = null;

  constructor(private readonly track: Track) {
    this.object.name = 'ideal-line';
    this.object.visible = false;
  }

  private make() {
    const { track } = this;
    const pilot = new Autopilot(track);
    pilot.aggression = pilot.braking = LINE_SHARE;
    const S = track.samples, n = S.length, line = pilot.line;
    // a pair of corners per sample, and the first again at the end to close the lap
    const pos = new Float32Array((n + 1) * 6), along = new Float32Array((n + 1) * 2), side = new Float32Array((n + 1) * 2);
    const index = new Uint32Array(n * 6);
    for (let k = 0; k <= n; k++) {
      const i = k % n, s = S[i];
      for (let c = 0; c < 2; c++) {
        const off = line.offset[i] + (c === 0 ? HALF : -HALF), v = k * 2 + c;
        const x = s.x + s.nx * off, z = s.z + s.nz * off;
        pos.set([x, track.heightAt(x, z, [i], s.y) + LIFT, z], v * 3);
        along[v] = k === n ? track.length : s.s;
        side[v] = c === 0 ? 1 : -1;
      }
      if (k < n) { const v = k * 2; index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], k * 6); }
    }
    const geom = new THREE.BufferGeometry();
    const speeds = new THREE.BufferAttribute(new Float32Array((n + 1) * 2).fill(100), 1);
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setAttribute('along', new THREE.BufferAttribute(along, 1));
    geom.setAttribute('side', new THREE.BufferAttribute(side, 1));
    geom.setAttribute('allowed', speeds);
    geom.setIndex(new THREE.BufferAttribute(index, 1));
    const uniforms = {
      uS: { value: 0 }, uV: { value: 0 }, uLap: { value: track.length }, uAll: { value: 1 },
      uGreen: { value: new THREE.Color(GREEN) }, uAmber: { value: new THREE.Color(AMBER) }, uRed: { value: new THREE.Color(RED) },
    };
    const mesh = new THREE.Mesh(geom, new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        attribute float along, side, allowed;
        varying float vAlong, vSide, vAllowed;
        void main() {
          vAlong = along; vSide = side; vAllowed = allowed;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uS, uV, uLap, uAll;
        uniform vec3 uGreen, uAmber, uRed;
        varying float vAlong, vSide, vAllowed;
        void main() {
          float ahead = mod(vAlong - uS + uLap, uLap);
          float a = smoothstep(${glsl(NEAR)}, ${glsl(NEAR + 6)}, ahead) * (1.0 - smoothstep(${glsl(FAR * 0.6)}, ${glsl(FAR)}, ahead));
          // dashes of 3 m every 5, which even out far away
          float w = fwidth(vAlong / 5.0);
          a *= mix(step(fract(vAlong / 5.0), 0.6), 0.6, clamp(w * 2.0, 0.0, 1.0));
          a *= 1.0 - smoothstep(0.75, 1.0, abs(vSide));
          float over = uV / max(vAllowed, 1.0) - 1.0;
          float lift = smoothstep(${glsl(LIFT_FROM - 0.02)}, ${glsl(LIFT_FROM + 0.02)}, over);
          float brake = smoothstep(${glsl(BRAKE_FROM - 0.02)}, ${glsl(BRAKE_FROM + 0.02)}, over);
          a *= mix(lift, 1.0, uAll);
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(mix(uGreen, uAmber, lift), uRed, brake), a * 0.85);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 7; // over the marks of the tyres
    this.object.add(mesh);
    return { pilot, speeds, uniforms };
  }

  /** the speed the line allows this car at a sample (m/s) */
  allowed(car: Car, index: number): number {
    return (this.made ??= this.make()).pilot.plannedSpeed(car, index);
  }

  /** once per driving frame: the car and the sample of the lap it is at; `wanted` false hides it (the flag, a stop) */
  frame(car: Car, index: number, wanted = true): void {
    const on = this.mode !== 'off' && wanted;
    this.object.visible = on;
    if (!on) return;
    const { pilot, speeds, uniforms: u } = (this.made ??= this.make()), s = this.track.samples[index];
    if (this.planned?.p !== car.p || this.planned.grip !== car.roadGrip) {
      this.planned = { p: car.p, grip: car.roadGrip };
      const n = this.track.samples.length, to = speeds.array as Float32Array;
      for (let k = 0; k <= n; k++) to[2 * k] = to[2 * k + 1] = pilot.plannedSpeed(car, k % n);
      speeds.needsUpdate = true;
    }
    u.uS.value = s.s + (car.x - s.x) * s.tx + (car.z - s.z) * s.tz;
    u.uV.value = Math.max(0, car.vx);
    u.uAll.value = this.mode === 'intera' ? 1 : 0;
  }
}
