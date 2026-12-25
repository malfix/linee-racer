import { TONES, type Credit, type LineModelFile, type Rank, type Tone, type WheelLook } from '../../src/render/lineModel';
import type { Mesh } from './hull';
import type { V3 } from './views';

/** a car as the tools make it: metres, x ≥ 0 for what is mirrored */
export interface CarDrawing {
  id: string;
  credit?: Credit;
  wheel: WheelLook;
  shells: { tone: Tone; mirror: boolean; mesh: Mesh }[];
  lines: { rank: Rank; tone: Tone; mirror: boolean; points: V3[] }[];
  lamps: { head: V3[][]; tail: V3[][]; reverse: V3[][]; beam: [number, number] };
}

/** size of the grid the points are rounded to (mm) */
const UNIT = 2;
const q = (m: number): number => Math.round((m * 1000) / UNIT) + 0;

/** points as differences from the one before */
function deltas(p: V3[]): number[] {
  let last = [0, 0, 0];
  return p.flatMap((v) => { const i = v.map(q); const d = i.map((x, k) => x - last[k]); last = i; return d; });
}

/** points that round to the same place are one */
function distinct(p: V3[]): V3[] {
  return p.filter((v, i) => i === 0 || v.some((x, k) => q(x) !== q(p[i - 1][k])));
}

/**
 * Triangles in an order where each one follows a neighbour, vertices numbered
 * as they are met: an index is then "how far below the highest so far", mostly
 * a small number (0 = a new vertex).
 */
function packMesh(m: Mesh): { p: number[]; t: number[] } {
  const ids = new Map<string, number>();
  const v: V3[] = [];
  const same = m.v.map((p) => { const key = p.map(q).join(); let id = ids.get(key); if (id === undefined) { id = v.push(p) - 1; ids.set(key, id); } return id; });
  const tris = m.t.map((t) => t.map((i) => same[i])).filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[2] !== t[0]);
  const byEdge = new Map<string, number[]>();
  const edge = (a: number, b: number): string => (a < b ? `${a},${b}` : `${b},${a}`);
  tris.forEach((t, f) => t.forEach((a, k) => { const e = edge(a, t[(k + 1) % 3]); byEdge.set(e, [...(byEdge.get(e) ?? []), f]); }));
  const done = new Uint8Array(tris.length);
  const name = new Map<number, number>();
  const order: V3[] = [], codes: number[] = [];
  for (let seed = 0; seed < tris.length; seed++) {
    if (done[seed]) continue;
    const queue = [seed];
    done[seed] = 1;
    while (queue.length) {
      const t = tris[queue.shift()!];
      for (const i of t) {
        let n = name.get(i);
        if (n === undefined) { n = order.push(v[i]) - 1; name.set(i, n); codes.push(0); } else codes.push(order.length - n);
      }
      t.forEach((a, k) => { for (const f of byEdge.get(edge(a, t[(k + 1) % 3]))!) if (!done[f]) { done[f] = 1; queue.push(f); } });
    }
  }
  return { p: deltas(order), t: codes };
}

export function encode(c: CarDrawing): LineModelFile {
  const tone = (t: Tone): number => TONES.indexOf(t);
  return {
    v: 1, id: c.id, unit: UNIT, credit: c.credit, wheel: c.wheel,
    shells: c.shells.map((s) => ({ tone: tone(s.tone), m: s.mirror ? 1 : 0, ...packMesh(s.mesh) })),
    lines: c.lines.map((l) => ({ ...l, points: distinct(l.points) })).filter((l) => l.points.length > 1)
      .sort((a, b) => a.rank - b.rank)
      .map((l) => ({ r: l.rank, tone: tone(l.tone), m: l.mirror ? 1 : 0, p: deltas(l.points) })),
    lamps: {
      head: c.lamps.head.map(deltas), tail: c.lamps.tail.map(deltas), reverse: c.lamps.reverse.map(deltas),
      beam: [q(c.lamps.beam[0]), q(c.lamps.beam[1])],
    },
  };
}
