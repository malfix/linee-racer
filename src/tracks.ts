import { TRACK_ANELLO, type TrackData } from './track/track';
import { TRACK_MONACO } from './track/monaco';
import { TRACK_MONZA } from './track/monza';
import { loadCustomTracks } from './customTracks';

export interface TrackEntry {
  key: string;
  name: string;
  place: string;
  description: string;
  data: TrackData;
  custom?: boolean;
}

export const TRACKS: TrackEntry[] = [
  {
    key: 'anello',
    name: 'Anello',
    place: 'circuito di prova',
    description: 'Pista piatta e larga con erba ai lati: per imparare la macchina.',
    data: TRACK_ANELLO,
  },
  {
    key: 'monaco',
    name: 'Monaco',
    place: 'Principato di Monaco',
    description: 'Circuito cittadino reale: muri, salita al Casinò, tornante, galleria, porto.',
    data: TRACK_MONACO,
  },
  {
    key: 'monza',
    name: 'Monza',
    place: 'Autodromo Nazionale',
    description: 'Il tempio della velocità: rettilinei lunghissimi, varianti, Lesmo, Ascari e Parabolica. Nel parco, la vecchia sopraelevata.',
    data: TRACK_MONZA,
  },
];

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
