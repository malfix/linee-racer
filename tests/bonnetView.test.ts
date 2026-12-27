import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Car } from '../src/physics/car';
import { CARS } from '../src/realCars/catalogue';
import { clipSegments, clipSurface } from '../src/render/bonnetView';
import { CarModel, FRONT_LEAN } from '../src/render/carModel';
import { CAMERA_PRESETS, ChaseCamera } from '../src/render/chaseCamera';
import { decodeLineModel } from '../src/render/lineModel';
import { REFLECTIONS } from '../src/render/nightLight';

/**
 * The bonnet view (src/render/bonnetView.ts): where the camera stands on each
 * car, and what of the car is drawn from there.
 */
const RAW = import.meta.glob<string>('../src/data/carLines/*.json', { query: '?raw', import: 'default', eager: true });
const drawing = (id: string) => decodeLineModel(JSON.parse(RAW[`../src/data/carLines/${id}.json`]));
interface Attitude { pitch: number; roll: number; bodyPitch: number; bodyRoll: number }
const BONNET = CAMERA_PRESETS.findIndex((p) => p.dist < 0);

/** a car standing on flat ground at the origin, seen from the bonnet, after `pose` has moved its body */
function seated(id: string, lines: boolean, aspect = 16 / 9, pose?: (car: Attitude) => void) {
  const entry = CARS.find((c) => c.id === id)!;
  const car = new Car(entry.params);
  car.reset(0, 0, 0);
  car.bodyY = 0;
  // (the attitude of the body is worked out from its springs: here it is set)
  for (const k of ['pitch', 'roll', 'bodyPitch', 'bodyRoll']) Object.defineProperty(car, k, { value: 0, writable: true });
  pose?.(car as unknown as Attitude);
  const model = new CarModel(car, entry.size, { color: entry.color, lines: lines ? drawing(id) : null });
  const camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 8000);
  const chase = new ChaseCamera(camera);
  chase.preset = BONNET;
  chase.seat = model.bonnet;
  model.update(car);
  chase.snap(car);
  model.setShellVisible(!chase.inside);
  model.refresh(camera.position);
  camera.updateMatrixWorld(true);
  return { entry, model, camera, chase, car };
}

const shown = (o: THREE.Object3D): boolean => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };

/** every corner drawn of the car's body, in the world; `wheels`: of its wheels too */
function drawn(model: CarModel, wheels = false): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const wheel = new Set<THREE.Object3D>();
  for (const p of (model as unknown as { pivots: THREE.Object3D[] }).pivots) p.traverse((o) => wheel.add(o));
  model.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments) || !shown(o) || (!wheels && wheel.has(o))) return;
    const p = o.geometry.attributes.position as THREE.BufferAttribute;
    const n = o instanceof THREE.LineSegments && o.geometry.drawRange.count !== Infinity ? o.geometry.drawRange.count : p.count;
    for (let i = 0; i < n; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
  });
  return out;
}

/** how much of the height of the picture the car takes from the bottom, where it reaches highest ahead of the camera (0..1) */
function share(points: THREE.Vector3[], camera: THREE.PerspectiveCamera, halfWidth = Infinity): number {
  let top = -1;
  for (const p of points) {
    const v = p.clone().applyMatrix4(camera.matrixWorldInverse);
    if (v.z > -0.1 || Math.abs(p.x) > halfWidth) continue;
    v.applyMatrix4(camera.projectionMatrix);
    if (Math.abs(v.x) <= 1) top = Math.max(top, v.y);
  }
  return (top + 1) / 2;
}

const CASES = CARS.flatMap(({ id }) => [[id, true], [id, false]] as [string, boolean][]);

