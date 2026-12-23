import { describe, expect, it } from 'vitest';
import { detectLoop, sheetAspect, type Gray } from '../src/photo/pipeline';

// ---------- a sheet lying on a table, corners not yet set ----------

interface Scene { table?: number; paper?: number; shadow?: number; inset?: number; scale?: number; draw?: boolean; thick?: number }
/** a photo of a sheet (inset from the picture's edges) on a table, with the drawn loop on it */
function sheetOnTable(w: number, h: number, o: Scene = {}): Gray {
  const { table = 60, paper = 215, shadow = 50, inset = 0.08, scale = 1, draw = true, thick = 2 } = o;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const data = new Float32Array(w * h);
  const x0 = Math.round(w * inset), y0 = Math.round(h * inset), x1 = w - x0, y1 = h - y0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const onPaper = x >= x0 && x < x1 && y >= y0 && y < y1;
    data[y * w + x] = (onPaper ? paper - shadow * (x / w) : table) + (rnd() - 0.5) * 18;
  }
  if (draw) {
    const cx = w / 2, cy = h / 2, pw = x1 - x0, ph = y1 - y0;
    for (let t = 0; t < 360; t += 0.1) {
      const a = (t * Math.PI) / 180;
      const r = (1 + 0.22 * Math.sin(3 * a) + 0.08 * Math.cos(5 * a)) * scale;
      const px = cx + Math.cos(a) * pw * 0.33 * r, py = cy + Math.sin(a) * ph * 0.3 * r;
      for (let dy = -thick; dy <= thick; dy++) for (let dx = -thick; dx <= thick; dx++) {
        if (dx * dx + dy * dy > thick * thick + 1) continue;
        const i = Math.round(py + dy) * w + Math.round(px + dx);
        if (i >= 0 && i < w * h) data[i] = 40 + rnd() * 25;
      }
    }
  }
  return { w, h, data };
}
/** share of the picture's width and height that the loop spans */
const span = (loop: [number, number][], w: number, h: number) => {
  const xs = loop.map((p) => p[0]), ys = loop.map((p) => p[1]);
  return [(Math.max(...xs) - Math.min(...xs)) / w, (Math.max(...ys) - Math.min(...ys)) / h];
};

describe('photo import: the sheet is not the track', () => {
  const W = 600, H = 424;
  // the drawing spans well under 0.75 of the picture; the sheet itself spans 0.84 of it
  const whatIsFound = (g: Gray, C?: number) => {
    const det = detectLoop(g, C);
    if (!det.ok) return `not found: ${det.reason}`;
    const [sx, sy] = span(det.loop, W, H);
    return sx < 0.78 && sy < 0.78 && sx > 0.4 ? 'drawing' : `sheet edge (${sx.toFixed(2)} × ${sy.toFixed(2)})`;
  };

  it('dark, mid-gray and bright tables: the pen loop is found, not the edge of the paper', () => {
    expect(whatIsFound(sheetOnTable(W, H, { table: 25 }))).toBe('drawing');
    expect(whatIsFound(sheetOnTable(W, H, { table: 60 }))).toBe('drawing');
    expect(whatIsFound(sheetOnTable(W, H, { table: 90 }))).toBe('drawing');
    expect(whatIsFound(sheetOnTable(W, H, { table: 140, paper: 235 }))).toBe('drawing');
    expect(whatIsFound(sheetOnTable(W, H, { table: 250, paper: 200, shadow: 0 }))).toBe('drawing');
    expect(whatIsFound(sheetOnTable(W, H, { table: 255, paper: 215, shadow: 20 }))).toBe('drawing');
  });

  it('the same at both ends of the ink slider', () => {
    for (const C of [6, 30]) {
      expect(whatIsFound(sheetOnTable(W, H, { table: 60 }), C), `C ${C}`).toBe('drawing');
      expect(whatIsFound(sheetOnTable(W, H, { table: 250, paper: 190, shadow: 0 }), C), `C ${C}`).toBe('drawing');
    }
  });

  it('a thick marker and a sheet framed exactly are still found', () => {
    expect(whatIsFound(sheetOnTable(W, H, { table: 60, thick: 5 }))).toBe('drawing');
    expect(whatIsFound(sheetOnTable(W, H, { inset: 0 }))).toBe('drawing');
  });

  it('a sheet with nothing closed on it: the edge is named as the reason, not offered as a track', () => {
    for (const table of [60, 250]) {
      const det = detectLoop(sheetOnTable(W, H, { table, paper: table > 200 ? 200 : 215, shadow: 0, draw: false }));
      expect(det.ok, `table ${table}`).toBe(false);
      expect(det.reason, `table ${table}`).toContain('bordo del foglio');
    }
  });

  it('a closed loop drawn too small says so', () => {
    const det = detectLoop(sheetOnTable(W, H, { inset: 0, scale: 0.22 }));
    expect(det.ok).toBe(false);
    expect(det.reason).toContain('disegno troppo piccolo');
  });

  it('a blank page keeps the plain advice', () => {
    const det = detectLoop(sheetOnTable(W, H, { inset: 0, draw: false }));
    expect(det.ok).toBe(false);
    expect(det.reason).toContain('nessun tracciato chiuso trovato');
  });
});

