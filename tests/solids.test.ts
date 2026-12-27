import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Car, type CarInput } from '../src/physics/car';
import { carById } from '../src/realCars/catalogue';
import { Sim } from '../src/sim';
import { Autopilot, AI_TICK_STEPS } from '../src/ai/autopilot';
import { Track, type TrackData } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { type Plot, plotGap, plotsMeet, PIT_CLEAR, sceneryOf, STAND_CLEAR, BLOCK_CLEAR, TREE_CLEAR, offPlot } from '../src/track/scenery';
import { SOLID_CLEAR, type Solids, solidsOf } from '../src/track/solids';
import { roadGap, sitePoint, tracksideOf, TYRE_DEPTH, TYRE_LAT } from '../src/track/trackside';
import { twinRoads } from '../src/track/twinRoads';
import { buildTrackModel, TALL, TwinView } from '../src/render/trackModel';
import { TRACKSIDE_DETAIL } from '../src/render/trackside';
import { backBeside, DRAWN_TRACKS, randomTracks } from './helpers/drawnTracks';
import { edgeGap, nearestApproach } from './helpers/roadAudit';

const DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const ALL: { key: string; data: TrackData }[] = [...TRACKS.map(({ key, data }) => ({ key, data })), ...DRAWN_TRACKS];

const tracks = new Map<string, Track>();
const trackOf = (key: string): Track => {
  let t = tracks.get(key);
  if (!t) tracks.set(key, (t = new Track(ALL.find((e) => e.key === key)!.data)));
  return t;
};
const OPEN = ALL.map((t) => t.key).filter((k) => !trackOf(k).hasWalls);

describe('nothing stands on a road', () => {
  // measured on the finished drawing, against every stretch of the lap: see tests/helpers/roadAudit.ts
  for (const { key } of ALL) {
    it(`${key}: nothing drawn beside the road reaches it`, () => {
      const track = trackOf(key);
      const model = buildTrackModel(track);
      for (const o of model.children) {
        if (!o.userData[TALL] || o.name === 'bridges') continue; // (the deck of a bridge is a road)
        const w = nearestApproach(track, o);
        // the brake boards are the nearest: 3 m from the edge of an open road, 1 m on a street circuit, whose barrier stands at 0.6 m
        expect(w.gap, `${o.name || o.type} at ${w.x.toFixed(0)}, ${w.z.toFixed(0)}, near ${track.samples[w.sample]?.s.toFixed(0)} m`)
          .toBeGreaterThan(track.hasWalls ? 0.6 : 2.8);
      }
    }, 60_000);
  }

  it('the plans: every footprint keeps its distance from every road, and off the others', () => {
    for (const { key } of ALL) {
      const track = trackOf(key), plan = sceneryOf(track);
      for (const s of plan.stands) expect(plotGap(track, s), `${key}: a grandstand`).toBeGreaterThanOrEqual(STAND_CLEAR);
      for (const s of plan.pits) expect(plotGap(track, s), `${key}: the pits`).toBeGreaterThanOrEqual(PIT_CLEAR);
      for (const s of plan.blocks) expect(plotGap(track, s), `${key}: a block`).toBeGreaterThanOrEqual(BLOCK_CLEAR);
      for (const t of plan.trees) expect(roadGap(track, t.x, t.z), `${key}: a tree`).toBeGreaterThanOrEqual(TREE_CLEAR);
      const plots: Plot[] = [...plan.stands, ...plan.blocks];
      plots.forEach((a, i) => {
        for (const b of [...plots.slice(i + 1), ...plan.pits]) expect(plotsMeet(a, b, 1), `${key}: two buildings in one place`).toBe(false);
      });
      for (const t of [...plan.trees, ...plan.poles]) for (const p of [...plots, ...plan.pits]) expect(offPlot(p, t.x, t.z), `${key}: a tree or a pole in a building`).toBeGreaterThan(0.9);
    }
  }, 60_000);

  it('every real circuit keeps its grandstands: they are moved or cut, not thrown away', () => {
    for (const { key, data } of TRACKS) {
      if (data.scenery === 'monaco') continue;
      const { stands, pits } = sceneryOf(trackOf(key));
      expect(stands.length, key).toBeGreaterThanOrEqual(3);
      expect(stands.reduce((m, s) => m + s.length, 0), `${key}: metres of stands`).toBeGreaterThan(200);
      if (data.scenery !== 'monza') expect(pits.length, `${key}: garages`).toBeGreaterThanOrEqual(6);
    }
  });

  /** how near any solid comes to the edge of any road (m) */
  const leastGap = (track: Track, so: Solids): number => {
    let least = Infinity;
    for (let k = 0; k < so.count; k++) {
      const parts = Math.ceil(Math.hypot(so.x1[k] - so.x0[k], so.z1[k] - so.z0[k])) + 1;
      for (let m = 0; m <= parts; m++) {
        const t = m / parts;
        least = Math.min(least, roadGap(track, so.x0[k] + (so.x1[k] - so.x0[k]) * t, so.z0[k] + (so.z1[k] - so.z0[k]) * t) - so.r[k]);
      }
    }
    return least;
  };

  it('every solid is out of reach of a car on the road (what lets the physics skip them there)', () => {
    for (const key of OPEN) {
      const track = trackOf(key), so = solidsOf(track);
      expect(so.count, key).toBeGreaterThan(5);
      expect(leastGap(track, so), key).toBeGreaterThan(SOLID_CLEAR);
    }
  }, 60_000);

  it('nor on any lap a player may draw: a way back right beside the start, random laps, laps that cross themselves', () => {
    const cases: [string, TrackData][] = [];
    for (const width of [8, 11, 14]) for (let apart = width + 1; apart <= width + 26; apart += 1.5) cases.push([`${width} m wide, ${apart} m apart`, backBeside(apart, width)]);
    for (const crossed of [false, true]) randomTracks(60, crossed).forEach((data, k) => cases.push([`random ${crossed ? 'crossed ' : ''}${k}`, data]));
    for (const [what, data] of cases) {
      const track = new Track(data);
      if (track.hasWalls || track.bridges.length) continue;
      expect(leastGap(track, solidsOf(track)), what).toBeGreaterThan(SOLID_CLEAR);
    }
  }, 120_000);

  it('the start gantry stands on two legs where there is room, on one where another stretch runs beside the start', () => {
    for (const { key } of TRACKS) expect(tracksideOf(trackOf(key)).gantry?.legs.length, key).toBe(2);
    for (const apart of [15, 16, 17, 18, 21]) {
      const track = new Track(backBeside(apart)), g = tracksideOf(track).gantry!, half = track.halfWidth(0);
      expect(g.legs.length, `${apart} m`).toBe(1);
      // the beam still spans the whole road, and rests on the leg
      expect(g.from).toBeLessThanOrEqual(-half);
      expect(g.to).toBeGreaterThanOrEqual(half);
      expect(g.legs[0] === g.from || g.legs[0] === g.to).toBe(true);
      const [x, z] = sitePoint(track, { i: 0, side: 1, lat: g.legs[0] });
      expect(roadGap(track, x, z)).toBeGreaterThan(SOLID_CLEAR);
      const w = nearestApproach(track, buildTrackModel(track).children.find((c) => c.getObjectByName('trackside'))!);
      expect(w.gap, `${apart} m: drawn at ${w.x.toFixed(0)}, ${w.z.toFixed(0)}`).toBeGreaterThan(2.8);
    }
  }, 60_000);
});

