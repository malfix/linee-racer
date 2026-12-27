import { describe, expect, it } from 'vitest';
import { Ghost, GhostRecorder } from '../src/ghost';
import { buildGhostFile, parseGhostFile } from '../src/ghostFile';
import { legacyRecordKey, olderTables, recordKey } from '../src/cars';
import { olderSessionTables, sessionRecordKey } from '../src/menu/sessionKey';
import { DRIVERS } from '../src/drivers';
import { parseStatsKey } from '../src/garage';
import { parseStats, withOlderDriving, withOtherTab } from '../src/stats';

const rec = new GhostRecorder();
for (let t = 0; t <= 60; t += 0.01) rec.record(t, t * 30, { x: t, y: 0, z: t * 30, h: 0, p: 0, r: 0 });
const ghost = new Ghost(rec.frames, 60);

describe('ghost files', () => {
  const file = buildGhostFile(ghost, 'monaco', 'linea-500', 'nauda');

  it('round trip on the same track, car and driver', () => {
    const r = parseGhostFile(file, 'monaco', 'linea-500', 'nauda');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ghost.lapTime).toBe(60);
      expect(r.ghost.poseAt(30)!.z).toBeCloseTo(900, 0);
    }
    console.log(`ghost file size for a 60 s lap: ${(file.length / 1024).toFixed(0)} KB`);
  });

  it('refuses another track, another car, another driver, junk', () => {
    expect(parseGhostFile(file, 'anello', 'linea-500', 'nauda')).toMatchObject({ ok: false });
    expect(parseGhostFile(file, 'monaco', 'linea-gt', 'nauda')).toMatchObject({ ok: false });
    expect(parseGhostFile(file, 'monaco', 'linea-500', 'aenna')).toMatchObject({ ok: false, error: 'ghost di un altro pilota (nauda)' });
    expect(parseGhostFile('{"hello":1}', 'monaco', 'linea-500', 'nauda')).toMatchObject({ ok: false });
    expect(parseGhostFile('not json', 'monaco', 'linea-500', 'nauda')).toMatchObject({ ok: false });
  });

  it('refuses v1 files (made before drivers existed)', () => {
    const v1 = JSON.stringify({ ...JSON.parse(file), v: 1, driver: undefined });
    expect(parseGhostFile(v1, 'monaco', 'linea-500', 'nauda')).toMatchObject({ ok: false, error: 'ghost di una versione precedente, senza pilota' });
  });
});

