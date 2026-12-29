import { Track, type TrackData } from './track/track';

const known = new WeakMap<TrackData, number>();

/** length of a circuit (km); worked out once */
export function trackKm(data: TrackData): number {
  let km = known.get(data);
  if (km === undefined) known.set(data, (km = new Track(data).length / 1000));
  return km;
}
