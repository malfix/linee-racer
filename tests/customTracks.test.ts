import { beforeEach, describe, expect, it } from 'vitest';
import {
  cleanName, clearTrackTimes, deleteCustomTrack, escapeHtml, isMissingCustomTrack, loadCustomTracks, newCustomKey, parseCustomTrack,
  purgeTrackRecords, saveCustomTrack, type CustomTrack,
} from '../src/customTracks';
import { Track } from '../src/track/track';

/** minimal localStorage for node; `full` makes every write fail like a full quota */
class MemStorage {
  private m = new Map<string, string>();
  full = false;
  get length(): number { return this.m.size; }
  key(i: number): string | null { return [...this.m.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.m.get(k) ?? null; }
  setItem(k: string, v: string): void {
    if (this.full) throw new DOMException('quota', 'QuotaExceededError');
    this.m.set(k, v);
  }
  removeItem(k: string): void { this.m.delete(k); }
  keys(): string[] { return [...this.m.keys()]; }
}

let ls: MemStorage;
beforeEach(() => {
  ls = new MemStorage();
  (globalThis as { localStorage?: unknown }).localStorage = ls;
});

const oval = (n = 10) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: Math.round(Math.sin(a) * 260), z: Math.round(Math.cos(a) * 150) };
  });
const entry = (key: string, name = 'Prova'): CustomTrack => ({
  key, origin: 'editor', updated: '', data: { name, width: 11, walls: false, scenery: 'anello', points: oval() },
});
const LIST = 'linee-racer:tracks';

describe('custom tracks: reading what is stored', () => {
  it('a good entry comes back as it was saved', () => {
    expect(saveCustomTrack(entry('custom-a'))).toBe(true);
    const [t] = loadCustomTracks();
    expect(t.key).toBe('custom-a');
    expect(t.data.points).toEqual(oval());
    expect(t.updated).not.toBe('');
  });

  it('malformed entries are rejected one by one: the good track next to them still loads', () => {
    const good = entry('custom-good');
    const pts = oval();
    const bad: Record<string, unknown> = {
      'a null point': { ...good, key: 'b1', data: { ...good.data, points: [null, ...pts.slice(1)] } },
      'a point without z': { ...good, key: 'b2', data: { ...good.data, points: [{ x: 1 }, ...pts.slice(1)] } },
      'a NaN coordinate': { ...good, key: 'b3', data: { ...good.data, points: [{ x: 'a', z: 0 }, ...pts.slice(1)] } },
      'four identical points': { ...good, key: 'b4', data: { ...good.data, points: [0, 1, 2, 3].map(() => ({ x: 5, z: 5 })) } },
      'a lap of 4 m': { ...good, key: 'b5', data: { ...good.data, points: [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }, { x: 0, z: 1 }] } },
      'three points': { ...good, key: 'b6', data: { ...good.data, points: pts.slice(0, 3) } },
      'no data': { key: 'b7' },
      'no key': { ...good, key: undefined },
      'a key with markup': { ...good, key: '"><svg onload=alert(1)>' },
      'not an object': 42,
    };
    for (const [name, raw] of Object.entries(bad)) expect(parseCustomTrack(raw), name).toBeNull();
    ls.setItem(LIST, JSON.stringify([...Object.values(bad), good]));
    expect(loadCustomTracks().map((t) => t.key)).toEqual(['custom-good']);
  });

  it('missing or odd optional values get defaults instead of a rejection', () => {
    const pts = oval();
    const t = parseCustomTrack({ key: 'custom-x', data: { points: [{ ...pts[0], y: 'high', w: 300 }, { ...pts[1], w: -2 }, ...pts.slice(2)] } })!;
    expect(t).not.toBeNull();
    expect(t.data.width).toBe(11);
    expect(t.data.name).toBe('Pista senza nome');
    expect(t.origin).toBe('editor');
    expect(t.data.points[0]).toEqual({ ...pts[0], w: 20 });
    expect(t.data.points[1]).toEqual(pts[1]);
    // widths that made a track with no road are brought back inside the limits
    expect(parseCustomTrack({ ...entry('custom-w'), data: { ...entry('x').data, width: -5 } })!.data.width).toBe(6);
    expect(parseCustomTrack({ ...entry('custom-w'), data: { ...entry('x').data, width: 300 } })!.data.width).toBe(20);
    // every accepted entry builds a track the race can use
    expect(new Track(t.data).samples.length).toBeGreaterThan(16);
  });

  it('text that is not a list, or not JSON, gives no tracks and no exception', () => {
    ls.setItem(LIST, '{"a":1}');
    expect(loadCustomTracks()).toEqual([]);
    ls.setItem(LIST, 'not json');
    expect(loadCustomTracks()).toEqual([]);
  });

  it('entries that could not be read are set aside on the next save, never deleted', () => {
    const broken = { key: 'custom-old', data: { points: [null] } };
    ls.setItem(LIST, JSON.stringify([broken, entry('custom-a')]));
    expect(saveCustomTrack(entry('custom-b'))).toBe(true);
    expect(loadCustomTracks().map((t) => t.key)).toEqual(['custom-a', 'custom-b']);
    expect(JSON.parse(ls.getItem('linee-racer:tracks-rejected')!)).toEqual([broken]);
  });

  it('names are stored without markup characters; escapeHtml covers the rest', () => {
    expect(cleanName('<svg onload=alert(7)>')).toBe('svg onload=alert(7)');
    expect(cleanName('A&B <1> è')).toBe('AB 1 è');
    expect(cleanName("L'anello  di   casa")).toBe("L'anello di casa");
    expect(cleanName('x'.repeat(60)).length).toBe(24);
    expect(cleanName('   ')).toBe('Pista senza nome');
    expect(cleanName(undefined, 'X')).toBe('X');
    saveCustomTrack(entry('custom-n', '<b>Mia</b>'));
    expect(loadCustomTracks()[0].data.name).toBe('bMia/b');
    expect(escapeHtml(`A&B <1> "è" 'x'`)).toBe('A&amp;B &lt;1&gt; &quot;è&quot; &#39;x&#39;');
  });

  it('new keys are custom keys and do not repeat', () => {
    const keys = new Set(Array.from({ length: 50 }, () => newCustomKey()));
    expect(keys.size).toBeGreaterThan(40);
    for (const k of keys) expect(k).toMatch(/^custom-[a-z0-9]+$/);
  });
});