describe('two stretches of a street circuit in one place (Baku, the avenue by the sea; a drawn figure of eight)', () => {
  for (const key of ['baku', 'otto-street']) it(`${key}: whoever drives on one of them sees no barrier of the other on their road, and their own where it stops them`, () => {
    const track = trackOf(key), S = track.samples;
    const twins = twinRoads(track)!;
    expect(twins).not.toBeNull();
    const model = buildTrackModel(track);
    const view = new TwinView(track, model);
    view.at(S[150].x, S[150].z); // (from a far place, as a replay can jump)
    // the lines and faces of the barriers: what is drawn by the height of a car within reach of the road, and is not beside it on purpose
    const drawnNear = (i: number): { inner: number; at: Set<number> } => {
      const s = S[i];
      let inner = Infinity;
      const at = new Set<number>();
      for (const o of model.children) {
        if (o.userData[TALL]) continue;
        o.traverse((c) => {
          if (!(c instanceof THREE.LineSegments) || !c.visible) return;
          const p = c.geometry.attributes.position, r = c.geometry.drawRange;
          for (let k = r.start; k < Math.min(p.count, r.start + r.count); k++) {
            const dx = p.getX(k) - s.x, dz = p.getZ(k) - s.z;
            if (Math.abs(dx * s.tx + dz * s.tz) > 1.5 || p.getY(k) - s.y < 0.3 || p.getY(k) - s.y > 2.2) continue;
            const lat = dx * s.nx + dz * s.nz;
            if (Math.abs(lat) > 9) continue;
            inner = Math.min(inner, Math.abs(lat));
            at.add(Math.round(lat * 10) / 10);
          }
        });
      }
      return { inner, at };
    };
    let looked = 0;
    for (let i = 0; i < S.length; i += key === 'baku' ? 7 : 1) {
      if (!twins.of[i]) continue;
      view.at(S[(i + S.length - 60) % S.length].x, S[(i + S.length - 60) % S.length].z); // (coming along the road)
      view.at(S[i].x, S[i].z);
      const { inner, at } = drawnNear(i);
      expect(inner, `at ${S[i].s.toFixed(0)} m`).toBeGreaterThan(track.wallOffset(i) - 0.1);
      const own = Math.round(track.wallOffset(i) * 10) / 10;
      expect(at.has(own) && at.has(-own), `its own barriers at ${S[i].s.toFixed(0)} m`).toBe(true);
      looked++;
    }
    expect(looked).toBeGreaterThan(key === 'baku' ? 30 : 8);
    // no other circuit of the calendar has any
    for (const t of TRACKS) if (t.key !== 'baku') expect(twinRoads(trackOf(t.key)), t.key).toBeNull();
  }, 60_000);
});

