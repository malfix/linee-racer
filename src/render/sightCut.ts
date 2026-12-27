import * as THREE from 'three';
import type { Track } from '../track/track';

/**
 * Nothing hides the road from the camera high above (./aboveCamera).
 *
 * What stands beside or over the road (a gantry, a footbridge, a tree, a
 * building, the deck of a bridge) keeps its place in the picture, but where
 * the line of sight through it ends on the road, or on the car, it is cut
 * open: its black fill is left out and its lines are dimmed, like the dashed
 * outline of a roof on a plan. The rule is about lines of sight, point by
 * point, so the opening slides along with the camera and never pops.
 *
 * The ground itself is not cut: seen this steeply no hill of the game stands
 * in front of the road (checked in tests/aboveCamera.test.ts).
 */

/** the opening reaches this far past the paved edge (m), and closes over the next metres */
const CUT_MARGIN = 1.2;
const CUT_SOFT = 1.5;
/** things lower than this over the road hide nothing worth a cut: a sign, a barrier (m) */
const CUT_LOW = 0.6;
/** round the car, on the road or off it, everything is open this far (m) */
const CUT_CAR = 7;
/** brightness of the lines left over the road */
const CUT_DIM = 0.3;
/** buildings end at this share of the camera's height, as if sliced: a tower next to the lens would be all there is to see */
const CUT_TOP = 0.55;

/** side of the map of the road (texels) and how far from the road it knows the way to it (m) */
const MAP = 512;
const REACH = 48;

/** where the road is, on a square map: r = metres past the paved edge (negative on the road), g = its height */
export interface RoadMap {
  size: number;
  minX: number;
  minZ: number;
  span: number;
  /** two values a texel */
  data: Float32Array;
}

/**
 * The map of a track's road. `skip(i)`: samples left out, the decks of the
 * bridges: what is under them is the road the map is about.
 */
export function roadMap(track: Track, skip: (i: number) => boolean = () => false, size = MAP): RoadMap {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, y = 0;
  const S = track.samples, n = S.length;
  for (const s of S) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
    y += s.y / n;
  }
  const span = Math.max(maxX - minX, maxZ - minZ) + 2 * (REACH + 10), cell = span / size;
  const x0 = (minX + maxX) / 2 - span / 2, z0 = (minZ + maxZ) / 2 - span / 2;
  const data = new Float32Array(size * size * 2);
  for (let k = 0; k < size * size; k++) { data[2 * k] = REACH; data[2 * k + 1] = y; }
  for (let i = 0; i < n; i++) {
    if (skip(i)) continue;
    const a = S[i], b = S[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz || 1;
    const paved = track.pavedOffset(i), reach = REACH + paved;
    const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach - x0) / cell)), i1 = Math.min(size - 1, Math.ceil((Math.max(a.x, b.x) + reach - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach - z0) / cell)), j1 = Math.min(size - 1, Math.ceil((Math.max(a.z, b.z) + reach - z0) / cell));
    for (let j = j0; j <= j1; j++) {
      const pz = z0 + (j + 0.5) * cell - a.z;
      for (let c = i0; c <= i1; c++) {
        const px = x0 + (c + 0.5) * cell - a.x;
        const u = Math.max(0, Math.min(1, (px * dx + pz * dz) / d2));
        const d = Math.hypot(px - dx * u, pz - dz * u) - paved;
        const o = 2 * (j * size + c);
        if (d < data[o]) { data[o] = d; data[o + 1] = a.y + (b.y - a.y) * u; }
      }
    }
  }
  return { size, minX: x0, minZ: z0, span, data };
}

/** the map at a place, blended between texels as the GPU does it: metres past the paved edge, height of the road */
function readMap(m: RoadMap, x: number, z: number): [past: number, y: number] {
  const at = (v: number): [number, number] => {
    const t = Math.max(0, Math.min(m.size - 1.001, (v / m.span) * m.size - 0.5));
    return [Math.floor(t), t - Math.floor(t)];
  };
  const [i, u] = at(x - m.minX), [j, w] = at(z - m.minZ);
  const mix = (k: number): number => {
    const v = (a: number, b: number): number => m.data[2 * ((j + b) * m.size + i + a) + k];
    return (v(0, 0) * (1 - u) + v(1, 0) * u) * (1 - w) + (v(0, 1) * (1 - u) + v(1, 1) * u) * w;
  };
  return [mix(0), mix(1)];
}

