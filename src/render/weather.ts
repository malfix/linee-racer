import * as THREE from 'three';
import { lit } from './nightLight';

/**
 * Rain and sky, in the same white-lines-on-black look. (Night is light and
 * its absence: src/render/nightLight.ts; the wet road and the spray are in
 * nightLight.ts and spray.ts.)
 *
 * Rain: short white streaks falling in a box that follows the camera, slanted
 * by the wind of the viewer's own speed (the faster you go, the more they
 * streak towards you; from a camera standing by the road they fall straight).
 * At night a drop shows only where headlights catch it. Grip is handled by
 * the physics (Car.rain, wetFactor).
 */

export type TimeOfDay = 'giorno' | 'notte';
export type { Weather } from '../raceWeather';
/** what the scenery is built for: a wet road mirrors it, at night it answers the headlights */
export interface Conditions {
  wet?: boolean;
  night?: boolean;
  /** the daytime sky is drawn: only what is nearly white glows (src/race/world.ts), and a solid thing may be lighter */
  sky?: boolean;
}

const DROPS = 1400;
/** half-size of the box of rain around the camera (m) */
const BOX = { x: 28, y: 14, z: 28 };
const FALL = 9; // m/s
/** how much more than a painted line a raindrop sends back of the headlights */
const RAIN_GAIN = 1.5;

export class Rain {
  readonly object: THREE.LineSegments;
  private pos: Float32Array;
  private drops: Float32Array; // x, y, z of each drop, relative to the box centre
  private rnd = mulberry(7);

  /** how hard it rains, 0..1: fewer drops, not fainter ones */
  set strength(k: number) {
    this.object.geometry.setDrawRange(0, 2 * Math.round(DROPS * k));
  }

  constructor(night = false) {
    this.drops = new Float32Array(DROPS * 3);
    for (let i = 0; i < DROPS; i++) {
      this.drops[i * 3] = (this.rnd() * 2 - 1) * BOX.x;
      this.drops[i * 3 + 1] = (this.rnd() * 2 - 1) * BOX.y;
      this.drops[i * 3 + 2] = (this.rnd() * 2 - 1) * BOX.z;
    }
    this.pos = new Float32Array(DROPS * 6);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false });
    // at night the drops are seen in the beams, where they shine more than paint does
    mat.userData.light = { gain: RAIN_GAIN };
    this.object = new THREE.LineSegments(geom, lit(mat, { night, gain: RAIN_GAIN }));
    this.object.renderOrder = 25; // over the reflections on the road
    this.object.frustumCulled = false;
  }

  /**
   * Move the drops. `cam` = camera position; (vx, vz) = the viewer's velocity
   * in the world (m/s): the drops stream past at the opposite speed.
   */
  update(dt: number, cam: THREE.Vector3, vx: number, vz: number): void {
    const d = this.drops, p = this.pos;
    // apparent wind: the air (and the rain in it) comes at the car
    const wx = -vx, wz = -vz;
    const k = 0.045; // streak length per m/s of relative speed
    for (let i = 0; i < DROPS; i++) {
      const j = i * 3;
      d[j] += wx * dt;
      d[j + 1] -= FALL * dt;
      d[j + 2] += wz * dt;
      // wrap inside the box (the box follows the camera)
      if (d[j + 1] < -BOX.y) d[j + 1] += 2 * BOX.y;
      if (d[j] < -BOX.x) d[j] += 2 * BOX.x; else if (d[j] > BOX.x) d[j] -= 2 * BOX.x;
      if (d[j + 2] < -BOX.z) d[j + 2] += 2 * BOX.z; else if (d[j + 2] > BOX.z) d[j + 2] -= 2 * BOX.z;
      const x = cam.x + d[j], y = cam.y + d[j + 1], z = cam.z + d[j + 2];
      const o = i * 6;
      p[o] = x; p[o + 1] = y; p[o + 2] = z;
      // the streak points back along the drop's motion
      p[o + 3] = x - wx * k; p[o + 4] = y + FALL * k + 0.25; p[o + 5] = z - wz * k;
    }
    (this.object.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** small seeded PRNG (the rain looks the same every time) */
function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Sky = 'azzurro' | 'nero';

/**
 * Daytime sky: a dome around the camera, light blue at the horizon fading to
 * a deeper blue overhead (grey-blue in the rain). Everything solid is a black
 * fill, so buildings, trees and stands stand out against it as silhouettes.
 * Follow the camera with sky.position.copy(camera.position).
 */
/** the sky at the horizon: what a wet road mirrors */
export const skyHorizon = (rain: boolean): THREE.Color => new THREE.Color(rain ? 0x8a98a4 : 0x9fd0ee);

const skyZenith = (rain: boolean): THREE.Color => new THREE.Color(rain ? 0x52606d : 0x3f8fd6);
const CLEAR = [skyHorizon(false), skyZenith(false)], GREY = [skyHorizon(true), skyZenith(true)];

/** the sky between clear (0) and the grey of the rain (1) */
export function cloudSky(sky: THREE.Mesh, clouds: number): void {
  const u = (sky.material as THREE.ShaderMaterial).uniforms;
  u.uHorizon.value.lerpColors(CLEAR[0], GREY[0], clouds);
  u.uZenith.value.lerpColors(CLEAR[1], GREY[1], clouds);
}

export function buildSky(rain: boolean): THREE.Mesh {
  const horizon = skyHorizon(rain);
  const zenith = skyZenith(rain);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uHorizon: { value: horizon }, uZenith: { value: zenith } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon; uniform vec3 uZenith;
      varying vec3 vDir;
      void main() {
        float t = pow(clamp(vDir.y, 0.0, 1.0), 0.55);
        gl_FragColor = vec4(mix(uHorizon, uZenith, t), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), mat);
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  return sky;
}
