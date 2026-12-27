import * as THREE from 'three';
import { lookOf, MOUNTAIN_BROWN, MOUNTAIN_SLOPE, SEA, type ElevationLook, type ElevationStyle } from './elevationStyles';

// the styles themselves (names, texts, parsing) live in a module without three.js
export * from './elevationStyles';

const BASE_MODE = { nero: 0, sagoma: 1, colori: 2 } as const;

/**
 * Material for the terrain mesh. Writes depth like the black fill (hidden-line
 * removal still works); the colour carries the elevation cue.
 * `minH`/`maxH`: height range of the ground, for the colour ramp.
 */
export function groundMaterial(styleOrLook: ElevationStyle | ElevationLook, minH: number, maxH: number): THREE.ShaderMaterial {
  const look = lookOf(styleOrLook);
  const g = Math.pow(look.grey, 2.2); // sRGB → linear
  const lineColor = look.blue ? new THREE.Vector3(g * 0.75, g * 0.95, g * 1.25) : new THREE.Vector3(g, g, g);
  return new THREE.ShaderMaterial({
    fog: true, // night: where three's fog would go, the ground answers the headlights (render/nightLight.ts)
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uBase: { value: BASE_MODE[look.base] },
      uFill: { value: new THREE.Color(look.fill) },
      uSea: { value: new THREE.Color(SEA) },
      uGrid: { value: look.grid ? 1 : 0 },
      uContour: { value: look.contour ? 1 : 0 },
      uSlope: { value: look.slope ? 1 : 0 },
      uLine: { value: lineColor },
      uGridStep: { value: look.gridStep },
      uContourStep: { value: look.contourStep },
      uMinH: { value: minH },
      uRangeH: { value: Math.max(1, maxH - minH) },
      uMountain: { value: look.mountain && look.base === 'sagoma' ? 1 : 0 },
      uBrown: { value: new THREE.Color(MOUNTAIN_BROWN) },
      // as |normal.y| = cos(slope): steeper = smaller
      uSteep: { value: new THREE.Vector2(Math.cos((MOUNTAIN_SLOPE[0] * Math.PI) / 180), Math.cos((MOUNTAIN_SLOPE[1] * Math.PI) / 180)) },
    },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float sea;
      varying vec3 vWorld;
      varying float vDist;
      varying float vSea;
      void main() {
        vSea = sea;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        vDist = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform int uBase;
      uniform float uGrid, uContour, uSlope, uGridStep, uContourStep, uMinH, uRangeH;
      uniform vec3 uLine;
      uniform vec3 uFill;
      uniform vec3 uSea;
      uniform float uMountain;
      uniform vec3 uBrown;
      uniform vec2 uSteep;
      varying vec3 vWorld;
      varying float vSea;
      varying float vDist;
      // antialiased line on a periodic coordinate (1 at the line, 0 away from it)
      float gridLine(float v) {
        float w = fwidth(v);
        if (w < 1e-5 || w > 0.5) return 0.0;
        float d = abs(fract(v - 0.5) - 0.5) / w;
        return 1.0 - min(d, 1.0);
      }
      void main() {
        // With multisampling a pixel that a triangle only grazes is shaded at its centre, which may lie outside
        // the triangle: on one seen edge-on far away, what the vertices carry then runs far past their own values.
        // A distance far below zero made exp() overflow: one infinite pixel, which the glow spread into a white
        // disc for a frame. So what comes in is held to what it can be on the ground.
        float fade = exp(-max(vDist, 0.0) / 900.0);
        float sea = clamp(vSea, 0.0, 1.0);
        vec3 c = vec3(0.0);
        if (uBase == 1) {
          c = uFill * (0.75 + 0.5 * fade);
          // mountains: the steep ground turns brown, blending in over a few degrees
          if (uMountain > 0.5) {
            vec3 nn = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
            float m = 1.0 - smoothstep(uSteep.y, uSteep.x, abs(nn.y));
            c = mix(c, uBrown * (0.75 + 0.5 * fade), m);
          }
        } else if (uBase == 2) {
          float t = clamp((vWorld.y - uMinH) / uRangeH, 0.0, 1.0) * 3.0;
          vec3 a = vec3(0.0018, 0.0042, 0.029), b = vec3(0.0018, 0.018, 0.018);
          vec3 d = vec3(0.036, 0.020, 0.0013), e = vec3(0.071, 0.0063, 0.0028);
          c = t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, d, t - 1.0) : mix(d, e, t - 2.0);
        }
        float line = 0.0;
        if (uGrid > 0.5) {
          vec2 g = vWorld.xz / uGridStep;
          line = max(line, max(gridLine(g.x), gridLine(g.y)));
        }
        if (uContour > 0.5) line = max(line, gridLine(vWorld.y / uContourStep));
        if (uSlope > 0.5) {
          vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
          line *= smoothstep(0.002, 0.02, 1.0 - abs(n.y));
        }
        // the sea: dark blue, no lines on the water (black stays black)
        if (uBase == 1) c = mix(c, uSea * (0.75 + 0.5 * fade), sea);
        line *= 1.0 - sea;
        c = mix(c, uLine, line * (0.3 + 0.7 * fade));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    side: THREE.DoubleSide,
  });
}

/**
 * The road edges again, drawn only where something stands in front of them
 * (depth test inverted), dashed and dim. Skipped close to the camera so the
 * car body doesn't get dashes drawn through it.
 */
export function hiddenRoad(flat: number[]): THREE.LineSegments {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3));
  const lines = new THREE.LineSegments(geom, new THREE.ShaderMaterial({
    fog: true,
    // uHide = 1 draws nothing (the camera is in a tunnel: see trackModel)
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uHide: { value: 0 } },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float lineDistance;
      uniform float uHide;
      varying float vLine;
      varying float vDist;
      void main() {
        vLine = lineDistance;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vDist = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
        // hidden: every vertex outside the clip volume, nothing is rasterised
        if (uHide > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying float vLine;
      varying float vDist;
      void main() {
        if (vDist < 30.0 || mod(vLine, 6.0) > 3.0) discard;
        gl_FragColor = vec4(vec3(0.15, 0.18, 0.22), 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    depthFunc: THREE.GreaterDepth,
    // the brighter of the two: over a guard rail, lighter than they are, the dashes do not show
    transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation,
    depthWrite: false,
  }));
  lines.computeLineDistances();
  lines.renderOrder = 10; // after every fill has written its depth
  return lines;
}
