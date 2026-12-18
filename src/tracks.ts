import { TRACK_ANELLO, type TrackData } from './track/track';
import { TRACK_MONACO } from './track/monaco';

export interface TrackEntry {
  key: string;
  name: string;
  place: string;
  description: string;
  data: TrackData;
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
];

export function trackByKey(key: string | null): TrackEntry {
  return TRACKS.find((t) => t.key === key) ?? TRACKS[0];
}
