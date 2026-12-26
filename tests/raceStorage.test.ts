import { describe, expect, it } from 'vitest';
import { GHOST_INDEX, GHOST_PREFIX, saveItem, type Store } from '../src/storage/store';
import { Ghost, GhostRecorder, loadGhost, saveGhost } from '../src/ghost';
import { bestLapOf, formatLap, isNewBest } from '../src/race/records';
import { parseStats, recordRace } from '../src/stats';
import { parseSectors } from '../src/sectors';
import { PHYSICS_ERA, physicsSuffix } from '../src/physicsEra';

/** what the key of a table of today ends with */
const TODAY = physicsSuffix(PHYSICS_ERA);

/** a storage with a quota in characters (keys + values), like the browser's */
function quotaStore(quota: number): Store & { used(): number; keys(): string[] } {
  const map = new Map<string, string>();
  const used = () => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    get length() { return map.size; },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => {
      const next = used() - (map.has(k) ? k.length + map.get(k)!.length : 0) + k.length + v.length;
      if (next > quota) throw new Error('QuotaExceededError');
      map.set(k, v);
    },
    used,
    keys: () => [...map.keys()],
  };
}

/** a lap as the game records it: 20 Hz, a car going round a 600 m circle */
function lap(seconds: number, speed = 40): Ghost {
  const rec = new GhostRecorder();
  const R = 600 / (2 * Math.PI);
  for (let t = 0; t < seconds; t += 1 / 60) {
    const a = (speed * t) / R;
    rec.record(t, speed * t, { x: R * Math.sin(a) + 120.37, y: 2 + Math.sin(t), z: R * Math.cos(a) - 880.12, h: a + Math.PI / 2, p: 0.01 * Math.sin(t), r: 0.02 * Math.cos(t) });
  }
  return new Ghost(rec.frames, seconds);
}

