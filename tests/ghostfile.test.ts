import { describe, expect, it } from 'vitest';
import { Ghost, GhostRecorder } from '../src/ghost';
import { buildGhostFile, parseGhostFile } from '../src/ghostFile';
import { legacyRecordKey, recordKey } from '../src/cars';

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

describe('record keys', () => {
  it('records are per track, car and driver; legacy keys unchanged', () => {
    expect(legacyRecordKey('monaco', 'linea-gt')).toBe('monaco');
    expect(legacyRecordKey('monaco', 'linea-500')).toBe('monaco@linea-500');
    expect(recordKey('monaco', 'linea-gt', 'nauda')).toBe('monaco#nauda');
    expect(recordKey('monaco', 'linea-500', 'nauda')).not.toBe(recordKey('monaco', 'linea-500', 'aenna'));
  });
});
