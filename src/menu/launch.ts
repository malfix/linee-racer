import { KEYS } from '../storage/keys';
import { putItem, sessionStore } from '../storage/store';
import { keepStyle } from '../style';

/**
 * Leave the menu for the track: the page is loaded again with the session in
 * its address (src/race.ts reads it). `laps` 0 is free practice, more a race
 * against the AI; weather, time of day and difficulty are the saved ones.
 */
export function sessionQuery(track: string, car: string, driver: string, laps: number, here = '', more: Record<string, string> = {}): URLSearchParams {
  const q = new URLSearchParams({ pista: track, auto: car, pilota: driver });
  if (laps > 0) q.set('gara', String(laps));
  for (const [name, value] of Object.entries(more)) q.set(name, value);
  if (new URLSearchParams(here).has('nopad')) q.set('nopad', '');
  // a menu opened in the arcade style starts its sessions in it (src/style.ts)
  return keepStyle(here, q);
}

export function startSession(track: { key: string; name: string }, car: { id: string }, driver: { id: string }, laps: number, more: Record<string, string> = {}): void {
  // the loading mark of the race names the track (src/main.ts)
  putItem(KEYS.loading, JSON.stringify({ key: track.key, name: track.name }), sessionStore()); // no storage: no name
  location.search = sessionQuery(track.key, car.id, driver.id, laps, location.search, more).toString();
}

/** what the address of a championship round carries besides the session: the round (1 = the first) and the difficulty entered */
export function roundQuery(save: { level: string; results: readonly unknown[] }): Record<string, string> {
  return { difficolta: save.level, campionato: String(save.results.length + 1) };
}

/**
 * Start the next round of a championship: the race of any other day, with
 * the round in its address (src/race/championship.ts reads the rest from the save).
 */
export function startRound(save: { car: string; driver: string; level: string; rounds: readonly { track: string; laps: number }[]; results: readonly unknown[] }, trackName: (key: string) => string): void {
  const round = save.rounds[save.results.length];
  if (!round) return;
  startSession({ key: round.track, name: trackName(round.track) }, { id: save.car }, { id: save.driver }, round.laps, roundQuery(save));
}