describe('hostile ghost files', () => {
  const head = { format: 'linee-racer-ghost', v: 2, track: 'monza', car: 'bmw-m3-e30', driver: 'nauda', lapTime: 100, date: 'x' };
  const frames = (n: number, f: (i: number) => unknown) => Array.from({ length: n }, (_, i) => f(i));
  const good = (i: number) => [i, i * 10, 0, 0, i * 10, 0, 0, 0];

  it('a well-formed v1 ghost inside a file is still accepted', () => {
    const r = parseGhostFile(JSON.stringify({ ...head, ghost: { v: 1, lap: 100, f: frames(12, good) } }), 'monza', 'bmw-m3-e30', 'nauda');
    expect(r.ok).toBe(true);
  });

  it.each<[string, unknown]>([
    ['frames are plain numbers', { ...head, ghost: { v: 1, lap: 100, f: frames(12, (i) => i) } }],
    ['frames are empty arrays', { ...head, ghost: { v: 1, lap: 100, f: frames(12, () => []) } }],
    ['frames hold strings', { ...head, ghost: { v: 1, lap: 100, f: frames(12, (i) => [String(i), 'a', 'b', 'c', 'd', 'e', 'f', 'g']) } }],
    ['frames hold null (NaN in JSON)', { ...head, ghost: { v: 1, lap: 100, f: frames(12, () => [null, null, null, null, null, null, null, null]) } }],
    ['times go backwards', { ...head, ghost: { v: 1, lap: 100, f: frames(12, (i) => [12 - i, i * 10, 0, 0, 0, 0, 0, 0]) } }],
    ['lap time is a string', { ...head, ghost: { v: 1, lap: '<img src=x onerror=alert(1)>', f: frames(12, good) } }],
    ['lap time negative', { ...head, ghost: { v: 1, lap: -5, f: frames(12, good) } }],
    ['lap shorter than its own recording', { ...head, ghost: { v: 1, lap: 0.001, f: frames(12, good) } }],
    ['poses a million kilometres away', { ...head, ghost: { v: 1, lap: 100, f: frames(12, (i) => [i, i * 10, 1e9, 1e9, 1e9, 0, 0, 0]) } }],
    ['a lap of two hours', { ...head, ghost: { v: 1, lap: 7200, f: frames(12, good) } }],
    ['frames are objects', { ...head, ghost: { v: 1, lap: 100, f: frames(12, () => ({ t: 1 })) } }],
    ['frames null', { ...head, ghost: { v: 1, lap: 100, f: frames(12, () => null) } }],
    ['ghost is a string', { ...head, ghost: 'hello' }],
    ['ghost missing', { ...head }],
    ['top level null', null],
    ['top level array', []],
    ['track is an object', { ...head, track: { toString: 'x' }, ghost: { v: 1, lap: 100, f: frames(12, good) } }],
    ['car is a number', { ...head, car: 7, ghost: { v: 1, lap: 100, f: frames(12, good) } }],
  ])('refused without throwing: %s', (_name, data) => {
    const r = parseGhostFile(JSON.stringify(data), 'monza', 'bmw-m3-e30', 'nauda');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(typeof r.error).toBe('string');
  });

  it('a saved ghost with a damaged lap time reads as no ghost (it must not block new best laps)', () => {
    expect(Ghost.parse(JSON.stringify({ v: 1, lap: 'abc', f: frames(12, good) }))).toBeNull();
    expect(Ghost.parse('null')).toBeNull();
    expect(Ghost.parse('{"v":1,"lap":100,"f":[]}')).toBeNull();
  });
});

