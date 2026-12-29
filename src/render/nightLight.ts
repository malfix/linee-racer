import * as THREE from 'three';
import {
  ASPHALT_ALBEDO, FLOOD_LEVEL, type FloodMap, BEAM_END, BEAM_FADE, BEAM_HALF, BEAM_SPILL, BEAM_SPILL_RADIUS, BEAM_TAN_IN, BEAM_TAN_OUT,
  MAX_BEAMS, NIGHT_AMBIENT, WET_ASPHALT_ALBEDO,
} from './lightRules';
import { ASPHALT_DRY, ASPHALT_WET, linearGrey } from './surfaceColors';

/**
 * Night and wet road for the materials of the line world, without a lighting
 * pipeline: a few lines of shader put where three's fog would go.
 *
 *  - lit(): at night a material shows as bright as the headlights that reach
 *    each of its points (src/render/lightRules.ts beamLight, the same formula
 *    here in GLSL), over the faint light of the sky. The beams are those of
 *    the cars on track, at most MAX_BEAMS, shared by every material.
 *  - mirrored(): a copy of a line material drawn upside down under the road
 *    plane, stretched and fading with depth: the reflection on a wet road. It
 *    is drawn only where the road itself shows (the stencil the road writes).
 *  - roadMaterial(): the asphalt. A flat dark grey by day in the dry; at night
 *    the pool of the headlights; in the rain the sky mirrored at a grazing
 *    angle.
 */

