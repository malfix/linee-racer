import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Track, TRACK_ANELLO, type TrackData } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { brakeBoards, findCorners } from '../src/track/corners';
import {
  BRIDGE_CLEAR, CLEAR_OPEN, CLEAR_WALLED, footprints, LANDMARK_CLEAR, LANDMARK_RADIUS, landmarkKinds, roadGap, sitePoint, tracksidePlan,
  type Site, type TracksidePlan,
} from '../src/track/trackside';
import { buildTrackside, TRACKSIDE, TRACKSIDE_DETAIL } from '../src/render/trackside';
import { buildTerrain } from '../src/render/terrain';
import { QUALITY_LEVELS } from '../src/render/quality';

/** a track as the editor saves one: no scenery, no hints, just points and a width */
const EDITOR: TrackData = {
  name: 'Prova',
  width: 11,
  points: [
    { x: 0, z: 0 }, { x: 0, z: 400 }, { x: 60, z: 620 }, { x: 260, z: 700 }, { x: 420, z: 560 }, { x: 380, z: 380 }, { x: 520, z: 260 },
    { x: 760, z: 300 }, { x: 860, z: 140 }, { x: 760, z: -40 }, { x: 520, z: -20 }, { x: 420, z: -200 }, { x: 200, z: -260 }, { x: 40, z: -160 },
  ],
};
const EDITOR_STREET: TrackData = { ...EDITOR, name: 'Prova in città', walls: true };

const ALL: { key: string; data: TrackData }[] = [
  ...TRACKS.map((t) => ({ key: t.key, data: t.data })),
  { key: 'editor', data: EDITOR },
  { key: 'editor-street', data: EDITOR_STREET },
  { key: 'anello', data: TRACK_ANELLO },
];

/** one Track and one plan per circuit for the whole file: building them is the slow part */
const cache = new Map<string, { track: Track; plan: TracksidePlan }>();
function planOf(key: string): { track: Track; plan: TracksidePlan } {
  let c = cache.get(key);
  if (!c) {
    const track = new Track(ALL.find((t) => t.key === key)!.data);
    c = { track, plan: tracksidePlan(track) };
    cache.set(key, c);
  }
  return c;
}

/**
 * Distance from (x, z) to the edge of the nearest road, measured here against
 * the centreline as a polyline (every segment of the lap, not the plan's own
 * spatial index): the test must not share the placement's arithmetic.
 */
function edgeDistance(track: Track, x: number, z: number): number {
  const S = track.samples, n = S.length;
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[(i + 1) % n];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z) - (a.hw + (b.hw - a.hw) * t);
    if (d < best) best = d;
  }
  return best;
}

const sitesOf = (plan: TracksidePlan): Site[] => [
  ...plan.chevrons, ...plan.marshals,
  ...plan.spans.map((s) => ({ i: s.i, side: 1, lat: s.lat })),
];