/**
 * The rule of the shader below in plain numbers, for the tests: is a solid
 * point of something tall left out of the picture taken from `eye`? `car`:
 * where the car is, on the road.
 */
export function cutAway(m: RoadMap, eye: V3, p: V3, car: V3): boolean {
  if (p.y > car.y + (eye.y - car.y) * CUT_TOP) return true;
  let y = car.y, past = REACH, gx = p.x, gz = p.z;
  for (let i = 0; i < 3; i++) {
    const t = (eye.y - y) / Math.max(eye.y - p.y, 1);
    gx = eye.x + (p.x - eye.x) * t; gz = eye.z + (p.z - eye.z) * t;
    const [d, h] = readMap(m, gx, gz);
    past = d;
    if (past < REACH / 2) y = h;
  }
  past = Math.min(past, Math.hypot(gx - car.x, gz - car.z) - CUT_CAR);
  return p.y >= y + CUT_LOW && past < CUT_MARGIN + CUT_SOFT / 2;
}
interface V3 { x: number; y: number; z: number }

const f = (v: number): string => v.toFixed(3);
/** how open a point of the world is to the road behind it: 0 = drawn as it is, 1 = cut */
const SIGHT_GLSL = /* glsl */ `
  uniform sampler2D uCutRoad;
  uniform vec3 uCutRect;
  uniform vec4 uCutCar;
  varying vec3 vCutPos;
  float cutOpen() {
    vec3 e = cameraPosition, p = vCutPos;
    // the ground behind the point: from the height of the car's road to that of the road found there
    float y = uCutCar.y;
    vec2 g = p.xz;
    float past = ${f(REACH)};
    for (int i = 0; i < 3; i++) {
      g = e.xz + (p.xz - e.xz) * ((e.y - y) / max(e.y - p.y, 1.0));
      vec2 road = texture2D(uCutRoad, (g - uCutRect.xy) * uCutRect.z).rg;
      past = road.r;
      if (past < ${f(REACH / 2)}) y = road.g;
    }
    past = min(past, distance(g, uCutCar.xz) - ${f(CUT_CAR)});
    return (1.0 - smoothstep(${f(CUT_MARGIN)}, ${f(CUT_MARGIN + CUT_SOFT)}, past)) * step(y + ${f(CUT_LOW)}, p.y);
  }`;

export class SightCut {
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly made = new Map<THREE.Material, THREE.Material>();

  constructor(map: RoadMap) {
    const half = new Uint16Array(map.data.length);
    for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(map.data[k]);
    const t = new THREE.DataTexture(half, map.size, map.size, THREE.RGFormat, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.uniforms = {
      uCutRoad: { value: t },
      uCutRect: { value: new THREE.Vector3(map.minX, map.minZ, 1 / map.span) },
      uCutCar: { value: new THREE.Vector4() },
    };
  }

  /** where the car is (its road's height), and how high over it the camera */
  at(x: number, y: number, z: number, above: number): void {
    (this.uniforms.uCutCar.value as THREE.Vector4).set(x, y, z, y + above * CUT_TOP);
  }

  /** the same material, cut open where it would hide the road (made once) */
  of(m: THREE.Material): THREE.Material {
    let cut = this.made.get(m);
    if (cut) return cut;
    cut = m.clone();
    const lines = m instanceof THREE.LineBasicMaterial;
    const before = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
    cut.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer); // what the night did to it (src/render/nightLight.ts)
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vCutPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvCutPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${SIGHT_GLSL}`)
        .replace('void main() {', `void main() {\n  if (vCutPos.y > uCutCar.w) discard;\n  float open = cutOpen();\n${lines ? '' : '  if (open > 0.5) discard;\n'}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${lines ? `gl_FragColor.rgb *= 1.0 - ${f(1 - CUT_DIM)} * open;` : ''}`);
    };
    cut.customProgramCacheKey = () => `${key()}|cut${lines ? 'l' : 'f'}`;
    this.made.set(m, cut);
    return cut;
  }
}
