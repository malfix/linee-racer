import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Car } from '../src/physics/car';
import { ABOVE, AboveCamera, aboveHeight, aboveReach, room, type AboveSubject } from '../src/render/aboveCamera';
import { cornerSigns } from '../src/render/aboveSigns';
import { AboveView } from '../src/render/aboveView';
import { CAMERA_PRESETS, ChaseCamera } from '../src/render/chaseCamera';
import { cutAway, roadMap } from '../src/render/sightCut';
import { buildTrackModel, HIDDEN_ROAD, ROAD_SURFACE } from '../src/render/trackModel';
import { findCorners } from '../src/track/corners';
import { onBridge } from '../src/track/bridges';
import { Track } from '../src/track/track';
import { sanitizeSetup } from '../src/menu/safe';
import { parseRaceConfig } from '../src/race/config';
import { DEFAULT_SETUP } from '../src/setup';
import { TRACKS } from '../src/tracks';

/** the view from high above (DALL'ALTO): src/render/aboveCamera.ts, aboveView.ts, sightCut.ts */

const trackOf = (key: string): Track => new Track(TRACKS.find((t) => t.key === key)!.data);
const lens = (aspect = 16 / 9): THREE.PerspectiveCamera => new THREE.PerspectiveCamera(60, aspect, 0.1, 8000);
const DEG = 180 / Math.PI;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const DT = 1 / 60;

/** a car on the centreline at sample i, going along the road at `v` m/s */
function onRoad(t: Track, i: number, v: number): AboveSubject {
  const n = t.samples.length, s = t.samples[((i % n) + n) % n];
  return { x: s.x, y: s.y, z: s.z, vx: s.tx * v, vz: s.tz * v, heading: Math.atan2(s.tx, s.tz), reversing: false };
}

describe('the presets', () => {
  it('the new one is the last: the saved choices keep their meaning, and the views they had their numbers', () => {
    expect(CAMERA_PRESETS.slice(0, 3)).toEqual([
      { name: 'alta 40°', dist: 7, height: 6, lookAhead: 10 },
      { name: 'bassa', dist: 7, height: 2.8, lookAhead: 6 },
      { name: 'cofano', dist: -0.4, height: 1.25, lookAhead: 20 },
    ]);
    expect(CAMERA_PRESETS[3]).toMatchObject({ name: "dall'alto", above: true });
    expect(CAMERA_PRESETS[4]).toMatchObject({ name: "dall'alto, nord in alto", above: true, north: true });
    expect(CAMERA_PRESETS.map((p) => !!p.north)).toEqual([false, false, false, false, true]);
    expect(CAMERA_PRESETS.length).toBe(5);
  });

  it('the chase views are where they were, before and after a look from above', () => {
    const car = { x: 5, z: 9, heading: 0, vx: 40, vy: 0, speed: 40, bodyY: 1, pitch: 0, bodyPitch: 0, gear: 3, velocityWorld: () => [0, 40] } as unknown as Car;
    const fresh = new ChaseCamera(lens()), been = new ChaseCamera(lens());
    been.preset = 3;
    been.snap(car);
    expect(been.above).toBe(true);
    expect(been.inside).toBe(false);
    expect(been.camera.position.y).toBeGreaterThan(50);
    been.cycle(); // north up...
    been.update(car, DT);
    expect(been.above).toBe(true);
    expect(been.camera.position.y).toBeGreaterThan(50);
    been.cycle(); // ...and round to the first
    fresh.snap(car);
    been.update(car, DT);
    expect(been.above).toBe(false);
    expect(been.camera.position.toArray()).toEqual(fresh.camera.position.toArray());
    expect(been.camera.quaternion.toArray()).toEqual(fresh.camera.quaternion.toArray());
    expect(been.camera.fov).toBe(fresh.camera.fov);
  });
});

