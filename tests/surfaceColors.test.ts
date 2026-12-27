import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { NIGHT_AMBIENT } from '../src/render/lightRules';
import { asphaltGrey, roadFill, roadMaterial } from '../src/render/nightLight';
import { RAIL_LINES, railProfile } from '../src/render/rails';
import { ASPHALT_DRY, ASPHALT_WET, linearGrey, RAIL_FACE, RAIL_FACE_DARK_SKY, RAIL_LINE } from '../src/render/surfaceColors';
import { buildTrackModel, ROAD_COVERED, ROAD_SURFACE } from '../src/render/trackModel';
import { FILL } from '../src/render/vector';
import { bridgeSpans, PARAPET } from '../src/track/bridges';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

/** where the glow begins on a black sky (src/race/stage.ts), and the brightest a lit thing gets (lightRules.litLevel) */
const GLOW = 0.1, LIT_MAX = 1.15;
/** contrast of two linear greys, as WCAG has it */
const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const track = (key: string): Track => new Track(TRACKS.find((t) => t.key === key)!.data);

describe('the greys of the road and the rails', () => {
  const dry = linearGrey(ASPHALT_DRY), wet = linearGrey(ASPHALT_WET);

  it('are neutral, and linearGrey is what three makes of them', () => {
    for (const c of [ASPHALT_DRY, ASPHALT_WET, RAIL_LINE, RAIL_FACE, RAIL_FACE_DARK_SKY]) {
      expect((c >> 16) & 255).toBe(c & 255);
      expect((c >> 8) & 255).toBe(c & 255);
      expect(new THREE.Color(c).g).toBeCloseTo(linearGrey(c), 5);
    }
  });

  it('black < wet road < dry road < rail < white line, and the road never glows', () => {
    expect(wet).toBeGreaterThan(0);
    expect(wet).toBeLessThan(dry / 2);
    expect(dry).toBeLessThan(GLOW);
    for (const face of [RAIL_FACE, RAIL_FACE_DARK_SKY]) {
      expect(linearGrey(face)).toBeGreaterThan(dry);
      expect(linearGrey(face)).toBeLessThan(linearGrey(RAIL_LINE));
    }
    expect(linearGrey(RAIL_LINE)).toBeLessThan(0.7); // under a white line, and under the glow of a daytime sky
    expect(linearGrey(RAIL_FACE_DARK_SKY) * LIT_MAX).toBeLessThan(GLOW); // no glowing band, however many lamps are on it
  });

  it('are told apart: the road from a black car, the rail from the road and from the white line, a line on the road', () => {
    expect(contrast(dry, 0)).toBeGreaterThan(1.9);
    expect(contrast(linearGrey(RAIL_FACE), dry)).toBeGreaterThan(3);
    expect(contrast(linearGrey(RAIL_FACE), 1)).toBeGreaterThan(2);
    expect(contrast(dry, 1)).toBeGreaterThan(7);
  });

  it('at night the road out of the beams is next to black, and its material starts from the same grey', () => {
    expect(asphaltGrey({ night: true })).toBeCloseTo(dry * NIGHT_AMBIENT, 6);
    expect(asphaltGrey({ night: true })).toBeLessThan(0.006);
    for (const look of [{ night: true, wet: false }, { night: true, wet: true }, { night: false, wet: true }]) {
      expect(roadMaterial(look)!.uniforms.uBase.value).toBe(asphaltGrey(look));
      expect(roadFill(look).color.r).toBe(asphaltGrey(look));
    }
  });

  it('are written in one place', () => {
    const hex = [ASPHALT_DRY, ASPHALT_WET, RAIL_LINE, RAIL_FACE, RAIL_FACE_DARK_SKY].map((c) => `0x${c.toString(16)}`);
    const dir = new URL('../src/render/', import.meta.url);
    for (const f of readdirSync(dir)) {
      if (f === 'surfaceColors.ts') continue;
      const text = readFileSync(new URL(f, dir), 'utf8').toLowerCase();
      for (const h of hex) expect(text.includes(h), `${h} in ${f}`).toBe(false);
    }
  });
});