describe('photo import: proportions of a sheet photographed at an angle', () => {
  type V3 = [number, number, number];
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /** corners (TL TR BR BL) of a Wm × Hm sheet on the table, seen by a pinhole camera tilted from the vertical; 900 × 675 photo */
  function shot(Wm: number, Hm: number, tiltDeg: number, yawDeg: number, focal = 675, dist = 440): [number, number][] {
    const th = (tiltDeg * Math.PI) / 180, ya = (yawDeg * Math.PI) / 180;
    const cam: V3 = [Math.sin(th) * Math.sin(ya) * dist, -Math.sin(th) * Math.cos(ya) * dist, Math.cos(th) * dist];
    const f: V3 = [-cam[0] / dist, -cam[1] / dist, -cam[2] / dist];
    let right = cross(f, [0, 0, 1]);
    const rl = Math.hypot(...right);
    right = rl < 1e-9 ? [Math.cos(ya), Math.sin(ya), 0] : [right[0] / rl, right[1] / rl, right[2] / rl];
    const up = cross(right, f);
    const proj = (x: number, y: number): [number, number] => {
      const d: V3 = [x - cam[0], y - cam[1], -cam[2]];
      const zc = dot(d, f);
      return [450 + (focal * dot(d, right)) / zc, 337.5 - (focal * dot(d, up)) / zc];
    };
    return [proj(-Wm / 2, Hm / 2), proj(Wm / 2, Hm / 2), proj(Wm / 2, -Hm / 2), proj(-Wm / 2, -Hm / 2)];
  }
  const plain = (c: [number, number][]) => {
    const d = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    return (d(c[0], c[1]) + d(c[3], c[2])) / (d(c[0], c[3]) + d(c[1], c[2]));
  };
  const A4 = 297 / 210;

  it('the plain ratio of the sides is wrong by a quarter or more at 45° (the bug)', () => {
    expect(plain(shot(297, 210, 45, 0)) / A4).toBeGreaterThan(1.25);
  });

  it('A4 at 0°, 30° and 45°, straight and turned: within 5% of the true proportion', () => {
    for (const [tilt, yaw] of [[0, 0], [20, 0], [30, 0], [45, 0], [30, 20], [45, 35], [40, 25], [40, 80], [25, -50]]) {
      const got = sheetAspect(shot(297, 210, tilt, yaw), 900, 675);
      expect(Math.abs(got / A4 - 1), `tilt ${tilt} yaw ${yaw}: ${got.toFixed(3)}`).toBeLessThan(0.05);
    }
  });

  it('another paper size is not snapped to A4', () => {
    expect(Math.abs(sheetAspect(shot(279.4, 215.9, 40, 15), 900, 675) / (279.4 / 215.9) - 1)).toBeLessThan(0.05);
  });

  it('a frontal photo gives the same proportion as before', () => {
    const c = shot(297, 210, 0, 0);
    expect(sheetAspect(c, 900, 675)).toBeCloseTo(plain(c), 6);
    // an axis-aligned rectangle anywhere in the photo
    const r: [number, number][] = [[27, 20], [773, 20], [773, 555], [27, 555]];
    expect(sheetAspect(r, 900, 675)).toBeCloseTo(plain(r), 6);
  });

  it('a lens far from the assumed one still beats the plain ratio, and nonsense corners fall back to it', () => {
    for (const focal of [500, 1000]) {
      const c = shot(297, 210, 45, 0, focal, (440 * focal) / 675);
      expect(Math.abs(sheetAspect(c, 900, 675) / A4 - 1)).toBeLessThan(Math.abs(plain(c) / A4 - 1));
    }
    const bow: [number, number][] = [[100, 100], [800, 600], [800, 100], [100, 600]]; // corners in the wrong order
    const got = sheetAspect(bow, 900, 675);
    expect(Number.isFinite(got) && got > 0).toBe(true);
    expect(got).toBeLessThanOrEqual(plain(bow) * 2);
    expect(got).toBeGreaterThanOrEqual(plain(bow) / 2);
  });
});
