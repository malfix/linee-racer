import type { TrackData } from './track/track';
import { TRACK_MONACO } from './track/monaco';
import { TRACK_MONZA } from './track/monza';
import { CIRCUITS } from './track/circuits';
import { loadCustomTracks } from './customTracks';

export interface TrackEntry {
  key: string;
  name: string;
  place: string;
  description: string;
  data: TrackData;
  custom?: boolean;
}

/** the real circuits, in the order of the 2026 calendar (Monaco and Monza have their own builders and scenery) */
const CALENDAR: (TrackEntry & { round: number })[] = [
  {
    key: 'monaco',
    name: 'Monaco',
    place: 'Principato di Monaco',
    description: 'Circuito cittadino reale: muri, salita al Casinò, tornante, galleria, porto.',
    data: TRACK_MONACO,
    round: 8,
  },
  {
    key: 'monza',
    name: 'Monza',
    place: 'Autodromo Nazionale',
    description: 'Il tempio della velocità: rettilinei lunghissimi, varianti, Lesmo, Ascari e Parabolica. Nel parco, la vecchia sopraelevata.',
    data: TRACK_MONZA,
    round: 15,
  },
  ...CIRCUITS.map(({ key, name, place, description, data, round }) => ({ key, name, place, description, data, round })),
].sort((a, b) => a.round - b.round);

/** the real circuits only, in calendar order */
export const TRACKS: TrackEntry[] = CALENDAR.map(({ round: _round, ...entry }) => entry);

/**
 * Tracks of the car lap rankings (precomputed by `npm run cars:data`, every car
 * must lap them clean). The F1 circuits are not ranked yet.
 */
/** tracks with precomputed AI lap times for every car (rankings): all the built-in ones */
export const RANKED_TRACKS: TrackEntry[] = TRACKS;
/** the garage order and the car cards use these two (a street circuit and a fast one) */
export const GARAGE_TRACKS: TrackEntry[] = ['monaco', 'monza'].map((key) => TRACKS.find((t) => t.key === key)!);

/** road width (m) of a custom track saved without a usable one */
const DEFAULT_CUSTOM_WIDTH = 11;

/**
 * A saved custom track as a menu / race entry, or null when the save cannot
 * be a track (points that are not coordinates). A missing name or width gets
 * a default instead of showing UNDEFINED or NaN on the card.
 */
export function customEntry(c: { key?: unknown; origin?: unknown; data?: Partial<TrackData> | null } | null | undefined): TrackEntry | null {
  const d = c?.data;
  if (!c || typeof c.key !== 'string' || !c.key || !d || !Array.isArray(d.points) || d.points.length < 4) return null;
  const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  for (const p of d.points) {
    if (!p || typeof p !== 'object' || !finite(p.x) || !finite(p.z)) return null;
    if ((p.y !== undefined && !finite(p.y)) || (p.w !== undefined && !(finite(p.w) && p.w! > 0))) return null;
  }
  // at least three different places, or there is no loop to drive
  if (new Set(d.points.map((p) => `${p.x},${p.z}`)).size < 3) return null;
  const name = typeof d.name === 'string' && d.name.trim() ? d.name.trim() : 'Pista senza nome';
  const width = finite(d.width) && d.width! > 0 ? d.width! : DEFAULT_CUSTOM_WIDTH;
  const foto = c.origin === 'foto';
  return {
    key: c.key,
    name,
    place: foto ? 'disegnata su carta' : 'pista personale',
    description: foto ? 'Importata da una foto del foglio.' : 'Creata con l’editor.',
    data: { ...(d as TrackData), name, width },
    custom: true,
  };
}

/** built-in tracks + the ones made in the editor / imported from photos */
export function allTracks(): TrackEntry[] {
  const custom = loadCustomTracks().map(customEntry).filter((t): t is TrackEntry => t !== null);
  return [...TRACKS, ...custom];
}

export function trackByKey(key: string | null): TrackEntry {
  return allTracks().find((t) => t.key === key) ?? TRACKS[0];
}
