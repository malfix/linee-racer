import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { Track, type TrackData } from '../src/track/track';
import { allTracks } from '../src/tracks';
import { buildTrackModel } from '../src/render/trackModel';
import { bridgeSpans, onBridge } from '../src/render/bridge';
import { ELEVATION_STYLES } from '../src/render/elevationStyles';
import { GROUND, groundBesideRoad, groundOverRoad } from './helpers/groundOverRoad';

/**
 * Tracks as the editor makes them, with what a real circuit rarely has all at
 * once: hairpins tighter than the 10 m grid of the landscape, stretches side
 * by side at different heights, steep climbs, a narrow and a wide road, a dip
 * below height zero.
 */
const CUSTOM: { key: string; data: TrackData }[] = [
  {
    key: 'custom-tornanti',
    data: {
      name: 'Tornanti', width: 8,
      points: [
        { x: 0, z: 0, y: 0 }, { x: 0, z: 160, y: 6 }, { x: 14, z: 190, y: 9 }, { x: 28, z: 160, y: 12 },
        { x: 28, z: 40, y: 20 }, { x: 44, z: 12, y: 23 }, { x: 60, z: 40, y: 26 }, { x: 60, z: 200, y: 34 },
        { x: 100, z: 260, y: 30 }, { x: 180, z: 240, y: 18 }, { x: 200, z: 120, y: 8 }, { x: 150, z: -40, y: 2 },
        { x: 60, z: -70, y: 0 },
      ],
    },
  },
  {
    key: 'custom-largo',
    data: {
      name: 'Largo', width: 20,
      points: [
        { x: 0, z: 0, y: 10 }, { x: 120, z: 30, y: 0 }, { x: 240, z: 0, y: 14 }, { x: 290, z: 60, y: 22 },
        { x: 250, z: 110, y: 12, w: 8 }, { x: 180, z: 90, y: 16, w: 8 }, { x: 150, z: 140, y: 4 }, { x: 200, z: 200, y: 0 },
        { x: 120, z: 250, y: 18 }, { x: 30, z: 210, y: 6 }, { x: -30, z: 120, y: 15 },
      ],
    },
  },
  {
    // a straight along a line of the landscape grid, its edges on the lines next to it (17 m of asphalt + 1.5 m each side)
    key: 'custom-griglia',
    data: {
      name: 'Griglia', width: 17,
      points: [
        { x: 0, z: 0, y: 3 }, { x: 0, z: 100, y: 5 }, { x: 0, z: 200, y: 3 }, { x: 0, z: 300, y: 8 }, { x: 40, z: 360, y: 8 },
        { x: 120, z: 300, y: 2 }, { x: 120, z: 100, y: 0 }, { x: 80, z: -40, y: 4 },
      ],
    },
  },
];

function everyTrack(): { key: string; data: TrackData }[] {
  return [...allTracks().map((e) => ({ key: e.key, data: e.data })), ...CUSTOM];
}

/** tunnels and bridges have something else beside the road (walls, parapets, a cutting far below) */
function notOpenGround(track: Track): (i: number) => boolean {
  const spans = track.hasWalls ? [] : bridgeSpans(track);
  const S = track.samples, n = S.length;
  return (i) => onBridge(spans, i, n) || track.inTunnel(S[i].s) || track.inTunnel(S[(i + 1) % n].s) || track.inTunnel(S[(i - 1 + n) % n].s);
}

describe('the ground and the road', () => {
  // What the player sees is the ground triangles, not the height they were
  // made from: this looks at the drawn meshes, point by point over the asphalt.
  it('on every track the drawn ground never covers the asphalt, and reaches its edge without a hole', () => {
    const rows: string[] = [];
    const covered: string[] = [], holed: string[] = [], stepped: string[] = [];
    for (const e of everyTrack()) {
      const track = new Track(e.data);
      const model = buildTrackModel(track, 'verde');
      const c = groundOverRoad(track, model);
      const v = groundBesideRoad(track, model, notOpenGround(track));
      rows.push(`${e.key.padEnd(16)} on the road: ${String(c.bad).padStart(5)} of ${String(c.points).padStart(7)} points, ${c.metres.toFixed(0).padStart(4)} m in ${String(c.runs.length).padStart(2)} stretches, `
        + `worst ${c.worst === -Infinity ? 'none' : c.worst.toFixed(2) + ' m at s=' + c.worstS.toFixed(0)}; beside it: ${v.holes} holes in ${v.points} points, ${v.loose} of ${v.corners} corners not joined, ${((100 * v.uneven) / v.verge).toFixed(1)}% of the verge uneven`);
      expect(c.points, e.key).toBeGreaterThan(50_000);
      expect(v.points, e.key).toBeGreaterThan(5_000);
      const ground = model.getObjectByName(GROUND)!;
      expect(ground.userData.uncut, `${e.key}: grid triangles that could not be cut`).toBe(0);
      // about one more triangle per metre of road: the scene must not grow heavier than that
      const f = track.terrain;
      const triangles = (ground as THREE.Mesh).geometry.index!.count / 3;
      expect(triangles - (f.nx - 1) * (f.nz - 1) * 2, `${e.key}: triangles added`).toBeLessThan(2 * track.length);
      // beside the asphalt the ground is level with it (steep ground is drawn as rock):
      // only between two stretches at different heights it cannot be
      expect(v.uneven / v.verge, `${e.key}: verge not level with the road`).toBeLessThan(0.1);
      if (c.bad) covered.push(`${e.key}: ${c.metres.toFixed(0)} m, up to ${c.worst.toFixed(2)} m over the road at s=${c.worstS.toFixed(0)}`);
      if (v.holes) holed.push(`${e.key}: ${v.holes} points, first at s=${v.holeS.toFixed(0)}`);
      if (v.loose) stepped.push(`${e.key}: ${v.loose} corners, first at s=${v.looseS.toFixed(0)}`);
    }
    console.log(rows.join('\n'));
    expect(covered, 'ground over the asphalt').toEqual([]);
    expect(holed, 'holes in the ground beside the road').toEqual([]);
    expect(stepped, 'ground not joined to the edge of the asphalt').toEqual([]);
  }, 120_000);

  it('with every ground style', () => {
    for (const e of CUSTOM) {
      const track = new Track(e.data);
      for (const style of ELEVATION_STYLES) {
        const model = buildTrackModel(track, style);
        expect(groundOverRoad(track, model).bad, `${e.key}, ${style}`).toBe(0);
        expect(groundBesideRoad(track, model, notOpenGround(track)).holes, `${e.key}, ${style}`).toBe(0);
      }
    }
  });
});
