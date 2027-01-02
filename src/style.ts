/**
 * The driving style of a page: the simulation, which is the game, or the arcade one, which is a trial
 * (src/arcade.ts says what it changes). It is in the address, `?stile=arcade`, and nowhere else: a page opened
 * with it starts its sessions with it, and the way back to the menu keeps it, so the whole visit is in that style.
 *
 * On its own, away from the numbers of the arcade car, so that the menu can read it without loading the physics.
 */
export type Style = 'simulazione' | 'arcade';

const NAME = 'stile';

/** the style an address asks for: anything that is not the arcade one is the simulation */
export function styleOf(params: URLSearchParams | string): Style {
  const q = typeof params === 'string' ? new URLSearchParams(params) : params;
  return q.get(NAME) === 'arcade' ? 'arcade' : 'simulazione';
}

/**
 * Whether a session is driven in the arcade style. A championship round, the race of the day and a driving
 * lesson never are: their results are saved, or they teach the simulation.
 */
export function arcadeSession(params: URLSearchParams): boolean {
  return styleOf(params) === 'arcade' && !['campionato', 'giorno', 'lezione'].some((name) => params.has(name));
}

/** the style of the page `here` (its address, or its parameters) goes on in the parameters of the next one */
export function keepStyle(here: URLSearchParams | string, next: URLSearchParams): URLSearchParams {
  if (styleOf(here) === 'arcade') next.set(NAME, 'arcade');
  return next;
}

/** the address of a page of the menu (`address`: a path, with or without parameters) reached from the page `here` */
export function styled(address: string, here: URLSearchParams | string): string {
  return styleOf(here) === 'arcade' ? `${address}${address.includes('?') ? '&' : '?'}${NAME}=arcade` : address;
}
