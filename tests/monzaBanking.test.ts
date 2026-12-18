import { describe, expect, it } from 'vitest';
import { Track } from '../src/track/track';
import { TRACK_MONZA } from '../src/track/monza';
import { buildBankingGeometry, joinPolylines } from '../src/track/banking';

/** the old banking must never sit on the asphalt: away from it, or high enough to drive under */
describe('Monza old banking', () => {
  const track = new Track(TRACK_MONZA);
  const lines = TRACK_MONZA.features!.banking!;
  const geo = buildBankingGeometry(track, lines);

  // horizontal distance to the road centreline and road height there
  const road = (x: number, z: number) => {
    const q = track.closestFar(x, z, 200);
    const s = track.samples[q.index];
    return { d: Math.hypot(x - s.x, z - s.z), hw: s.hw, y: s.y };
  };

  it('the OSM lines form one continuous oval (minus the shared main straight)', () => {
    expect(joinPolylines(lines)).toHaveLength(1);
  });

  it('stays clear of the road surface (horizontally or with > 5 m clearance)', () => {
    let checked = 0, bridged = 0;
    const bad: string[] = [];
    for (const { a0, b0, a1, b1 } of geo.quads) {
      for (let u = 0; u <= 4; u++) {
        for (let v = 0; v <= 4; v++) {
          const t = u / 4, w = v / 4;
          const p = [0, 1, 2].map((k) => (a0[k] * (1 - t) + b0[k] * t) * (1 - w) + (a1[k] * (1 - t) + b1[k] * t) * w);
          const r = road(p[0], p[2]);
          checked++;
          if (r.d < r.hw + 3) {
            if (p[1] - r.y > 5) bridged++;
            else bad.push(`(${p[0].toFixed(0)}, ${p[2].toFixed(0)}) d=${r.d.toFixed(1)} dy=${(p[1] - r.y).toFixed(1)}`);
          }
        }
      }
    }
    expect(bad.slice(0, 10)).toEqual([]);
    expect(checked).toBeGreaterThan(1000);
    // the road course passes under the oval (Serraglio underpass): there is a bridge
    expect(bridged).toBeGreaterThan(0);
  });

  it('puts no supports on the road', () => {
    expect(geo.pillars.length).toBeGreaterThan(0);
    for (const { base } of geo.pillars) {
      const r = road(base[0], base[2]);
      expect(r.d).toBeGreaterThan(r.hw + 3);
    }
  });

  it('keeps most of the oval (only the junctions with the straight are trimmed)', () => {
    let osm = 0, drawn = 0;
    for (const l of lines) for (let i = 0; i + 1 < l.length; i++) osm += Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
    for (const { a0, b0 } of geo.quads) drawn += Math.hypot(b0[0] - a0[0], b0[2] - a0[2]);
    console.log(`Monza banking: ${drawn.toFixed(0)} of ${osm.toFixed(0)} m drawn, ${geo.pillars.length} pillars`);
    expect(drawn / osm).toBeGreaterThan(0.9);
  });
});
