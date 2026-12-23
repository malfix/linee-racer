import { GARAGE_SEEN_KEY as KEY } from '../garage';

/**
 * "There is a new car in the garage": the menu remembers how many cars were
 * open the last time the player saw the garage (one entry per garage: there
 * is one, GARAGE_SEEN in src/garage.ts). When more are open now, the garage
 * opens on the newest one and tags the new ones, once.
 */

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

function load(ls: Store | null): Record<string, number> {
  try {
    const v: unknown = JSON.parse(ls?.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function store(ls: Store | null, seen: Record<string, number>): void {
  try { ls?.setItem(KEY, JSON.stringify(seen)); } catch { /* storage disabled: the tag shows again next time */ }
}

/**
 * Tracks met for the first time start from what is open now: a player who
 * already had cars open before this marker existed gets no false news.
 */
export function initGarageSeen(trackKeys: string[], openCount: (trackKey: string) => number, ls: Store | null = storage()): void {
  const seen = load(ls);
  let changed = false;
  for (const k of trackKeys) {
    if (typeof seen[k] === 'number' && Number.isFinite(seen[k])) continue;
    seen[k] = openCount(k);
    changed = true;
  }
  if (changed) store(ls, seen);
}

/** garage index of the newest open car when it was not seen yet, else null (`open` = cars open now) */
export function newCarIndex(trackKey: string, open: number, ls: Store | null = storage()): number | null {
  const seen = load(ls)[trackKey];
  return typeof seen === 'number' && Number.isFinite(seen) && open > seen ? open - 1 : null;
}

/** how many cars were opened since the garage was last seen (`open` = cars open now) */
export function newCarCount(trackKey: string, open: number, ls: Store | null = storage()): number {
  const seen = load(ls)[trackKey];
  return typeof seen === 'number' && Number.isFinite(seen) && open > seen ? open - seen : 0;
}

/** the player has seen this garage with `open` cars open */
export function markGarageSeen(trackKey: string, open: number, ls: Store | null = storage()): void {
  const seen = load(ls);
  if (seen[trackKey] === open) return;
  seen[trackKey] = open;
  store(ls, seen);
}
