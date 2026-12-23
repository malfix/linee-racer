import type { Track, TrackData } from '../track/track';
import { trackStats } from '../trackStats';
import { MAX_WIDTH, MIN_LAP_M, MIN_WIDTH } from '../customTracks';

/**
 * The logic of the track editor with no DOM in it, so that it can be tested:
 * where a click goes, undo history, what makes a track valid, zoom steps.
 */

export type EdPoint = { x: number; z: number; y?: number; w?: number };

// ---------- where a new point goes ----------

/**
 * Index at which a clicked point must be spliced into `pts`.
 *
 * A click on the drawn road (within `tolM` metres of the centreline, or within
 * the road's own half width when that is larger) goes into that stretch; a
 * click anywhere else is appended after the last point, so that clicking the
 * corners of a circuit in order keeps them in order. The hit test uses the
 * spline samples and not the chords between the points, because the spline
 * bulges away from them.
 */
export function insertIndex(pts: EdPoint[], track: Track | null, p: { x: number; z: number }, tolM: number): number {
  if (pts.length < 4 || !track || track.samples.length === 0) return pts.length;
  const S = track.samples;
  let hit = -1, bd = Infinity;
  for (let i = 0; i < S.length; i++) {
    const d = (S[i].x - p.x) ** 2 + (S[i].z - p.z) ** 2;
    if (d < bd) { bd = d; hit = i; }
  }
  if (hit < 0 || Math.sqrt(bd) > Math.max(tolM, S[hit].hw)) return pts.length;
  // sample index of every control point (the spline passes through them in order)
  const at = pts.map((c) => {
    let b = 0, d0 = Infinity;
    for (let i = 0; i < S.length; i++) {
      const d = (S[i].x - c.x) ** 2 + (S[i].z - c.z) ** 2;
      if (d < d0) { d0 = d; b = i; }
    }
    return b;
  });
  for (let i = 0; i < pts.length; i++) {
    const a = at[i], b = at[(i + 1) % pts.length];
    if (a <= b ? hit >= a && hit < b : hit >= a || hit < b) return i + 1;
  }
  return pts.length;
}

// ---------- undo / redo ----------

/**
 * Snapshot history. `record(before, tag)` stores the state as it was before a
 * change; consecutive changes with the same tag (one drag, a run of key
 * presses on the same point) collapse into one entry.
 */
export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  private lastTag: string | null = null;

  constructor(private readonly limit = 100) {}

  record(before: T, tag: string | null = null): void {
    if (tag !== null && tag === this.lastTag) return;
    this.past.push(before);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
    this.lastTag = tag;
  }

  /** end a run of collapsing changes: the next record() makes a new entry */
  seal(): void { this.lastTag = null; }

  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.future.length > 0; }

  /** the state to go back to, given the current one; null when there is none */
  undo(current: T): T | null {
    const prev = this.past.pop();
    if (prev === undefined) return null;
    this.future.push(current);
    this.lastTag = null;
    return prev;
  }

  redo(current: T): T | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(current);
    this.lastTag = null;
    return next;
  }

  clear(): void { this.past = []; this.future = []; this.lastTag = null; }
}

// ---------- comparing what is drawn with what is stored ----------

const normPoints = (pts: EdPoint[]) => pts.map((p) => ({ x: p.x, z: p.z, y: p.y || 0, w: p.w ?? null }));

/** the parts of a track the editor can change, in a fixed shape (for comparisons) */
export function dataSignature(d: TrackData): string {
  return JSON.stringify({ name: d.name, width: d.width, walls: !!d.walls, points: normPoints(d.points) });
}

/** the parts that decide lap times: a new name alone is not a new layout */
export function layoutSignature(d: TrackData): string {
  return JSON.stringify({ width: d.width, walls: !!d.walls, points: normPoints(d.points) });
}

// ---------- validation ----------

/**
 * True if the centreline crosses itself (checked on a coarse polyline). Only
 * proper crossings count: samples exactly in line (a straight through evenly
 * spaced points) are not a crossing. A crossing where the two roads are at
 * least `bridgeClearance` metres apart in height is a bridge and is ignored.
 */
export function selfIntersects(track: Track, bridgeClearance = Infinity): boolean {
  const S = track.samples;
  const step = 3;
  const P = S.filter((_, i) => i % step === 0);
  const n = P.length;
  type V = { x: number; z: number };
  const side = (p: V, q: V, r: V) => {
    const v = (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
    return Math.abs(v) < 1e-6 ? 0 : Math.sign(v);
  };
  const cross = (a: V, b: V, c: V, d: V) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // closing segment touches the first
      if (!cross(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n])) continue;
      if (Math.abs(P[i].y - P[j].y) >= bridgeClearance) continue;
      return true;
    }
  }
  return false;
}