describe('height and angle', () => {
  it('looks down at its angle whatever the speed, with the car at its place on the screen and the lens unchanged', () => {
    const t = trackOf('monza');
    for (const v of [0, 20, 60, 92]) {
      const camera = lens(), up = new AboveCamera();
      const car = onRoad(t, 300, v);
      up.place(camera, car, 0, true);
      camera.updateMatrixWorld();
      const look = camera.getWorldDirection(new THREE.Vector3());
      expect(Math.asin(-look.y) * DEG).toBeCloseTo(ABOVE.angle, 3);
      const p = new THREE.Vector3(car.x, car.y, car.z).project(camera);
      expect(p.x).toBeCloseTo(0, 5);
      expect((p.y + 1) / 2).toBeCloseTo(ABOVE.place, 5);
      expect(camera.fov).toBe(ABOVE.fov);
      expect(camera.up.y).toBe(1);
    }
    expect(ABOVE.angle).toBeGreaterThanOrEqual(75);
    expect(ABOVE.angle).toBeLessThanOrEqual(85);
  });

  it('climbs with the speed, between two bounds', () => {
    let last = 0;
    for (let v = 0; v <= 120; v += 1) {
      const h = aboveHeight(v);
      expect(h).toBeGreaterThanOrEqual(Math.max(last, ABOVE.low));
      expect(h).toBeLessThanOrEqual(ABOVE.high);
      last = h;
    }
    expect(aboveHeight(0)).toBe(ABOVE.low);
    expect(aboveHeight(200)).toBe(ABOVE.high);
    // more road the faster, and the car never lost (its length in pixels, in a window 720 px high)
    expect(aboveReach(aboveHeight(330 / 3.6)).ahead).toBeGreaterThan(150);
    expect(aboveReach(aboveHeight(60 / 3.6)).ahead).toBeGreaterThan(60);
    expect(4.5 * aboveReach(aboveHeight(330 / 3.6)).pxPerMetre).toBeGreaterThan(16);
  });

  it('a phone sees less and a tall window is not a slit, within bounds', () => {
    expect(room(720, 16 / 9)).toBe(1);
    expect(room(375, 667 / 375)).toBeLessThan(0.8);
    expect(room(844, 390 / 844)).toBeGreaterThan(1.2);
    for (const [h, a] of [[1, 1], [4000, 2], [900, 0.1], [0, NaN]]) { expect(room(h, a)).toBeGreaterThanOrEqual(0.7); expect(room(h, a)).toBeLessThanOrEqual(1.5); }
  });

  it('comes to a new height without a step or a swing, the same at 30 and at 144 frames a second; a dab of the brake does not show', () => {
    const t = trackOf('monza');
    const run = (hz: number, speed: (s: number) => number, seconds: number): number[] => {
      const camera = lens(), up = new AboveCamera();
      up.place(camera, onRoad(t, 300, speed(0)), 0, true);
      const out = [up.altitude];
      for (let k = 1; k <= seconds * hz; k++) { up.place(camera, onRoad(t, 300, speed(k / hz)), 1 / hz, false); out.push(up.altitude); }
      return out;
    };
    const step = (s: number): number => (s > 0 ? 80 : 10);
    const slow = run(30, step, 6), fast = run(144, step, 6);
    expect(slow[30]).toBeCloseTo(fast[144], 0);
    for (let k = 1; k < fast.length; k++) expect(fast[k]).toBeGreaterThanOrEqual(fast[k - 1] - 1e-9); // never past its place and back
    expect(fast[fast.length - 1]).toBeCloseTo(aboveHeight(80), 0);
    expect(fast[1] - fast[0]).toBeLessThan(0.1);
    // 0.15 s of torque missing at each of three gear changes: the speed stops growing, the height never turns back
    const shifts = run(60, (s) => 30 + 8 * s - [2, 3, 4].reduce((a, at) => a + 9 * Math.max(0, Math.min(0.15, s - at)), 0), 5);
    for (let k = 1; k < shifts.length; k++) expect(shifts[k]).toBeGreaterThan(shifts[k - 1]);
    // half a second on the brake at 200 km/h, 5 m/s lost and found again
    const dab = run(60, (s) => 55 - 5 * Math.max(0, 1 - Math.abs(s - 1) / 0.5), 3);
    expect(Math.max(...dab) - Math.min(...dab)).toBeLessThan(3);
  });
});