describe('trackside: where things stand', () => {
  it('every footprint is clear of the driveable corridor, on every part of the lap', () => {
    for (const { key } of ALL) {
      const { track, plan } = planOf(key);
      for (const f of footprints(track, plan)) {
        const d = edgeDistance(track, f.x, f.z) - f.r;
        if (f.what in LANDMARK_RADIUS) {
          expect(d, `${key}: ${f.what} near a road`).toBeGreaterThan(LANDMARK_CLEAR - 1);
        } else if (track.hasWalls) {
          // behind the face of the barrier (0.6 m beyond the road edge): a car cannot get there
          expect(d, `${key}: ${f.what} in front of the barrier`).toBeGreaterThan(0.6 + CLEAR_WALLED - 0.1);
        } else {
          // open track: beyond the kerbs (1.2 m), the paved strip (1.5 m) and the marker posts (5 m)
          expect(d, `${key}: ${f.what} on the run-off`).toBeGreaterThan(CLEAR_OPEN - 0.15);
        }
      }
    }
  }, 120_000);

  it('nothing in a tunnel, at a bridge or on the old banking', () => {
    for (const { key } of ALL) {
      const { track, plan } = planOf(key);
      const S = track.samples;
      for (const site of sitesOf(plan)) expect(track.inTunnel(S[site.i].s), `${key}: a prop in a tunnel`).toBe(false);
      for (const run of [...plan.fences, ...plan.tyres]) {
        for (let k = 0; k < run.count; k++) expect(track.inTunnel(S[(run.from + k * run.step) % S.length].s), `${key}: a run in a tunnel`).toBe(false);
      }
      const prints = footprints(track, plan);
      for (const c of track.crossings) {
        for (const f of prints) expect(Math.hypot(f.x - c.x, f.z - c.z), `${key}: ${f.what} at a bridge`).toBeGreaterThanOrEqual(BRIDGE_CLEAR);
      }
      for (const line of track.data.features?.banking ?? []) {
        for (const [px, pz] of line) {
          for (const f of prints) expect(Math.hypot(f.x - px, f.z - pz), `${key}: ${f.what} on the banking`).toBeGreaterThanOrEqual(25);
        }
      }
    }
  }, 120_000);

  it('tunnels and bridges are really put to the test (Monaco, Suzuka)', () => {
    expect(planOf('monaco').track.data.tunnels?.length).toBeGreaterThan(0);
    expect(planOf('suzuka').track.crossings.length).toBeGreaterThan(0);
    // the fence of Monaco stops at the tunnel and goes on after it
    const { track, plan } = planOf('monaco');
    const covered = new Set<number>();
    for (const run of plan.fences) for (let k = 0; k < run.count; k++) covered.add((run.from + k * run.step) % track.samples.length);
    const inside = track.samples.filter((s, i) => track.inTunnel(s.s) && covered.has(i));
    expect(inside.length).toBe(0);
    expect(covered.size * 2).toBeGreaterThan(track.samples.length * 0.5);
  });

  it('counts stay within bounds on every track', () => {
    for (const { key } of ALL) {
      const { track, plan } = planOf(key);
      const L = track.length;
      const corners = findCorners(track);
      expect(plan.chevrons.length, `${key}: chevrons`).toBeLessThanOrEqual(6 * corners.length);
      expect(plan.marshals.length, `${key}: marshal posts`).toBeLessThanOrEqual(Math.ceil(L / 250));
      if (L > 1500) expect(plan.marshals.length, `${key}: marshal posts`).toBeGreaterThanOrEqual(Math.floor(L / 900));
      expect(plan.spans.length, `${key}: footbridges`).toBeLessThanOrEqual(3);
      expect(plan.landmarks.length, `${key}: landmarks`).toBeLessThanOrEqual(landmarkKinds(track.name).length);
      if (track.hasWalls) {
        expect(plan.tyres.length, `${key}: tyre walls on a street circuit`).toBe(0);
        expect(plan.fences.length, `${key}: fences`).toBeGreaterThan(0);
      } else {
        expect(plan.fences.length, `${key}: fences on an open track`).toBe(0);
      }
      const tyreM = plan.tyres.reduce((m, r) => m + r.count * 4, 0);
      expect(tyreM, `${key}: tyre walls (m)`).toBeLessThan(L * 0.6);
    }
  });

  it('every real circuit gets its corners marked and most of its landmarks; the editor\'s tracks get the generic set', () => {
    for (const t of TRACKS) {
      const { track, plan } = planOf(t.key);
      expect(plan.chevrons.length, `${t.key}: chevrons`).toBeGreaterThanOrEqual(6);
      const kinds = landmarkKinds(track.name);
      expect(plan.landmarks.length, `${t.key}: landmarks`).toBeGreaterThanOrEqual(Math.ceil(kinds.length * 0.6));
      expect(plan.landmarks.map((l) => l.kind)).toEqual(kinds.filter((k, m) => plan.landmarks.some((l, j) => l.kind === k && j <= m)));
    }
    for (const key of ['editor', 'editor-street']) {
      const { track, plan } = planOf(key);
      expect(landmarkKinds(track.name)).toEqual(['tower', 'hangar', 'mast']);
      expect(plan.landmarks.length, key).toBeGreaterThanOrEqual(2);
      expect(plan.chevrons.length, key).toBeGreaterThan(4);
      expect(plan.marshals.length, key).toBeGreaterThan(2);
    }
    // two circuits do not get the same set
    const sets = new Set(TRACKS.map((t) => landmarkKinds(t.data.name).join()));
    expect(sets.size).toBeGreaterThan(TRACKS.length * 0.8);
  });

  it('the same track gives the same plan (no clock, no Math.random)', () => {
    for (const key of ['spa', 'singapore', 'monza', 'editor']) {
      const again = tracksidePlan(new Track(ALL.find((t) => t.key === key)!.data));
      expect(again).toEqual(planOf(key).plan);
    }
  });

  it('chevron boards stand on the outside of a corner, tyre walls too', () => {
    for (const { key } of ALL) {
      const { track, plan } = planOf(key);
      const L = track.length;
      const corners = findCorners(track);
      const inCorner = (i: number, slack: number) => corners.find((c) => {
        const from = c.startS - slack, len = ((c.endS - c.startS + L) % L) + 2 * slack;
        return ((track.samples[i].s - from + 2 * L) % L) <= len;
      });
      for (const site of plan.chevrons) {
        const c = inCorner(site.i, 1);
        expect(c, `${key}: a chevron on a straight`).toBeDefined();
        expect(site.side, `${key}: a chevron on the inside`).toBe(-c!.dir);
      }
      for (const run of plan.tyres) {
        const c = inCorner((run.from + Math.floor(run.count / 2) * run.step) % track.samples.length, 14);
        expect(c, `${key}: a tyre wall on a straight`).toBeDefined();
        expect(run.side, `${key}: a tyre wall on the inside`).toBe(-c!.dir);
      }
    }
  });

  it('marshal posts and footbridges keep off the brake boards and the grid', () => {
    for (const { key } of ALL) {
      const { track, plan } = planOf(key);
      const L = track.length;
      const boards = brakeBoards(track);
      const apart = (a: number, b: number) => Math.min((a - b + L) % L, (b - a + L) % L);
      for (const m of plan.marshals) {
        const s = track.samples[m.i].s;
        expect(apart(s, 0), `${key}: a marshal post on the grid`).toBeGreaterThan(50);
        for (const b of boards) if (b.side === m.side) expect(apart(s, b.s), `${key}: a marshal post at a brake board`).toBeGreaterThan(10);
      }
      for (const sp of plan.spans) {
        expect(apart(track.samples[sp.i].s, 0), `${key}: a footbridge on the start straight`).toBeGreaterThan(300);
        // a footbridge crosses straight road
        expect(Math.abs(track.samples[sp.i].k), `${key}: a footbridge in a bend`).toBeLessThan(1 / 150);
      }
    }
  });

  it('roadGap agrees with the distance to the polyline', () => {
    const { track } = planOf('spa');
    for (const [i, lat] of [[100, 9], [900, -20], [2000, 3], [3000, -7.5]] as const) {
      const [x, z] = sitePoint(track, { i, side: Math.sign(lat), lat: Math.abs(lat) });
      expect(Math.abs(roadGap(track, x, z) - edgeDistance(track, x, z))).toBeLessThan(0.2);
    }
    expect(roadGap(track, 1e6, 1e6, 40)).toBe(40);
  });
});

