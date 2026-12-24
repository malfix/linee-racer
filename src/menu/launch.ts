import { KEYS } from '../storage/keys';
import { putItem, sessionStore } from '../storage/store';

/**
 * Leave the menu for the track: the page is loaded again with the session in
 * its address (src/race.ts reads it). `laps` 0 is free practice, more a race
 * against the AI; weather, time of day and difficulty are the saved ones.
 */
export function sessionQuery(track: string, car: string, driver: string, laps: number, here = ''): URLSearchParams {
  const q = new URLSearchParams({ pista: track, auto: car, pilota: driver });
  if (laps > 0) q.set('gara', String(laps));
  if (new URLSearchParams(here).has('nopad')) q.set('nopad', '');
  return q;
}

export function startSession(track: { key: string; name: string }, car: { id: string }, driver: { id: string }, laps: number): void {
  // the loading mark of the race names the track (src/main.ts)
  putItem(KEYS.loading, JSON.stringify({ key: track.key, name: track.name }), sessionStore()); // no storage: no name
  location.search = sessionQuery(track.key, car.id, driver.id, laps, location.search).toString();
}