describe('the way the picture is turned: by what the car does, a moment after it', () => {
  /** a car that moves: `turn` = how fast its way turns (rad/s), `slip` = its nose off its way (rad), `v` = its speed, at `s` seconds */
  interface Drive { v?: (s: number) => number; turn?: (s: number) => number; slip?: (s: number) => number; reversing?: (s: number) => boolean }
  /** degrees, every frame, from where it started: the way of the car (the way it is pushed by its wheels), its nose and the picture */
  function drive(seconds: number, { v = () => 40, turn = () => 0, slip = () => 0, reversing = () => false }: Drive, hz = 60, road = { t: trackOf('monza'), i: 200 }) {
    const camera = lens(), up = new AboveCamera(), out = { way: [0], nose: [0], picture: [0] };
    const car = onRoad(road.t, road.i, v(0)), from = car.heading, STEPS = 4;
    Object.assign(up, { track: road.t }); // a road to go by, were it to go by one
    let way = from;
    const at = (s: number): AboveSubject => ({ ...car, vx: v(s) * Math.sin(way), vz: v(s) * Math.cos(way), heading: way + slip(s), reversing: reversing(s) });
    up.place(camera, at(0), 0, true);
    let picture = up.direction, last = up.direction;
    out.nose[0] = slip(0) * DEG; out.picture[0] = wrap(picture - from) * DEG;
    for (let k = 1; k <= seconds * hz; k++) {
      const s = k / hz, d = 1 / hz / STEPS;
      for (let j = STEPS - 1; j >= 0; j--) { way += turn(s - j * d) * d; car.x += v(s) * Math.sin(way) * d; car.z += v(s) * Math.cos(way) * d; }
      up.place(camera, at(s), 1 / hz, false);
      picture += wrap(up.direction - last);
      last = up.direction;
      out.way.push((way - from) * DEG); out.nose.push((way + slip(s) - from) * DEG); out.picture.push((picture - from) * DEG);
    }
    return out;
  }
  const rates = (a: number[], hz = 60): number[] => a.slice(1).map((x, k) => (x - a[k]) * hz);
  const most = (a: number[]): number => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const sum = (a: number[]): number => a.slice(1).reduce((m, x, k) => m + Math.abs(x - a[k]), 0);
  /** 0 → 1 → 0: into a bend and out of it, `ease` seconds each way */
  const bend = (s: number, from: number, to: number, ease = 0.4): number => Math.max(0, Math.min(1, (s - from) / ease, (to - s) / ease));

  it('a car that goes straight has a picture that stays, whatever the road does', () => {
    for (const [key, angle] of [['monza', 40], ['monaco', 120], ['suzuka', 40]] as const) {
      const t = trackOf(key), bends = findCorners(t).filter((q) => q.angle > angle);
      expect(bends.length, key).toBeGreaterThan(0);
      for (const c of bends) {
        for (const before of [100, 40, 10]) {
          const { picture } = drive(1.5, { v: () => 30 }, 60, { t, i: t.indexAtS((c.startS - before + t.length) % t.length) });
          expect(most(picture), `${key}, ${before} m before the bend at ${Math.round(c.startS)} m`).toBeLessThan(1e-6);
        }
      }
    }
  });

  it('never turns before the car: at every moment of a bend it has turned less, and it is with the car half a second later', () => {
    for (const rate of [0.2, 0.5, 1]) {
      const { way, picture } = drive(5, { turn: (s) => rate * bend(s, 1, 3) });
      picture.forEach((p, k) => { expect(p).toBeLessThanOrEqual(way[k] + 1e-9); expect(p).toBeGreaterThanOrEqual(-1e-9); });
      // the nose shows the bend first: when the car has turned 5 degrees, the picture has turned less than half of that
      const k = way.findIndex((a) => a >= 5);
      expect(picture[k]).toBeLessThan(2.5);
      for (let q = 30; q < way.length; q++) expect(picture[q]).toBeGreaterThan(way[q - 30] - 2);
      expect(picture[picture.length - 1]).toBeCloseTo(way[way.length - 1], 0);
    }
  });

  it('round a hairpin (180 degrees in 3.4 s) and through S bends: no whip, no swing past the end, the car never far askew', () => {
    const hairpin = drive(7, { v: () => 12, turn: (s) => (Math.PI / 3) * bend(s, 0.5, 3.9) });
    const esses = drive(9, { v: () => 55, turn: (s) => 0.55 * (bend(s, 0.5, 2) - bend(s, 2, 3.5) + bend(s, 3.5, 5) - bend(s, 5, 6.5)) });
    for (const [name, { way, picture }, askew] of [['hairpin', hairpin, 25], ['esses', esses, 14]] as const) {
      const rate = rates(picture);
      expect(most(rate), name).toBeLessThanOrEqual(ABOVE.turnMost + 1e-6);
      expect(most(rate), name).toBeLessThan(1.02 * most(rates(way)));
      expect(most(rates(rate)), name).toBeLessThan(200); // degrees per second, per second
      expect(Math.max(...picture.map((p, k) => Math.abs(p - way[k]))), name).toBeLessThan(askew);
      expect(Math.max(...picture), name).toBeLessThan(Math.max(...way) + 0.5);
      expect(Math.abs(picture[picture.length - 1] - way[way.length - 1]), name).toBeLessThan(0.5);
    }
    // the car is given most of half a turn in no time: the picture goes round at its pace, and stops there
    const { way, picture } = drive(6, { turn: (s) => (s > 1 && s < 1.1 ? (Math.PI * 0.95) / 0.1 : 0) }), end = way[way.length - 1];
    expect(end).toBeGreaterThan(150);
    expect(most(rates(picture))).toBeLessThanOrEqual(ABOVE.turnMost + 1e-6);
    expect(Math.max(...picture)).toBeLessThan(end + 0.5);
    expect(picture[picture.length - 1]).toBeGreaterThan(end - 0.5);
  });

  it('in a spin and in a slide the nose goes round on the screen, and the picture stays with the way of the car', () => {
    // round once in 1.8 s from 150 km/h, thrown some 20 degrees off its way meanwhile
    const spin = drive(4, { v: (s) => Math.max(0, 41 - 9 * s), turn: (s) => (20 / DEG) * bend(s, 0.5, 1.9), slip: (s) => 2 * Math.PI * Math.min(1, Math.max(0, (s - 0.5) / 1.8)) });
    expect(sum(spin.picture)).toBeLessThan(60);
    expect(most(rates(spin.picture))).toBeLessThan(35); // (the nose goes at 200)
    // half round, and rolling backwards in a forward gear
    expect(most(drive(4, { v: () => 12, slip: (s) => Math.PI * Math.min(1, s) }).picture)).toBeLessThan(1e-6);
    // the tail out by 40 degrees, held, and caught with a flick the other way
    const slide = drive(4, { v: () => 25, slip: (s) => 0.7 * bend(s, 0.5, 2, 0.3) - 0.3 * bend(s, 2, 2.8, 0.2) });
    expect(most(slide.picture)).toBeLessThan(1e-6);
    expect(Math.max(...slide.nose)).toBeGreaterThan(38);
  });

  it('standing, creeping, thrown back off a wall, reversing: nothing turns by itself', () => {
    expect(most(drive(3, { v: () => 0, slip: (s) => 2 * s }).picture)).toBeLessThan(1e-6);
    expect(most(drive(3, { v: () => 1, slip: (s) => s, turn: () => 1 }).picture)).toBeLessThan(1e-6);
    // into a wall at 100 km/h and back off it at 25 (a speed below nothing: backwards)
    expect(most(drive(3, { v: (s) => (s < 1 ? 28 : Math.min(0, -7 + 5 * (s - 1))) }).picture)).toBeLessThan(1e-6);
    // backed away from it: the way is behind, the picture is not
    expect(most(drive(4, { v: (s) => -Math.min(10, 5 * s), reversing: () => true }).picture)).toBeLessThan(1e-6);
    // and off again forwards, still rolling back when first gear is in
    expect(most(drive(4, { v: (s) => -8 + 5 * s, reversing: (s) => s < 1 }).picture)).toBeLessThan(1e-6);
    // backed round by a quarter turn: the picture comes with the nose
    const round = drive(5, { v: () => -6, reversing: () => true, turn: (s) => (s < 3 ? Math.PI / 6 : 0) });
    expect(round.picture[round.picture.length - 1]).toBeCloseTo(90, 0);
    // from standing across the road to away: no jolt
    const start = drive(6, { v: (s) => 6 * s, slip: (s) => 0.5 * Math.max(0, 1 - s) });
    expect(most(rates(rates(start.picture)))).toBeLessThan(200);
    expect(start.picture[start.picture.length - 1]).toBeCloseTo(0, 0);
  });

  it('driven back to front, the picture is with the car from the first metre: the way of the lap is nothing to it', () => {
    const t = trackOf('monza'), camera = lens(), up = new AboveCamera(), base = onRoad(t, 200, 0);
    Object.assign(up, { track: t });
    up.place(camera, base, 0, true);
    let last = 0;
    // turned round on the track at walking pace, and away
    for (let k = 1; k <= 60 * 6; k++) {
      const s = k / 60, a = base.heading + Math.min(Math.PI, s), v = 7 + Math.max(0, s - 3) * 8;
      up.place(camera, { ...base, heading: a, vx: v * Math.sin(a), vz: v * Math.cos(a) }, DT, false);
      last = Math.abs(wrap(up.direction - a)) * DEG;
      expect(last).toBeLessThan(27);
    }
    expect(last).toBeLessThan(1);
    // in circles on full lock it goes round with the car, one way and evenly
    const rate = rates(drive(12, { v: () => 9, turn: () => 0.9 }).picture);
    expect(Math.min(...rate)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...rate)).toBeLessThan((0.9 + 1e-3) * DEG);
  });

  it('a cut goes at once to the way of the car, or to its nose when it stands or reverses', () => {
    const up = new AboveCamera(), camera = lens(), car = { x: 0, y: 0, z: 0, vx: 30, vz: 0, heading: 1.2, reversing: false };
    up.place(camera, car, 0, true);
    expect(up.direction).toBeCloseTo(Math.PI / 2, 6);
    up.place(camera, { ...car, vx: 0, heading: 3 }, DT, true);
    expect(up.direction).toBeCloseTo(3, 6);
    for (let k = 0; k < 60; k++) up.place(camera, { ...car, vx: 0, heading: 3 }, DT, false);
    expect(up.direction).toBeCloseTo(3, 6);
    up.place(camera, { ...car, vx: -8, heading: Math.PI / 2, reversing: true }, DT, true);
    expect(up.direction).toBeCloseTo(Math.PI / 2, 6);
  });

  it('the same at 30, at 60 and at 120 frames a second', () => {
    const [a, b, c] = [30, 60, 120].map((hz) => drive(6, { v: () => 12, turn: (s) => (Math.PI / 3) * bend(s, 0.5, 3.9) }, hz).picture);
    a.forEach((p, k) => { expect(Math.abs(p - b[2 * k])).toBeLessThan(2); expect(Math.abs(p - c[4 * k])).toBeLessThan(2); });
  });

  it('round a whole lap the road ahead points up the screen, turning smoothly through hairpins and S bends', () => {
    for (const [key, v] of [['monaco', 16], ['suzuka', 45]] as const) {
      const t = trackOf(key), n = t.samples.length, ds = t.length / n;
      const camera = lens(), up = new AboveCamera();
      up.place(camera, onRoad(t, 0, v), 0, true);
      let was = up.direction, rate = 0, fastest = 0, sharpest = 0, up30 = 0, count = 0;
      const p = new THREE.Vector3();
      for (let s = v * DT; s < t.length; s += v * DT) {
        const i = Math.floor(s / ds);
        up.place(camera, onRoad(t, i, v), DT, false);
        const r = wrap(up.direction - was) / DT;
        fastest = Math.max(fastest, Math.abs(r) * DEG);
        sharpest = Math.max(sharpest, (Math.abs(r - rate) / DT) * DEG);
        rate = r; was = up.direction;
        camera.updateMatrixWorld();
        const a = t.samples[(i + Math.round(25 / ds)) % n];
        if (p.set(a.x, a.y, a.z).project(camera).y > -1 + 2 * ABOVE.place) up30++;
        count++;
      }
      expect(fastest, key).toBeLessThanOrEqual(ABOVE.turnMost + 1e-6);
      expect(sharpest, key).toBeLessThan(400); // degrees per second, per second: no jerk
      expect(up30 / count, key).toBeGreaterThan(0.97); // the road 25 m ahead is above the car
    }
  });
});

