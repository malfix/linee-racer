import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Car } from '../src/physics/car';
import { createGhostViews } from '../src/race/ghostViews';
import { CARS, carById } from '../src/realCars/catalogue';
import { CarModel } from '../src/render/carModel';
import { CarShadows } from '../src/render/carShadow';
import type { Particles } from '../src/render/particles';
import { Spray } from '../src/render/spray';
import { TyreMarks } from '../src/render/tyreMarks';
import { TyreTraces } from '../src/render/tyreTraces';
import { wheelGaps } from '../src/render/wheelHang';
import { ReplayBuffer } from '../src/replay';
import { Sim } from '../src/sim';
import { Track, TRACK_ANELLO } from '../src/track/track';

/** wheels leave the road when the springs no longer push them onto it, and hang from the body */

const DT = 1 / 1000;
const coast = { throttle: 0.2, brake: 0, steer: 0, handbrake: 0 };
type Parts = { pivots: THREE.Object3D[]; extra: { pivot: THREE.Object3D; r: number }[]; body: THREE.Object3D; radii: number[]; mirrorPlane: { value: THREE.Vector4 } };
const partsOf = (m: CarModel) => m as unknown as Parts;

/** a car driven at 25 m/s over a ramp with a drop behind it; `each` sees it drawn sixty times a second */
function jump(id: string, each: (car: Car, m: CarModel, t: number) => void, seconds = 1.8): void {
  const entry = carById(id), car = new Car(entry.params);
  car.ground = (_x, z) => (z > 10 && z < 22 ? 0.05 * (z - 10) : 0);
  car.reset(0, 0, 0);
  car.setSpeed(25);
  car.gear = 3;
  const m = new CarModel(car, entry.size);
  for (let f = 0; f < seconds * 60; f++) {
    for (let k = 0; k < 17; k++) car.step(DT, coast);
    m.update(car);
    m.refresh(new THREE.Vector3(5, 3, car.z));
    each(car, m, f / 60);
  }
}

/** how far the bottom of wheel `i` is drawn over the road under it, on level ground (m) */
function over(m: CarModel, car: Car, i: number): number {
  const { pivots, radii } = partsOf(m);
  return pivots[i].position.y - radii[i] - car.wheels[i].ground;
}

