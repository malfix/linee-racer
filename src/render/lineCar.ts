import * as THREE from 'three';
import type { LineModel, P3, Rank, Tone, WheelLook } from './lineModel';
import { tyreMesh, wheelLines } from './wheelLines';

/**
 * The geometry of a car drawn from its line model (src/render/lineModel.ts),
 * for LoftCarModel (src/render/carLoft.ts), which places and lights it like
 * any other car. Few draw calls: all the surfaces are one mesh, all the lines
 * of the body one set of segments sorted by importance, so that a car far
 * away draws fewer of them by drawing a shorter range.
 */

/** a line this important is drawn up to this far from the camera (m) */
const REACH: Record<Rank, number> = { 1: Infinity, 2: 45, 3: 16 };
/** how bright the lines of each rank are: the drawing reads from the most important down */
const WEIGHT: Record<Rank, number> = { 1: 1, 2: 0.55, 3: 0.32 };

const CHROME = new THREE.Color(0xc4ccd6), TRIM = new THREE.Color(0x6e6e6e), WHITE = new THREE.Color(0xffffff);
/** glass takes a little of the paint round it, so that a car reads as its own colour */
const GLASS = new THREE.Color(0x9aa4b0);
const TYRE = new THREE.Color(0x6a6a6a), RIM = new THREE.Color(0x8e8e8e);

/** the colour of each material on a car painted `paint` (undefined: every car white) */
export function toneColor(tone: Tone, paint: THREE.Color | undefined): THREE.Color {
  if (!paint) return WHITE;
  if (tone === 'glass') return paint.clone().lerp(GLASS, 0.6);
  return tone === 'body' ? paint : tone === 'chrome' ? CHROME : tone === 'trim' ? TRIM : WHITE;
}

class Segments {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  add(points: readonly P3[], c: THREE.Color, k = 1): void {
    for (let i = 1; i < points.length; i++) {
      this.pos.push(...points[i - 1], ...points[i]);
      for (let n = 0; n < 2; n++) this.col.push(c.r * k, c.g * k, c.b * k);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

export interface LineBody {
  surface: THREE.BufferGeometry;
  /** colour of the outline at each vertex of the surface */
  tint: Float32Array;
  lines: THREE.BufferGeometry;
  /** vertices of `lines` to draw for a camera this far away */
  shown: (distance: number) => number;
}

export function lineBody(m: LineModel, paint: THREE.Color | undefined): LineBody {
  const pos: number[] = [], idx: number[] = [], tint: number[] = [];
  for (const s of m.shells) {
    const base = pos.length / 3, c = toneColor(s.tone, paint);
    for (const v of s.pos) pos.push(v);
    for (const i of s.index) idx.push(base + i);
    for (let i = 0; i < s.pos.length / 3; i++) tint.push(c.r, c.g, c.b);
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  surface.setIndex(idx);

  const L = new Segments();
  const upTo: Record<Rank, number> = { 1: 0, 2: 0, 3: 0 };
  for (const l of m.lines) {
    L.add(l.points, toneColor(l.tone, paint), WEIGHT[l.rank]);
    upTo[l.rank] = L.pos.length / 3;
  }
  upTo[2] = Math.max(upTo[1], upTo[2]);
  upTo[3] = Math.max(upTo[2], upTo[3]);
  return {
    surface, tint: Float32Array.from(tint), lines: L.geometry(),
    shown: (d) => (d < REACH[3] ? upTo[3] : d < REACH[2] ? upTo[2] : upTo[1]),
  };
}

export function lineWheel(look: WheelLook, r: number, width: number, coloured: boolean): { surface: THREE.BufferGeometry; lines: THREE.BufferGeometry } {
  const m = tyreMesh(r, width), w = wheelLines(look, r, width), L = new Segments();
  for (const p of w.tyre) L.add(p, coloured ? TYRE : WHITE, 0.8);
  for (const p of w.rim) L.add(p, coloured ? RIM : WHITE, 0.8);
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
  surface.setIndex(new THREE.BufferAttribute(m.index, 1));
  return { surface, lines: L.geometry() };
}
