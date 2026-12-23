import { describe, expect, it } from 'vitest';
import { Track, type TrackData } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import {
  History, dataSignature, insertIndex, layoutSignature, overlapSamples, selfIntersects, validateTrack, zoomFactor, type EdPoint,
} from '../src/editor/model';

const build = (points: EdPoint[], width = 11): Track => new Track({ name: 't', width, points });
const ellipse = (n: number, rx = 375, rz = 275): EdPoint[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.round(Math.cos(a) * rx), z: Math.round(Math.sin(a) * rz) };
  });

/** click the points one after the other, as the editor does (0.8 px per metre, 10 px of tolerance) */
function clickInOrder(clicks: EdPoint[]): EdPoint[] {
  const pts: EdPoint[] = [];
  for (const c of clicks) {
    const track = pts.length >= 4 ? build(pts) : null;
    pts.splice(insertIndex(pts, track, c, 10 / 0.8), 0, { ...c });
  }
  return pts;
}

/** the rule the editor had: into the nearest chord of the closed polygon, first one wins ties */
function clickInOrderOldRule(clicks: EdPoint[]): EdPoint[] {
  const segDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const dx = bx - ax, dz = bz - az;
    const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(px - (ax + u * dx), pz - (az + u * dz));
  };
  const pts: EdPoint[] = [];
  for (const p of clicks) {
    if (pts.length < 3) { pts.push({ ...p }); continue; }
    let best = pts.length, bd = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const d = segDist(p.x, p.z, a.x, a.z, b.x, b.z);
      if (d < bd) { bd = d; best = i + 1; }
    }
    pts.splice(best, 0, { ...p });
  }
  return pts;
}

describe('editor: where a clicked point goes', () => {
  const shapes: Record<string, EdPoint[]> = {
    'ellipse 6': ellipse(6), 'ellipse 8': ellipse(8), 'ellipse 10': ellipse(10), 'ellipse 16': ellipse(16), 'ellipse 30': ellipse(30),
    'return lane': [
      { x: 0, z: 0 }, { x: 150, z: 0 }, { x: 300, z: 0 }, { x: 450, z: 0 }, { x: 520, z: 60 }, { x: 450, z: 120 }, { x: 300, z: 120 }, { x: 150, z: 120 },
      { x: 80, z: 190 }, { x: 150, z: 260 }, { x: 300, z: 260 }, { x: 450, z: 260 }, { x: 560, z: 330 }, { x: 300, z: 420 }, { x: -60, z: 330 }, { x: -100, z: 120 },
    ],
    'L shape': [
      { x: 0, z: 0 }, { x: 200, z: 0 }, { x: 400, z: 0 }, { x: 600, z: 0 }, { x: 600, z: 150 }, { x: 400, z: 150 }, { x: 250, z: 150 }, { x: 250, z: 300 },
      { x: 250, z: 450 }, { x: 0, z: 450 }, { x: 0, z: 300 }, { x: 0, z: 150 },
    ],
  };

  it('the old nearest-chord rule scrambled a plain 10-point oval (the bug)', () => {
    expect(clickInOrderOldRule(shapes['ellipse 10'])).not.toEqual(shapes['ellipse 10']);
  });

  it('corners clicked in order stay in order', () => {
    for (const [name, clicks] of Object.entries(shapes)) {
      expect(clickInOrder(clicks), name).toEqual(clicks);
      expect(selfIntersects(build(clickInOrder(clicks))), name).toBe(false);
    }
  });

  it('a click on the drawn line goes between its two neighbours', () => {
    const oval = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return { x: Math.round(Math.sin(a) * 260), z: Math.round(Math.cos(a) * 150 + (i === 3 ? 60 : 0)) };
    });
    const track = build(oval);
    let tried = 0;
    for (let si = 5; si < track.samples.length; si += 7) {
      const s = track.samples[si];
      const p = { x: Math.round(s.x), z: Math.round(s.z) };
      if (oval.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 3)) continue;
      const pts = oval.map((c) => ({ ...c }));
      pts.splice(insertIndex(pts, track, p, 12.5), 0, p);
      const after = build(pts);
      tried++;
      expect(selfIntersects(after)).toBe(false);
      expect(Math.abs(after.length - track.length)).toBeLessThan(25);
    }
    expect(tried).toBeGreaterThan(50);
  });

  it('a click on the road but off the centreline still inserts (zoomed in, the road is wider than the tolerance)', () => {
    const oval = ellipse(10);
    const track = build(oval, 16);
    const s = track.samples[40];
    // 6 m off the centreline of a 16 m road, tolerance of 1.25 m (10 px at 8 px per metre)
    const p = { x: s.x + s.nx * 6, z: s.z + s.nz * 6 };
    const at = insertIndex(oval, track, p, 1.25);
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(oval.length);
  });

  it('fewer than 4 points, or no track: append', () => {
    expect(insertIndex([{ x: 0, z: 0 }, { x: 10, z: 0 }], null, { x: 5, z: 0 }, 10)).toBe(2);
    expect(insertIndex(ellipse(8), null, { x: 0, z: 0 }, 10)).toBe(8);
  });
});