describe('the road and the rails of a track', () => {
  it('Monaco: the road in the open and in the tunnel are one grey; in the rain only the open road is wet', () => {
    const t = track('monaco');
    const [dry, wet] = [{}, { wet: true }].map((c) => {
      const g = buildTrackModel(t, 'verde', c);
      return [ROAD_SURFACE, ROAD_COVERED].map((n) => (g.getObjectByName(n) as THREE.Mesh).material);
    });
    expect(dry).toEqual([roadFill(), roadFill()]);
    expect(wet[0]).toBe(roadFill({ wet: true }));
    expect(wet[1]).toBe(roadFill());
  });

  it('nothing black comes up to the asphalt of a bridge: no line across the road where the deck ends', () => {
    const t = track('suzuka');
    const g = buildTrackModel(t, 'verde');
    const [span] = bridgeSpans(t), n = t.samples.length;
    const solid = (g.getObjectByName('bridges')!.children as THREE.Mesh[]).filter((o) => o.material === FILL);
    expect(solid.length).toBe(1);
    const p = solid[0].geometry.attributes.position;
    for (const i of [span.first, (span.first + span.count - 1) % n]) {
      const s = t.samples[i];
      let across = 0;
      for (let v = 0; v < p.count; v += 3) {
        // the triangles that stand across the road at this sample
        const at = [0, 1, 2].map((k) => ({ x: p.getX(v + k) - s.x, y: p.getY(v + k) - s.y, z: p.getZ(v + k) - s.z }));
        if (at.some((q) => Math.abs(q.x * s.tx + q.z * s.tz) > 0.01 || Math.hypot(q.x, q.z) > 30)) continue;
        across++;
        for (const q of at) expect(q.y).toBeLessThan(-0.05);
      }
      expect(across).toBe(2);
    }
  });

  it('the barriers of Monaco and the parapets of Suzuka wear the same rail: a light beam over a dark foot', () => {
    for (const key of ['monaco', 'suzuka']) {
      const faces: THREE.Mesh[] = [];
      let lines = 0;
      buildTrackModel(track(key), 'verde', { sky: true }).traverse((o) => {
        if (o instanceof THREE.Mesh && (o.material as THREE.MeshBasicMaterial).map) faces.push(o);
        if (o instanceof THREE.LineSegments && o.material === RAIL_LINES) lines++;
      });
      expect(faces.length, key).toBe(1);
      expect(lines, key).toBe(1);
      expect(faces[0].material).not.toBe(FILL);
      const { position: p, uv } = faces[0].geometry.attributes;
      expect(uv.count).toBe(p.count);
      // the picture stands upright on every face: its top is above its foot
      for (let v = 0; v < p.count; v += 6) {
        expect([2, 4, 5].map((k) => uv.getY(v + k))).toEqual([1, 1, 1]);
        // (a rail that goes into the ground keeps its beam where the others have it: the same metres for the same grey)
        expect((p.getY(v + 5) - p.getY(v)) / (1 - uv.getY(v)), `${key}: height of the rail`).toBeCloseTo(key === 'monaco' ? 1.02 : PARAPET, 3);
        if (!(p.getY(v + 5) > p.getY(v) + 0.9 && p.getY(v + 2) > p.getY(v + 1) + 0.9)) throw new Error(`${key}: face ${v / 6} is upside down`);
      }
    }
    const day = railProfile(true), night = railProfile(false);
    expect(day[0]).toBeLessThan(ASPHALT_DRY & 255);
    expect(day[day.length - 1]).toBe(RAIL_FACE & 255);
    expect(night[night.length - 1]).toBe(RAIL_FACE_DARK_SKY & 255);
  });
});
