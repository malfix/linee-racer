import { Track } from '../track/track';
import { trackStats, type TrackGeometryStats } from '../trackStats';
import type { TrackEntry } from '../tracks';

export interface CachedTrack {
  entry: TrackEntry;
  track: Track;
  geo: TrackGeometryStats;
}

/**
 * What identifies a built track. The real circuits never change; a custom
 * track is identified by everything it is made of, so moving a point or
 * adding walls in the editor gives a new card (length, corners, map).
 */
export function trackCacheKey(t: TrackEntry): string {
  return t.custom ? `${t.key}:${JSON.stringify([t.data, t.place, t.description])}` : t.key;
}

/** Built tracks and their geometry for the menu cards: each one is built once. */
export class TrackCache {
  private map = new Map<string, CachedTrack>();

  get size(): number {
    return this.map.size;
  }

  /**
   * The built tracks for a list of entries, in the same order. Entries that
   * are gone or edited are dropped from the cache; a track that cannot be
   * built (damaged save) is left out instead of breaking the menu.
   */
  resolve(entries: TrackEntry[]): CachedTrack[] {
    const next = new Map<string, CachedTrack>();
    const out: CachedTrack[] = [];
    for (const entry of entries) {
      const key = trackCacheKey(entry);
      let c = this.map.get(key);
      if (!c) {
        try {
          const track = new Track(entry.data);
          const geo = trackStats(track);
          if (!(track.length > 0) || !Number.isFinite(track.length) || !Number.isFinite(geo.minWidth)) continue;
          c = { entry, track, geo };
        } catch {
          continue;
        }
      }
      next.set(key, c);
      out.push(c);
    }
    this.map = next;
    return out;
  }
}