/** height difference (m) from which two roads one above the other do not touch */
export const BRIDGE_CLEARANCE = 6;

/**
 * Sample indices where two different stretches of road lie on top of each
 * other without crossing: closer than the sum of their half widths, more than
 * three road widths apart along the lap, less than a bridge apart in height.
 */
export function overlapSamples(track: Track): number[] {
  const S = track.samples;
  const n = S.length;
  if (n < 2) return [];
  const ds = track.length / n;
  let maxHw = 0;
  for (const s of S) maxHw = Math.max(maxHw, s.hw);
  const out: number[] = [];
  for (let i = 0; i < n; i += 2) {
    const a = S[i];
    let found = false;
    track.forEachNear(a.x, a.z, a.hw + maxHw, (j) => {
      if (found) return;
      const b = S[j];
      const along = Math.abs(i - j) * ds;
      if (Math.min(along, track.length - along) <= 3 * (a.hw + b.hw)) return;
      if (Math.abs(a.y - b.y) >= BRIDGE_CLEARANCE) return;
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.hw + b.hw) found = true;
    });
    if (found) out.push(i);
  }
  return out;
}

export interface Validation {
  /** block SALVA and PROVA: the track could not be driven at all */
  errors: string[];
  /** advice only: odd layouts stay possible */
  warnings: string[];
  /** samples to mark on the canvas (overlapping stretches) */
  marks: number[];
}

/**
 * Checks on the track being edited. `track` is the Track built from `data`,
 * or null when it could not be built. Texts are Italian (the source language).
 */
export function validateTrack(data: TrackData, track: Track | null): Validation {
  const errors: string[] = [], warnings: string[] = [];
  let marks: number[] = [];
  const distinct = new Set(data.points.map((p) => `${p.x},${p.z}`)).size;
  if (distinct < 4) errors.push(`servono almeno 4 punti (${distinct})`);
  if (!(data.width >= MIN_WIDTH && data.width <= MAX_WIDTH)) errors.push(`larghezza base fuori dai limiti (${MIN_WIDTH}–${MAX_WIDTH} m)`);
  if (distinct >= 4) {
    const sound = !!track && track.samples.length > 0 && Number.isFinite(track.length) &&
      track.samples.every((s) => Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.y) && Number.isFinite(s.k));
    if (!track || !sound) errors.push('tracciato non valido');
    else if (track.length < MIN_LAP_M) errors.push(`pista troppo corta: servono almeno ${MIN_LAP_M} m`);
    else {
      const st = trackStats(track);
      if (selfIntersects(track, BRIDGE_CLEARANCE)) warnings.push('il tracciato si incrocia: le piste si sovrapporrebbero');
      else {
        marks = overlapSamples(track);
        if (marks.length) warnings.push('due tratti si sovrappongono: allontanali o separali in quota');
      }
      let fold = false;
      for (const s of track.samples) if (Math.abs(s.k) * s.hw > 1) { fold = true; break; }
      if (fold) warnings.push(`curva più stretta della strada (raggio ${st.tightestRadius.toFixed(0)} m): il bordo interno si ripiega`);
      else if (st.tightestRadius < 10) warnings.push(`curva molto stretta (raggio ${st.tightestRadius.toFixed(0)} m): un tornante va oltre lo sterzo`);
      const grade = Math.max(st.maxGradeUp, st.maxGradeDown);
      if (grade > 30) warnings.push(`pendenza molto ripida (${grade.toFixed(0)}%)`);
      if (st.length < 400) warnings.push('pista molto corta');
    }
  }
  return { errors, warnings, marks };
}

// ---------- view ----------

/**
 * Zoom factor for one wheel event, proportional to the amount scrolled: a
 * mouse notch (deltaY 100) gives about ×1.16, a trackpad swipe of many small
 * events adds up to the same instead of jumping to the limit. `pinch` is a
 * trackpad pinch (wheel with ctrlKey), which sends much smaller deltas.
 */
export function zoomFactor(deltaY: number, deltaMode: number, pinch: boolean): number {
  // deltaMode 1 = lines (a notch is 3 lines), 2 = pages
  const px = deltaMode === 1 ? deltaY * 33 : deltaMode === 2 ? deltaY * 100 : deltaY;
  const dy = Math.max(-120, Math.min(120, px));
  return Math.exp(-dy * (pinch ? 0.01 : 0.0015));
}
