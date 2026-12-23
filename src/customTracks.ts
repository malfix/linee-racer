import { Track, type TrackData } from './track/track';
import { saveItem } from './race/storage';

/** Tracks made in the editor (or imported from a photo), saved in the browser. */
export interface CustomTrack {
  key: string;
  data: TrackData;
  /** where it came from, shown in the menu */
  origin: 'editor' | 'foto';
  updated: string;
}

const KEY = 'linee-racer:tracks';
/** entries of KEY that could not be read as tracks: set aside, never deleted */
const REJECTED_KEY = 'linee-racer:tracks-rejected';

/** limits of the editor, enforced again when a stored track is read */
export const MIN_WIDTH = 6;
export const MAX_WIDTH = 20;
/** shortest lap the race can load (a lap of a few metres has no usable samples) */
export const MIN_LAP_M = 50;
export const NAME_MAX = 24;
const DEFAULT_NAME = 'Pista senza nome';

/** text → safe inside HTML markup and attribute values */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/**
 * A track name as it may be stored: no markup characters (names are shown in
 * many places of the menu and the race), single spaces, 24 characters at most.
 */
export function cleanName(raw: unknown, fallback = DEFAULT_NAME): string {
  if (typeof raw !== 'string') return fallback;
  const s = raw.replace(/[<>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  return s || fallback;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clampWidth = (w: number) => Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, w));

/**
 * One stored entry → a track that the menu and the race can load, or null.
 * Missing or odd optional values get their defaults; an entry is rejected only
 * when no road can be built from it (bad key, bad points, no length).
 */
export function parseCustomTrack(raw: unknown): CustomTrack | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { key?: unknown; origin?: unknown; updated?: unknown; data?: unknown };
  if (typeof r.key !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(r.key)) return null;
  if (!r.data || typeof r.data !== 'object') return null;
  const d = r.data as { name?: unknown; width?: unknown; walls?: unknown; scenery?: unknown; points?: unknown };
  if (!Array.isArray(d.points) || d.points.length < 4) return null;
  const points: TrackData['points'] = [];
  for (const p of d.points as unknown[]) {
    if (!p || typeof p !== 'object') return null;
    const q = p as { x?: unknown; z?: unknown; y?: unknown; w?: unknown };
    if (!finite(q.x) || !finite(q.z)) return null;
    const out: TrackData['points'][number] = { x: q.x, z: q.z };
    if (finite(q.y) && q.y !== 0) out.y = q.y;
    if (finite(q.w) && q.w > 0) out.w = clampWidth(q.w);
    points.push(out);
  }
  const data: TrackData = {
    name: cleanName(d.name),
    width: finite(d.width) ? clampWidth(d.width) : 11,
    walls: d.walls === true,
    scenery: d.scenery === 'monaco' || d.scenery === 'monza' ? d.scenery : 'anello',
    points,
  };
  try {
    const t = new Track(data);
    if (!(t.length >= MIN_LAP_M) || t.samples.length < 16) return null;
    for (const s of t.samples) {
      if (!finite(s.x) || !finite(s.y) || !finite(s.z) || !finite(s.k) || !finite(s.nx) || !finite(s.nz)) return null;
    }
  } catch {
    return null;
  }
  return { key: r.key, data, origin: r.origin === 'foto' ? 'foto' : 'editor', updated: typeof r.updated === 'string' ? r.updated : '' };
}

// the list is read on every screen of the menu: check the entries once per stored text
let cache: { raw: string; valid: CustomTrack[]; rejected: unknown[] } | null = null;

function readAll(): { valid: CustomTrack[]; rejected: unknown[] } {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return { valid: [], rejected: [] };
  }
  if (!raw) return { valid: [], rejected: [] };
  if (cache?.raw === raw) return cache;
  const valid: CustomTrack[] = [], rejected: unknown[] = [];
  try {
    const list: unknown = JSON.parse(raw);
    if (Array.isArray(list)) {
      const seen = new Set<string>();
      for (const e of list) {
        const t = parseCustomTrack(e);
        if (t && !seen.has(t.key)) { seen.add(t.key); valid.push(t); } else rejected.push(e);
      }
    } else rejected.push(list);
  } catch {
    rejected.push(raw);
  }
  cache = { raw, valid, rejected };
  return cache;
}

/** the stored tracks that can be loaded; malformed entries are left out */
export function loadCustomTracks(): CustomTrack[] {
  return [...readAll().valid];
}

