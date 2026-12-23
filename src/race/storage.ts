/**
 * Writes to the browser storage that can fail without losing progress.
 *
 * The storage is small (about 5 M characters) and ghosts are by far the
 * biggest entries. When a write does not fit, the least recently written
 * ghosts are deleted until it does: records, statistics and unlocks always
 * win over ghosts. The caller is told whether the value was stored.
 */
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export const GHOST_PREFIX = 'linee-racer:ghost:';
/** when each ghost was last written (key → ms), to evict the oldest first */
export const GHOST_INDEX = 'linee-racer:ghost-index';

export function browserStore(): Store | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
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

/** delete the least recently written ghost other than `keep`; false if there is none */
function evictOldestGhost(store: Store, keep: string): boolean {
  const index = readIndex(store);
  let oldest: string | null = null;
  let oldestAt = Infinity;
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k || !k.startsWith(GHOST_PREFIX) || k === keep) continue;
    const at = Number.isFinite(index[k]) ? index[k] : 0; // unknown age: oldest
    if (at < oldestAt) { oldestAt = at; oldest = k; }
  }
  if (oldest === null) return false;
  store.removeItem(oldest);
  delete index[oldest];
  writeIndex(store, index);
  return true;
}

/**
 * Store a value. When the storage is full, old ghosts make room for it.
 * Returns false when it could not be stored (storage disabled, or still full).
 */
export function saveItem(key: string, value: string, store: Store | null = browserStore(), now = Date.now()): boolean {
  if (!store) return false;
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
      if (!evictOldestGhost(store, key)) return false;
    }
  }
  return false;
}

export function loadItem(key: string, store: Store | null = browserStore()): string | null {
  try {
    return store ? store.getItem(key) : null;
  } catch {
    return null;
  }
}