describe('editor: undo history', () => {
  it('change, undo, redo give back the same data', () => {
    const h = new History<string>();
    let cur = 'a';
    const change = (next: string, tag: string | null = null) => { const before = cur; cur = next; h.record(before, tag); };
    change('b');
    change('c');
    expect(h.canUndo).toBe(true);
    cur = h.undo(cur)!;
    expect(cur).toBe('b');
    cur = h.undo(cur)!;
    expect(cur).toBe('a');
    expect(h.undo(cur)).toBeNull();
    cur = h.redo(cur)!;
    cur = h.redo(cur)!;
    expect(cur).toBe('c');
    expect(h.redo(cur)).toBeNull();
  });

  it('a drag or a run of key presses is one step; a new change drops the redo steps', () => {
    const h = new History<number>();
    let cur = 0;
    const change = (next: number, tag: string | null) => { const before = cur; cur = next; h.record(before, tag); };
    for (let i = 1; i <= 20; i++) change(i, 'drag:1');
    change(21, 'y:3');
    change(22, 'y:3');
    expect(h.undo(cur)).toBe(20);
    cur = 20;
    expect(h.undo(cur)).toBe(0);
    cur = 0;
    expect(h.canRedo).toBe(true);
    change(5, null);
    expect(h.canRedo).toBe(false);
    // after an undo the same tag starts a new step
    change(6, 'y:3');
    h.seal();
    change(7, 'y:3');
    expect(h.undo(cur)).toBe(6);
  });

  it('keeps a limited number of steps', () => {
    const h = new History<number>(100);
    for (let i = 0; i < 250; i++) h.record(i);
    let n = 0, cur = 250;
    for (let v = h.undo(cur); v !== null; v = h.undo(cur)) { cur = v; n++; }
    expect(n).toBe(100);
    expect(cur).toBe(150);
  });
});