describe('custom tracks: a save that fails is reported', () => {
  it('saveCustomTrack returns false when the browser refuses, and nothing is stored', () => {
    ls.full = true;
    expect(saveCustomTrack(entry('custom-a'))).toBe(false);
    expect(loadCustomTracks()).toEqual([]);
    expect(isMissingCustomTrack('custom-a')).toBe(true);
  });

  it('a track already stored survives a failed save of its new version', () => {
    saveCustomTrack(entry('custom-a', 'Prima'));
    ls.full = true;
    expect(saveCustomTrack(entry('custom-a', 'Seconda'))).toBe(false);
    expect(loadCustomTracks()[0].data.name).toBe('Prima');
  });

  it('isMissingCustomTrack: only custom keys that are not stored', () => {
    saveCustomTrack(entry('custom-a'));
    expect(isMissingCustomTrack('custom-a')).toBe(false);
    expect(isMissingCustomTrack('custom-gone')).toBe(true);
    expect(isMissingCustomTrack('monza')).toBe(false);
    expect(isMissingCustomTrack(null)).toBe(false);
  });
});

describe('custom tracks: records follow the track', () => {
  const fill = () => {
    saveCustomTrack(entry('custom-a'));
    saveCustomTrack(entry('custom-ab'));
    for (const track of ['custom-a', 'custom-ab', 'monza']) {
      ls.setItem(`linee-racer:ghost:${track}@f40#nauda`, '{"v":1}');
      ls.setItem(`linee-racer:ghost:${track}@f40#nauda@pioggia`, '{"v":1}');
      ls.setItem(`linee-racer:rival:${track}@f40#nauda`, '{"v":1}');
      ls.setItem(`linee-racer:sectors:${track}@f40#nauda`, '[1,2,3]');
      ls.setItem(`linee-racer:stats:${track}@f40#nauda`, JSON.stringify({ laps: 4, distanceKm: 5.2, minutes: 3, topSpeed: 301, bestLap: 41.234, wallHits: 1 }));
      ls.setItem(`linee-racer:stats:${track}`, JSON.stringify({ laps: 1, distanceKm: 1.3, minutes: 1, topSpeed: 0, bestLap: null, wallHits: 0 }));
    }
    ls.setItem('linee-racer:completate-pista', JSON.stringify({ 'custom-a': ['f40'], 'custom-ab': ['f40'], monza: ['f40'] }));
  };
  const of = (track: string) => ls.keys().filter((k) => /^linee-racer:(ghost|rival|sectors|stats):/.test(k) && k.split(':')[2].split(/[@#]/)[0] === track);

  it('deleting a track removes its records and only its own (exact key, never a prefix)', () => {
    fill();
    expect(of('custom-a').length).toBe(6);
    expect(deleteCustomTrack('custom-a')).toBe(true);
    expect(loadCustomTracks().map((t) => t.key)).toEqual(['custom-ab']);
    expect(of('custom-a')).toEqual([]);
    expect(of('custom-ab').length).toBe(6);
    expect(of('monza').length).toBe(6);
    expect(JSON.parse(ls.getItem('linee-racer:completate-pista')!)).toEqual({ 'custom-ab': ['f40'], monza: ['f40'] });
  });

  it('purgeTrackRecords counts what it removed', () => {
    fill();
    expect(purgeTrackRecords('custom-ab')).toBe(7);
    expect(purgeTrackRecords('custom-ab')).toBe(0);
  });

  it('a changed layout clears the times but keeps laps, km and unlocks', () => {
    fill();
    expect(clearTrackTimes('custom-a')).toBe(5); // 2 ghosts, rival, sectors, one stats entry with a best lap
    expect(ls.getItem('linee-racer:ghost:custom-a@f40#nauda')).toBeNull();
    expect(ls.getItem('linee-racer:sectors:custom-a@f40#nauda')).toBeNull();
    expect(JSON.parse(ls.getItem('linee-racer:stats:custom-a@f40#nauda')!)).toEqual({ laps: 4, distanceKm: 5.2, minutes: 3, topSpeed: 0, bestLap: null, wallHits: 1 });
    expect(JSON.parse(ls.getItem('linee-racer:completate-pista')!)['custom-a']).toEqual(['f40']);
    expect(of('custom-ab').length).toBe(6);
    expect(JSON.parse(ls.getItem('linee-racer:stats:monza@f40#nauda')!).bestLap).toBe(41.234);
    // nothing left to clear: the editor then shows no notice
    expect(clearTrackTimes('custom-a')).toBe(0);
  });
});