/** the picture from above at sample i of a lap, as the game sets it up */
function picture(t: Track, scene: THREE.Scene, i: number, v: number, north = false) {
  const camera = lens(), up = new AboveCamera(), glow = { threshold: 0.7, strength: 0.4 };
  const view = new AboveView(scene, camera, t, glow);
  view.picture = up;
  up.north = north;
  const car = onRoad(t, i, v);
  up.place(camera, car, 0, true);
  view.frame(true, car.x, car.y, car.z, i);
  camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  return { camera, car, view, glow };
}

describe('nothing hides the car or the road', () => {
  /** first thing solid, not cut open, in front of a point of the road */
  function hidden(t: Track, scene: THREE.Scene, camera: THREE.Camera, car: AboveSubject, at: { x: number; y: number; z: number }): string | null {
    const spans = t.bridges.map((b) => b.span), map = maps.get(t) ?? roadMap(t, (i) => onBridge(spans, i, t.samples.length));
    maps.set(t, map);
    const to = new THREE.Vector3(at.x, at.y + 0.7, at.z), way = to.clone().sub(camera.position), far = way.length();
    const ray = new THREE.Raycaster(camera.position, way.normalize(), 0.5, far - 0.3);
    const meshes: THREE.Object3D[] = [];
    scene.traverseVisible((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
    for (const h of ray.intersectObjects(meshes, false)) {
      const m = (h.object as THREE.Mesh).material as THREE.Material;
      if (m.customProgramCacheKey().includes('|cut') && cutAway(map, camera.position, h.point, car)) continue;
      return `${h.object.name || h.object.parent?.name || 'a mesh'} ${h.point.y.toFixed(1)} m high`;
    }
    return null;
  }
  const maps = new Map<Track, ReturnType<typeof roadMap>>();

  it.each([false, true])('in the tunnel of Monaco (north up: %s)', (north) => {
    const t = trackOf('monaco'), scene = new THREE.Scene();
    scene.add(buildTrackModel(t, 'verde'));
    for (const s of [1430, 1470, 1500, 1650, 1860]) {
      const i = t.indexAtS(s), { camera, car, view } = picture(t, scene, i, 50, north);
      for (const k of [0, 10, 25]) expect(hidden(t, scene, camera, car, t.samples[i + k]), `${s} m, ${2 * k} m ahead`).toBeNull();
      view.frame(false);
      if (s > 1480) expect(hidden(t, scene, camera, car, t.samples[i]), 'undressed, the roof is there').not.toBeNull();
    }
  });

  it.each([false, true])('at Suzuka, under the bridge and over it; off the view the deck is whole again (north up: %s)', (north) => {
    const t = trackOf('suzuka'), scene = new THREE.Scene(), n = t.samples.length;
    scene.add(buildTrackModel(t, 'verde'));
    const [c] = t.crossings;
    const before = snapshot(scene);
    for (const [name, at] of [['under', c.lower], ['over', c.upper]] as const) {
      for (const back of [30, 8, 0]) {
        const i = (at - back + n) % n, { camera, car, view } = picture(t, scene, i, 50, north);
        for (const k of [0, back, back + 6]) expect(hidden(t, scene, camera, car, t.samples[(i + k) % n]), `${name}, ${2 * back} m before, ${2 * k} m ahead`).toBeNull();
        view.frame(false);
        if (name === 'under' && back === 0) expect(hidden(t, scene, camera, car, t.samples[i]), 'undressed, the deck is there').not.toBeNull();
      }
    }
    expect(snapshot(scene)).toEqual(before);
  });

  it.each([false, true])('past the gantry, trees, stands and city blocks: a stretch of every kind of circuit (north up: %s)', (north) => {
    for (const key of ['spa', 'singapore', 'monza']) {
      const t = trackOf(key), scene = new THREE.Scene(), n = t.samples.length;
      scene.add(buildTrackModel(t, 'nero'));
      for (let m = 0; m < 6; m++) {
        const i = Math.round((m * n) / 6 + n - 15) % n, { camera, car, view } = picture(t, scene, i, 60, north);
        for (const k of [0, 15, 40]) {
          const s = t.samples[(i + k) % n], p = new THREE.Vector3(s.x, s.y, s.z).project(camera);
          if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
          expect(hidden(t, scene, camera, car, s), `${key}, sample ${i}, ${2 * k} m ahead`).toBeNull();
        }
        view.frame(false);
      }
    }
  });

  it('no hill of any circuit stands between the camera and the road in the picture', () => {
    const p = new THREE.Vector3();
    for (const { key } of TRACKS) {
      const t = trackOf(key), n = t.samples.length, camera = lens(), up = new AboveCamera();
      for (const [v, north] of [[0, false], [90, false], [90, true]] as const) {
        up.north = north;
        for (let i = 0; i < n; i += 40) {
          up.place(camera, onRoad(t, i, v), 0, true);
          camera.updateMatrixWorld();
          const e = camera.position;
          for (let k = 0; k < 110; k += 10) {
            const s = t.samples[(i + k) % n];
            p.set(s.x, s.y, s.z).project(camera);
            if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
            // (the last stretch is over the road and its shoulders; where the lap crosses itself the cut sees to it)
            for (let u = 0.1; u < 0.93; u += 0.06) {
              const x = e.x + (s.x - e.x) * u, z = e.z + (s.z - e.z) * u, y = e.y + (s.y - e.y) * u;
              if (t.terrain.heightAt(x, z) > y) throw new Error(`${key}: a hill hides sample ${(i + k) % n} from sample ${i} at ${v} m/s, ${north ? 'north up' : 'following the car'}`);
            }
          }
        }
      }
    }
  });
});

/** what a scene is made of, to the bit */
function snapshot(scene: THREE.Scene): string[] {
  const out: string[] = [];
  scene.traverse((o) => {
    if (o.name === 'player-ring') return;
    const m = o instanceof THREE.Mesh || o instanceof THREE.LineSegments ? o : null;
    let sum = 0;
    if (m) for (const [i, v] of (m.geometry.attributes.position.array as Float32Array).entries()) sum = (sum * 31 + v * (i % 97)) % 1e9;
    out.push(`${o.name}|${o.visible}|${m ? (m.material as THREE.Material).uuid : ''}|${sum}`);
  });
  return out;
}

describe('the scene is dressed for the view and undressed after it', () => {
  it('on: near plane out, the x-ray of the road off, the ring on the player; off: as it was, to the last bit', () => {
    const t = trackOf('monaco'), scene = new THREE.Scene();
    scene.add(buildTrackModel(t, 'verde'));
    const before = snapshot(scene);
    const { camera, view, glow } = picture(t, scene, 800, 30);
    expect(view.active).toBe(true);
    expect(view.detail).toBeLessThan(1);
    expect(camera.near).toBeGreaterThan(1);
    expect(glow.threshold).toBeLessThan(0.7);
    expect(scene.getObjectByName(HIDDEN_ROAD)!.visible).toBe(false);
    expect(scene.getObjectByName('player-ring')!.visible).toBe(true);
    expect(snapshot(scene)).not.toEqual(before);
    view.frame(false);
    expect(snapshot(scene)).toEqual(before);
    expect(scene.getObjectByName('player-ring')!.visible).toBe(false);
    expect(camera.near).toBe(0.1);
    expect(glow).toEqual({ threshold: 0.7, strength: 0.4 });
    expect(view.detail).toBe(1);
  });
});

describe('a bend is told before it is time to brake', () => {
  it('signs at 300, 200 and 100 m before the turn-in, beside the road, where the straight is long enough', () => {
    for (const { key } of TRACKS) {
      const t = trackOf(key), signs = cornerSigns(t), bends = findCorners(t), n = t.samples.length, ds = t.length / n;
      expect(signs.length, key).toBeGreaterThan(3);
      for (const s of signs) {
        const at = (t.samples[s.i].s + s.distance) % t.length;
        const bend = bends.find((c) => { const d = Math.abs(c.startS - at); return Math.min(d, t.length - d) < 2 * ds; });
        expect(bend?.dir, `${key} ${s.i}`).toBe(s.dir);
        const q = t.samples[s.i];
        expect(((s.x - q.x) * q.nx + (s.z - q.z) * q.nz) * s.side).toBeGreaterThan(t.pavedOffset(s.i));
      }
    }
  });

  it('a fast road car on its way to the first chicane of Monza: a sign of it is in the picture half a second before the brake, on a desktop and on a phone', () => {
    // a Ferrari F40 is at 267 km/h there and brakes for about 250 m: the bend itself comes into the picture too late
    const t = trackOf('monza'), n = t.samples.length, ds = t.length / n, v = 267 / 3.6, signs = cornerSigns(t);
    const chicane = findCorners(t).find((c) => c.startS > 400 && c.startS < 800)!, brakeAt = chicane.startS - 250;
    for (const [w, h, north] of [[1280, 720, false], [844, 390, false], [667, 375, false], [1280, 720, true], [844, 390, true], [667, 375, true]] as const) {
      const camera = lens(w / h), up = new AboveCamera(), p = new THREE.Vector3();
      up.north = north;
      up.place(camera, onRoad(t, t.indexAtS(brakeAt - 0.5 * v), v), 0, true, h);
      camera.updateMatrixWorld();
      const told = signs.some((s) => {
        const goes = (s.i * ds + s.distance - chicane.startS + t.length) % t.length;
        p.set(s.x, s.y, s.z).project(camera);
        return Math.min(goes, t.length - goes) < 5 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.97;
      });
      expect(told, `${w}x${h}${north ? ', north up' : ''}`).toBe(true);
    }
  });

  it('a phone sees not much less road than a desktop', () => {
    const seen = (kmh: number, w: number, h: number): number => aboveReach(aboveHeight(kmh / 3.6, room(h, w / h)), h).ahead;
    for (const kmh of [150, 267]) {
      expect(seen(kmh, 844, 390) / seen(kmh, 1280, 720)).toBeGreaterThan(0.79);
      expect(seen(kmh, 844, 390)).toBeGreaterThan((1.7 * kmh) / 3.6);
    }
  });

  it('the signs are drawn at a size kept on the screen, only those of the road just ahead, and gone with the view', () => {
    const t = trackOf('monza'), scene = new THREE.Scene(), n = t.samples.length;
    scene.add(buildTrackModel(t, 'verde'));
    const sign = cornerSigns(t).find((s) => s.distance === 300)!;
    const { view } = picture(t, scene, (sign.i - 60 + n) % n, 70);
    const group = scene.getObjectByName('corner-signs')!, shown = group.children.filter((c) => c.visible);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThan(group.children.length);
    const px = shown[0].scale.x * aboveReach(aboveHeight(70)).pxPerMetre;
    expect(px).toBeGreaterThan(17);
    expect(px).toBeLessThan(35);
    // the figures upright: up the screen is the way of the road there
    const way = new THREE.Vector3(0, 0, 1).transformDirection(shown[0].matrixWorld), q = t.samples[cornerSigns(t)[group.children.indexOf(shown[0])].i];
    expect(way.x * q.tx + way.z * q.tz).toBeGreaterThan(0.999);
    view.frame(false);
    expect(scene.getObjectByName('corner-signs')).toBeUndefined();
  });
});

it('a sign beyond a hairpin is not shown upside down, but once the car is round', () => {
  // Suzuka: the hairpin of the first corners, whose way back has a sign beside the way in
  const t = trackOf('suzuka'), scene = new THREE.Scene();
  scene.add(buildTrackModel(t, 'verde'));
  for (let s = 0; s < t.length; s += 50) {
    const { view, camera } = picture(t, scene, t.indexAtS(s), 60), up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    for (const c of scene.getObjectByName('corner-signs')!.children) {
      if (c.visible) expect(new THREE.Vector3(0, 0, 1).transformDirection(c.matrixWorld).dot(up.setY(0).normalize())).toBeGreaterThan(0.49);
    }
    view.frame(false);
  }
});

it('chosen while the car rolls back in a forward gear, the picture starts from its nose, which is where it will go', () => {
  const up = new AboveCamera(), back = (deg: number): AboveSubject => ({ x: 0, y: 0, z: 0, vx: 8 * Math.sin(deg / DEG), vz: 8 * Math.cos(deg / DEG), heading: 0, reversing: false });
  up.place(lens(), back(178), 0, true);
  expect(up.direction).toBe(0);
  up.place(lens(), back(60), 0, true); // in a slide it is still the way
  expect(up.direction * DEG).toBeCloseTo(60, 6);
});

describe('north up', () => {
  const at = (camera: THREE.PerspectiveCamera, car: AboveSubject): THREE.Vector3 => { camera.updateMatrixWorld(); return new THREE.Vector3(car.x, car.y, car.z).project(camera); };
  const going = (deg: number, v: number): AboveSubject => ({ x: 10, y: 3, z: -20, vx: v * Math.sin(deg / DEG), vz: v * Math.cos(deg / DEG), heading: deg / DEG, reversing: false });

  it('never turns: north (+z) is up and east (-x) to the right, like the minimap, whatever the car does', () => {
    const camera = lens(), up = new AboveCamera(), p = new THREE.Vector3();
    up.north = true;
    up.place(camera, going(130, 40), 0, true);
    for (let k = 0; k < 300; k++) {
      up.place(camera, going(130 + 2 * k, 40), DT, false);
      expect(up.direction).toBe(0);
    }
    const car = going(730, 40), here = at(camera, car);
    expect(p.set(car.x, car.y, car.z + 20).project(camera).y).toBeGreaterThan(here.y + 0.05);
    expect(p.set(car.x - 20, car.y, car.z).project(camera).x).toBeGreaterThan(here.x + 0.05);
    expect(p.set(car.x - 20, car.y, car.z).project(camera).y).toBeCloseTo(here.y, 6);
  });

  it('the car stands off the middle against its way, and in the middle at rest', () => {
    for (const [w, h] of [[1280, 720], [844, 390], [390, 844]]) {
      const camera = lens(w / h), up = new AboveCamera(), across = w > h ? ABOVE.northAcross : ABOVE.northUp;
      up.north = true;
      for (const [deg, x, y] of [[0, 0, -ABOVE.northUp], [180, 0, ABOVE.northUp], [90, across, 0], [270, -across, 0]]) {
        up.place(camera, going(deg, 40), 0, true, h);
        const p = at(camera, going(deg, 40));
        expect(p.x, `${w}x${h}, ${deg}`).toBeCloseTo(x, 4);
        expect(p.y, `${w}x${h}, ${deg}`).toBeCloseTo(y, 4);
      }
      up.place(camera, going(45, 0), 0, true, h);
      const p = at(camera, going(45, 0));
      expect(Math.hypot(p.x, p.y)).toBeLessThan(1e-4);
    }
  });

  it('round a hairpin the car goes from the bottom of the picture to the top, without a rush', () => {
    const camera = lens(), up = new AboveCamera();
    up.north = true;
    up.place(camera, going(0, 25), 0, true);
    let last = at(camera, going(0, 25)), fastest = 0;
    for (let k = 1; k <= 60 * 9; k++) {
      const car = going(Math.min(180, k), 25);
      up.place(camera, car, DT, false);
      const p = at(camera, car);
      fastest = Math.max(fastest, Math.hypot((p.x - last.x) * 640, (p.y - last.y) * 360) / DT);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(ABOVE.northAcross);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(ABOVE.northUp + 1e-6);
      last = p;
    }
    expect(fastest).toBeLessThan(230); // px/s
    expect(last.y).toBeCloseTo(ABOVE.northUp, 1);
  });

  it('from one kind of the view to the other there is one cut, and no turning', () => {
    const car = { x: 5, z: 9, heading: 2, vx: 40, vy: 0, speed: 40, bodyY: 1, pitch: 0, bodyPitch: 0, gear: 3, velocityWorld: () => [40 * Math.sin(2), 40 * Math.cos(2)] } as unknown as Car;
    const chase = new ChaseCamera(lens());
    chase.preset = 3;
    chase.snap(car);
    expect(chase.overhead.direction).toBeCloseTo(2, 6);
    chase.cycle();
    chase.update(car, DT);
    expect(chase.overhead.direction).toBe(0);
    const there = chase.camera.position.clone();
    for (let k = 0; k < 60; k++) chase.update(car, DT);
    expect(chase.camera.position.distanceTo(there)).toBeLessThan(0.01);
    chase.preset = 3;
    chase.update(car, DT);
    expect(chase.overhead.direction).toBeCloseTo(2, 6);
  });

  it('the choice is kept with the others, and a link can ask for it', () => {
    const camera = CAMERA_PRESETS.findIndex((p) => p.north);
    expect(camera).toBeGreaterThan(0);
    expect(sanitizeSetup({ ...DEFAULT_SETUP, camera }).camera).toBe(camera);
    const cfg = (q: string, saved: number) => parseRaceConfig(new URLSearchParams(q), { camera: saved, difficulty: 'facile' }, { trackLength: 5000, cameras: CAMERA_PRESETS.length }).camera;
    expect(cfg('', camera)).toBe(camera);
    expect(cfg('cam=4', 0)).toBe(camera);
  });

  it('the signs are written for the page, off the road wherever it goes, and their arrow points where the bend is seen to go', () => {
    const v = new THREE.Vector3();
    for (const key of ['suzuka', 'monaco', 'spa']) {
      const t = trackOf(key), n = t.samples.length, scene = new THREE.Scene(), signs = cornerSigns(t);
      let seen = 0;
      for (let i = 0; i < n; i += 60) {
        const { view } = picture(t, scene, i, 50, true);
        scene.getObjectByName('corner-signs')!.children.forEach((board, k) => {
          if (!board.visible) return;
          seen++;
          const { side, dir, i: j } = signs[k], q = t.samples[j], [plate, figures, arrow] = board.children as (THREE.Mesh | THREE.LineSegments)[];
          expect(new THREE.Vector3(0, 0, 1).transformDirection(figures.matrixWorld).z).toBeCloseTo(1, 6);
          // every corner of the plate is past the place of the sign, seen from the road, and the nearest is at it
          const out = [0, 1, 2, 5].map((c) => {
            v.fromBufferAttribute(plate.geometry.attributes.position as THREE.BufferAttribute, c).applyMatrix4(plate.matrixWorld);
            return ((v.x - signs[k].x) * q.nx + (v.z - signs[k].z) * q.nz) * side;
          });
          expect(Math.min(...out)).toBeCloseTo(0, 3);
          // the stroke of the arrow that ends in its head goes to the side the bend goes to
          const p = arrow.geometry.attributes.position as THREE.BufferAttribute;
          const a = new THREE.Vector3().fromBufferAttribute(p, 4).applyMatrix4(arrow.matrixWorld), b = v.fromBufferAttribute(p, 5).applyMatrix4(arrow.matrixWorld);
          expect(((b.x - a.x) * q.nx + (b.z - a.z) * q.nz) * dir).toBeGreaterThan(0.99 * a.distanceTo(b));
        });
        view.frame(false);
      }
      expect(seen, key).toBeGreaterThan(5);
    }
  });
});

it('a step of quality under the view: the asphalt it brings is dimmed like the other, and whole again off the view', () => {
  const t = trackOf('monza'), scene = new THREE.Scene();
  scene.add(buildTrackModel(t, 'verde'));
  const { view, car } = picture(t, scene, 100, 30), road = scene.getObjectByName(ROAD_SURFACE) as THREE.Mesh;
  const lit = new THREE.ShaderMaterial({ uniforms: { uAlbedo: { value: 1 } } });
  view.under(() => { road.material = lit; });
  view.frame(true, car.x, car.y, car.z, 100);
  expect(lit.uniforms.uAlbedo.value).toBeLessThan(1);
  view.frame(false);
  expect(lit.uniforms.uAlbedo.value).toBe(1);
});