describe('what is drawn solid is solid', () => {
  /** how far (x, z) is from the face of the nearest solid (m, negative inside the shape) */
  const toSolid = (so: Solids, x: number, z: number): number => {
    const c = so.cellAt(x, z);
    let best = Infinity;
    if (c < 0) return best;
    for (let m = so.start[c]; m < so.start[c + 1]; m++) {
      const k = so.items[m], dx = so.x1[k] - so.x0[k], dz = so.z1[k] - so.z0[k], l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - so.x0[k]) * dx + (z - so.z0[k]) * dz) / l2)) : 0;
      best = Math.min(best, Math.hypot(so.x0[k] + dx * t - x, so.z0[k] + dz * t - z) - so.r[k]);
    }
    return best;
  };

  /** marks the squares of half a metre where the triangle shows between a foot and two and a half metres above the ground */
  const sight = (track: Track, into: Set<string>, [a, b, c]: THREE.Vector3[]): void => {
    const size = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), rows = Math.ceil(size / 0.4) + 1;
    const p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3();
    for (let m = 0; m <= rows; m++) {
      q.lerpVectors(a, b, m / rows); r.lerpVectors(a, c, m / rows);
      const cols = Math.ceil(q.distanceTo(r) / 0.4) + 1;
      for (let k = 0; k <= cols; k++) {
        p.lerpVectors(q, r, k / cols);
        const up = p.y - track.terrain.heightAt(p.x, p.z);
        if (up > 0.3 && up < 2.5) into.add(`${Math.round(p.x / 0.5)},${Math.round(p.z / 0.5)}`);
      }
    }
  };

  it('every face drawn from the ground up beside an open circuit has a solid under it, and every solid a drawing', () => {
    for (const key of OPEN) {
      const track = trackOf(key), so = solidsOf(track);
      const model = buildTrackModel(track);
      // as the lowest quality step draws it: what is not seen must not stop a car
      model.getObjectByName(TRACKSIDE_DETAIL)?.removeFromParent();
      const feet: [number, number][] = [];
      const inSight = new Set<string>();
      const v = new THREE.Vector3(), e = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      model.updateMatrixWorld(true);
      let walls = 0;
      for (const o of model.children.filter((c) => c.userData[TALL] && c.name !== 'bridges')) o.traverse((c) => {
        if (!(c instanceof THREE.Mesh || c instanceof THREE.LineSegments)) return;
        const p = c.geometry.attributes.position, at = c.geometry.index;
        for (let k = 0; k < p.count; k++) {
          v.fromBufferAttribute(p, k).applyMatrix4(c.matrixWorld);
          if (v.y - track.terrain.heightAt(v.x, v.z) < 1.2) feet.push([v.x, v.z]);
        }
        if (c instanceof THREE.LineSegments) {
          for (let k = 0; k + 1 < (at ? at.count : p.count); k += 2) {
            e.forEach((q, m) => q.fromBufferAttribute(p, at ? at.getX(k + (m ? 1 : 0)) : k + (m ? 1 : 0)).applyMatrix4(c.matrixWorld));
            sight(track, inSight, e);
          }
        }
        if (!(c instanceof THREE.Mesh)) return;
        for (let k = 0; k + 2 < (at ? at.count : p.count); k += 3) {
          e.forEach((q, m) => q.fromBufferAttribute(p, at ? at.getX(k + m) : k + m).applyMatrix4(c.matrixWorld));
          sight(track, inSight, e);
          // an upright face with an edge near the ground: a wall
          const low = e.filter((q) => q.y - track.terrain.heightAt(q.x, q.z) < 0.45), high = Math.max(...e.map((q) => q.y));
          // (on the banks of the steepest drawn track a chevron board, which stops nobody, has its lower edge in the ground)
          if (low.length < 2 || key.startsWith('tornanti')) continue;
          const [a, b] = low;
          const n = v.subVectors(e[1], e[0]).cross(e[2].clone().sub(e[0]));
          if (Math.abs(n.y) > 0.05 * n.length() || high - Math.min(a.y, b.y) < 1) continue;
          for (const t of [0.1, 0.5, 0.9]) {
            const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
            const d = toSolid(so, x, z);
            walls++;
            expect(d, `${key}: a wall with nothing in it at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.15);
          }
        }
      });
      if (!key.startsWith('tornanti')) expect(walls, key).toBeGreaterThan(track.data.scenery === 'anello' ? 100 : 300);
      // the other way: no invisible obstacle. (Along a wall the drawing has points only at its ends)
      const near = new Set(feet.map(([x, z]) => `${Math.round(x)},${Math.round(z)}`));
      for (let k = 0; k < so.count; k++) {
        for (const [x, z] of [[so.x0[k], so.z0[k]], [so.x1[k], so.z1[k]]]) {
          const reach = Math.ceil(so.r[k]) + 1;
          let seen = false;
          for (let i = -reach; i <= reach && !seen; i++) for (let j = -reach; j <= reach && !seen; j++) seen = near.has(`${Math.round(x) + i},${Math.round(z) + j}`);
          if (so.soft[k] && so.out[k]) continue; // (a dune stops a car where the sand has risen, between its foot and its crest: see below)
          if (!seen && key === 'monza') continue; // (the banking has its walls where the sheet is a step, not at its edges)
          expect(seen, `${key}: nothing drawn at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
        }
        // nor one that is under the ground: all along it something shows, at the height of a car
        const parts = Math.ceil(Math.hypot(so.x1[k] - so.x0[k], so.z1[k] - so.z0[k]) / 2) + 1;
        for (let m = 0; m <= parts && key !== 'monza'; m++) {
          const x = so.x0[k] + ((so.x1[k] - so.x0[k]) * m) / parts, z = so.z0[k] + ((so.z1[k] - so.z0[k]) * m) / parts;
          const reach = Math.ceil((so.r[k] + 0.4) / 0.5);
          let shows = false;
          for (let i = -reach; i <= reach && !shows; i++) for (let j = -reach; j <= reach && !shows; j++) shows = inSight.has(`${Math.round(x / 0.5) + i},${Math.round(z / 0.5) + j}`);
          expect(shows, `${key}: an unseen wall at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
        }
      }
    }
  }, 120_000);

  /** a car at (x, z) that goes the way `heading` at `v` m/s */
  function drive(track: Track, x: number, z: number, heading: number, v: number, id = 'ferrari-f40'): { car: Car; sim: Sim } {
    const car = new Car(carById(id).params);
    const sim = new Sim(car, track);
    car.reset(x, z, heading);
    car.setSpeed(v);
    car.gear = 3;
    return { car, sim };
  }
  /** how deep the body of the car is in a building (m) */
  const depth = (car: Car, p: Plot): number => {
    const front = car.p.a + 0.8, rear = -(car.p.b + 0.8), hw = car.p.trackWidth / 2 + 0.15;
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    let deep = 0;
    for (const f of [front, (front + rear) / 2, rear]) for (const l of [-hw, 0, hw]) {
      const x = car.x + s * f + c * l - p.x, z = car.z + c * f - s * l - p.z;
      const u = p.along - Math.abs(x * p.ax + z * p.az), v = p.across - Math.abs(x * p.az - z * p.ax);
      deep = Math.max(deep, Math.min(u, v));
    }
    return deep;
  };

  it('a grandstand and the pit building stop a car, from 30 to 400 km/h, head on and at a slant', () => {
    for (const key of ['shanghai', 'interlagos', 'monza']) {
      const track = trackOf(key), plan = sceneryOf(track);
      for (const p of [plan.stands[0], plan.pits[2] ?? plan.stands[1]]) {
        // the way out of its long side that faces the road
        const m = track.samples[track.closest(p.x, p.z).index];
        const out = Math.sign((m.x - p.x) * p.az - (m.z - p.z) * p.ax);
        const nx = p.az * out, nz = -p.ax * out;
        for (const kmh of [30, 120, 400]) for (const deg of [90, 45, 15]) {
          const a = (deg * Math.PI) / 180;
          const heading = Math.atan2(-nx * Math.sin(a) + p.ax * Math.cos(a), -nz * Math.sin(a) + p.az * Math.cos(a));
          const back = 5;
          const { car, sim } = drive(track, p.x + nx * (p.across + back * Math.sin(a) + 1.2), p.z + nz * (p.across + back * Math.sin(a) + 1.2), heading, kmh / 3.6);
          let deepest = 0, into = 0;
          for (let t = 0; t < 2500; t++) {
            sim.step(DT, idle);
            deepest = Math.max(deepest, depth(car, p));
            into = Math.max(into, sim.lastImpact);
          }
          const what = `${key}: ${kmh} km/h at ${deg} degrees`;
          expect(sim.recoveries, what).toBe(0);
          expect(deepest, what).toBeLessThan(0.13); // (at 400 km/h a step is 0.11 m)
          expect(sim.hits, what).toBeGreaterThanOrEqual(kmh * Math.sin(a) > 25 ? 1 : 0);
          if (deg === 90) expect(into, what).toBeGreaterThan((kmh / 3.6) * 0.75);
          // head on it stops; at a slant it slides on along the wall
          if (deg === 90) expect(car.speed, what).toBeLessThan(0.36 * (kmh / 3.6) + 2);
        }
      }
    }
  }, 60_000);

  it('at a slant and 120 km/h a car slides on along the wall and keeps most of its speed, wherever it meets it', () => {
    for (const id of ['ferrari-f40', 'vw-golf-gti-mk1', 'ferrari-f2004']) {
      const slid: number[] = [];
      for (const key of ['shanghai', 'interlagos', 'monza']) {
        const track = trackOf(key), plan = sceneryOf(track);
        for (const p of [plan.stands[0], plan.pits[2] ?? plan.stands[1]]) {
          const m = track.samples[track.closest(p.x, p.z).index];
          const out = Math.sign((m.x - p.x) * p.az - (m.z - p.z) * p.ax);
          const nx = p.az * out, nz = -p.ax * out;
          for (const back of [4, 5, 6]) for (const deg of [14, 15, 16]) {
            const a = (deg * Math.PI) / 180, off = p.across + back * Math.sin(a) + 1.2;
            const { car, sim } = drive(track, p.x + nx * off, p.z + nz * off, Math.atan2(-nx * Math.sin(a) + p.ax * Math.cos(a), -nz * Math.sin(a) + p.az * Math.cos(a)), 120 / 3.6, id);
            for (let t = 0; t < 2500; t++) sim.step(DT, idle);
            slid.push(car.speed * 3.6);
          }
        }
      }
      slid.sort((q, w) => q - w);
      // a car can land from the bank on its bump stops, hop into the wall a second time and come round: seldom, and it keeps half
      expect(slid[0], id).toBeGreaterThan(56);
      expect(slid.filter((v) => v < 62).length, id).toBeLessThan(8);
      expect(slid.reduce((q, v) => q + v, 0) / slid.length, id).toBeGreaterThan(73);
    }
  }, 60_000);

  it('nobody goes through anything: a thousand cars thrown at whatever stands there', () => {
    let seed = 4242;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let met = 0;
    for (const key of ['monza', 'spa', 'suzuka', 'zandvoort', 'lusail', 'tornanti-scenery']) {
      const track = trackOf(key), so = solidsOf(track);
      for (let run = 0; run < 170; run++) {
        const k = Math.floor(rnd() * so.count), t = rnd(), a = rnd() * 2 * Math.PI;
        const tx = so.x0[k] + (so.x1[k] - so.x0[k]) * t, tz = so.z0[k] + (so.z1[k] - so.z0[k]) * t;
        const x = tx - Math.sin(a) * 9, z = tz - Math.cos(a) * 9;
        if (toSolid(so, x, z) < 3) continue;
        const { car, sim } = drive(track, x, z, a, 5 + rnd() * 106, rnd() < 0.5 ? 'ferrari-f2004' : 'mini-cooper-s');
        car.yawRate = (rnd() - 0.5) * 6;
        let bad = -1;
        for (let m = 0; m < 700 && bad < 0; m++) {
          const px = car.x, pz = car.z;
          sim.step(DT, idle);
          if (sim.scraping) met++;
          const c = so.cellAt(px, pz);
          for (let q = c < 0 ? 0 : so.start[c], end = c < 0 ? 0 : so.start[c + 1]; q < end; q++) {
            const s = so.items[q];
            if (car.bodyY > so.top[s]) continue;
            // the middle of the car crossed the middle line of a wall
            const dx = so.x1[s] - so.x0[s], dz = so.z1[s] - so.z0[s];
            const side = (u: number, v: number): number => (u - so.x0[s]) * dz - (v - so.z0[s]) * dx;
            const w = ((car.x - so.x0[s]) * dx + (car.z - so.z0[s]) * dz) / (dx * dx + dz * dz);
            if (w > 0 && w < 1 && side(px, pz) * side(car.x, car.z) < 0) bad = s;
          }
        }
        expect(bad, `${key}: run ${run} through solid ${bad}`).toBe(-1);
        // nor is any left with the middle of a wall inside its body, where it could not get off it
        const c = so.cellAt(car.x, car.z), sh = Math.sin(car.heading), ch = Math.cos(car.heading);
        let inside = -1;
        for (let q = c < 0 ? 0 : so.start[c], end = c < 0 ? 0 : so.start[c + 1]; q < end; q++) {
          const w = so.items[q];
          if (car.bodyY > so.top[w]) continue;
          const parts = Math.ceil(Math.hypot(so.x1[w] - so.x0[w], so.z1[w] - so.z0[w]) / 0.1) + 1;
          for (let m = 0; m <= parts; m++) {
            const x = so.x0[w] + ((so.x1[w] - so.x0[w]) * m) / parts - car.x, z = so.z0[w] + ((so.z1[w] - so.z0[w]) * m) / parts - car.z;
            const f = x * sh + z * ch, l = x * ch - z * sh;
            if (f < car.p.a + 0.7 && f > -car.p.b - 0.7 && Math.abs(l) < car.p.trackWidth / 2 + 0.05) inside = w;
          }
        }
        expect(inside, `${key}: run ${run} left on solid ${inside}`).toBe(-1);
        expect(car.finite && sim.recoveries === 0, `${key}: run ${run}`).toBe(true);
      }
    }
    expect(met).toBeGreaterThan(10_000);
  }, 60_000);

  /** pedals and steering of someone who wants to get out: how far he comes (m, no further than `enough`) */
  const getOut = (car: Car, sim: Sim, enough = 3): number => {
    const x = car.x, z = car.z;
    let far = 0;
    for (const [throttle, brake, steer] of [[1, 0, 0], [0, 1, 0], [1, 0, 1], [0, 1, 1], [1, 0, -1], [0, 1, -1]]) {
      for (let t = 0; t < 4000 && far < enough; t++) {
        sim.step(DT, { throttle, brake, steer, handbrake: 0 });
        far = Math.max(far, Math.hypot(car.x - x, car.z - z));
      }
    }
    return far;
  };

  it('a car that flies off a bank and lands on a tyre wall comes off it and drives away', () => {
    // straight off the road at the middle of a tyre wall, on the brakes
    let held = 0;
    for (const [key, stretch] of [['spa', [3500, 3700]], ['interlagos', [200, 520]], ['interlagos', [3580, 3800]], ['spielberg', [3700, 3850]]] as const) {
      const track = trackOf(key), so = solidsOf(track), S = track.samples, n = S.length;
      for (let k = 0; k < so.count; k++) {
        if (!so.soft[k]) continue;
        const x = (so.x0[k] + so.x1[k]) / 2, z = (so.z0[k] + so.z1[k]) / 2, q = track.closest(x, z);
        if (Math.abs(q.lateral) > 60 || S[q.index].s < stretch[0] || S[q.index].s > stretch[1]) continue;
        for (const back of [10, 17, 25]) for (const [id, kmh] of [['mini-cooper-s', 240], ['ferrari-f40', 120], ['ferrari-f2004', 300], ['mini-cooper-s', 300]] as const) {
          const j = (q.index - back + n) % n, s = S[j];
          const { car, sim } = drive(track, s.x, s.z, Math.atan2(x - s.x, z - s.z), kmh / 3.6, id);
          sim.seedGround(j);
          car.gear = 4;
          for (let t = 0; t < 4000; t++) sim.step(DT, { ...idle, brake: 1 });
          if (!sim.scraping) continue;
          held++;
          expect(getOut(car, sim), `${key}: ${id} at ${kmh} km/h from sample ${j} onto solid ${k}`).toBeGreaterThan(1.5);
        }
      }
    }
    expect(held).toBeGreaterThan(50);
  }, 120_000);

  it('put down with a wall under it, whichever way it lies, a car comes off it by itself: from a building always to the outside', () => {
    for (const key of ['spa', 'bahrain']) {
      const track = trackOf(key), so = solidsOf(track), plan = sceneryOf(track);
      const walls = [plan.stands[0], plan.pits[2]].flatMap((p) => Array.from({ length: so.count }, (_, k) => k).filter((k) => {
        const x = (so.x0[k] + so.x1[k]) / 2, z = (so.z0[k] + so.z1[k]) / 2;
        return so.out[k] !== 0 && !so.soft[k] && Math.abs(Math.hypot(x - p.x, z - p.z) - (p.across - 0.3)) < 0.01 && offPlot(p, x, z) === 0;
      }).map((k) => ({ k, p })));
      expect(walls.length).toBe(4);
      const tyres = Array.from({ length: so.count }, (_, k) => k).filter((k) => so.soft[k] && so.out[k] === 0).filter((_, m) => m % 25 === 3);
      expect(tyres.length).toBeGreaterThan(8);
      for (const { k, p } of [...walls, ...tyres.map((k) => ({ k, p: null }))]) for (let a = 0; a < 12; a++) for (const off of [-0.6, 0, 0.5]) {
        const x = (so.x0[k] + so.x1[k]) / 2, z = (so.z0[k] + so.z1[k]) / 2, h = (a * Math.PI) / 6;
        const { car, sim } = drive(track, x + Math.sin(h) * off, z + Math.cos(h) * off, h, 0);
        if (car.bodyY > so.top[k]) continue;
        for (let t = 0; t < 2500; t++) sim.step(DT, { ...idle, handbrake: 1 });
        const what = `${key}: solid ${k}, turned ${a * 30} degrees, ${off} m off its middle`;
        if (p) expect(depth(car, p), what).toBeLessThan(0.02);
        expect(getOut(car, sim), what).toBeGreaterThan(1.5);
        expect(car.finite && sim.recoveries === 0, what).toBe(true);
      }
    }
  }, 120_000);

  it('a contact adds no energy, also in a corner between two walls', () => {
    const track = trackOf('spa'), so = solidsOf(track);
    let worst = 0, hard = 0;
    for (let k = 0; k < so.count; k += 37) {
      const { car, sim } = drive(track, so.x0[k] - 4, so.z0[k] - 4, Math.PI / 4, 25);
      if (toSolid(so, car.x, car.z) < 3) continue;
      const energy = (): number => 0.5 * car.p.mass * car.speed ** 2 + 0.5 * car.p.Iz * car.yawRate ** 2;
      let before = energy();
      for (let t = 0; t < 1500; t++) {
        sim.step(DT, { ...idle, handbrake: 1 });
        const now = energy();
        // step by step: between contacts a car also gains speed downhill (Spa has steep banks), a few hundred joules a step.
        // (Tyres are left out: squeezed, they give back a little of what they took, and that is another test)
        if (sim.scraping && !sim.softHit) { worst = Math.max(worst, now - before); hard++; }
        before = now;
      }
    }
    expect(hard).toBeGreaterThan(10);
    expect(worst).toBeLessThan(1000);
  }, 60_000);

  it('no snag: a car leaning on a row of garages or on a tyre wall slides past its joints', () => {
    const track = trackOf('shanghai');
    const pits = sceneryOf(track).pits;
    const p = pits[1], m = track.samples[p.i];
    const slide = (x: number, z: number, heading: number, away: number, metres: number): { lost: number; turned: number } => {
      const { car, sim } = drive(track, x, z, heading, 30);
      let lost = 0, touched = 0;
      const from = car.speed;
      for (let t = 0; t < (metres / 30) * 1000; t++) {
        const before = car.speed;
        sim.step(DT, { ...idle, throttle: 0.4 });
        if (sim.scraping) { touched++; if (touched > 1) lost = Math.max(lost, before - car.speed); }
      }
      expect(touched).toBeGreaterThan(0);
      return { lost: Math.max(lost, 0) / from, turned: Math.abs(Math.sin(car.heading - heading)) * Math.sign(away) };
    };
    // 3 degrees into the wall, half a metre clear of it
    const heading = Math.atan2(m.tx, m.tz) + (p.side * 3 * Math.PI) / 180;
    const near = p.across + carById('ferrari-f40').params.trackWidth / 2 + 0.15 + 0.6;
    const g = slide(p.x - m.nx * p.side * near - m.tx * 10, p.z - m.nz * p.side * near - m.tz * 10, heading, 1, 100);
    expect(g.lost).toBeLessThan(0.08);
    expect(g.turned).toBeLessThan(0.3);
    const run = tracksideOf(track).tyres.reduce((a, b) => (b.count > a.count ? b : a));
    const i = (run.from + 2 * run.step) % track.samples.length, s = track.samples[i];
    const lat = run.side * (s.hw + TYRE_LAT - carById('ferrari-f40').params.trackWidth / 2 - 0.15 - 0.4);
    const y = slide(s.x + s.nx * lat, s.z + s.nz * lat, Math.atan2(s.tx, s.tz) + (run.side * 6 * Math.PI) / 180, 1, 40);
    expect(y.lost).toBeLessThan(0.08);
  });

  it('tyres are softer than steel: the same nose at 45 km/h is stopped over half a metre, not at once', () => {
    const track = trackOf('spa');
    const run = tracksideOf(track).tyres.reduce((a, b) => (b.count > a.count ? b : a));
    const i = (run.from + Math.floor(run.count / 2) * run.step) % track.samples.length, s = track.samples[i];
    const id = 'mini-cooper-s', params = carById(id).params;
    const hit = (x: number, z: number, heading: number): { hardest: number; back: number; far: number } => {
      const { car, sim } = drive(track, x, z, heading, 12.5, id);
      let hardest = 0, back = 0;
      const [x0, z0] = [car.x, car.z];
      let far = 0;
      for (let t = 0; t < 1200; t++) {
        const before = car.vx;
        sim.step(DT, idle);
        hardest = Math.max(hardest, before - car.vx);
        back = Math.max(back, -car.vx);
        far = Math.max(far, (car.x - x0) * Math.sin(heading) + (car.z - z0) * Math.cos(heading));
      }
      return { hardest, back, far };
    };
    const nose = params.a + 0.8;
    const face = run.side * (s.hw + TYRE_LAT), start = face - run.side * (nose + 2);
    const tyre = hit(s.x + s.nx * start, s.z + s.nz * start, Math.atan2(s.nx * run.side, s.nz * run.side));
    const p = sceneryOf(track).stands[0], m = track.samples[track.closest(p.x, p.z).index];
    const out = Math.sign((m.x - p.x) * p.az - (m.z - p.z) * p.ax);
    const d = p.across + nose + 2;
    const steel = hit(p.x + p.az * out * d, p.z - p.ax * out * d, Math.atan2(-p.az * out, p.ax * out));
    // the speed lost in the worst thousandth of a second: all of it on concrete, some tens of g on tyres
    expect(steel.hardest).toBeGreaterThan(10);
    expect(tyre.hardest).toBeLessThan(1.5);
    expect(tyre.back).toBeLessThan(0.25 * 12.5);
    // it goes into the tyres, never through them
    expect(tyre.far - 2).toBeGreaterThan(0.2);
    expect(tyre.far - 2).toBeLessThan(TYRE_DEPTH / 2);
    // faster than that the stack is squeezed solid: still never through
    const { car, sim } = drive(track, s.x + s.nx * start, s.z + s.nz * start, Math.atan2(s.nx * run.side, s.nz * run.side), 111);
    for (let t = 0; t < 1000; t++) {
      sim.step(DT, idle);
      const lat = ((car.x - s.x) * s.nx + (car.z - s.z) * s.nz) * run.side;
      expect(lat).toBeLessThan(s.hw + TYRE_LAT);
    }
  });

  it('on the road, on the grid and back on track (R) nothing is touched, on any open circuit', () => {
    for (const key of OPEN) {
      const track = trackOf(key), n = track.samples.length;
      const car = new Car(carById('ferrari-f40').params), sim = new Sim(car, track);
      for (let i = 0; i < n; i += Math.ceil(n / 60)) {
        const s = track.samples[i];
        for (const lat of [0, s.hw, -s.hw]) {
          sim.seedGround(i);
          car.reset(s.x + s.nx * lat, s.z + s.nz * lat, track.headingAt(i) + 0.4);
          sim.step(DT, idle);
          expect(sim.scraping && track.bridges.length === 0, `${key} at ${s.s.toFixed(0)} m`).toBe(false);
        }
      }
    }
  });

  it('a rival nose-in on a grandstand or on tyres backs away and drives back to the road by itself', () => {
    for (const key of ['shanghai', 'spa']) {
      const track = trackOf(key);
      const run = tracksideOf(track).tyres[0];
      const i = (run.from + 4 * run.step) % track.samples.length, s = track.samples[i];
      const lat = run.side * (s.hw + TYRE_LAT - 3);
      const { car, sim } = drive(track, s.x + s.nx * lat, s.z + s.nz * lat, Math.atan2(s.nx * run.side, s.nz * run.side), 8);
      sim.seedGround(i);
      sim.autoReverse = true;
      const ai = new Autopilot(track);
      let hint = i, ctl = idle, home = -1, touched = false;
      for (let t = 0; t < 20_000 && home < 0; t++) {
        if (t % AI_TICK_STEPS === 0) {
          const q = track.closest(car.x, car.z, hint);
          hint = q.index;
          if (Math.abs(q.lateral) < track.halfWidth(hint) - 1) home = t / 1000;
          ctl = ai.drive(car, hint, 0.016);
        }
        sim.step(DT, ctl);
        touched ||= sim.scraping;
      }
      expect(touched, key).toBe(true);
      expect(home, `${key}: seconds to get back`).toBeGreaterThan(0);
    }
  });
});

describe('the measure itself', () => {
  it('sees a thing on another stretch, and lets pass what is overhead', () => {
    const track = trackOf('forcina-scenery'), s = track.samples[track.indexAtS(400)];
    // a box between the two straights, reaching onto the way back
    const g = new THREE.Group();
    const at = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 6));
    at.position.set(s.x + s.nx * -26, s.y + 1, s.z + s.nz * -26);
    const other = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 6));
    other.position.set(s.x + s.nx * 26, s.y + 1, s.z + s.nz * 26);
    g.add(at, other);
    expect(nearestApproach(track, g).gap).toBeLessThan(0);
    at.position.y = other.position.y = s.y + 8;
    expect(nearestApproach(track, g).gap).toBe(12);
    expect(edgeGap(track, s.x, s.y, s.z).gap).toBeCloseTo(-s.hw, 1);
  });
});
