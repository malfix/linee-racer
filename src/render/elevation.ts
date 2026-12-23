import * as THREE from 'three';

/**
 * How the height of the ground is shown (ASSETTO → RILIEVO).
 *
 * The vector style draws the ground as an invisible black fill that hides
 * what is behind it: with hills and crests the road simply vanishes and you
 * cannot tell why. Each style gives the ground (or the hidden road) a shape.
 */
export const ELEVATION_STYLES = ['verde', 'nero', 'sagoma', 'griglia', 'curve', 'colori', 'xray', 'combo'] as const;
export type ElevationStyle = (typeof ELEVATION_STYLES)[number];

export const ELEVATION_LABEL: Record<ElevationStyle, string> = {
  verde: 'VERDE + GRIGLIA + RAGGI X',
  nero: 'NERO (CLASSICO)',
  sagoma: 'SAGOMA',
  griglia: 'GRIGLIA',
  curve: 'CURVE DI LIVELLO',
  colori: 'ALTIMETRIA A COLORI',
  xray: 'RAGGI X',
  combo: 'SAGOMA + RAGGI X',
};

export const ELEVATION_HELP: Record<ElevationStyle, string> = {
  verde: 'Suolo verde scuro con una griglia grigia ogni 20 m; i pendii oltre i 12-18° diventano montagne marroni; la pista nascosta si vede tratteggiata: colline, pendenze e dossi si leggono a colpo d\'occhio. Consigliato.',
  nero: 'Il suolo è nero come il cielo: colline e dossi nascondono la pista senza vedersi.',
  sagoma: 'Il suolo è grigio-blu scuro: le colline si stagliano contro il cielo nero e si capisce cosa copre la pista.',
  griglia: 'Suolo nero con una griglia grigia tenue ogni 20 m sul suolo: pendenze e dossi si leggono dalla deformazione delle maglie.',
  curve: 'Curve di livello ogni 2 m sul suolo, come su una carta topografica.',
  colori: 'Il suolo cambia colore con la quota: blu in basso, verde, ambra in alto.',
  xray: 'Suolo nero, ma la pista nascosta dietro colline e dossi si vede tratteggiata in grigio.',
  combo: 'Sagoma delle colline più la pista nascosta tratteggiata.',
};

export function isElevationStyle(v: unknown): v is ElevationStyle {
  return typeof v === 'string' && (ELEVATION_STYLES as readonly string[]).includes(v);
}

/** the ground draws a hidden-road ghost pass */
export function showsHiddenRoad(style: ElevationStyle | ElevationLook): boolean {
  return lookOf(style).xray;
}

/** What the ground draws: a base colour plus optional lines, and the hidden-road pass. */
export interface ElevationLook {
  base: 'nero' | 'sagoma' | 'colori';
  grid: boolean;
  contour: boolean;
  xray: boolean;
  /** lines only where the ground slopes (flat ground stays plain) */
  slope: boolean;
  /** brightness of grid/contour lines, 0..1 (sRGB grey) */
  grey: number;
  /** colour of the 'sagoma' ground (sRGB hex) */
  fill: number;
  /** tint of the lines: neutral grey, or the old blue-grey */
  blue: boolean;
  gridStep: number;
  contourStep: number;
  /** steep ground (mountains) turns brown */
  mountain: boolean;
}

/** ground colours for the silhouette base */
export const SLATE = 0x10161c;
export const DARK_GREEN = 0x0c1f12;
/** the sea (Monaco) under the silhouette styles */
export const SEA = 0x0a1a3a;
/** steep ground: mountains, rock and bare earth */
export const MOUNTAIN_BROWN = 0x4a3018;
/** slope (degrees) where the ground starts turning brown, and where it is fully brown */
export const MOUNTAIN_SLOPE: [number, number] = [12, 18];

const BASE_LOOK: ElevationLook = {
  base: 'nero', grid: false, contour: false, xray: false, slope: false, grey: 0.18, fill: SLATE, blue: false, gridStep: 20, contourStep: 2, mountain: false,
};

const PRESETS: Record<ElevationStyle, Partial<ElevationLook>> = {
  verde: { base: 'sagoma', fill: DARK_GREEN, grid: true, xray: true, mountain: true },
  nero: {},
  sagoma: { base: 'sagoma' },
  griglia: { grid: true },
  curve: { contour: true },
  colori: { base: 'colori' },
  xray: { xray: true },
  combo: { base: 'sagoma', xray: true },
};

export function lookOf(style: ElevationStyle | ElevationLook): ElevationLook {
  return typeof style === 'string' ? { ...BASE_LOOK, ...PRESETS[style] } : style;
}

/**
 * A look from text: a preset name, or comma-separated pieces, e.g.
 * "sagoma,griglia,xray", "nero,griglia,curve,grigio=0.12", "griglia,pendenza,passo=40".
 * Returns null when nothing is recognised.
 */
export function parseLook(text: string | null): ElevationLook | null {
  if (!text) return null;
  if (isElevationStyle(text)) return lookOf(text);
  const look: ElevationLook = { ...BASE_LOOK };
  let known = false;
  for (const raw of text.split(',')) {
    const [k, v] = raw.trim().split('=');
    const n = Number(v);
    known = true;
    if (k === 'nero' || k === 'sagoma' || k === 'colori') look.base = k;
    else if (k === 'verde') { look.base = 'sagoma'; look.fill = DARK_GREEN; }
    else if (k === 'fondo' && /^[0-9a-f]{6}$/i.test(v ?? '')) { look.base = 'sagoma'; look.fill = parseInt(v, 16); }
    else if (k === 'griglia') look.grid = true;
    else if (k === 'curve') { look.contour = true; if (v) look.contourStep = n; }
    else if (k === 'xray') look.xray = true;
    else if (k === 'pendenza') look.slope = true;
    else if (k === 'montagne') look.mountain = true;
    else if (k === 'blu') look.blue = true;
    else if (k === 'grigio' && n >= 0) look.grey = n;
    else if (k === 'passo' && n > 0) look.gridStep = n;
    else known = false;
  }
  return known ? look : null;
}

/** the ground is the plain black fill (cheapest, identical to the classic look) */
export function isPlainBlack(look: ElevationLook): boolean {
  return look.base === 'nero' && !look.grid && !look.contour;
}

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
    fog: true, // night (render/weather.ts): the ground fades into the dark too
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
        float fade = exp(-vDist / 900.0);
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
        if (uBase == 1) c = mix(c, uSea * (0.75 + 0.5 * fade), vSea);
        line *= 1.0 - vSea;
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
    depthWrite: false,
  }));
  lines.computeLineDistances();
  lines.renderOrder = 10; // after every fill has written its depth
  return lines;
}
