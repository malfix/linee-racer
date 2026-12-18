import { Ghost, loadGhost } from './ghost';

/**
 * Ghost files: share a best lap as a .json file and race against it as a
 * "rival" ghost. The file carries track and car so it can't be loaded on the
 * wrong combination.
 */
export interface GhostFileData {
  format: 'linee-racer-ghost';
  v: 1;
  track: string;
  car: string;
  lapTime: number;
  date: string;
  ghost: unknown;
}

export function buildGhostFile(ghost: Ghost, track: string, car: string, date = new Date()): string {
  const data: GhostFileData = {
    format: 'linee-racer-ghost', v: 1, track, car, lapTime: ghost.lapTime,
    date: date.toISOString(), ghost: JSON.parse(ghost.serialize()),
  };
  return JSON.stringify(data);
}

export type ParseResult = { ok: true; ghost: Ghost; data: GhostFileData } | { ok: false; error: string };

export function parseGhostFile(text: string, track: string, car: string): ParseResult {
  let data: GhostFileData;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'file non valido (non è JSON)' };
  }
  if (data?.format !== 'linee-racer-ghost' || data.v !== 1) return { ok: false, error: 'non è un ghost di Linee Racer' };
  if (data.track !== track) return { ok: false, error: `ghost di un'altra pista (${data.track})` };
  if (data.car !== car) return { ok: false, error: `ghost di un'altra auto (${data.car})` };
  const ghost = Ghost.parse(JSON.stringify(data.ghost));
  if (!ghost || ghost.frames.length < 10) return { ok: false, error: 'ghost danneggiato' };
  return { ok: true, ghost, data };
}

const rivalKey = (recKey: string) => `linee-racer:rival:${recKey}`;

export function loadRival(recKey: string): Ghost | null {
  try {
    const s = localStorage.getItem(rivalKey(recKey));
    return s ? Ghost.parse(s) : null;
  } catch {
    return null;
  }
}

export function saveRival(recKey: string, ghost: Ghost): void {
  try {
    localStorage.setItem(rivalKey(recKey), ghost.serialize());
  } catch {
    /* storage full/disabled */
  }
}

export function clearRival(recKey: string): void {
  try {
    localStorage.removeItem(rivalKey(recKey));
  } catch {
    /* ignore */
  }
}

/** download your best ghost for this track+car; false if there is none */
export function downloadGhost(recKey: string, track: string, car: string): boolean {
  const ghost = loadGhost(recKey);
  if (!ghost) return false;
  const blob = new Blob([buildGhostFile(ghost, track, car)], { type: 'application/json' });
  const a = document.createElement('a');
  const t = ghost.lapTime;
  const m = Math.floor(t / 60);
  a.href = URL.createObjectURL(blob);
  a.download = `ghost-${track}-${car}-${m}m${(t - m * 60).toFixed(3)}s.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

/** ask for a file and store it as the rival ghost; resolves with a message */
export function pickRivalFile(recKey: string, track: string, car: string): Promise<string> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return resolve('nessun file');
      const r = parseGhostFile(await f.text(), track, car);
      if (!r.ok) return resolve(r.error);
      saveRival(recKey, r.ghost);
      const t = r.ghost.lapTime, m = Math.floor(t / 60);
      resolve(`rivale caricato: ${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`);
    };
    input.click();
  });
}