describe('storage that can fill up', () => {
  it('a write that does not fit evicts the least recently written ghosts, never the progress', () => {
    const store = quotaStore(3000);
    const blob = 'x'.repeat(900);
    expect(saveItem(`${GHOST_PREFIX}a`, blob, store, 1)).toBe(true);
    expect(saveItem(`${GHOST_PREFIX}b`, blob, store, 2)).toBe(true);
    expect(saveItem(`${GHOST_PREFIX}c`, blob, store, 3)).toBe(true);
    expect(saveItem(`${GHOST_PREFIX}a`, blob, store, 4)).toBe(true); // a is written again: b is now the oldest
    // the unlock list no longer fits: it must still be saved
    expect(saveItem('linee-racer:garage', 'y'.repeat(600), store)).toBe(true);
    expect(store.getItem('linee-racer:garage')).toHaveLength(600);
    expect(store.getItem(`${GHOST_PREFIX}b`)).toBeNull();
    expect(store.getItem(`${GHOST_PREFIX}a`)).not.toBeNull();
    expect(store.getItem(`${GHOST_PREFIX}c`)).not.toBeNull();
    expect(Object.keys(JSON.parse(store.getItem(GHOST_INDEX)!))).not.toContain(`${GHOST_PREFIX}b`);
  });

  it('a new ghost makes room by dropping older ghosts, and says so when it cannot fit at all', () => {
    const store = quotaStore(2500);
    saveItem('linee-racer:stats:x', '{"laps":3}', store);
    saveItem(`${GHOST_PREFIX}old${TODAY}`, 'x'.repeat(1500), store, 1);
    expect(saveItem(`${GHOST_PREFIX}new`, 'x'.repeat(1500), store, 2)).toBe(true);
    expect(store.getItem(`${GHOST_PREFIX}old${TODAY}`)).toBeNull();
    // bigger than the whole storage: reported, and nothing else was lost for it
    expect(saveItem(`${GHOST_PREFIX}huge`, 'x'.repeat(5000), store, 3)).toBe(false);
    expect(store.getItem('linee-racer:stats:x')).toBe('{"laps":3}');
  });

  it('without storage a save reports failure instead of throwing', () => {
    expect(saveItem('linee-racer:k', 'v', null)).toBe(false);
    const g = lap(5);
    expect(saveGhost('k', g, null)).toBe(false);
    expect(loadGhost('k', null)).toBeNull();
  });

  it('saveGhost reports a ghost that did not fit; a smaller storage keeps the newest', () => {
    const g = lap(90);
    const size = g.serialize().length;
    const store = quotaStore(Math.round(size * 2.5));
    expect(saveGhost(`one${TODAY}`, g, store)).toBe(true);
    expect(saveGhost(`two${TODAY}`, g, store)).toBe(true);
    expect(saveGhost(`three${TODAY}`, g, store)).toBe(true); // evicts the oldest
    expect(loadGhost(`three${TODAY}`, store)?.lapTime).toBe(90);
    expect(store.keys().filter((k) => k.startsWith(GHOST_PREFIX))).toHaveLength(2);
    expect(saveGhost('four', g, quotaStore(100))).toBe(false);
  });

  it('the ghosts of an older physics never make room for another ghost, and for progress only when no other is left', () => {
    const g = lap(90), size = g.serialize().length;
    const store = quotaStore(Math.round(size * 2.5));
    saveItem(`${GHOST_PREFIX}m@c#d`, g.serialize(), store, 1); // the oldest of the two
    saveItem(`${GHOST_PREFIX}m@c#d${TODAY}`, g.serialize(), store, 2);
    // a new ghost takes the place of the ghost of today, then has none
    expect(saveGhost(`n@c#d${TODAY}`, g, store)).toBe(true);
    expect(store.keys().filter((k) => k.startsWith(GHOST_PREFIX))).toEqual([`${GHOST_PREFIX}m@c#d`, `${GHOST_PREFIX}n@c#d${TODAY}`]);
    // progress that needs the room of one ghost, then of both
    expect(saveItem('linee-racer:garage', 'y'.repeat(size), store)).toBe(true);
    expect(store.keys().filter((k) => k.startsWith(GHOST_PREFIX))).toEqual([`${GHOST_PREFIX}m@c#d`]);
    const small = quotaStore(size + 200);
    saveItem(`${GHOST_PREFIX}m@c#d@pioggia`, g.serialize(), small, 1);
    expect(saveGhost(`n@c#d${TODAY}`, g, small)).toBe(false);
    expect(loadGhost('m@c#d@pioggia', small)).not.toBeNull();
    expect(saveItem('linee-racer:garage', 'y'.repeat(400), small)).toBe(true);
    // the ghost is gone, its time is not
    expect(loadGhost('m@c#d@pioggia', small)).toBeNull();
    expect(parseStats(small.getItem('linee-racer:stats:m@c#d@pioggia')).bestLap).toBe(90);
  });
});

