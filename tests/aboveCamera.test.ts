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
    expect(CAMERA_PRESETS.length).toBe(4);
  });

  it('the chase views are where they were, before and after a look from above', () => {
    const car = { x: 5, z: 9, heading: 0, vx: 40, vy: 0, speed: 40, bodyY: 1, pitch: 0, bodyPitch: 0, gear: 3, velocityWorld: () => [0, 40] } as unknown as Car;
    const fresh = new ChaseCamera(lens()), been = new ChaseCamera(lens());
    been.preset = 3;
    been.snap(car);
    expect(been.above).toBe(true);
    expect(been.inside).toBe(false);
    expect(been.camera.position.y).toBeGreaterThan(50);
    been.cycle();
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
      up.track = t;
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
      up.track = t;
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

describe('the way the picture is turned', () => {
  /** the turn of the picture while the car does as `car` says, starting from the straight of Monza */
  const watch = (seconds: number, car: (s: number, base: AboveSubject) => Partial<AboveSubject>): number[] => {
    const t = trackOf('monza'), camera = lens(), up = new AboveCamera();
    up.track = t;
    const base = onRoad(t, 200, 0);
    up.place(camera, { ...base, ...car(0, base) }, 0, true);
    const out: number[] = [];
    for (let k = 1; k <= seconds * 60; k++) { up.place(camera, { ...base, ...car(k / 60, base) }, DT, false); out.push(wrap(up.direction - base.heading) * DEG); }
    return out;
  };

  it('stays still while the car stands, spins, slides sideways or is driven backwards', () => {
    const still = watch(3, () => ({}));
    const spin = watch(3, (s, b) => ({ heading: b.heading + 6 * s, vx: 20 * Math.sin(b.heading), vz: 20 * Math.cos(b.heading) }));
    const slide = watch(3, (_, b) => ({ heading: b.heading + 1.2, vx: 15 * Math.sin(b.heading + 0.5), vz: 15 * Math.cos(b.heading + 0.5) }));
    const back = watch(4, (_, b) => ({ vx: -10 * Math.sin(b.heading), vz: -10 * Math.cos(b.heading), reversing: true }));
    for (const a of [still, spin, slide, back]) for (const d of a) expect(Math.abs(d)).toBeLessThan(2);
  });

  it('turns round, once and at a bounded pace, only for a car that keeps driving against the track', () => {
    const against = (_: number, b: AboveSubject) => ({ heading: b.heading + Math.PI, vx: -20 * Math.sin(b.heading), vz: -20 * Math.cos(b.heading) });
    const a = watch(6, against);
    expect(Math.abs(a[Math.floor(60 * (ABOVE.againstAfter - 0.1))])).toBeLessThan(2);
    expect(Math.abs(a[a.length - 1])).toBeGreaterThan(178);
    for (let k = 1; k < a.length; k++) expect(Math.abs(wrap((a[k] - a[k - 1]) / DEG)) * DEG * 60).toBeLessThanOrEqual(ABOVE.turnMost + 1e-6);
  });

  it('without a track it goes by the way the car moves, and keeps it when the car stands', () => {
    const camera = lens(), up = new AboveCamera();
    const car = { x: 0, y: 0, z: 0, vx: 30, vz: 0, heading: 0, reversing: false };
    up.place(camera, car, 0, true);
    expect(up.direction).toBeCloseTo(Math.PI / 2, 6);
    for (let k = 0; k < 60; k++) up.place(camera, { ...car, vx: 0, heading: 3 }, DT, false);
    expect(up.direction).toBeCloseTo(Math.PI / 2, 6);
  });

  it('round a whole lap the road ahead points up the screen, turning smoothly through hairpins and S bends', () => {
    for (const [key, v] of [['monaco', 16], ['suzuka', 45]] as const) {
      const t = trackOf(key), n = t.samples.length, ds = t.length / n;
      const camera = lens(), up = new AboveCamera();
      up.track = t;
      up.place(camera, onRoad(t, 0, v), 0, true);
      let was = up.direction, rate = 0, most = 0, sharpest = 0, up30 = 0, count = 0;
      const p = new THREE.Vector3();
      for (let s = v * DT; s < t.length; s += v * DT) {
        const i = Math.floor(s / ds);
        up.place(camera, onRoad(t, i, v), DT, false);
        const r = wrap(up.direction - was) / DT;
        most = Math.max(most, Math.abs(r) * DEG);
        sharpest = Math.max(sharpest, (Math.abs(r - rate) / DT) * DEG);
        rate = r; was = up.direction;
        camera.updateMatrixWorld();
        const a = t.samples[(i + Math.round(25 / ds)) % n];
        if (p.set(a.x, a.y, a.z).project(camera).y > -1 + 2 * ABOVE.place) up30++;
        count++;
      }
      expect(most, key).toBeLessThan(ABOVE.turnMost);
      expect(sharpest, key).toBeLessThan(400); // degrees per second, per second: no jerk
      expect(up30 / count, key).toBeGreaterThan(0.97); // the road 25 m ahead is above the car
    }
  });
});

/** the picture from above at sample i of a lap, as the game sets it up */
function picture(t: Track, scene: THREE.Scene, i: number, v: number) {
  const camera = lens(), up = new AboveCamera(), glow = { threshold: 0.7, strength: 0.4 };
  const view = new AboveView(scene, camera, t, glow);
  up.track = t;
  up.index = i;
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

  it('in the tunnel of Monaco', () => {
    const t = trackOf('monaco'), scene = new THREE.Scene();
    scene.add(buildTrackModel(t, 'verde'));
    for (const s of [1430, 1470, 1500, 1650, 1860]) {
      const i = t.indexAtS(s), { camera, car, view } = picture(t, scene, i, 50);
      for (const k of [0, 10, 25]) expect(hidden(t, scene, camera, car, t.samples[i + k]), `${s} m, ${2 * k} m ahead`).toBeNull();
      view.frame(false);
      if (s > 1480) expect(hidden(t, scene, camera, car, t.samples[i]), 'undressed, the roof is there').not.toBeNull();
    }
  });

  it('at Suzuka, under the bridge and over it; off the view the deck is whole again', () => {
    const t = trackOf('suzuka'), scene = new THREE.Scene(), n = t.samples.length;
    scene.add(buildTrackModel(t, 'verde'));
    const [c] = t.crossings;
    const before = snapshot(scene);
    for (const [name, at] of [['under', c.lower], ['over', c.upper]] as const) {
      for (const back of [30, 8, 0]) {
        const i = (at - back + n) % n, { camera, car, view } = picture(t, scene, i, 50);
        for (const k of [0, back, back + 6]) expect(hidden(t, scene, camera, car, t.samples[(i + k) % n]), `${name}, ${2 * back} m before, ${2 * k} m ahead`).toBeNull();
        view.frame(false);
        if (name === 'under' && back === 0) expect(hidden(t, scene, camera, car, t.samples[i]), 'undressed, the deck is there').not.toBeNull();
      }
    }
    expect(snapshot(scene)).toEqual(before);
  });

  it('past the gantry, trees, stands and city blocks: a stretch of every kind of circuit', () => {
    for (const key of ['spa', 'singapore', 'monza']) {
      const t = trackOf(key), scene = new THREE.Scene(), n = t.samples.length;
      scene.add(buildTrackModel(t, 'nero'));
      for (let m = 0; m < 6; m++) {
        const i = Math.round((m * n) / 6 + n - 15) % n, { camera, car, view } = picture(t, scene, i, 60);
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
      up.track = t;
      for (const v of [0, 90]) {
        for (let i = 0; i < n; i += 40) {
          up.index = i;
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
              if (t.terrain.heightAt(x, z) > y) throw new Error(`${key}: a hill hides sample ${(i + k) % n} from sample ${i} at ${v} m/s`);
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
    for (const [w, h] of [[1280, 720], [844, 390], [667, 375]]) {
      const camera = lens(w / h), up = new AboveCamera(), p = new THREE.Vector3();
      up.track = t;
      up.place(camera, onRoad(t, t.indexAtS(brakeAt - 0.5 * v), v), 0, true, h);
      camera.updateMatrixWorld();
      const told = signs.some((s) => {
        const goes = (s.i * ds + s.distance - chicane.startS + t.length) % t.length;
        p.set(s.x, s.y, s.z).project(camera);
        return Math.min(goes, t.length - goes) < 5 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.97;
      });
      expect(told, `${w}x${h}`).toBe(true);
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

it('circles on full lock do not turn the picture round', () => {
  const t = trackOf('monza'), camera = lens(), up = new AboveCamera(), base = onRoad(t, 200, 0);
  up.track = t;
  up.place(camera, base, 0, true);
  // 9 m/s round a circle of 10 m: about two seconds of each go against the track
  for (let k = 0; k < 60 * 12; k++) {
    const a = base.heading + (0.9 * k) / 60;
    up.place(camera, { ...base, heading: a, vx: 9 * Math.sin(a), vz: 9 * Math.cos(a) }, DT, false);
    expect(Math.abs(wrap(up.direction - base.heading)) * DEG).toBeLessThan(5);
  }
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