describe('where a wheel hangs', () => {
  it('it is off the road when its springs carry nothing, and only then', () => {
    for (const { params: p, size } of CARS) {
      const out = [0, 0, 0, 0], rest = (p.mass * 9.81 * p.b) / (2 * (p.a + p.b)) + (p.suction * p.suctionFront) / 2;
      const end = Math.min(size.droop, rest / p.springFront);
      let wrong = 0, low = 0;
      for (let l = -0.5; l <= 0.2; l += 0.01) for (const r of [-0.3, -0.1, 0, 0.05, 0.15]) {
        const road = [l, r];
        wheelGaps(p, size.droop, [l, r, 0, 0], out);
        // what the spring and the bar push the two wheels down with, where they are drawn
        const at = road.map((c, i) => c + out[i]);
        const push = at.map((c, i) => rest + p.springFront * c + p.arbFront * (c - at[1 - i]));
        for (const i of [0, 1]) {
          // on the road: pushed onto it. Off it: held up by nothing but its springs, or at the end of its travel with something left to push
          if (out[i] === 0 ? push[i] < -1e-6 : push[i] < -1e-6 || (push[i] > 1e-6 && at[i] > -end + 1e-9)) wrong++;
          if (out[i] > 0 && at[i] < -end - 1e-9) low++;
        }
        // with the other wheel on the road this is the load of the physics, sign for sign
        if (r >= 0 && l > -end && out[0] > 1e-9 !== rest + p.springFront * l + p.arbFront * (l - r) < -1e-6) wrong++;
      }
      expect([wrong, low]).toEqual([0, 0]);
    }
  });

  it.each(['audi-r18', 'ferrari-f2004', 'vw-golf-gti-mk1', 'mini-cooper-s', 'ferrari-f40', 'porsche-911-gt3-rs', 'citroen-2cv', 'mercedes-g63-6x6'])('%s thrown up on one side: no wheel in the air hangs below its travel, nor jumps', (id) => {
    const entry = carById(id), p = entry.params, car = new Car(p);
    // a ramp under the left wheels alone: it flies rolled over to the right
    car.ground = (x, z) => (x > 0 && z > 10 && z < 18 ? 0.08 * (z - 10) : 0);
    car.reset(0, 0, 0);
    car.setSpeed(25);
    car.gear = 3;
    const m = new CarModel(car, entry.size), was = [0, 0, 0, 0], had = [0, 0, 0, 0];
    let below = 0, jumped = 0, flown = 0, sunk = 0;
    for (let f = 0; f < 250; f++) {
      for (let k = 0; k < 8; k++) car.step(DT, coast);
      m.update(car);
      if (Math.abs(car.roll) > 0.02 && car.wheels.some((w, i) => w.Fz === 0 && m.gap(i) > 0.02)) flown++;
      car.wheels.forEach((w, i) => {
        const l = p.a + p.b, share = w.front ? p.suctionFront : 1 - p.suctionFront;
        const rest = (p.mass * 9.81 * (w.front ? p.b : p.a)) / (2 * l) + (p.suction * share) / 2;
        const end = Math.min(entry.size.droop, rest / (w.front ? p.springFront : p.springRear));
        const height = w.ground - (car.bodyY + car.pitch * w.x + car.roll * w.y);
        if (m.gap(i) > 0) below = Math.max(below, -end - (height + m.gap(i)));
        sunk = Math.min(sunk, m.gap(i));
        // the gap moves no faster than body and road do under the two wheels of the axle
        const moved = Math.abs(height - had[i]);
        const other = i ^ 1, mate = car.wheels[other];
        const pair = mate.ground - (car.bodyY + car.pitch * mate.x + car.roll * mate.y);
        jumped = Math.max(jumped, Math.abs(m.gap(i) - was[i]) - moved - Math.abs(pair - had[other]));
        was[i] = m.gap(i);
      });
      car.wheels.forEach((w, i) => { had[i] = w.ground - (car.bodyY + car.pitch * w.x + car.roll * w.y); });
    }
    expect(flown).toBeGreaterThan(3);
    expect(below).toBeLessThan(1e-9);
    expect(jumped).toBeLessThan(1e-3);
    expect(sunk).toBe(0);
  });

  it('it follows the body without a jump, and high enough it hangs at the end of its travel', () => {
    for (const { params: p, size } of CARS) {
      const out = [0, 0, 0, 0];
      let up = 0, back = 0;
      for (const lean of [0, 0.06, -0.06]) {
        let was = wheelGaps(p, size.droop, [lean, -lean, lean, -lean], [0, 0, 0, 0]);
        for (let h = 0; h < 0.8; h += 0.001) {
          wheelGaps(p, size.droop, [-h + lean, -h - lean, -h + lean, -h - lean], out);
          // a millimetre of body moves a wheel by a few at most, and never back down
          for (let i = 0; i < 4; i++) { up = Math.max(up, out[i] - was[i]); back = Math.min(back, out[i] - was[i]); }
          was = [...out];
        }
      }
      expect(up).toBeLessThan(0.0045);
      expect(back).toBeGreaterThan(-1e-9);
      wheelGaps(p, size.droop, [-2, -2, -2, -2], out);
      out.forEach((g) => { expect(2 - g).toBeLessThanOrEqual(size.droop + 1e-6); });
    }
    const down = (id: string) => { const c = carById(id); return 2 - wheelGaps(c.params, c.size.droop, [-2, -2, -2, -2], [0, 0, 0, 0])[0]; };
    // a Formula 1 car hangs its wheels by a hand's thickness at most, a road car more, a 2CV and an off-roader the most
    expect(down('ferrari-f2004')).toBeLessThan(0.03);
    expect(down('vw-golf-gti-mk1')).toBeCloseTo(0.09, 3);
    for (const id of ['citroen-2cv', 'mercedes-g63-6x6']) expect(down(id)).toBeCloseTo(0.17, 3);
  });
});

