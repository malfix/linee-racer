import { describe, expect, it } from 'vitest';
import { Ghost, GhostRecorder } from '../src/ghost';
import { buildGhostFile, parseGhostFile } from '../src/ghostFile';

const rec = new GhostRecorder();
for (let t = 0; t <= 60; t += 0.01) rec.record(t, t * 30, { x: t, y: 0, z: t * 30, h: 0, p: 0, r: 0 });
const ghost = new Ghost(rec.frames, 60);

describe('ghost files', () => {
  const file = buildGhostFile(ghost, 'monaco', 'linea-500');

  it('round trip on the same track and car', () => {
    const r = parseGhostFile(file, 'monaco', 'linea-500');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ghost.lapTime).toBe(60);
      expect(r.ghost.poseAt(30)!.z).toBeCloseTo(900, 0);
    }
    console.log(`ghost file size for a 60 s lap: ${(file.length / 1024).toFixed(0)} KB`);
  });

  it('refuses another track, another car, junk', () => {
    expect(parseGhostFile(file, 'anello', 'linea-500')).toMatchObject({ ok: false });
    expect(parseGhostFile(file, 'monaco', 'linea-gt')).toMatchObject({ ok: false });
    expect(parseGhostFile('{"hello":1}', 'monaco', 'linea-500')).toMatchObject({ ok: false });
    expect(parseGhostFile('not json', 'monaco', 'linea-500')).toMatchObject({ ok: false });
  });
});
