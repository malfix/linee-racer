import type { Rank, Tone } from '../../src/render/lineModel';
import type { CarDrawing } from './encode';
import type { Mesh } from './hull';
import { simplify } from './trace';
import type { V3 } from './views';

/**
 * A car drawn by hand, in the same frame and the same format as one made from
 * a model (docs/MODELLI.md): surfaces lofted through cross-sections, thin
 * plates and aerofoils, and lines picked from their edges. Everything is
 * given for the car's left half, x ≥ 0, in metres.
 */
export type P2 = [number, number];
/** a cross-section at `z`: points (x, y), the same number in every section of a loft */
export interface Section { z: number; p: P2[] }

const lerp = (a: number, b: number, c: number, d: number, t: number): number =>
  // Catmull-Rom
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** more sections between the given ones, along a smooth curve through them */
export function fair(s: Section[], between = 1): Section[] {
  const at = (i: number): Section => s[Math.max(0, Math.min(s.length - 1, i))];
  const out: Section[] = [];
  for (let i = 0; i + 1 < s.length; i++) {
    out.push(s[i]);
    for (let k = 1; k <= between; k++) {
      const t = k / (between + 1), [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push({ z: b.z + (c.z - b.z) * t, p: b.p.map((_, j): P2 => [Math.max(0, lerp(a.p[j][0], b.p[j][0], c.p[j][0], d.p[j][0], t)), lerp(a.p[j][1], b.p[j][1], c.p[j][1], d.p[j][1], t)]) });
    }
  }
  return [...out, s[s.length - 1]];
}

/** a finished drawing with every point of it somewhere else: for a car whose published size turned out to be another */
export function resized(d: CarDrawing, to: (p: V3) => V3): CarDrawing {
  const all = (p: V3[][]): V3[][] => p.map((l) => l.map(to)), { lamps } = d;
  return {
    ...d,
    shells: d.shells.map((s) => ({ ...s, mesh: { ...s.mesh, v: s.mesh.v.map(to) } })),
    lines: d.lines.map((l) => ({ ...l, points: l.points.map(to) })),
    lamps: { head: all(lamps.head), tail: all(lamps.tail), reverse: all(lamps.reverse), beam: to([0, ...lamps.beam]).slice(1) as P2 },
  };
}
/** heights over `from` (the middle of the wheels, which stay where they are) made `k` times as large */
export const taller = (from: number, k: number) => ([x, y, z]: V3): V3 => [x, y > from ? from + (y - from) * k : y, z];

/** the strip between two rows of points that need not be as many, each from the top down: every point of both is a corner of it, or the outline of the car has no edge to draw along them (docs/MODELLI.md) */
export const zip = (a: V3[], b: V3[]): Mesh => {
  const t: Mesh['t'] = [], n = a.length;
  for (let i = 0, j = 0; i + 1 < n || j + 1 < b.length;) {
    if (j + 1 >= b.length || (i + 1 < n && a[i + 1][1] >= b[j + 1][1])) { t.push([i, i + 1, n + j]); i++; } else { t.push([i, n + j + 1, n + j]); j++; }
  }
  return { v: [...a, ...b], t };
};

export class HandMade {
  readonly shells: CarDrawing['shells'] = [];
  readonly lines: CarDrawing['lines'] = [];

  shell(mesh: Mesh, tone: Tone, mirror = true): void { this.shells.push({ tone, mirror, mesh }); }

  line(points: V3[], rank: Rank, tone: Tone = 'body', mirror = true): this {
    this.lines.push({ rank, tone, mirror, points: simplify(points, 0.002) });
    return this;
  }

  /**
   * A surface through cross-sections from front to back. `ring`: the section
   * is closed (a sidepod); otherwise it runs from the centre underneath to the
   * centre on top, and the mirrored half closes it. Points go round the same
   * way everywhere: from the bottom outwards and up.
   */
  loft(s: Section[], tone: Tone, ring = false, caps: 'both' | 'front' | 'back' | 'none' = 'both'): Loft {
    const n = s[0].p.length;
    if (s.some((q) => q.p.length !== n)) throw new Error('loft: sections of different sizes');
    const v: V3[] = s.flatMap((q) => q.p.map(([x, y]): V3 => [x, y, q.z]));
    const t: Mesh['t'] = [];
    for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < (ring ? n : n - 1); j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      t.push([a, c, b], [b, c, d]);
    }
    const cap = (i: number, flip: boolean): void => {
      for (let j = 1; j + 1 < n; j++) t.push(flip ? [i * n, i * n + j, i * n + j + 1] : [i * n, i * n + j + 1, i * n + j]);
    };
    if (caps === 'both' || caps === 'front') cap(0, true);
    if (caps === 'both' || caps === 'back') cap(s.length - 1, false);
    this.shell({ v, t }, tone);
    return new Loft(this, s, tone);
  }

  /** a thin flat panel (its two sides are the same) with its outline drawn */
  plate(p: V3[], rank: Rank, tone: Tone, drawn = true): this {
    this.shell({ v: p, t: p.slice(2).map((_, k): [number, number, number] => [0, k + 1, k + 2]) }, tone);
    if (drawn) this.line([...p, p[0]], rank, tone);
    return this;
  }

  /** a bent strip between two edges of the same number of points; its outline is drawn unless it is one of several joined */
  strip(a: V3[], b: V3[], rank: Rank, tone: Tone, drawn = true): this {
    const n = a.length;
    this.shell({ v: [...a, ...b], t: a.slice(1).flatMap((_, k): Mesh['t'] => [[k, k + 1, n + k], [k + 1, n + k + 1, n + k]]) }, tone);
    return drawn ? this.line([...a, ...[...b].reverse(), a[0]], rank, tone) : this;
  }

  /**
   * An aerofoil from the centre (or its first station) outwards: at each
   * station its leading and trailing edge and how thick it is. Its edges and
   * its ends are drawn.
   */
  foil(st: { x: number; le: P2; te: P2; thick?: number }[], rank: Rank, tone: Tone): this {
    const v: V3[] = st.flatMap(({ x, le, te, thick = 0.016 }): V3[] => {
      const m: P2 = [le[0] + (te[0] - le[0]) * 0.35, le[1] + (te[1] - le[1]) * 0.35];
      return [[x, le[1], le[0]], [x, m[1] + thick * 0.4, m[0]], [x, te[1], te[0]], [x, m[1] - thick * 0.6, m[0]]];
    });
    const t: Mesh['t'] = [];
    for (let i = 0; i + 1 < st.length; i++) for (let j = 0; j < 4; j++) {
      const a = i * 4 + j, b = i * 4 + ((j + 1) % 4);
      t.push([a, a + 4, b], [b, a + 4, b + 4]);
    }
    const e = (st.length - 1) * 4;
    t.push([e, e + 3, e + 1], [e + 1, e + 3, e + 2]);
    this.shell({ v, t }, tone);
    const le = st.map((s): V3 => [s.x, s.le[1], s.le[0]]), te = st.map((s): V3 => [s.x, s.te[1], s.te[0]]);
    this.line([...le, ...[...te].reverse()], rank, tone);
    return this;
  }

  /** an ellipsoid on the centre plane (a helmet) */
  dome(c: V3, r: V3, tone: Tone, rows = 5, cols = 6): this {
    const s: Section[] = [];
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows) * Math.PI, q = Math.max(0.02, Math.sin(a));
      s.push({ z: c[2] + r[2] * Math.cos(a), p: Array.from({ length: cols + 1 }, (_, j): P2 => { const b = (j / cols) * Math.PI; return [Math.max(0, r[0] * q * Math.sin(b)), c[1] - r[1] * q * Math.cos(b)]; }) });
    }
    for (const q of s) { q.p[0][0] = 0; q.p[cols][0] = 0; }
    this.loft(s, tone);
    return this;
  }
}

/** a lofted surface, to pick lines from */
class Loft {
  constructor(private readonly on: HandMade, readonly s: Section[], private readonly tone: Tone) {}

  /** the line through point `j` of every section between two places along the car */
  along(j: number, rank: Rank, from = Infinity, to = -Infinity, tone = this.tone): this {
    const p = this.s.filter((q) => q.z <= from + 1e-6 && q.z >= to - 1e-6).map((q): V3 => [q.p[j][0], q.p[j][1], q.z]);
    this.on.line(p, rank, tone);
    return this;
  }

  /** the section nearest to `z`, drawn from point `a` to point `b` (all of it by default) */
  across(z: number, rank: Rank, a = 0, b = this.s[0].p.length - 1, close = false, tone = this.tone): this {
    const q = this.s.reduce((m, x) => (Math.abs(x.z - z) < Math.abs(m.z - z) ? x : m));
    const p = q.p.slice(a, b + 1).map(([x, y]): V3 => [x, y, q.z]);
    this.on.line(close ? [...p, p[0]] : p, rank, tone);
    return this;
  }
}