describe('a car that jumps', () => {
  it.each(['ferrari-f2004', 'vw-golf-gti-mk1', 'mercedes-g63-6x6', 'citroen-2cv', 'porsche-911-gt3-rs'])('%s: all its wheels leave the road with it, hang under their arches and come back', (id) => {
    let flown = 0, high = 0;
    const { size } = carById(id);
    jump(id, (car, m) => {
      const { pivots, body, radii, extra } = partsOf(m);
      const inAir = car.wheels.every((w) => w.Fz === 0) && car.bodyY > 0.35;
      car.wheels.forEach((w, i) => {
        expect(over(m, car, i)).toBeGreaterThan(-0.02); // on the short edge of the ramp the road is not a plane
        // from the body it hangs no lower than its travel, and is over the place of its axle
        const at = body.worldToLocal(pivots[i].getWorldPosition(new THREE.Vector3()));
        expect(at.y - radii[i]).toBeGreaterThan(-Math.max(size.droop, 9.81 / (2 * Math.PI) ** 2) - 0.02);
        expect(Math.abs(at.z - w.x)).toBeLessThan(0.06);
        expect(Math.abs(at.x - w.y)).toBeLessThan(0.03);
        if (inAir) { expect(over(m, car, i)).toBeGreaterThan(0.05); high = Math.max(high, over(m, car, i)); }
      });
      if (inAir) { flown++; for (const e of extra) expect(e.pivot.position.y - e.r).toBeGreaterThan(0.05); }
    });
    expect(flown).toBeGreaterThan(3);
    expect(high).toBeGreaterThan(0.2);
    jump(id, (car, m, t) => { if (t > 2.6) car.wheels.forEach((_, i) => { expect(Math.abs(over(m, car, i))).toBeLessThan(0.002); }); }, 3);
  });

  it('its reflection on a wet road stays under the road: it parts from the car', () => {
    const entry = carById('ferrari-f40'), car = new Car(entry.params);
    car.reset(0, 0, 0);
    const m = new CarModel(car, entry.size);
    m.addReflection(false);
    car.bodyY = 0.5;
    m.update(car);
    m.refresh(new THREE.Vector3(5, 3, 0));
    const plane = partsOf(m).mirrorPlane.value;
    expect(plane.y).toBeCloseTo(1, 6);
    expect(plane.w).toBeCloseTo(0, 6); // the plane of the road, at 0, not of the car half a metre up
    expect(m.groundY).toBe(0);
  });

  it('it strikes sparks where its floor comes down on the road, and none at rest, rolling or on the grass', () => {
    const sparks: number[] = [];
    const particles = new Proxy({}, { get: (_t, k) => (k === 'sparksAt' ? (...a: number[]) => { sparks.push(a[5]); } : () => undefined) }) as Particles;
    const traces = new TyreTraces(new TyreMarks(), particles);
    let flown = false, early = 0, onGrass = true;
    const land = (car: Car, m: CarModel): void => {
      if (onGrass) for (const w of car.wheels) w.surfMu = 0.4;
      flown ||= car.wheels.every((w) => w.Fz === 0);
      traces.car(0, car, 1 / 60, true, 0.045); // the floor of a Formula 1 car
      expect(m.floor).toBeGreaterThan(0);
      if (!flown && car.z < 9) early += sparks.length;
    };
    jump('ferrari-f2004', land);
    expect(sparks).toHaveLength(0);
    onGrass = flown = false;
    traces.moved();
    jump('ferrari-f2004', land);
    expect(early).toBe(0);
    expect(sparks.length).toBeGreaterThan(0);
    expect(Math.max(...sparks)).toBeGreaterThan(1);
  });
});