/**
 * A point-mass speed profile round the lap: cornering at 1.3 g, braking at
 * 1.1 g, accelerating at 0.5 g, 80 m/s at most. Crude, but it tells a
 * braking zone from a stretch taken flat.
 */
function speedProfile(track: Track): Float64Array {
  const S = track.samples, n = S.length, ds = track.length / n;
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(80, Math.sqrt((1.3 * 9.81) / Math.max(1e-6, Math.abs(S[i].k))));
  for (let pass = 0; pass < 2; pass++) {
    for (let m = 2 * n; m > 0; m--) {
      const i = m % n, p = (m - 1) % n;
      v[p] = Math.min(v[p], Math.sqrt(v[i] * v[i] + 2 * 1.1 * 9.81 * ds));
    }
    for (let m = 0; m < 2 * n; m++) {
      const i = m % n, q = (m + 1) % n;
      v[q] = Math.min(v[q], Math.sqrt(v[i] * v[i] + 2 * 0.5 * 9.81 * ds));
    }
  }
  return v;
}

describe('trackside: brake boards and braking zones', () => {
  it('a brake board stands before the braking, not after it: speed is still to be shed at nearly all of them', () => {
    let boards = 0, before = 0;
    for (const t of TRACKS) {
      const track = new Track(t.data);
      const v = speedProfile(track);
      const n = track.samples.length;
      let here = 0, good = 0;
      for (const b of brakeBoards(track)) {
        const at = v[track.indexAtS(b.s)];
        // the slowest point of the corner the board announces: within 120 m of its turn-in
        let slow = Infinity;
        const i0 = track.indexAtS((b.s + b.distance) % track.length);
        for (let k = 0; k < 60; k++) slow = Math.min(slow, v[(i0 + k) % n]);
        here++;
        if (at > slow + 3) good++;
      }
      boards += here;
      before += good;
      expect(good / here, `${t.key}: boards before a braking zone`).toBeGreaterThan(0.7);
    }
    expect(before / boards).toBeGreaterThan(0.9);
  }, 60_000);
});

