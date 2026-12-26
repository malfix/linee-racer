import { isOldPhysics, physicsEraOf } from '../physicsEra';
import { KEYS, recordPrefix, type StorageKey } from './keys';

/**
 * The one way to the browser's storage.
 *
 * No other module touches `localStorage` or `sessionStorage`: they ask for
 * the store here (null when the browser has none or blocks it) and read and
 * write through these functions, which never throw. The names stored under
 * are listed in src/storage/keys.ts.
 *
 * Writes that can fail without losing progress: the storage is small (about
 * 5 M characters) and ghosts are by far the biggest entries. When a write
 * made with saveItem does not fit, the least recently written ghosts are
 * deleted until it does: records, statistics and unlocks always win over
 * ghosts. The caller is told whether the value was stored.
 *
 * A ghost of an older physics cannot be driven again: another ghost never
 * takes its place, and progress takes it only when no other is left. Its lap
 * time stays, in the statistics of the same record.
 */
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export const GHOST_PREFIX = recordPrefix('ghost');
/** when each ghost was last written (key → ms), to evict the oldest first */
export const GHOST_INDEX = KEYS.ghostIndex;

/** the storage that outlives the tab; null when there is none or it is disabled */
export function browserStore(): Store | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // storage disabled
  }
}

/** the storage of this tab alone; null when there is none or it is disabled */
export function sessionStore(): Store | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null; // storage disabled
  }
}

function readIndex(store: Store): Record<string, number> {
  try {
    const o: unknown = JSON.parse(store.getItem(GHOST_INDEX) ?? '{}');
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeIndex(store: Store, index: Record<string, number>): void {
  try {
    store.setItem(GHOST_INDEX, JSON.stringify(index));
  } catch {
    /* the index is a hint: without it ghosts are evicted in storage order */
  }
}

/** the statistics beside an old ghost with its lap time in them; null when they have it already (or the ghost has none) */
function statsWithLapOf(store: Store, ghostKey: string): [key: string, value: string] | null {
  const read = (key: string): Record<string, unknown> => {
    try {
      const o: unknown = JSON.parse(store.getItem(key) ?? '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };
  const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const { lap } = read(ghostKey);
  const statsKey = recordPrefix('stats') + ghostKey.slice(GHOST_PREFIX.length);
  const stats = read(statsKey);
  if (!time(lap) || (time(stats.bestLap) && stats.bestLap <= lap)) return null;
  return [statsKey, JSON.stringify({ ...stats, bestLap: lap })];
}

/**
 * Delete the least recently written ghost other than `keep`, those of an older
 * physics last, or not at all (`spareOld`); false if there is none.
 */
function evictOldestGhost(store: Store, keep: string, spareOld: boolean): boolean {
  const index = readIndex(store);
  let oldest: string | null = null;
  let oldestAt = Infinity;
  /** the one found so far is of an older physics: any other goes before it */
  let last = true;
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k || !k.startsWith(GHOST_PREFIX) || k === keep) continue;
    const old = isOldPhysics(physicsEraOf(k));
    if (old && (spareOld || !last)) continue;
    const at = Number.isFinite(index[k]) ? index[k] : 0; // unknown age: oldest
    if (at < oldestAt || (last && !old)) { oldestAt = at; oldest = k; last = old; }
  }
  if (oldest === null) return false;
  const lap = last ? statsWithLapOf(store, oldest) : null;
  store.removeItem(oldest);
  if (lap) store.setItem(...lap); // it fits where the ghost was
  delete index[oldest];
  writeIndex(store, index);
  return true;
}

/**
 * Store a value. When the storage is full, old ghosts make room for it.
 * Returns false when it could not be stored (storage disabled, or still full).
 */
export function saveItem(key: StorageKey, value: string, store: Store | null = browserStore(), now = Date.now()): boolean {
  if (!store) return false;
  const isGhost = key.startsWith(GHOST_PREFIX) || key.startsWith(recordPrefix('rival'));
  for (let guard = 0; guard < 10000; guard++) {
    try {
      store.setItem(key, value);
      if (key.startsWith(GHOST_PREFIX)) {
        const index = readIndex(store);
        index[key] = now;
        writeIndex(store, index);
      }
      return true;
    } catch {
      try {
        if (!evictOldestGhost(store, key, isGhost)) return false;
      } catch {
        return false; // the storage cannot even be listed
      }
    }
  }
  return false;
}

/**
 * Store a value as it is, deleting nothing else to make room: for what is not
 * worth a ghost (a preference, a marker). Returns false when the storage is
 * full or disabled.
 */
export function putItem(key: StorageKey, value: string, store: Store | null = browserStore()): boolean {
  try {
    if (!store) return false;
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** the stored text; null when there is none or the storage cannot be read */
export function loadItem(key: StorageKey, store: Store | null = browserStore()): string | null {
  try {
    return store ? store.getItem(key) : null;
  } catch {
    return null;
  }
}

/**
 * The stored value, parsed. `undefined` when nothing is stored or what is
 * stored is not JSON: what it holds is for the caller to check (a save can be
 * edited or damaged).
 */
export function loadJson(key: StorageKey, store: Store | null = browserStore()): unknown {
  const text = loadItem(key, store);
  if (text === null) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** delete a value; false when the storage is disabled */
export function removeItem(key: StorageKey, store: Store | null = browserStore()): boolean {
  try {
    if (!store) return false;
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** every name of the game in the store (other names of the same site are not ours) */
export function storedKeys(store: Store | null = browserStore()): StorageKey[] {
  const out: StorageKey[] = [];
  try {
    if (!store) return out;
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && (k.startsWith('linee-racer:') || k.startsWith('linee-racer-'))) out.push(k as StorageKey);
    }
  } catch {
    /* storage disabled */
  }
  return out;
}
