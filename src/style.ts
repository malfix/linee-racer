import { KEYS } from './storage/keys';
import { loadItem, putItem } from './storage/store';

/**
 * The driving style of a page: the simulation, or the arcade one (src/arcade.ts says what it changes). It is in
 * the address, `?stile=arcade` or `?stile=simulazione`: a page opened with it starts its sessions with it, and the
 * way back to the menu keeps it, so the whole visit is in that style. A menu opened without it asks
 * (src/menu/screens/styleSelect.ts); a session opened without it is the simulation. What is saved is only which
 * card of that question is in front the next time.
 *
 * On its own, away from the numbers of the arcade car, so that the menu can read it without loading the physics.
 */
export type Style = 'simulazione' | 'arcade';
/** in the order they are offered */
export const STYLES: readonly Style[] = ['arcade', 'simulazione'];

const NAME = 'stile';

/** the style an address asks for: anything that is not the arcade one is the simulation */
export function styleOf(params: URLSearchParams | string): Style {
  const q = typeof params === 'string' ? new URLSearchParams(params) : params;
  return q.get(NAME) === 'arcade' ? 'arcade' : 'simulazione';
}

/** whether an address names a style: one of the two, or the menu has to ask */
export function styleAsked(params: URLSearchParams | string): boolean {
  const q = typeof params === 'string' ? new URLSearchParams(params) : params;
  return (STYLES as readonly (string | null)[]).includes(q.get(NAME));
}

/** the parameters of an address with this style in them */
export function withStyle(search: string, style: Style): string {
  const q = new URLSearchParams(search);
  q.set(NAME, style);
  return `?${q}`;
}

/** the style chosen in the last visit; the arcade one, the easier to begin with, in the first */
export function lastStyle(): Style {
  return loadItem(KEYS.style) === 'simulazione' ? 'simulazione' : 'arcade';
}
export function chooseStyle(style: Style): void {
  putItem(KEYS.style, style);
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
  if (styleAsked(here)) next.set(NAME, styleOf(here));
  return next;
}

/** the address of a page of the menu (`address`: a path, with or without parameters) reached from the page `here` */
export function styled(address: string, here: URLSearchParams | string): string {
  return styleAsked(here) ? `${address}${address.includes('?') ? '&' : '?'}${NAME}=${styleOf(here)}` : address;
}