describe('the shadow it drops on the road, seen from behind the car', () => {
  /** the lines drawn: ends (world) and how strong; the dark patch inside them uses the same points */
  const drawn = (m: CarModel): { x: number; y: number; z: number; ink: number }[] => {
    const s = new CarShadows();
    s.begin();
    m.castShadow(s);
    s.end();
    if (!s.object.visible) return [];
    const { position: p, color: c } = s.lines.geometry.attributes;
    const n = s.lines.geometry.drawRange.count, inner = s.patch.geometry;
    expect(inner.drawRange.count).toBeGreaterThan(0);
    for (let i = 0; i < inner.drawRange.count; i++) expect(inner.index!.getX(i)).toBeLessThan(n);
    return Array.from({ length: n }, (_, i) => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), ink: c.getW(i) }));
  };

  it('none on its four wheels; in the air it stays on the road under the car, at every heading', () => {
    for (const { id, params, size } of CARS) {
      const car = new Car(params), m = new CarModel(car, size);
      car.reset(40, -30, 2);
      m.update(car);
      expect(drawn(m), id).toHaveLength(0);
      car.bodyY = 0.5;
      m.update(car);
      const lines = drawn(m);
      expect(lines.length, id).toBeGreaterThan(40);
      for (const p of lines) {
        expect(p.y).toBeCloseTo(0.03, 6);
        expect(p.ink).toBeGreaterThan(0.3);
        const fwd = Math.sin(2) * (p.x - 40) + Math.cos(2) * (p.z + 30);
        expect(Math.hypot(p.x - 40, p.z + 30)).toBeLessThan(size.length);
        expect(fwd).toBeLessThan(size.length * 0.7);
      }
    }
  });

  it('only by the wheel that is up, stronger the higher it is', () => {
    const entry = carById('mercedes-g63-6x6'), car = new Car(entry.params), m = new CarModel(car, entry.size);
    car.reset(0, 0, 0);
    const lit = [0.115, 0.13].map((roll) => {
      car.bodyY = 0.04; car.roll = roll;
      m.update(car);
      expect(m.gap(1)).toBe(0);
      expect(m.gap(0)).toBeGreaterThan(0.01);
      const lines = drawn(m);
      for (const p of lines) if (p.x < -entry.size.track / 2) expect(p.ink).toBe(0); // the right side, whose wheels stand
      return Math.max(...lines.map((p) => p.ink));
    });
    expect(lit[0]).toBeGreaterThan(0);
    expect(lit[1]).toBeGreaterThan(lit[0]);
  });

  it('eight cars in the air at once have one each; a ghost has none, nor the car the camera sits in', () => {
    const s = new CarShadows();
    const entry = carById('mercedes-g63-6x6'), car = new Car(entry.params);
    car.bodyY = 0.5;
    const cars = Array.from({ length: 8 }, () => { const m = new CarModel(car, entry.size); m.update(car); return m; });
    const one = drawn(cars[0]).length;
    s.begin();
    for (const m of cars) m.castShadow(s);
    s.end();
    expect(s.lines.geometry.drawRange.count).toBe(8 * one);
    cars[0].setShellVisible(false);
    expect(drawn(cars[0])).toHaveLength(0);
    const ghost = new CarModel(car, entry.size).makeGhost();
    ghost.update(car);
    expect(drawn(ghost)).toHaveLength(0);
  });
});

describe('a wheel lifted in a bend', () => {
  it('the inner front one of a tall off-roader, and it leans with its axle', () => {
    const entry = carById('mercedes-g63-6x6'), car = new Car(entry.params);
    car.reset(0, 0, 0);
    const m = new CarModel(car, entry.size);
    // the attitude of a hard bend to the left: the left side up
    car.bodyY = 0.04; car.roll = 0.16;
    m.update(car);
    const { pivots } = partsOf(m);
    expect(over(m, car, 0)).toBeGreaterThan(0.02);
    expect(m.gap(0)).toBeCloseTo(over(m, car, 0), 2);
    expect(over(m, car, 1)).toBeCloseTo(0, 6);
    expect(pivots[0].rotation.z).toBeGreaterThan(0.01);
    expect(pivots[0].rotation.z).toBeLessThan(0.16);
    // the wheels that stand on the road stand upright on it, however much the body leans
    car.roll = 0.03; car.bodyY = 0;
    m.update(car);
    expect(pivots[2].rotation.z).toBe(0);
  });
});