describe('editor: validation', () => {
  const data = (points: EdPoint[], width = 11): TrackData => ({ name: 't', width, points });
  const check = (points: EdPoint[], width = 11) => {
    const d = data(points, width);
    let tr: Track | null = null;
    try { tr = new Track(d); } catch { /* invalid */ }
    return validateTrack(d, tr && tr.samples.length ? tr : null);
  };

  it('a plain oval is fine', () => {
    const v = check(ellipse(10));
    expect(v.errors).toEqual([]);
    expect(v.warnings).toEqual([]);
  });

  it('a base width outside 6–20 m blocks the save', () => {
    for (const w of [-5, 0.5, 300, NaN]) expect(check(ellipse(10), w).errors.join(' '), String(w)).toContain('larghezza base');
    for (const w of [6, 11, 20]) expect(check(ellipse(10), w).errors, String(w)).toEqual([]);
  });

  it('too few distinct points, or no length, block the save', () => {
    expect(check([{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 80 }]).errors[0]).toContain('servono almeno 4 punti (3)');
    expect(check([{ x: 5, z: 5 }, { x: 5, z: 5 }, { x: 5, z: 5 }, { x: 5, z: 5 }]).errors[0]).toContain('servono almeno 4 punti (1)');
    expect(check([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: 1 }, { x: 0, z: 1 }]).errors[0]).toContain('pista troppo corta');
  });

  it('a straight through points in line is not a crossing', () => {
    const d = [[0, 0], [20, -39], [40, -78], [60, -117], [80, -156], [100, -195], [173, -121], [167, -37], [103, 16]].map(([x, z]) => ({ x, z }));
    expect(selfIntersects(build(d))).toBe(false);
    expect(check(d).warnings.join(' ')).not.toContain('si incrocia');
  });

  const eight = (bridge: number): EdPoint[] =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      // the two passes through the centre are at a = 0 and a = π
      return { x: Math.sin(a) * 300, z: Math.sin(2 * a) * 120, y: bridge * Math.max(0, Math.cos(a)) };
    });

  it('a flat figure of eight crosses; with a bridge of 8 m it does not', () => {
    expect(check(eight(0)).warnings.join(' ')).toContain('si incrocia');
    expect(selfIntersects(build(eight(8)))).toBe(true); // in plan view it still crosses
    const v = check(eight(8));
    expect(v.warnings.join(' ')).not.toContain('si incrocia');
    expect(v.warnings.join(' ')).not.toContain('si sovrappongono');
  });

  it('two stretches 8 m apart on an 11 m road overlap, and the stretch is marked', () => {
    // a bone: two long straights 8 m apart joined by wide loops at the ends
    const bone: EdPoint[] = [
      { x: -80, z: 4 }, { x: 0, z: 4 }, { x: 80, z: 4 }, { x: 150, z: 40 }, { x: 200, z: 0 }, { x: 150, z: -40 },
      { x: 80, z: -4 }, { x: 0, z: -4 }, { x: -80, z: -4 }, { x: -150, z: -40 }, { x: -200, z: 0 }, { x: -150, z: 40 },
    ];
    const tr = build(bone);
    expect(selfIntersects(tr)).toBe(false);
    const v = check(bone);
    expect(v.errors).toEqual([]);
    expect(v.warnings.join(' ')).toContain('si sovrappongono');
    expect(v.marks.length).toBeGreaterThan(10);
    expect(overlapSamples(tr)).toEqual(v.marks);
    // the same two straights 30 m apart do not
    const wide = bone.map((p) => ({ ...p, z: Math.abs(p.z) === 4 ? Math.sign(p.z) * 15 : p.z }));
    expect(check(wide).warnings.join(' ')).not.toContain('si sovrappongono');
  });

  it('a corner tighter than the road and a wall of a climb are reported, not blocked', () => {
    const tight = check([{ x: 0, z: 0 }, { x: 200, z: 0 }, { x: 204, z: 6 }, { x: 200, z: 12 }, { x: 0, z: 12 }, { x: -60, z: 6 }]);
    expect(tight.errors).toEqual([]);
    expect(tight.warnings.join(' ')).toContain('il bordo interno si ripiega');
    const steep = check(ellipse(10).map((p, i) => (i === 3 ? { ...p, y: 300 } : p)));
    expect(steep.errors).toEqual([]);
    expect(steep.warnings.join(' ')).toContain('pendenza molto ripida');
  });

  it('the built-in circuits raise no error, and Suzuka’s bridge is not a crossing', () => {
    for (const t of TRACKS) {
      const tr = new Track(t.data);
      const v = validateTrack({ ...t.data, width: Math.max(6, Math.min(20, t.data.width)) }, tr);
      expect(v.errors, t.key).toEqual([]);
      expect(v.warnings.join(' '), t.key).not.toContain('si incrocia');
    }
  });
});

describe('editor: signatures and zoom', () => {
  it('a new name is a change of data but not of layout; y = 0 and no y are the same', () => {
    const a: TrackData = { name: 'A', width: 11, walls: false, points: [{ x: 0, z: 0, y: 0 }, { x: 1, z: 0 }] };
    const b: TrackData = { name: 'B', width: 11, points: [{ x: 0, z: 0 }, { x: 1, z: 0, y: 0 }] };
    expect(dataSignature(a)).not.toBe(dataSignature(b));
    expect(layoutSignature(a)).toBe(layoutSignature(b));
    expect(layoutSignature({ ...a, points: [{ x: 0, z: 0 }, { x: 2, z: 0 }] })).not.toBe(layoutSignature(a));
    expect(layoutSignature({ ...a, points: [{ x: 0, z: 0, w: 8 }, { x: 1, z: 0 }] })).not.toBe(layoutSignature(a));
  });

  it('zoom follows the amount scrolled', () => {
    // one notch of a mouse wheel: about 16%, as before
    expect(zoomFactor(-100, 0, false)).toBeCloseTo(1.162, 2);
    expect(zoomFactor(100, 0, false)).toBeCloseTo(1 / 1.162, 2);
    // a short trackpad swipe (30 events of 4) is about 20%, not the zoom limit
    let k = 1;
    for (let i = 0; i < 30; i++) k *= zoomFactor(-4, 0, false);
    expect(k).toBeGreaterThan(1.15);
    expect(k).toBeLessThan(1.25);
    // a sideways scroll does not zoom; line mode (3 lines per notch) matches pixel mode
    expect(zoomFactor(0, 0, false)).toBe(1);
    expect(zoomFactor(-3, 1, false)).toBeCloseTo(zoomFactor(-99, 0, false), 6);
    // one huge event is limited
    expect(zoomFactor(-5000, 0, false)).toBeCloseTo(Math.exp(0.18), 6);
  });
});
