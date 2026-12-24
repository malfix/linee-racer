import { describe, expect, it } from 'vitest';
import { TRACKS } from '../src/tracks';
import { packPoints, unpackPoints } from '../src/track/packedPoints';
import { unpackLines, worldLines } from '../src/menu/globe';
import type { TrackData } from '../src/track/track';
import FINGERPRINTS from './fixtures/trackFingerprints.json';

const sha256 = async (bytes: Uint8Array<ArrayBuffer>): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Every bit of every number of a track (-0 is not 0, an absent height or
 * width is not 0), and what else makes the track.
 */
async function fingerprint(d: TrackData): Promise<string> {
  const v = new Float64Array(d.points.length * 4 + 1);
  v[0] = d.width;
  d.points.forEach((p, i) => v.set([p.x, p.z, p.y ?? NaN, p.w ?? NaN], 1 + i * 4));
  const rest = new TextEncoder().encode(JSON.stringify([d.name, !!d.walls, d.tunnels ?? null]));
  const all = new Uint8Array(v.byteLength + rest.length);
  all.set(new Uint8Array(v.buffer));
  all.set(rest, v.byteLength);
  return sha256(all);
}

describe('track data', () => {
  /**
   * The circuits are physics input: the same control points, to the last
   * bit, give the same laps. The fingerprints in tests/fixtures were taken
   * when the points were still written out one by one, before they were
   * packed (src/track/packedPoints.ts): a circuit moved by a change of
   * storage shows up here. A circuit regenerated on purpose
   * (tools/build_circuit.py) gets its new fingerprint from the failure
   * message, and new reference laps from `npm run cars:data`.
   */
  it('every circuit has the points it had, bit for bit', async () => {
    const now: Record<string, string> = {};
    for (const t of TRACKS) now[t.key] = `${t.data.points.length} ${await fingerprint(t.data)}`;
    expect(now).toEqual(FINGERPRINTS);
    expect(Object.keys(now).length).toBe(23);
  });

  it('packing keeps the values exactly: centimetres as written, any sign, with or without widths', () => {
    const points = [
      { x: 282.18, z: 1054.23, y: 50.06 }, { x: -0.01, z: 0.07, y: 0.1 }, { x: 1e4, z: -3219.99, y: -12.35 },
      { x: 0.29, z: 0.57, y: 1.15 }, { x: 0, z: 0, y: 0 }, { x: 4.35, z: 8.7, y: 33.33 },
    ];
    for (const set of [points, points.map((p, i) => ({ ...p, w: 9 + i * 1.1 }))]) {
      const [x, z, y, w] = packPoints(set);
      const back = unpackPoints(x, z, y, w);
      expect(back.length).toBe(set.length);
      expect(back).toEqual(set);
      back.forEach((p, i) => {
        for (const k of ['x', 'z', 'y'] as const) expect(Object.is(p[k], set[i][k]), `${i}.${k}: ${p[k]} / ${set[i][k]}`).toBe(true);
      });
    }
    // what cannot be stored is refused, not rounded
    expect(() => packPoints([{ x: 1.234, z: 0, y: 0 }])).toThrow();
    expect(() => packPoints([{ x: -0, z: 0, y: 0 }])).toThrow();
  });
});

describe('globe data', () => {
  /**
   * The coastlines and borders of the globe are stored packed too (tenths of
   * a degree, each point as the change from the one before). The fingerprints
   * are those of the numbers the file held written out in degrees: equal
   * values, one by one (a -0.0 of the old file is a 0 now).
   */
  it('the packed map is the map it was, value for value', async () => {
    const print = async (lines: number[][]): Promise<string> => {
      const parts = lines.map((l) => new Uint8Array(new Float64Array([l.length, ...l.map((v) => v + 0)]).buffer));
      const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const p of parts) { all.set(p, at); at += p.length; }
      return sha256(all);
    };
    const w = worldLines();
    expect(w.land.length).toBe(128);
    expect(w.borders.length).toBe(333);
    expect(await print(w.land)).toBe('bfbf4c5a6aa6d6d35a932e1fa37adc882a36fb2f600412890807b89212b2292d');
    expect(await print(w.borders)).toBe('fc65d56deb9dfe689ee948e1de0345e36dd43cc94fe2a1222855350399b159c6');
  });

  it('polylines unpack one after the other', () => {
    expect(unpackLines([2, 100, -200, 5, -5, 1, -1795, 3])).toEqual([[10, -20, 10.5, -20.5], [-179.5, 0.3]]);
  });
});