describe('record keys', () => {
  it('records are per track, car and driver; legacy keys unchanged', () => {
    expect(legacyRecordKey('monaco', 'linea-gt')).toBe('monaco');
    expect(legacyRecordKey('monaco', 'linea-500')).toBe('monaco@linea-500');
    expect(recordKey('monaco', 'linea-gt', 'nauda')).toBe('monaco#nauda^4');
    expect(recordKey('monaco', 'linea-gt', 'nauda', 1, 1)).toBe('monaco#nauda'); // where it was before the physics changed
    expect(recordKey('monaco', 'linea-500', 'nauda')).not.toBe(recordKey('monaco', 'linea-500', 'aenna'));
  });

  it('the records of a driver whose bonus was made weaker start again; the old ones stay where they were', () => {
    // Lamilton's rear grip used to be applied again at every tyre change
    expect(recordKey('monza', 'ferrari-f40', 'lamilton')).toBe('monza@ferrari-f40#lamilton~2^4');
    expect(sessionRecordKey('monza', 'ferrari-f40', 'lamilton', true)).toBe('monza@ferrari-f40#lamilton~2^4@pioggia');
    // and so do everybody's when the physics changes: each older table says what is old in it
    expect(olderSessionTables('monza', 'ferrari-f40', 'lamilton', true)).toEqual([
      { key: 'monza@ferrari-f40#lamilton^4@pioggia', oldPhysics: false, oldBonus: true },
      { key: 'monza@ferrari-f40#lamilton~2^3@pioggia', oldPhysics: true, oldBonus: false },
      { key: 'monza@ferrari-f40#lamilton^3@pioggia', oldPhysics: true, oldBonus: true },
      { key: 'monza@ferrari-f40#lamilton~2^2@pioggia', oldPhysics: true, oldBonus: false },
      { key: 'monza@ferrari-f40#lamilton^2@pioggia', oldPhysics: true, oldBonus: true },
      { key: 'monza@ferrari-f40#lamilton~2@pioggia', oldPhysics: true, oldBonus: false },
      { key: 'monza@ferrari-f40#lamilton@pioggia', oldPhysics: true, oldBonus: true },
    ]);
    // every other driver has only the older physics behind, the last one first
    for (const d of DRIVERS) {
      if (d.id === 'lamilton') continue;
      expect(recordKey('monza', 'ferrari-f40', d.id)).toBe(`monza@ferrari-f40#${d.id}^4`);
      expect(olderTables('monza', 'ferrari-f40', d.id)).toEqual([
        { key: `monza@ferrari-f40#${d.id}^3`, oldPhysics: true, oldBonus: false },
        { key: `monza@ferrari-f40#${d.id}^2`, oldPhysics: true, oldBonus: false },
        { key: `monza@ferrari-f40#${d.id}`, oldPhysics: true, oldBonus: false },
      ]);
    }
    // the garage still finds track and car in the new key (kilometres and unlocks)
    expect(parseStatsKey('linee-racer:stats:monza@ferrari-f40#lamilton~2@pioggia')).toEqual({ track: 'monza', car: 'ferrari-f40' });
    expect(parseStatsKey('linee-racer:stats:monza@ferrari-f40#lamilton~2^2@pioggia')).toEqual({ track: 'monza', car: 'ferrari-f40' });
  });

  it('driving done with the old bonus still counts, its best lap does not', () => {
    const old = { laps: 12, distanceKm: 70, minutes: 30, topSpeed: 310, bestLap: 95.2, wallHits: 3, races: 2, wins: 1, bestFinish: 1 };
    const fresh = parseStats(null);
    expect(withOlderDriving(fresh, old)).toEqual({ ...old, bestLap: null });
    const now = { laps: 2, distanceKm: 11.6, minutes: 4, topSpeed: 305, bestLap: 99.9, wallHits: 0, races: 1, wins: 0, bestFinish: 3 };
    expect(withOlderDriving(now, old)).toEqual({ laps: 14, distanceKm: 81.6, minutes: 34, topSpeed: 310, bestLap: 99.9, wallHits: 3, races: 3, wins: 1, bestFinish: 1 });
    expect(withOlderDriving(now, fresh).bestFinish).toBe(3);
  });

  it('two tabs on the same track, car and driver: neither erases what the other drove', () => {
    const start = { laps: 10, distanceKm: 50, minutes: 20, topSpeed: 300, bestLap: 95, wallHits: 2, races: 1, wins: 0, bestFinish: 2 };
    // this tab drove 2 laps; meanwhile the other one drove 3, won a race and set a faster lap
    const mine = { ...start, laps: 12, distanceKm: 61.6, minutes: 24, wallHits: 3, topSpeed: 305 };
    const stored = { ...start, laps: 13, distanceKm: 67.4, minutes: 26, races: 2, wins: 1, bestFinish: 1, bestLap: 93.1 };
    const merged = withOtherTab(mine, start, stored);
    expect(merged.laps).toBe(15);
    expect(merged.distanceKm).toBeCloseTo(79, 6);
    expect(merged.minutes).toBe(30);
    expect(merged).toMatchObject({ wallHits: 3, races: 2, wins: 1, bestFinish: 1, bestLap: 93.1, topSpeed: 305 });
    // alone (the storage holds what this session last wrote) nothing is added
    expect(withOtherTab(mine, start, start)).toEqual(mine);
    // the statistics deleted or damaged meanwhile: this session's own total stands
    expect(withOtherTab(mine, start, parseStats('{{'))).toEqual(mine);
    expect(withOtherTab(mine, start, parseStats(null))).toEqual(mine);
  });
});