describe('trackside: the drawing', () => {
  it('two groups, a handful of draw calls, a bounded number of lines and triangles, quick to build', () => {
    for (const { key } of ALL) {
      const { track, plan } = planOf(key);
      const t0 = performance.now();
      const g = buildTrackside(track, undefined, plan);
      const ms = performance.now() - t0;
      expect(g.getObjectByName(TRACKSIDE), key).toBeDefined();
      expect(g.getObjectByName(TRACKSIDE_DETAIL), key).toBeDefined();
      let calls = 0, lines = 0, tris = 0;
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
        calls++;
        const p = o.geometry.attributes.position;
        for (let k = 0; k < p.array.length; k++) if (!Number.isFinite(p.array[k])) throw new Error(`${key}: a coordinate is not a number`);
        if (o instanceof THREE.LineSegments) lines += p.count / 2;
        else tris += p.count / 3;
      });
      // fill and lines of each group, the beacons, the reflective signs and the start lamps
      expect(calls, `${key}: draw calls`).toBeLessThanOrEqual(7);
      expect(lines, `${key}: lines`).toBeLessThan(14_000);
      expect(tris, `${key}: triangles`).toBeLessThan(6_000);
      expect(ms, `${key}: slow to build`).toBeLessThan(400);
    }
  }, 120_000);

  it('no fill or line below the height of a car over the corridor (the gantry and the footbridges pass above it)', () => {
    for (const key of ['monza', 'monaco', 'spa', 'singapore', 'suzuka', 'editor', 'editor-street']) {
      const { track, plan } = planOf(key);
      const g = buildTrackside(track, undefined, plan);
      const margin = track.hasWalls ? 0.6 : CLEAR_OPEN - 0.5;
      let hint = 40;
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
        const p = o.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const q = track.closestFar(p.getX(k), p.getZ(k), hint);
          hint = track.lastFarDistance + 30;
          const off = Math.abs(q.lateral) - track.halfWidth(q.index);
          if (off > margin) continue;
          // over the road: only what hangs well above a car
          expect(p.getY(k) - track.samples[q.index].y, `${key}: something low over the road`).toBeGreaterThan(3.2);
        }
      });
    }
  }, 60_000);

  it('stands on the ground: tyre walls and landmarks follow the terrain on a hilly circuit', () => {
    const { track, plan } = planOf('spa');
    const xs = track.samples.map((s) => s.x), zs = track.samples.map((s) => s.z);
    const b = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
    const { heightAt } = buildTerrain(track, b);
    const g = buildTrackside(track, heightAt, plan);
    // tyre walls (uprights of 1.1 m) stand on the ground; legs and towers (6 m and more) start at it or below
    let tyres = 0, tall = 0, worstTyre = 0, worstTall = -Infinity;
    g.traverse((o) => {
      if (!(o instanceof THREE.LineSegments)) return;
      const p = o.geometry.attributes.position;
      for (let k = 0; k + 1 < p.count; k += 2) {
        if (Math.abs(p.getX(k) - p.getX(k + 1)) > 1e-3 || Math.abs(p.getZ(k) - p.getZ(k + 1)) > 1e-3) continue;
        const len = Math.abs(p.getY(k) - p.getY(k + 1));
        const d = Math.min(p.getY(k), p.getY(k + 1)) - heightAt(p.getX(k), p.getZ(k));
        if (Math.abs(len - 1.1) < 1e-3) { tyres++; worstTyre = Math.max(worstTyre, Math.abs(d)); }
        else if (len > 6 && d < 2) { tall++; worstTall = Math.max(worstTall, d); }
      }
    });
    expect(tyres).toBeGreaterThan(50);
    expect(worstTyre, 'tyre wall off the ground (m)').toBeLessThan(0.05);
    expect(tall).toBeGreaterThan(6);
    expect(worstTall, 'highest foot of a leg above the ground (m)').toBeLessThan(0.05);
  }, 60_000);

  it('the lowest quality step leaves the detail out, the others draw it', () => {
    expect(QUALITY_LEVELS[QUALITY_LEVELS.length - 1].detail).toBe(false);
    for (const l of QUALITY_LEVELS.slice(0, -1)) expect(l.detail).toBe(true);
  });
});

describe('trackside: per-track counts', () => {
  it('prints the table (information)', () => {
    const rows = ALL.map(({ key }) => {
      const { track, plan } = planOf(key);
      const g = buildTrackside(track, undefined, plan);
      let lines = 0, tris = 0;
      g.traverse((o) => {
        if (o instanceof THREE.LineSegments) lines += o.geometry.attributes.position.count / 2;
        else if (o instanceof THREE.Mesh) tris += o.geometry.attributes.position.count / 3;
      });
      const m = (runs: { count: number; step: number }[]) => Math.round(runs.reduce((a, r) => a + (r.count - 1) * r.step * 2, 0));
      return `${key.padEnd(14)} chevrons ${String(plan.chevrons.length).padStart(3)}  marshals ${String(plan.marshals.length).padStart(2)}  spans ${plan.spans.length}  tyres ${String(m(plan.tyres)).padStart(5)} m  fence ${String(m(plan.fences)).padStart(5)} m  landmarks ${plan.landmarks.map((l) => l.kind).join(',').padEnd(34)} lines ${String(lines).padStart(5)}  tris ${String(tris).padStart(5)}`;
    });
    // VITE_TRACKSIDE_TABLE=1 npx vitest run tests/trackside.test.ts --disable-console-intercept
    if (import.meta.env.VITE_TRACKSIDE_TABLE) console.log(`\n${rows.join('\n')}`);
    expect(rows.length).toBe(ALL.length);
  }, 120_000);
});