/** true when `key` names a custom track that is not (or no longer) stored */
export function isMissingCustomTrack(key: string | null): boolean {
  return !!key && key.startsWith('custom-') && !readAll().valid.some((t) => t.key === key);
}

/** write the list; entries that could not be read are moved aside first so that nothing is lost */
function writeAll(list: CustomTrack[], rejected: unknown[]): boolean {
  try {
    if (rejected.length) {
      let old: unknown[] = [];
      try {
        const v: unknown = JSON.parse(localStorage.getItem(REJECTED_KEY) ?? '[]');
        if (Array.isArray(v)) old = v;
      } catch { /* unreadable: start again */ }
      localStorage.setItem(REJECTED_KEY, JSON.stringify([...old, ...rejected]));
    }
    // when the storage is full, old ghosts make room for the track
    return saveItem(KEY, JSON.stringify(list));
  } catch {
    return false; // storage full or disabled
  }
}

/** Store a track. False when the browser refused (storage full or disabled): nothing was saved. */
export function saveCustomTrack(t: CustomTrack): boolean {
  const { valid, rejected } = readAll();
  const list = valid.filter((x) => x.key !== t.key);
  list.push({ ...t, data: { ...t.data, name: cleanName(t.data.name) }, updated: new Date().toISOString() });
  return writeAll(list, rejected);
}

/** Remove a track together with every record kept for it (ghosts, times, statistics, unlocks). */
export function deleteCustomTrack(key: string): boolean {
  const { valid, rejected } = readAll();
  const ok = writeAll(valid.filter((x) => x.key !== key), rejected);
  if (ok) purgeTrackRecords(key);
  return ok;
}

export function newCustomKey(): string {
  return `custom-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
}

// ---------- records of a track ----------
// Records are stored as "linee-racer:<kind>:<track>[@<car>][#<driver>][@pioggia]".

const RECORD_KINDS = ['ghost', 'rival', 'sectors', 'stats'] as const;
type RecordKind = (typeof RECORD_KINDS)[number];
const UNLOCKS_KEY = 'linee-racer:completate-pista';

/** storage keys of the records of exactly this track (never by prefix: custom-a is not custom-ab) */
function recordKeysOf(ls: Storage, track: string): { kind: RecordKind; key: string }[] {
  const out: { kind: RecordKind; key: string }[] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (!k) continue;
    for (const kind of RECORD_KINDS) {
      const prefix = `linee-racer:${kind}:`;
      if (!k.startsWith(prefix)) continue;
      if (/^[^@#]+/.exec(k.slice(prefix.length))?.[0] === track) out.push({ kind, key: k });
    }
  }
  return out;
}

/** Remove everything stored for a track: ghosts, rivals, sector times, statistics, unlock progress. */
export function purgeTrackRecords(track: string): number {
  let n = 0;
  try {
    const ls = localStorage;
    for (const { key } of recordKeysOf(ls, track)) { ls.removeItem(key); n++; }
    const v: unknown = JSON.parse(ls.getItem(UNLOCKS_KEY) ?? '{}');
    if (v && typeof v === 'object' && !Array.isArray(v) && track in v) {
      delete (v as Record<string, unknown>)[track];
      ls.setItem(UNLOCKS_KEY, JSON.stringify(v));
      n++;
    }
  } catch { /* storage disabled */ }
  return n;
}

/**
 * The layout of a track changed: its times belong to another circuit. Removes
 * ghosts, rivals and sector times and resets best lap and top speed; laps, km
 * and unlock progress stay. Returns how many records were cleared.
 */
export function clearTrackTimes(track: string): number {
  let n = 0;
  try {
    const ls = localStorage;
    for (const { kind, key } of recordKeysOf(ls, track)) {
      if (kind !== 'stats') { ls.removeItem(key); n++; continue; }
      try {
        const st = JSON.parse(ls.getItem(key) ?? 'null') as { bestLap?: unknown; topSpeed?: unknown } | null;
        if (!st || typeof st !== 'object') continue;
        if (st.bestLap == null && !st.topSpeed) continue;
        ls.setItem(key, JSON.stringify({ ...st, bestLap: null, topSpeed: 0 }));
        n++;
      } catch { /* unreadable entry: leave it */ }
    }
  } catch { /* storage disabled */ }
  return n;
}