describe.each(CASES)('the bonnet view of %s (its own drawing: %s)', (id, lines) => {
  const { entry, model, camera } = seated(id, lines);
  const seat = model.bonnet, body = drawn(model);

  it('the eye is over the metal and behind the edge of the bonnet, where a driver could be: not a camera that follows the car', () => {
    expect(seat.y - seat.cowl).toBeGreaterThanOrEqual(0.24 - 1e-9);
    expect(seat.cut - seat.z).toBeGreaterThan(0.2);
    expect(seat.cut - seat.z).toBeLessThanOrEqual(0.8);
    // the published height of the MP4/4 in the data is wrong (tests/lineModels.test.ts)
    expect(seat.y).toBeLessThan((id === 'mclaren-mp4-4' ? 0.94 : entry.size.height) + 0.15);
    // ahead of the middle of the wheelbase, or little behind it on the cars with a long bonnet
    expect(camera.position.z).toBeGreaterThan(-0.9);
    expect(camera.position.y).toBeCloseTo(seat.y, 5);
    expect(camera.position.z).toBeCloseTo(seat.z, 5);
  });

  it('the edge of what is drawn is the foot of the windscreen, not somewhere up the glass or on the roof', () => {
    const roof = Math.max(...body.filter((p) => p.z > seat.cut).map((p) => p.y), entry.size.height);
    expect(seat.cowl).toBeLessThan(0.85 * roof);
  });

  it('nothing of the car is within reach of the near plane, beside the eye or above it', () => {
    for (const p of body) {
      if (p.z < seat.cut - 1e-4) expect(p.y).toBeLessThan(camera.position.y + 1e-6); // the black under the edge, only
      expect(p.distanceTo(camera.position)).toBeGreaterThan(0.2);
    }
  });

  it('the front of the car is in the picture, at the bottom of it, and the road is free from a few metres on', () => {
    const middle = share(body, camera, 0.5), all = share(drawn(model, true), camera);
    expect(all).toBeGreaterThan(0.12);
    expect(middle).toBeLessThan(0.36);
    expect(all).toBeLessThan(0.4);
    // where the sight line over the nose meets the ground, ahead of the nose itself
    const nose = Math.max(...body.map((p) => p.z));
    const slope = Math.min(...body.filter((p) => p.z > seat.cut && Math.abs(p.x) < 0.5).map((p) => (camera.position.y - p.y) / (p.z - camera.position.z)));
    expect(camera.position.z + camera.position.y / slope - nose).toBeLessThan(5.5);
  });

  it('under braking and in a roll it stays out of the way', () => {
    for (const [pitch, roll] of [[-0.03, 0], [0.03, 0], [0, 0.05], [0, -0.05]]) {
      const s = seated(id, lines, 16 / 9, (car) => { car.pitch = car.bodyPitch = pitch; car.roll = car.bodyRoll = roll; });
      const points = drawn(s.model);
      expect(share(points, s.camera, 0.5)).toBeLessThan(0.45);
      for (const p of points) expect(p.distanceTo(s.camera.position)).toBeGreaterThan(0.15);
    }
  });

  it('the front costs less than the whole car', () => {
    const count = (): number => {
      let n = 0;
      model.root.traverse((o) => { if (o instanceof THREE.LineSegments && shown(o)) n += Math.min(o.geometry.drawRange.count, o.geometry.attributes.position.count) / 2; });
      return n;
    };
    const front = count();
    model.setShellVisible(true);
    model.refresh(new THREE.Vector3(0, 2.8, -7));
    const whole = count();
    model.setShellVisible(false);
    expect(front).toBeGreaterThan(20);
    expect(front).toBeLessThan(whole);
  });
});

describe('on a slope', () => {
  it('the eye keeps its place over the bonnet up and down hill, and looks along the road', () => {
    const flat = seated('ferrari-f40', true);
    const from = (s: typeof flat) => s.model.root.children[0].worldToLocal(s.camera.position.clone());
    for (const pitch of [-0.12, 0.12]) {
      const s = seated('ferrari-f40', true, 16 / 9, (car) => { car.pitch = pitch; });
      expect(from(s).distanceTo(from(flat))).toBeLessThan(0.03);
      expect(Math.abs(share(drawn(s.model), s.camera) - share(drawn(flat.model), flat.camera))).toBeLessThan(0.03);
    }
  });
});