describe('ghost encoding', () => {
  it('the compact format is at least 3.5 times smaller than the first one and reads back within a centimetre', () => {
    const g = lap(150);
    const v1 = g.serializeV1(), v2 = g.serialize();
    console.log(`ghost of a 150 s lap: v1 ${v1.length} chars, v2 ${v2.length} chars (${(v1.length / v2.length).toFixed(1)}x)`);
    expect(v1.length / v2.length).toBeGreaterThan(3.5);
    const back = Ghost.parse(v2)!;
    expect(back.lapTime).toBe(150);
    expect(back.frames).toHaveLength(g.frames.length);
    g.frames.forEach((f, i) => {
      const b = back.frames[i];
      expect(Math.abs(b.t - f.t)).toBeLessThanOrEqual(0.00051);
      for (const k of ['s', 'x', 'y', 'z'] as const) expect(Math.abs(b[k] - f[k])).toBeLessThanOrEqual(0.0051);
      for (const k of ['h', 'p', 'r'] as const) expect(Math.abs(b[k] - f[k])).toBeLessThanOrEqual(0.000051);
    });
  });

  it('ghosts saved in the first format still load', () => {
    const g = lap(30);
    const back = Ghost.parse(g.serializeV1())!;
    expect(back.lapTime).toBe(30);
    expect(back.poseAt(10)!.x).toBeCloseTo(g.poseAt(10)!.x, 1);
  });

  it('a damaged compact ghost is refused, not half read', () => {
    const o = JSON.parse(lap(20).serialize());
    expect(Ghost.parse(JSON.stringify({ ...o, d: o.d.slice(0, o.d.length / 2) }))).toBeNull();
    expect(Ghost.parse(JSON.stringify({ ...o, n: o.n + 5 }))).toBeNull();
    expect(Ghost.parse(JSON.stringify({ ...o, d: '%%%not base64%%%' }))).toBeNull();
    expect(Ghost.parse(JSON.stringify({ ...o, n: 1e9 }))).toBeNull();
    expect(Ghost.parse(JSON.stringify({ ...o, lap: 'abc' }))).toBeNull();
  });

  it('the recorder stops at 20 minutes and says the lap is not whole', () => {
    const rec = new GhostRecorder();
    for (let t = 0; t < 21 * 60; t += 0.05) rec.record(t, t, { x: 0, y: 0, z: t, h: 0, p: 0, r: 0 });
    expect(rec.frames.length).toBe(20 * 60 * 20);
    expect(rec.truncated).toBe(true);
    rec.reset();
    expect(rec.truncated).toBe(false);
  });
});

describe('records', () => {
  it('the record is the faster of the ghost lap and the statistics, whichever is there', () => {
    expect(bestLapOf(113.129, 80)).toBe(80); // the ghost of a slower lap does not hide the record
    expect(bestLapOf(null, 80)).toBe(80); // no ghost (it did not fit): the record stays
    expect(bestLapOf(79.5, null)).toBe(79.5);
    expect(bestLapOf(undefined, null)).toBeNull();
    expect(bestLapOf(Number.NaN, 'abc' as unknown as number, -3, 0, 91)).toBe(91);
  });

  it('a lap slower than the record is not a new best, even with no ghost to beat', () => {
    const best = bestLapOf(undefined, 80);
    expect(isNewBest(113.129, best)).toBe(false);
    expect(isNewBest(79.9, best)).toBe(true);
    expect(isNewBest(100, null)).toBe(true);
  });

  it('lap times read as m:ss.mmm', () => {
    expect(formatLap(83.456)).toBe('1:23.456');
    expect(formatLap(4.567)).toBe('0:04.567');
    expect(formatLap(59.9996)).toBe('1:00.000');
  });

  it('statistics: junk in a save becomes a clean entry, older saves gain the race fields', () => {
    expect(parseStats('{"laps":4,"bestLap":"abc","topSpeed":null,"distanceKm":12.5}')).toEqual({
      laps: 4, distanceKm: 12.5, minutes: 0, topSpeed: 0, bestLap: null, wallHits: 0, races: 0, wins: 0, bestFinish: null,
    });
    expect(parseStats('not json').laps).toBe(0);
    expect(parseStats('[1,2]').bestLap).toBeNull();
    const st = parseStats(null);
    recordRace(st, 3);
    recordRace(st, 1);
    recordRace(st, 2);
    expect(st).toMatchObject({ races: 3, wins: 1, bestFinish: 1 });
  });

  it('sector bests: only lists of times are accepted', () => {
    expect(parseSectors('{"best":"abc","bestLapSectors":null}')).toBeNull(); // 'abc'.length is 3 too
    expect(parseSectors('{"best":[1,"2",3],"bestLapSectors":null}')).toBeNull();
    expect(parseSectors('{"best":[26,null,27],"bestLapSectors":[26,"x",27]}')).toEqual({ best: [26, null, 27], bestLapSectors: null });
    expect(parseSectors('{"best":[26,27,27],"bestLapSectors":[26,27,27]}')).toEqual({ best: [26, 27, 27], bestLapSectors: [26, 27, 27] });
    expect(parseSectors(null)).toBeNull();
  });
});
