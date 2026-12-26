import type { CarPerformance } from '../carStats';
import type { CarScores } from '../carScores';
import type { LapRecord } from '../carData';
import type { RealCarSpec } from './spec';

/**
 * A car as it is written by hand: one file per car, src/realCars/cars/<id>.ts,
 * and nothing else to edit. What the physics measures of it is in
 * src/data/carData/<id>.json (npm run cars:data); its line drawing, when it
 * has one, in src/data/carLines/<id>.json.
 *
 * Values marked "stima" in `spec.notes` are estimates (CoG height, Cd of old
 * cars, downforce, racing-engine torque): the rest is as published.
 * Power is in metric CV (735.5 W): an American or British figure in SAE hp
 * (745.7 W) is multiplied by 1.0139 before it is written there. Not the gross
 * figures (gross: true), left in hp as published: the 0.85 that makes them net
 * is an estimate far wider than the 1.4% between the two units.
 * Gear ratios are the published ones where a source was read (ratios,
 * finalDrive); elsewhere they are rebuilt from topKmh, the speed at the redline
 * in top gear, an estimate a little above the real top speed.
 */
export interface CarSource {
  /** published specs, and the Italian texts */
  spec: RealCarSpec;
  /**
   * line colour: its best-known paint or livery, brightened so it still reads
   * as a glowing line on black (dark paints become their light tint; black and
   * white cars stay white). ASSETTO → COLORE AUTO: BIANCO draws every car white
   */
  color: number;
  /** side silhouette (src/realCars/shapes.ts turns it into metres) */
  shape: Silhouette;
  /** the English texts */
  en: { trait: string; description: string; notes?: string };
}

type P = [number, number][];
/**
 * Side silhouette in the game's line style. Points are normalised: x = 0 tail
 * … 1 nose (of the real length), y = 0 ground … 1 roof (of the real height).
 */
export interface Silhouette {
  /** lower body (full width) */
  b: P;
  /** body width (m), default 97% of the real width */
  bw?: number;
  /** greenhouse / cockpit */
  c?: P;
  /** cabin width as a fraction of the body width */
  cw?: number;
  /** extra parts: sidepods, scoops, roll hoops (absolute width, m) */
  parts?: { p: P; w: number }[];
  /** wings: x, y normalised; chord and span in metres */
  wings?: { x: number; y: number; c: number; s: number }[];
}

/** src/data/carData/<id>.json: what `npm run cars:data` measured (null where a figure does not exist) */
export interface CarMeasures {
  perf: Record<keyof CarPerformance, number | null>;
  scores: CarScores;
  /** per built-in track key */
  laps: Record<string, LapRecord>;
}

/** who made the 3D model a line drawing comes from (written in the drawing's own file) */
export interface ModelCredit { title: string; author: string; source: string; licence: string; licenceUrl: string }

/**
 * A car as the game downloads it (one small JSON file, src/carFiles.ts): the
 * source without the notes, which no screen shows, and what was measured.
 * The scores are not in it: they follow from the performance (src/carScores.ts).
 */
export interface CarData {
  spec: RealCarSpec;
  color: number;
  shape: Silhouette;
  en: { trait: string; description: string };
  /** missing for a car not measured yet: it is measured on the spot */
  perf?: CarMeasures['perf'];
  /** per track key: lap (s, null if not completed), clean (1 / 0), top speed (km/h), wall hits */
  laps?: Record<string, [lap: number | null, clean: 0 | 1, vmax: number, wallHits: number]>;
  /** of the line drawing */
  credit?: ModelCredit;
}