describe('the same in a replay and for a ghost', () => {
  it('from what was always recorded: height, attitude and road', () => {
    const buf = new ReplayBuffer();
    const live: { t: number; y: number[] }[] = [];
    const entry = carById('vw-golf-gti-mk1');
    jump(entry.id, (car, m, t) => {
      if (!buf.due(t)) return;
      buf.push({ t, x: car.x, y: car.bodyY, z: car.z, h: 0, p: car.pitch, r: car.roll, steer: 0, wheel: 0, rpm: 0, throttle: 0, gear: 3, speed: 25, slip: 0, ground: car.wheels.map((w) => w.ground) });
      live.push({ t, y: partsOf(m).pivots.map((p) => p.position.y) });
    });
    const replayed = new CarModel(new Car(entry.params), entry.size);
    let up = 0;
    for (const { t, y } of live) {
      const f = buf.at(t)!;
      replayed.updatePose(f);
      partsOf(replayed).pivots.forEach((p, i) => { expect(p.position.y).toBeCloseTo(y[i], 9); });
      up = Math.max(up, replayed.gap(0));
    }
    expect(up).toBeGreaterThan(0.2);
  });

  it('without the road under its wheels (the oldest clips) it stands on them', () => {
    const entry = carById('vw-golf-gti-mk1'), m = new CarModel(new Car(entry.params), entry.size);
    m.updatePose({ x: 0, y: 3, z: 0, h: 0, p: 0.1, r: 0.02 });
    for (let i = 0; i < 4; i++) expect(m.gap(i)).toBe(0);
    const { pivots } = partsOf(m);
    expect(pivots[0].position.y - pivots[2].position.y).toBeCloseTo(0.1 * entry.size.wheelbase, 1);
  });

  it('a ghost finds the road of its track, and flies over it', () => {
    const entry = carById('vw-golf-gti-mk1'), track = new Track(TRACK_ANELLO), car = new Car(entry.params);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
    const { ghostView, showGhost } = createGhostViews({ world: { car, carEntry: entry, models: [], track } as never, stage: { scene, camera } as never, state: { ghostVisible: true } as never });
    const s = track.samples[100], h = track.headingAt(100);
    car.reset(s.x + 60, s.z, 0);
    const pose = { x: s.x, z: s.z, h, p: 0, r: 0 };
    showGhost(ghostView, { ...pose, y: s.y });
    for (let i = 0; i < 4; i++) expect(ghostView.model.gap(i)).toBeLessThan(0.01);
    showGhost(ghostView, { ...pose, y: s.y + 0.5 });
    for (let i = 0; i < 4; i++) expect(ghostView.model.gap(i)).toBeGreaterThan(0.3);
  });
});

describe('what belongs to the contact stops with it', () => {
  it('a wheel over a kerb in the air is not on it', () => {
    const sim = new Sim(new Car(carById('ferrari-f40').params), new Track(TRACK_ANELLO));
    for (const w of sim.car.wheels) { w.kerb = 1; w.Fz = 0; }
    sim.car.wheels[1].Fz = 3000;
    expect(sim.onKerb).toBe(0.25);
  });

  it('a rear wheel in the air lifts no water', () => {
    const drops = (left: boolean, right: boolean): number[] => {
      const s = new Spray(false, new THREE.Color(1, 1, 1));
      s.emit(0, 0, 0, 0, 0, 50, 1, 0, 0.8, 1, 0.5, left, right);
      const p = (s as unknown as { pool: Float32Array }).pool, out: number[] = [];
      for (let i = 0; i < p.length; i += 8) if (p[i + 7] > 0) out.push(p[i]);
      return out;
    };
    const share = (d: number[]) => d.filter((x) => x < -0.65).length / d.length; // under the left wheel
    expect(share(drops(true, true))).toBeGreaterThan(0.2);
    expect(share(drops(false, true))).toBeLessThan(0.05);
    expect(drops(false, false)).toHaveLength(0);
  });
});
