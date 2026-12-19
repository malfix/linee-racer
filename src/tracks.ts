import { TRACK_ANELLO, type TrackData } from './track/track';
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

export const TRACKS: TrackEntry[] = [
  {
    key: 'anello',
    name: 'Anello',
    place: 'circuito di prova',
    description: 'Pista piatta e larga con erba ai lati: per imparare la macchina.',
    data: TRACK_ANELLO,
  },
  ...CALENDAR.map(({ round: _round, ...entry }) => entry),
];

/**
 * Tracks of the car lap rankings (precomputed by `npm run cars:data`, every car
 * must lap them clean). The F1 circuits are not ranked yet.
 */
export const RANKED_TRACKS: TrackEntry[] = ['anello', 'monaco', 'monza'].map((key) => TRACKS.find((t) => t.key === key)!);

/** built-in tracks + the ones made in the editor / imported from photos */
export function allTracks(): TrackEntry[] {
  const custom = loadCustomTracks().map((c) => ({
    key: c.key,
    name: c.data.name,
    place: c.origin === 'foto' ? 'disegnata su carta' : 'pista personale',
    description: c.origin === 'foto' ? 'Importata da una foto del foglio.' : 'Creata con l’editor.',
    data: c.data,
    custom: true,
  }));
  return [...TRACKS, ...custom];
}

export function trackByKey(key: string | null): TrackEntry {
  return allTracks().find((t) => t.key === key) ?? TRACKS[0];
}
