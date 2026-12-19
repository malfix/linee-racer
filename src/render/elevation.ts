import * as THREE from 'three';

/**
 * How the height of the ground is shown (ASSETTO → RILIEVO).
 *
 * The vector style draws the ground as an invisible black fill that hides
 * what is behind it: with hills and crests the road simply vanishes and you
 * cannot tell why. Each style gives the ground (or the hidden road) a shape.
 */
export const ELEVATION_STYLES = ['nero', 'sagoma', 'griglia', 'curve', 'colori', 'xray', 'combo'] as const;
export type ElevationStyle = (typeof ELEVATION_STYLES)[number];

export const ELEVATION_LABEL: Record<ElevationStyle, string> = {
  nero: 'NERO (CLASSICO)',
  sagoma: 'SAGOMA',
  griglia: 'GRIGLIA',
  curve: 'CURVE DI LIVELLO',
  colori: 'ALTIMETRIA A COLORI',
  xray: 'RAGGI X',
  combo: 'SAGOMA + RAGGI X',
};

export const ELEVATION_HELP: Record<ElevationStyle, string> = {
  nero: 'Il suolo è nero come il cielo: colline e dossi nascondono la pista senza vedersi.',
  sagoma: 'Il suolo è grigio-blu scuro: le colline si stagliano contro il cielo nero e si capisce cosa copre la pista.',
  griglia: 'Una griglia tenue ogni 20 m sul suolo: pendenze e dossi si leggono dalla deformazione delle maglie.',
  curve: 'Curve di livello ogni 2 m sul suolo, come su una carta topografica.',
  colori: 'Il suolo cambia colore con la quota: blu in basso, verde, ambra in alto.',
  xray: 'Suolo nero, ma la pista nascosta dietro colline e dossi si vede tratteggiata in grigio.',
  combo: 'Sagoma delle colline più la pista nascosta tratteggiata: il consiglio per i circuiti con dislivelli.',
};

export function isElevationStyle(v: unknown): v is ElevationStyle {
  return typeof v === 'string' && (ELEVATION_STYLES as readonly string[]).includes(v);
}

/** the ground draws a hidden-road ghost pass */
export function showsHiddenRoad(style: ElevationStyle): boolean {
  return style === 'xray' || style === 'combo';
}

const MODE: Record<ElevationStyle, number> = { nero: 0, sagoma: 1, combo: 1, xray: 0, griglia: 2, curve: 3, colori: 4 };

/**
 * Material for the terrain mesh. Writes depth like the black fill (hidden-line
 * removal still works); the colour carries the elevation cue.
 * `minH`/`maxH`: height range of the ground, for the colour ramp.
 */
export function groundMaterial(style: ElevationStyle, minH: number, maxH: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMode: { value: MODE[style] },
      uMinH: { value: minH },
      uRangeH: { value: Math.max(1, maxH - minH) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDist;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 mv = viewMatrix * w;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform int uMode;
      uniform float uMinH;
      uniform float uRangeH;
      varying vec3 vWorld;
      varying float vDist;
      // antialiased line on a periodic coordinate (1 at the line, 0 away from it)
      float gridLine(float v) {
        float w = fwidth(v);
        if (w < 1e-5 || w > 0.5) return 0.0;
        float d = abs(fract(v - 0.5) - 0.5) / w;
        return 1.0 - min(d, 1.0);
      }
      void main() {
        vec3 c = vec3(0.0);
        vec3 dim = vec3(0.045, 0.06, 0.08);
        float fade = exp(-vDist / 900.0);
        if (uMode == 1) {
          // silhouette: flat dark slate, a touch lighter nearby
          c = vec3(0.0055, 0.008, 0.0125) * (0.75 + 0.5 * fade);
        } else if (uMode == 2) {
          vec2 g = vWorld.xz / 20.0;
          c = dim * max(gridLine(g.x), gridLine(g.y)) * (0.25 + 0.75 * fade);
        } else if (uMode == 3) {
          c = dim * gridLine(vWorld.y / 2.0) * (0.25 + 0.75 * fade);
        } else if (uMode == 4) {
          float t = clamp((vWorld.y - uMinH) / uRangeH, 0.0, 1.0) * 3.0;
          vec3 a = vec3(0.0018, 0.0042, 0.029);   // deep blue
          vec3 b = vec3(0.0018, 0.018, 0.018);    // teal
          vec3 d = vec3(0.036, 0.020, 0.0013);    // dark amber
          vec3 e = vec3(0.071, 0.0063, 0.0028);   // dark red
          c = t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, d, t - 1.0) : mix(d, e, t - 2.0);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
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
    vertexShader: /* glsl */ `
      attribute float lineDistance;
      varying float vLine;
      varying float vDist;
      void main() {
        vLine = lineDistance;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vLine;
      varying float vDist;
      void main() {
        if (vDist < 30.0 || mod(vLine, 6.0) > 3.0) discard;
        gl_FragColor = vec4(vec3(0.15, 0.18, 0.22), 1.0);
        #include <colorspace_fragment>
      }`,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
  }));
  lines.computeLineDistances();
  lines.renderOrder = 10; // after every fill has written its depth
  return lines;
}
