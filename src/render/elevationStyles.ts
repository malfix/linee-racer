// The ground styles as plain data and text parsing: no three.js here, so the
// menu and the setup can use them without downloading the renderer.
// The materials built from a look are in ./elevation.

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
