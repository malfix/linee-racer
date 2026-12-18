import type { TrackData } from './track/track';

/** Tracks made in the editor (or imported from a photo), saved in the browser. */
export interface CustomTrack {
  key: string;
  data: TrackData;
  /** where it came from, shown in the menu */
  origin: 'editor' | 'foto';
  updated: string;
}

const KEY = 'linee-racer:tracks';

export function loadCustomTracks(): CustomTrack[] {
  try {
    const s = localStorage.getItem(KEY);
    const list = s ? (JSON.parse(s) as CustomTrack[]) : [];
    return Array.isArray(list) ? list.filter((t) => t?.key && Array.isArray(t.data?.points) && t.data.points.length >= 4) : [];
  } catch {
    return [];
  }
}

export function saveCustomTrack(t: CustomTrack): void {
  const list = loadCustomTracks().filter((x) => x.key !== t.key);
  list.push({ ...t, updated: new Date().toISOString() });
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full */
  }
}

export function deleteCustomTrack(key: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadCustomTracks().filter((x) => x.key !== key)));
  } catch {
    /* ignore */
  }
}

export function newCustomKey(): string {
  return `custom-${Date.now().toString(36)}`;
}
