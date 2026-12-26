import { Ghost, loadGhost } from './ghost';
import { PHYSICS_ERA, isOldPhysics } from './physicsEra';
import { recordStorageKey } from './storage/keys';
import { loadItem, removeItem, saveItem } from './storage/store';

/**
 * Ghost files: share a best lap as a .json file and race against it as a
 * "rival" ghost. The file carries track, car and driver so it can't be loaded
 * on the wrong combination (driver bonuses change lap times).
 * v1 files (before drivers) have no driver and are refused. The ghost inside
 * says the physics it was driven with (src/ghost.ts): an older one still loads
 * and is seen on track, marked "vecchia fisica" and without a gap to it.
 */
interface GhostFileData {
  format: 'linee-racer-ghost';
  v: 2;
  track: string;
  car: string;
  driver: string;
  lapTime: number;
  date: string;
  ghost: unknown;
}

export function buildGhostFile(ghost: Ghost, track: string, car: string, driver: string, date = new Date()): string {
  const data: GhostFileData = {
    format: 'linee-racer-ghost', v: 2, track, car, driver, lapTime: ghost.lapTime,
    date: date.toISOString(), ghost: JSON.parse(ghost.serialize()),
  };
  return JSON.stringify(data);
}

export type ParseResult = { ok: true; ghost: Ghost; data: GhostFileData } | { ok: false; error: string };

export function parseGhostFile(text: string, track: string, car: string, driver: string): ParseResult {
  let data: GhostFileData;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'file non valido (non è JSON)' };
  }
  if (!data || typeof data !== 'object' || data.format !== 'linee-racer-ghost') return { ok: false, error: 'non è un ghost di Linee Racer' };
  if ((data.v as number) === 1) return { ok: false, error: 'ghost di una versione precedente, senza pilota' };
  if (data.v !== 2) return { ok: false, error: 'versione del ghost non supportata' };
  // a hand-edited file: these are shown to the player, so they must be plain texts
  if (typeof data.track !== 'string' || typeof data.car !== 'string' || typeof data.driver !== 'string') return { ok: false, error: 'ghost danneggiato' };
  if (data.track !== track) return { ok: false, error: `ghost di un'altra pista (${data.track})` };
  if (data.car !== car) return { ok: false, error: `ghost di un'altra auto (${data.car})` };
  if (data.driver !== driver) return { ok: false, error: `ghost di un altro pilota (${data.driver})` };
  // Ghost.parse refuses anything that is not a lap as the game records it
  const ghost = Ghost.parse(JSON.stringify(data.ghost ?? null));
  if (!ghost || ghost.frames.length < 10) return { ok: false, error: 'ghost danneggiato' };
  if (ghost.physics > PHYSICS_ERA) return { ok: false, error: 'ghost di una versione più recente del gioco: ricarica la pagina' };
  return { ok: true, ghost, data };
}

const rivalKey = (recKey: string) => recordStorageKey('rival', recKey);

export function loadRival(recKey: string): Ghost | null {
  const s = loadItem(rivalKey(recKey));
  return s ? Ghost.parse(s) : null;
}

/** false when the rival could not be stored (storage full or disabled) */
function saveRival(recKey: string, ghost: Ghost): boolean {
  return saveItem(rivalKey(recKey), ghost.serialize());
}

export function clearRival(recKey: string): void {
  removeItem(rivalKey(recKey));
}

/** download your best ghost for this track+car+driver; false if there is none */
export function downloadGhost(recKey: string, track: string, car: string, driver: string): boolean {
  const ghost = loadGhost(recKey);
  if (!ghost) return false;
  const blob = new Blob([buildGhostFile(ghost, track, car, driver)], { type: 'application/json' });
  const a = document.createElement('a');
  const t = ghost.lapTime;
  const m = Math.floor(t / 60);
  a.href = URL.createObjectURL(blob);
  a.download = `ghost-${track}-${car}-${driver}-${m}m${(t - m * 60).toFixed(3)}s${isOldPhysics(ghost.physics) ? '-vecchia-fisica' : ''}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

/** files larger than this are not ghosts (an hour-long lap is under 1 MB) */
const MAX_GHOST_FILE = 5 * 1024 * 1024;

/** ask for a file and store it as the rival ghost; resolves with a message (also when cancelled) */
export function pickRivalFile(recKey: string, track: string, car: string, driver: string): Promise<string> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('cancel', () => resolve('nessun file'));
    input.onchange = async () => {
      try {
        const f = input.files?.[0];
        if (!f) return resolve('nessun file');
        if (f.size > MAX_GHOST_FILE) return resolve('file troppo grande per essere un ghost');
        const r = parseGhostFile(await f.text(), track, car, driver);
        if (!r.ok) return resolve(r.error);
        if (!saveRival(recKey, r.ghost)) return resolve('memoria piena: rivale non salvato');
        const t = r.ghost.lapTime, m = Math.floor(t / 60);
        resolve(`rivale caricato: ${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}${isOldPhysics(r.ghost.physics) ? ' · vecchia fisica' : ''}`);
      } catch {
        resolve('ghost danneggiato');
      }
    };
    input.click();
  });
}
