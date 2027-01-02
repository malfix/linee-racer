import { describe, expect, it } from 'vitest';
import { KEYS, recordStorageKey } from '../src/storage/keys';
import { loadItem, loadJson, putItem, removeItem, saveItem, storedKeys, type Store } from '../src/storage/store';

const sources = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });

/** the code of a source without its comments (a comment may name the storage) */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');

function memStore(): Store & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get length() { return map.size; },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

/** a storage the browser blocks: every call throws */
const blocked: Store = {
  get length(): number { throw new Error('SecurityError'); },
  key: () => { throw new Error('SecurityError'); },
  getItem: () => { throw new Error('SecurityError'); },
  setItem: () => { throw new Error('SecurityError'); },
  removeItem: () => { throw new Error('SecurityError'); },
};

describe('one way to the browser storage', () => {
  it('only the gateway touches localStorage and sessionStorage', () => {
    const direct = Object.entries(sources)
      .filter(([file]) => !file.endsWith('/src/storage/store.ts'))
      .filter(([, src]) => /\b(localStorage|sessionStorage)\b/.test(code(src)))
      .map(([file]) => file);
    expect(direct).toEqual([]);
  });

  it('only the key list spells a storage name', () => {
    const spelled = Object.entries(sources)
      .filter(([file]) => !file.includes('/src/storage/'))
      .filter(([, src]) => /['"`]linee-racer[:-](?!ghost['"`])/.test(code(src))) // 'linee-racer-ghost' is the format of a ghost file
      .map(([file]) => file);
    expect(spelled).toEqual([]);
  });

  it('the names saved data lives under do not change', () => {
    // a player's save is under these exact names: a changed name is a lost save
    expect(KEYS).toEqual({
      setup: 'linee-racer:setup',
      lastCar: 'linee-racer:auto',
      lastDriver: 'linee-racer:pilota',
      lastTrack: 'linee-racer:ultima-pista',
      style: 'linee-racer:stile',
      language: 'linee-racer:lingua',
      autoQuality: 'linee-racer:qualita-auto',
      touchTilt: 'linee-racer-tilt',
      touchPedals: 'linee-racer-pedali',
      touchSense: 'linee-racer:sterzo-touch',
      fullScreen: 'linee-racer:schermo-intero',
      homeTip: 'linee-racer:consiglio-home',
      customTracks: 'linee-racer:tracks',
      rejectedTracks: 'linee-racer:tracks-rejected',
      completed: 'linee-racer:completate-pista',
      unlockedV1: 'linee-racer:sbloccate-pista',
      garage: 'linee-racer:garage',
      garageSeen: 'linee-racer:garage-visto',
      saveVersion: 'linee-racer:versione',
      daily: 'linee-racer:gara-del-giorno',
      lessons: 'linee-racer:lezioni',
      championship: 'linee-racer:campionato',
      championshipRecord: 'linee-racer:campionati',
      ghostIndex: 'linee-racer:ghost-index',
      controlsSeen: 'linee-racer:comandi-visti',
      firstLap: 'linee-racer:primo-giro',
      physicsSeen: 'linee-racer:fisica',
      loading: 'linee-racer:caricamento',
      reload: 'linee-racer:ricarica',
    });
    const rec = 'monza@ferrari-f40#nauda@pioggia';
    expect(recordStorageKey('ghost', rec)).toBe(`linee-racer:ghost:${rec}`);
    expect(recordStorageKey('rival', rec)).toBe(`linee-racer:rival:${rec}`);
    expect(recordStorageKey('sectors', rec)).toBe(`linee-racer:sectors:${rec}`);
    expect(recordStorageKey('stats', rec)).toBe(`linee-racer:stats:${rec}`);
  });

  it('reads, writes and removes; JSON that cannot be read is undefined', () => {
    const store = memStore();
    expect(loadItem(KEYS.setup, store)).toBeNull();
    expect(loadJson(KEYS.setup, store)).toBeUndefined();
    expect(putItem(KEYS.setup, '{"volume":3}', store)).toBe(true);
    expect(store.map.get('linee-racer:setup')).toBe('{"volume":3}'); // stored as given, byte for byte
    expect(loadJson(KEYS.setup, store)).toEqual({ volume: 3 });
    expect(saveItem(KEYS.garage, '{broken', store)).toBe(true);
    expect(loadItem(KEYS.garage, store)).toBe('{broken');
    expect(loadJson(KEYS.garage, store)).toBeUndefined();
    store.map.set('someone-else', '1');
    expect(storedKeys(store)).toEqual(['linee-racer:setup', 'linee-racer:garage']);
    expect(removeItem(KEYS.setup, store)).toBe(true);
    expect(loadItem(KEYS.setup, store)).toBeNull();
  });

  it('never throws: no storage, or a blocked one, is a refusal', () => {
    for (const store of [null, blocked]) {
      expect(loadItem(KEYS.setup, store)).toBeNull();
      expect(loadJson(KEYS.setup, store)).toBeUndefined();
      expect(putItem(KEYS.setup, 'x', store)).toBe(false);
      expect(saveItem(KEYS.setup, 'x', store)).toBe(false);
      expect(removeItem(KEYS.setup, store)).toBe(false);
      expect(storedKeys(store)).toEqual([]);
    }
  });
});