/** the beams, shared by every lit material: xyz = the lamps (world), w = strength (0 = off) */
const beamPos = Array.from({ length: MAX_BEAMS }, () => new THREE.Vector4(0, -1e4, 0, 0));
/** the way each beam points (unit, world) */
const beamDir = Array.from({ length: MAX_BEAMS }, () => new THREE.Vector3(0, 0, 1));
const noFlood = (): THREE.DataTexture => { const t = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
export const BEAM_UNIFORMS = {
  uNlBeamPos: { value: beamPos },
  uNlBeamDir: { value: beamDir },
  uNlAmbient: { value: NIGHT_AMBIENT },
  /** the ground the circuit's floodlights light (lightRules.floodMap), and its square: corner x, z, 1 / side */
  uNlFlood: { value: noFlood() as THREE.Texture },
  uNlFloodRect: { value: new THREE.Vector3(0, 0, 1) },
};

/** the floodlights of the circuit in the scene (null = none): every lit material and the asphalt show their light */
export function setFloodlights(map: FloodMap | null): void {
  BEAM_UNIFORMS.uNlFlood.value.dispose();
  if (!map) { BEAM_UNIFORMS.uNlFlood.value = noFlood(); return; }
  const t = new THREE.DataTexture(map.data, map.size, map.size, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  BEAM_UNIFORMS.uNlFlood.value = t;
  BEAM_UNIFORMS.uNlFloodRect.value.set(map.minX, map.minZ, 1 / map.span);
}

/** point beam `i` (0..MAX_BEAMS-1): lamps at (x, y, z), pointing along the unit vector (dx, dy, dz) */
export function setBeam(i: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, strength = 1): void {
  beamPos[i].set(x, y, z, strength);
  beamDir[i].set(dx, dy, dz);
}
export function beamOff(i: number): void {
  beamPos[i].w = 0;
}

const f = (v: number): string => v.toFixed(4);
/** the light of the beams at a world point (lightRules.beamLight, summed over the cars) and of the floodlights there */
export const BEAMS_GLSL = /* glsl */ `
  uniform vec4 uNlBeamPos[${MAX_BEAMS}];
  uniform vec3 uNlBeamDir[${MAX_BEAMS}];
  uniform float uNlAmbient;
  uniform sampler2D uNlFlood;
  uniform vec3 uNlFloodRect;
  float nlBeams(vec3 p) {
    float sum = texture2D(uNlFlood, (p.xz - uNlFloodRect.xy) * uNlFloodRect.z).r * ${f(FLOOD_LEVEL)};
    for (int i = 0; i < ${MAX_BEAMS}; i++) {
      vec3 d = p - uNlBeamPos[i].xyz;
      float along = dot(d, uNlBeamDir[i]);
      float d2 = dot(d, d);
      float lateral = sqrt(max(d2 - along * along, 0.0));
      float cone = (1.0 - smoothstep(${f(BEAM_TAN_IN)}, ${f(BEAM_TAN_OUT)}, lateral / max(along, 0.5))) * step(0.0, along);
      float fall = (1.0 - smoothstep(${f(BEAM_FADE)}, ${f(BEAM_END)}, sqrt(d2))) / (1.0 + d2 / ${f(BEAM_HALF * BEAM_HALF)});
      sum += uNlBeamPos[i].w * (cone * fall + ${f(BEAM_SPILL)} * exp(-d2 / ${f(BEAM_SPILL_RADIUS * BEAM_SPILL_RADIUS)}));
    }
    return sum;
  }`;

/** how far under the road a reflection reaches, as a share of the height of the thing mirrored: a rough wet surface draws it out */
const MIRROR_STRETCH = 0.5;
/** a reflection has faded to a third this far under the road (m, before the stretch), unless the material says otherwise */
const MIRROR_FADE = 0.8;

export interface LitOptions {
  /** the material answers the headlights (night) */
  night?: boolean;
  /** least brightness whatever the light: a car stays readable in the dark */
  floor?: number;
  /** answer to the beams: above 1 for reflective signs */
  gain?: number;
  /**
   * Draw the lines mirrored under the road: about the plane of this uniform
   * (xyz = unit normal, w = −normal·point), or, with 'attribute', about the
   * height each vertex carries in `mirrorY` (static things along a road that
   * climbs and falls).
   */
  mirror?: { value: THREE.Vector4 } | 'attribute';
  /** brightness of the reflection */
  mirrorLevel?: number;
  /** the reflection has faded to a third this far under the road (m, before the stretch): more for tall, bright things */
  mirrorFade?: number;
}

/**
 * Patch a material (LineBasic, LineDashed, MeshBasic, or a ShaderMaterial
 * that includes three's four fog chunks) as the options say. Without options
 * that change anything it is left alone.
 */
export function lit<M extends THREE.Material>(material: M, o: LitOptions): M {
  if (!o.night && !o.mirror) return material;
  const own = {
    uNlMat: { value: new THREE.Vector2(o.floor ?? 0, o.gain ?? 1) },
    uNlMirrorK: { value: new THREE.Vector2(o.mirrorLevel ?? 0.4, o.mirrorFade ?? MIRROR_FADE) },
  };
  const mirror = o.mirror;
  const kind = `${o.night ? 'n' : ''}${mirror === 'attribute' ? 'a' : mirror ? 'p' : ''}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    if (o.night) Object.assign(shader.uniforms, BEAM_UNIFORMS);
    if (mirror && mirror !== 'attribute') shader.uniforms.uNlMirror = mirror;
    shader.vertexShader = shader.vertexShader
      .replace('#include <fog_pars_vertex>', /* glsl */ `
        varying vec3 vNlPos;
        ${mirror ? 'varying float vNlDepth;' : ''}
        ${mirror === 'attribute' ? 'attribute float mirrorY;' : mirror ? 'uniform vec4 uNlMirror;' : ''}`)
      .replace('#include <fog_vertex>', /* glsl */ `
        vec4 nlWorld = modelMatrix * vec4(position, 1.0);
        vNlPos = nlWorld.xyz;
        ${mirror ? /* glsl */ `
        ${mirror === 'attribute'
          ? 'vec3 nlN = vec3(0.0, 1.0, 0.0); float nlH = nlWorld.y - mirrorY;'
          : 'vec3 nlN = uNlMirror.xyz; float nlH = dot(nlN, nlWorld.xyz) + uNlMirror.w;'}
        vNlDepth = max(nlH, 0.0);
        nlWorld.xyz -= (1.0 + ${f(MIRROR_STRETCH)}) * vNlDepth * nlN;
        gl_Position = projectionMatrix * viewMatrix * nlWorld;` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', /* glsl */ `
        varying vec3 vNlPos;
        uniform vec2 uNlMat;
        ${mirror ? 'varying float vNlDepth; uniform vec2 uNlMirrorK;' : ''}
        ${o.night ? BEAMS_GLSL : ''}`)
      .replace('#include <fog_fragment>', /* glsl */ `
        ${o.night ? 'gl_FragColor.rgb *= clamp(max(uNlMat.x, uNlAmbient + nlBeams(vNlPos) * uNlMat.y), 0.0, 1.15);' : ''}
        // (at the edge of a line the depth may run below zero, and exp() with it: see src/render/elevation.ts)
        ${mirror ? `gl_FragColor.rgb *= uNlMirrorK.x * exp(-max(vNlDepth, 0.0) / uNlMirrorK.y);` : ''}`);
  };
  material.customProgramCacheKey = () => `nl-${kind}`;
  material.userData.nl = true;
  material.needsUpdate = true;
  return material;
}

/** name of every object that is a reflection on the wet road: a quality step can hide them (src/render/quality.ts) */
export const REFLECTIONS = 'reflection';

/** stencil value of the pixels where the wet road shows: reflections are drawn only there */
const ROAD_STENCIL = 1;

/**
 * The reflection of a line material on the wet road: same colours, drawn
 * mirrored (see LitOptions.mirror) on top of the road only, added to it.
 */
export function mirrored(src: THREE.LineBasicMaterial, o: LitOptions & { mirror: NonNullable<LitOptions['mirror']> }): THREE.LineBasicMaterial {
  const m = new THREE.LineBasicMaterial({
    color: src.color, vertexColors: src.vertexColors,
    transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    stencilWrite: true, stencilWriteMask: 0, stencilFunc: THREE.EqualStencilFunc, stencilRef: ROAD_STENCIL,
  });
  return lit(m, o);
}

export interface RoadLook {
  night: boolean;
  wet: boolean;
  /** the sky the wet road mirrors (its horizon colour); black at night */
  sky?: THREE.Color;
}

/** share of the mirrored sky that reaches the eye at most: the white lines must stay the brightest thing on the road, and a wet road at one's feet darker than a dry one */
const SKY_MIRROR = 0.3;

/** the grey the asphalt has with no lamp on it (linear): its own by day, darker when wet; at night what the faint light of the sky makes of it */
export function asphaltGrey(look: { night?: boolean; wet?: boolean }): number {
  return linearGrey(look.wet ? ASPHALT_WET : ASPHALT_DRY) * (look.night ? NIGHT_AMBIENT : 1);
}

const fills = new Map<string, THREE.MeshBasicMaterial>();
/**
 * The asphalt as a flat grey: all there is to it on a dry day, and what the
 * lowest quality step and a track still being built show otherwise.
 * (fog: false = the headlights do not light it: that is roadMaterial's work.)
 */
export function roadFill(look: { night?: boolean; wet?: boolean } = {}): THREE.MeshBasicMaterial {
  const key = `${look.night ? 'n' : 'd'}${look.wet ? 'w' : ''}`;
  let m = fills.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setScalar(asphaltGrey(look)),
      // behind the lines that lie on it, like the black fill
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide, fog: false,
    });
    fills.set(key, m);
  }
  return m;
}

/** the road between dry (0) and wet (1): a material of roadMaterial made for a wet one, `sky` = what there is to mirror now */
export function soakRoad(material: THREE.ShaderMaterial, wet: number, look: RoadLook): void {
  const u = material.uniforms;
  u.uAlbedo.value = ASPHALT_ALBEDO + (WET_ASPHALT_ALBEDO - ASPHALT_ALBEDO) * wet;
  const dry = asphaltGrey({ night: look.night });
  u.uBase.value = dry + (asphaltGrey({ night: look.night, wet: true }) - dry) * wet;
  if (look.sky) u.uSky.value.copy(look.sky).multiplyScalar(wet);
}

/**
 * The asphalt: null when it is the flat grey, roadFill (a dry day). At night it
 * sends back a share of the headlights (the pool); wet, it mirrors the sky
 * the more the flatter you look at it, and marks its pixels in the stencil
 * for the reflections.
 */
export function roadMaterial(look: RoadLook): THREE.ShaderMaterial | null {
  if (!look.night && !look.wet) return null;
  const sky = look.wet && !look.night && look.sky ? look.sky : null;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...(look.night ? BEAM_UNIFORMS : {}),
      uAlbedo: { value: look.wet ? WET_ASPHALT_ALBEDO : ASPHALT_ALBEDO },
      uBase: { value: asphaltGrey(look) },
      uSky: { value: sky ?? new THREE.Color(0, 0, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNlPos;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vNlPos = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNlPos;
      uniform float uAlbedo, uBase;
      uniform vec3 uSky;
      ${look.night ? BEAMS_GLSL : ''}
      void main() {
        vec3 c = vec3(uBase);
        ${look.night ? 'c += uAlbedo * (1.0 - exp(-nlBeams(vNlPos))) * vec3(1.0, 0.95, 0.86); // lightRules.roadGlow' : ''}
        ${sky ? /* glsl */ `
        vec3 v = normalize(cameraPosition - vNlPos);
        c += uSky * ${f(SKY_MIRROR)} * (0.02 + 0.98 * pow(1.0 - clamp(v.y, 0.0, 1.0), 5.0));` : ''}
        // a pixel of noise: the slow fall of the light must not show as bands
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0 * step(0.0005, c.g);
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <colorspace_fragment>
      }`,
    // like the black fill: behind the lines that lie on it
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide,
    ...(look.wet ? { stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilRef: ROAD_STENCIL, stencilZPass: THREE.ReplaceStencilOp } : {}),
  });
}
