/**
 * The line model of a car: what a real car looks like, as a technical line
 * drawing in three dimensions. One file per car (src/data/carLines/<id>.json),
 * made by tools/carLines (from a licensed 3D model or by hand: same format)
 * and read by everything that draws the car: the race (src/render/lineCar.ts)
 * and the menu (src/render/lineDrawing.ts). See docs/MODELLI.md.
 *
 *  - shells: low-poly surfaces, never seen as triangles: they hide what is
 *    behind them and give the outline of the car from wherever it is looked at
 *  - lines: the drawing itself (glass, shut lines, arches, grille…), each with
 *    a rank: how important it is to recognise the car
 *  - lamps: where the lenses are, lit by src/render/carLights.ts
 *
 * Frame: metres, x to the car's left, y up from the ground, z forward, z = 0
 * half way between the axles. Wheels are not in it: the physics places them.
 * A car is symmetrical, but for the driver of an open one: a part marked as mirrored is stored for x ≥ 0 only.
 *
 * No three.js here: the menu reads these files too.
 */
export type P3 = [number, number, number];

/** what a line or a surface is made of; the colours are chosen by who draws */
export const TONES = ['body', 'chrome', 'trim', 'second', 'glass'] as const;
export type Tone = (typeof TONES)[number];

/** 1 = the car is not itself without it, seen from any distance; 2 = near; 3 = a detail for close by */
export type Rank = 1 | 2 | 3;

/** the file: integers in units of `unit` millimetres, differences from the point before */
export interface LineModelFile {
  v: 1;
  id: string;
  unit: number;
  /** a third-party model it was made from: shown in the game and in LICENSE.md */
  credit?: Credit;
  wheel: WheelLook;
  /** p: points; t: triangles, coded against the highest vertex met so far; m: 1 = mirrored */
  shells: { tone: number; m: 0 | 1; p: number[]; t: number[] }[];
  /** r: rank; m: 1 = mirrored; p: points */
  lines: { r: Rank; tone: number; m: 0 | 1; p: number[] }[];
  lamps: { head: number[][]; tail: number[][]; reverse: number[][]; beam: [number, number] };
}

export interface Credit { title: string; author: string; source: string; licence: string; licenceUrl: string }

export interface WheelLook {
  /** radius of the rim, as a share of the tyre's */
  rim: number;
  /** 0 = a pressed steel disc with a hub cap */
  spokes: number;
  /** grooves round the tread */
  grooves: number;
  /** wire wheel: the spokes are thin and lean by turns one way and the other, round a knock-off nut */
  wire?: boolean;
  /** the spokes leave the hub in pairs and part towards the rim */
  twin?: boolean;
  /** a star: every spoke is as wide as its share of the hub and narrows towards the rim */
  star?: boolean;
  /** a star of flat blades: they do not narrow, about half the rim is theirs */
  blades?: boolean;
}

export interface Shell { tone: Tone; pos: Float32Array; index: Uint16Array }
export interface Stroke { rank: Rank; tone: Tone; points: P3[] }
export interface LineModel {
  id: string;
  credit?: Credit;
  wheel: WheelLook;
  shells: Shell[];
  /** most important first; mirrored lines appear once per side */
  lines: Stroke[];
  /** closed outlines (the last point is not repeated); a car without head or tail lamps has none */
  lamps: { head: P3[][]; tail: P3[][]; reverse: P3[][]; beam: { y: number; z: number } };
}

const fail = (what: string): never => { throw new Error(`line model: ${what}`); };

function points(p: unknown, k: number): P3[] {
  if (!Array.isArray(p) || p.length % 3) return fail('points');
  const out: P3[] = [];
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < p.length; i += 3) {
    x += p[i]; y += p[i + 1]; z += p[i + 2];
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) fail('coordinate');
    out.push([x * k, y * k, z * k]);
  }
  return out;
}

/** the other side of a mirrored line; joined to its own when the two meet on the centre plane */
function bothSides(p: P3[]): P3[][] {
  const twin = p.map(([x, y, z]): P3 => [-x, y, z]);
  const starts = p[0][0] === 0, ends = p[p.length - 1][0] === 0;
  if (starts && ends) return p.every((q) => q[0] === 0) ? [p] : [[...p, ...twin.reverse().slice(1)]];
  if (starts) return [[...twin.reverse(), ...p.slice(1)]];
  if (ends) return [[...p, ...twin.reverse().slice(1)]];
  return [p, twin];
}

/** read a file; throws when it is not what this version of the game expects */
export function decodeLineModel(raw: unknown): LineModel {
  const f = raw as LineModelFile;
  if (!f || typeof f !== 'object' || f.v !== 1) fail('version');
  if (typeof f.id !== 'string' || !(f.unit > 0 && f.unit <= 10)) fail('header');
  const k = f.unit / 1000;
  const tone = (t: number): Tone => TONES[t] ?? fail('tone');

  const shells = f.shells.map((s): Shell => {
    const p = points(s.p, k);
    const half = p.length;
    if (s.m) for (let i = 0; i < half; i++) p.push([-p[i][0], p[i][1], p[i][2]]);
    if (p.length > 65535 || s.t.length % 3) fail('shell');
    const idx: number[] = [];
    let high = 0;
    for (const code of s.t) {
      const i = high - code;
      if (!Number.isInteger(i) || i < 0 || i >= half) fail('triangle');
      if (code === 0) high++;
      idx.push(i);
    }
    // the mirrored side: its own vertices off the centre plane, turned over
    if (s.m) {
      const n = idx.length;
      const twin = (i: number): number => (p[i][0] === 0 ? i : i + half);
      for (let i = 0; i < n; i += 3) idx.push(twin(idx[i]), twin(idx[i + 2]), twin(idx[i + 1]));
    }
    return { tone: tone(s.tone), pos: Float32Array.from(p.flat()), index: Uint16Array.from(idx) };
  });

  const lines: Stroke[] = [];
  for (const l of f.lines) {
    const p = points(l.p, k);
    if (p.length < 2 || ![1, 2, 3].includes(l.r)) fail('line');
    for (const side of l.m ? bothSides(p) : [p]) lines.push({ rank: l.r, tone: tone(l.tone), points: side });
  }
  lines.sort((a, b) => a.rank - b.rank);

  const lens = (list: number[][]): P3[][] => list.map((p) => points(p, k)).flatMap((p) => (p.every((q) => q[0] > 0) ? [p, p.map(([x, y, z]): P3 => [-x, y, z])] : bothSides(p)));
  return {
    id: f.id,
    credit: f.credit,
    wheel: f.wheel,
    shells,
    lines,
    lamps: {
      head: lens(f.lamps.head), tail: lens(f.lamps.tail), reverse: lens(f.lamps.reverse),
      beam: { y: f.lamps.beam[0] * k, z: f.lamps.beam[1] * k },
    },
  };
}

/** segments drawn by the lines up to a rank */
export function segmentsOf(m: LineModel, rank: Rank = 3): number {
  return m.lines.reduce((n, l) => (l.rank <= rank ? n + l.points.length - 1 : n), 0);
}