describe('a car that leaves the ground over a crest', () => {
  // the attitudes read on a lap of Monaco: the nose of a racing car drops by 15 degrees before it lands
  it.each(['ferrari-f2004', 'lotus-79', 'mclaren-mp4-4', 'porsche-917k', 'lamborghini-aventador-svj'])('%s: the front stays in the picture, and off the road', (id) => {
    const at = (pitch: number, roll = 0) => seated(id, true, 16 / 9, (car) => {
      car.pitch = car.bodyPitch = pitch; car.roll = car.bodyRoll = roll;
      (car as unknown as Car).vx = 37; // they take it at 135 km/h or more
    });
    const height = (s: ReturnType<typeof seated>) => share(drawn(s.model), s.camera);
    const rest = height(at(0));
    expect(height(at(-0.27))).toBeGreaterThan(0.05);
    expect(height(at(-0.27))).toBeLessThan(height(at(-0.03)));
    expect(height(at(-0.03))).toBeLessThan(rest);
    expect(height(at(0.06))).toBeLessThan(0.4);
    expect(height(at(-0.13, 0.14))).toBeGreaterThan(0.05);
  });

  it('only what the springs do is kept in check, not the slope of the road; from outside the body leans as it does', () => {
    const s = seated('ferrari-f2004', true, 16 / 9, (car) => { car.pitch = 0.1 - 0.27; car.bodyPitch = -0.27; });
    const { body, frontHold } = s.model as unknown as { body: THREE.Object3D; frontHold: THREE.Object3D };
    const turn = new THREE.Euler().setFromQuaternion(frontHold.getWorldQuaternion(new THREE.Quaternion()));
    expect(-turn.x).toBeGreaterThan(0.1 - FRONT_LEAN);
    expect(-turn.x).toBeLessThan(0.1 - 0.9 * FRONT_LEAN);
    expect(body.rotation.x).toBeCloseTo(-Math.atan(0.1 - 0.27), 6); // no more than that: its wheels are drawn where it leaves them
  });
});

