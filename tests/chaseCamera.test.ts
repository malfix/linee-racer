import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Car } from '../src/physics/car';
import { CAMERA_PRESETS, ChaseCamera, fovForAspect, PULL_BACK_MAX, PULL_BACK_PER_SPEED } from '../src/render/chaseCamera';

/** just what the camera reads of a car: driving straight along +z at `v` m/s */
function fakeCar(v: number) {
  const c = {
    x: 0, z: 0, heading: 0, vx: v, vy: 0, speed: v, bodyY: 0, pitch: 0, bodyPitch: 0,
    velocityWorld(): [number, number] {
      return [Math.sin(c.heading) * c.vx, Math.cos(c.heading) * c.vx];
    },
  };
  return c;
}
const asCar = (c: ReturnType<typeof fakeCar>) => c as unknown as Car;

/** drive at constant speed for `seconds` at `hz` frames per second; distance camera to car at the end */
function follow(v: number, hz: number, preset: number, seconds = 4, aspect = 16 / 9) {
  const camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 8000);
  const chase = new ChaseCamera(camera);
  chase.preset = preset;
  const car = fakeCar(v);
  chase.snap(asCar(car));
  const dt = 1 / hz;
  for (let f = 0; f < seconds * hz; f++) {
    car.z += v * dt;
    chase.update(asCar(car), dt);
  }
  return { behind: car.z - camera.position.z, camera, chase, car };
}

describe('chase camera', () => {
  const pull = (v: number) => Math.min(PULL_BACK_MAX, v * PULL_BACK_PER_SPEED);

  it('does not fall behind with speed: the distance is the preset plus a small, bounded pull-back', () => {
    for (const preset of [0, 1]) {
      const dist = CAMERA_PRESETS[preset].dist;
      for (const hz of [30, 60, 144]) {
        for (const kmh of [10, 100, 214, 300]) {
          const v = kmh / 3.6;
          const { behind } = follow(v, hz, preset);
          // the old spring trailed by 0.075 m per m/s: 4.5 m at 214 km/h, 6.3 m at 300
          expect(Math.abs(behind - (dist + pull(v))), `${kmh} km/h at ${hz} Hz, preset ${preset}`).toBeLessThan(0.2);
        }
      }
    }
    expect(pull(300 / 3.6)).toBe(PULL_BACK_MAX);
    expect(PULL_BACK_MAX).toBeLessThanOrEqual(2);
  });

  it('braking does not make the camera lunge at the car', () => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 8000);
    const chase = new ChaseCamera(camera);
    chase.preset = 1;
    const car = fakeCar(80);
    chase.snap(asCar(car));
    const dt = 1 / 60;
    for (let f = 0; f < 120; f++) { car.z += car.vx * dt; chase.update(asCar(car), dt); }
    const cruising = car.z - camera.position.z;
    let closest = cruising;
    // 1.5 g of braking for two seconds
    for (let f = 0; f < 120; f++) {
      car.vx = Math.max(0, car.vx - 15 * dt); car.speed = car.vx;
      car.z += car.vx * dt;
      chase.update(asCar(car), dt);
      closest = Math.min(closest, car.z - camera.position.z);
    }
    // it only gives back the pull-back (the old camera closed in by 4 m here)
    expect(cruising - closest).toBeLessThan(PULL_BACK_MAX + 0.3);
  });

  it('the bonnet view stays fixed to the car', () => {
    const hood = CAMERA_PRESETS.findIndex((p) => p.dist < 0);
    const { behind } = follow(80, 60, hood);
    expect(behind).toBeCloseTo(CAMERA_PRESETS[hood].dist, 6);
  });

  it('stays under the ceiling in a tunnel', () => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 8000);
    const chase = new ChaseCamera(camera);
    chase.preset = 0; // the high view: 6 m up
    chase.ceiling = 3.6;
    const car = fakeCar(60);
    car.bodyY = 12;
    chase.snap(asCar(car));
    for (let f = 0; f < 240; f++) {
      car.z += 1;
      chase.update(asCar(car), 1 / 60);
      expect(camera.position.y - car.bodyY).toBeLessThanOrEqual(3.6 + 1e-6);
    }
  });

  it('snap puts the camera in place at once, without carrying it forward', () => {
    const { camera, chase, car } = follow(70, 60, 1);
    car.x = 500; car.z = -300; car.vx = 70;
    chase.snap(asCar(car));
    expect(camera.position.x).toBeCloseTo(500, 6);
    expect(car.z - camera.position.z).toBeCloseTo(CAMERA_PRESETS[1].dist + pull(70), 6);
  });
});

describe('field of view and window shape', () => {
  const horizontal = (fovV: number, aspect: number) => (2 * Math.atan(Math.tan((fovV * Math.PI) / 360) * aspect) * 180) / Math.PI;

  it('a wide screen keeps the vertical field of view as it is', () => {
    for (const aspect of [16 / 9, 16 / 10, 21 / 9, 1.4]) {
      expect(fovForAspect(60, aspect)).toBe(60);
      expect(fovForAspect(74, aspect)).toBe(74);
    }
  });

  it('a narrow window sees at least 75 degrees across, until the vertical limit', () => {
    for (const aspect of [1.25, 1.0, 0.8]) {
      const f = fovForAspect(60, aspect);
      expect(f).toBeGreaterThan(60);
      expect(f).toBeLessThanOrEqual(100);
      expect(horizontal(f, aspect)).toBeGreaterThan(74.9);
    }
    // a phone held upright (390 x 844): limited to 100 degrees vertical, about 58 across (it was 30)
    const phone = fovForAspect(60, 390 / 844);
    expect(phone).toBe(100);
    expect(horizontal(phone, 390 / 844)).toBeGreaterThan(55);
    expect(horizontal(60, 390 / 844)).toBeLessThan(31);
  });

  it('changes smoothly with the window (no jump while resizing) and never narrows', () => {
    let prev = fovForAspect(60, 3);
    for (let aspect = 3; aspect > 0.3; aspect -= 0.01) {
      const f = fovForAspect(60, aspect);
      expect(f).toBeGreaterThanOrEqual(prev);
      expect(f - prev).toBeLessThan(1.5);
      prev = f;
    }
    expect(fovForAspect(60, 0)).toBe(60);
    expect(fovForAspect(60, NaN)).toBe(60);
  });

  it('the camera applies it', () => {
    const { camera } = follow(0, 60, 1, 0.5, 390 / 844);
    expect(camera.fov).toBe(100);
    const wide = follow(0, 60, 1, 0.5, 16 / 9).camera;
    expect(wide.fov).toBe(60);
  });
});
