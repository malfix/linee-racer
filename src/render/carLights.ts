import * as THREE from 'three';

/**
 * The lamps of a car, as lines in their own colours: the lenses are always
 * drawn (red at the tail, clear at the nose), and light up as real ones do.
 *
 *  - tail lights: on at night
 *  - brake lights: the tail lenses brighter and filled while the brake pedal
 *    is down (day and night)
 *  - reverse: white
 *  - headlights: filled and bright at night
 *
 * They shine by themselves: the night does not dim them (the material is not
 * one that answers the headlights, src/render/nightLight.ts), and the lit
 * ones are brighter than white, so they are what glows.
 */

type V3 = [number, number, number];
/**
 * The lenses of a car (src/render/lineModel.ts): closed outlines of any
 * shape, as many as the car has, in body coordinates. A car may have none of
 * a kind (a single-seater has no headlights): `beam` says where the light on
 * the road comes from all the same.
 */
export interface LampOutlines { head: V3[][]; tail: V3[][]; reverse: V3[][]; beam: { y: number; z: number } }

const MATERIAL = new THREE.LineBasicMaterial({ vertexColors: true });
MATERIAL.userData.light = { emissive: true };

type RGB = readonly [number, number, number];
/** linear colours; above 1 = brighter than white paint, which is what the glow picks up */
const TAIL_OFF: RGB = [0.42, 0.05, 0.04];
const TAIL_ON: RGB = [1.25, 0.1, 0.07];
const BRAKE: RGB = [2.6, 0.22, 0.14];
const HEAD_OFF: RGB = [0.72, 0.72, 0.72];
const HEAD_ON: RGB = [2.2, 2.05, 1.7];
const REVERSE: RGB = [1.8, 1.8, 1.8];

const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** which state lights a group of segments */
const enum Part { TailLens, HeadLens, HeadFill, BrakeFill, Reverse }

export class CarLamps {
  readonly object: THREE.LineSegments;
  /** height of the headlights above the body's origin, and how far ahead of the body's own origin they are (m) */
  headY = 0;
  frontZ = 0;
  private base = new Float32Array();
  private readonly parts: { part: Part; from: number; to: number }[] = [];
  private brake = false;
  private reverse = false;

  constructor(lenses: LampOutlines, private readonly night: boolean) {
    this.object = new THREE.LineSegments(undefined, MATERIAL);
    this.reshape(lenses);
  }

  /** draw these lenses, lit as the ones before them were (a car whose drawing arrives late: src/render/carModel.ts) */
  reshape(lenses: LampOutlines): void {
    const pos: number[] = [];
    this.parts.length = 0;
    const group = (part: Part, draw: (seg: (a: V3, b: V3) => void) => void): void => {
      const from = pos.length / 3;
      draw((a, b) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2]));
      this.parts.push({ part, from, to: pos.length / 3 });
    };
    const ring = (q: V3[]) => (seg: (a: V3, b: V3) => void) => { q.forEach((p, k) => seg(p, q[(k + 1) % q.length])); };
    /** strokes from one side of a lens to the other, about `gap` metres apart: it reads as lit, with or without the glow */
    const strokes = (q: V3[], gap: number) => (seg: (a: V3, b: V3) => void) => {
      const ys = q.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys);
      const n = Math.max(2, Math.min(7, Math.round((hi - lo) / gap)));
      for (let k = 1; k <= n; k++) {
        const y = lo + ((hi - lo) * k) / (n + 1);
        const cut: V3[] = [];
        q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if (a[1] > y !== b[1] > y) cut.push(mix(a, b, (y - a[1]) / (b[1] - a[1]))); });
        if (cut.length >= 2) seg(cut[0], cut[1]);
      }
    };
    for (const q of lenses.tail) group(Part.TailLens, ring(q));
    for (const q of lenses.head) group(Part.HeadLens, ring(q));
    for (const q of lenses.head) group(Part.HeadFill, strokes(q, 0.03));
    for (const q of lenses.tail) group(Part.BrakeFill, strokes(q, 0.025));
    for (const q of lenses.reverse) group(Part.Reverse, strokes(q, 0.025));
    this.headY = lenses.beam.y;
    this.frontZ = lenses.beam.z;
    this.base = Float32Array.from(pos);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.base.slice(), 3));
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.base.length), 3));
    this.object.geometry.dispose();
    this.object.geometry = geom;
    this.apply();
  }

  /** the brake pedal is down / the car is in reverse; redraws only when something changes */
  set(brake: boolean, reverse = false): void {
    if (brake === this.brake && reverse === this.reverse) return;
    this.brake = brake;
    this.reverse = reverse;
    this.apply();
  }

  private apply(): void {
    const g = this.object.geometry;
    const pos = g.attributes.position as THREE.BufferAttribute, col = g.attributes.color as THREE.BufferAttribute;
    const p = pos.array as Float32Array, c = col.array as Float32Array;
    for (const { part, from, to } of this.parts) {
      const shown = part === Part.TailLens || part === Part.HeadLens
        || (part === Part.HeadFill && this.night) || (part === Part.BrakeFill && this.brake) || (part === Part.Reverse && this.reverse);
      const rgb = part === Part.TailLens ? (this.brake ? BRAKE : this.night ? TAIL_ON : TAIL_OFF)
        : part === Part.BrakeFill ? BRAKE
          : part === Part.Reverse ? REVERSE
            : this.night ? HEAD_ON : HEAD_OFF;
      for (let v = from; v < to; v++) {
        // a lamp that is off draws nothing: its segments shrink to a point
        const src = shown ? v : from;
        p[v * 3] = this.base[src * 3]; p[v * 3 + 1] = this.base[src * 3 + 1]; p[v * 3 + 2] = this.base[src * 3 + 2];
        c[v * 3] = rgb[0]; c[v * 3 + 1] = rgb[1]; c[v * 3 + 2] = rgb[2];
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}