describe('what of the car is drawn', () => {
  const parts = (m: CarModel) => {
    const { pivots, shell } = m as unknown as { pivots: THREE.Object3D[]; shell: THREE.Object3D };
    return { shell: shell.visible, wheels: pivots.map((p) => p.visible) };
  };

  it('from the bonnet only the front; whole again when it is asked for, as often as it changes', () => {
    const { model } = seated('ferrari-f40', true);
    for (let k = 0; k < 3; k++) {
      expect(model.shellVisible).toBe(false);
      expect(model.frontVisible).toBe(true);
      expect(parts(model)).toEqual({ shell: false, wheels: [false, false, false, false] });
      model.setShellVisible(true);
      expect(model.shellVisible).toBe(true);
      expect(model.frontVisible).toBe(false);
      expect(parts(model)).toEqual({ shell: true, wheels: [true, true, true, true] });
      model.setShellVisible(false);
    }
  });

  it('a car never driven from the bonnet has no second copy of its front', () => {
    const entry = CARS[0];
    const model = new CarModel(new Car(entry.params), entry.size, { lines: drawing(entry.id) });
    let before = 0, after = 0;
    model.root.traverse(() => { before++; });
    model.setShellVisible(true);
    model.root.traverse(() => { after++; });
    expect(after).toBe(before);
    expect(model.frontVisible).toBe(false);
  });

  it('a single-seater keeps its front wheels, and they steer', () => {
    const { model, camera, car } = seated('ferrari-f2004', true);
    expect(parts(model).wheels).toEqual([true, true, false, false]);
    expect(share(drawn(model, true), camera)).toBeGreaterThan(share(drawn(model), camera, 0.3));
    car.wheels[0].steer = 0.2;
    model.update(car);
    expect((model as unknown as { pivots: THREE.Object3D[] }).pivots[0].rotation.y).toBe(0.2);
  });

  it.each([true, false])('all in white, the wheels beside the nose are dimmed too, and white again from outside (own drawing: %s)', (lines) => {
    const entry = CARS.find((c) => c.id === 'lotus-79')!;
    const model = new CarModel(new Car(entry.params), entry.size, { lines: lines ? drawing(entry.id) : null });
    const brightest = (): number => {
      let most = 0;
      (model as unknown as { pivots: THREE.Object3D[] }).pivots[0].traverse((o) => {
        if (o instanceof THREE.LineSegments) most = Math.max(most, (o.material as THREE.LineBasicMaterial).color.g);
      });
      return most;
    };
    expect(brightest()).toBe(1);
    model.setShellVisible(false);
    expect(brightest()).toBeLessThan(0.7);
    model.setShellVisible(true);
    expect(brightest()).toBe(1);
  });

  it('the lamps are not lit under the eye at night, and the wet road does not mirror the front', () => {
    const entry = CARS.find((c) => c.id === 'ferrari-f40')!;
    const model = new CarModel(new Car(entry.params), entry.size, { color: entry.color, night: true, lines: drawing(entry.id) });
    model.addReflection(true);
    model.setShellVisible(false);
    model.root.traverse((o) => {
      if (!shown(o)) return;
      expect(o.name).not.toBe(REFLECTIONS);
      expect(o).not.toBe(model.lamps.object);
      if (o instanceof THREE.LineSegments && o.geometry.attributes.color) expect(Math.max(...(o.geometry.attributes.color.array as Float32Array))).toBeLessThanOrEqual(1);
    });
  });

  it.each(['lamborghini-aventador-svj', 'porsche-917k', 'alpine-a110', 'ferrari-f40', 'mercedes-300sl'])('%s: at night no line of the front is bright enough to glow, whatever light falls on it', (id) => {
    const entry = CARS.find((c) => c.id === id)!;
    for (const color of [entry.color, undefined]) for (const lines of [drawing(id), null]) {
      const model = new CarModel(new Car(entry.params), entry.size, { color, night: true, lines });
      model.setShellVisible(false);
      const { front } = model as unknown as { front: { group: THREE.Group } };
      let most = 0;
      front.group.traverse((o) => {
        if (!(o instanceof THREE.LineSegments)) return;
        const m = o.material as THREE.LineBasicMaterial;
        expect(m.userData.light).toEqual({ emissive: true }); // the headlights leave it alone
        const c = m.vertexColors ? (o.geometry.attributes.color.array as Float32Array) : [1, 1, 1];
        for (let i = 0; i < c.length; i += 3) most = Math.max(most, 0.2126 * c[i] * m.color.r + 0.7152 * c[i + 1] * m.color.g + 0.0722 * c[i + 2] * m.color.b);
      });
      expect(most).toBeGreaterThan(0.03);
      expect(most).toBeLessThan(0.1); // the threshold of the glow (src/race/stage.ts)
    }
  });

  it('while the camera is still on its way down, or somewhere else, the car is whole', () => {
    const { chase, camera, car } = seated('ferrari-f40', true);
    expect(chase.inside).toBe(true);
    camera.position.set(0, 40, 0);
    expect(chase.inside).toBe(false);
    chase.update(car, 1 / 60);
    expect(chase.inside).toBe(true);
    for (const preset of [0, 1]) { chase.preset = preset; chase.snap(car); expect(chase.inside).toBe(false); }
  });
});

describe('cutting', () => {
  it('a triangle across the plane is cut on it, colours and edge included; one behind it goes', () => {
    const s = clipSurface({ pos: [0, 0, 1, 1, 0, -1, -1, 0, -1, 0, 0, -2, 1, 0, -2, 0, 1, -2], index: [0, 1, 2, 3, 4, 5] }, 0, new Array(18).fill(0.5));
    expect(s.index).toHaveLength(3);
    expect(Math.min(...s.pos.filter((_, i) => i % 3 === 2))).toBe(0);
    expect(s.tint).toHaveLength(s.pos.length);
    expect(s.rim).toEqual([0.5, 0, 0, -0.5, 0, 0]);
  });
  it('a segment keeps the part ahead of the plane, whichever way it is drawn', () => {
    expect(clipSegments([0, 0, -1, 0, 2, 1], 0).pos).toEqual([0, 1, 0, 0, 2, 1]);
    expect(clipSegments([0, 2, 1, 0, 0, -1], 0).pos).toEqual([0, 2, 1, 0, 1, 0]);
    expect(clipSegments([0, 0, -1, 0, 2, -3], 0).pos).toEqual([]);
  });
});
