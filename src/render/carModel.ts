import * as THREE from 'three';
import type { Car } from '../physics/car';
import { vectorSolid } from './vector';

/**
 * Vector car: a side profile extruded across the width + 4 octagonal wheels.
 * Model faces +z, origin = centre of mass on the ground.
 */
export class CarModel {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private frontPivots: THREE.Object3D[] = [];
  private spinners: THREE.Object3D[] = [];

  constructor(car: Car) {
    const p = car.p;
    const width = 1.65;

    // side profile (u = forward z, v = up y)
    const profile: [number, number][] = [
      [-2.1, 0.28], [2.05, 0.28], [2.15, 0.5], [1.15, 0.72], [0.35, 1.18],
      [-0.85, 1.18], [-1.75, 0.86], [-2.15, 0.82],
    ];
    const shape = new THREE.Shape(profile.map(([u, v]) => new THREE.Vector2(u, v)));
    const bodyGeom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    // shape x → car z, extrusion z → car -x, then centre across width
    bodyGeom.rotateY(-Math.PI / 2);
    bodyGeom.translate(width / 2, 0, 0);
    this.body.add(vectorSolid(bodyGeom, 20));

    // rear wing: two struts + plane
    const wingGeom = new THREE.BoxGeometry(1.7, 0.04, 0.35);
    wingGeom.translate(0, 1.05, -1.95);
    this.body.add(vectorSolid(wingGeom, 20));

    this.root.add(this.body);

    const r = p.wheelRadius;
    const wheelGeom = new THREE.CylinderGeometry(r, r, 0.24, 8);
    wheelGeom.rotateZ(Math.PI / 2);
    const half = p.trackWidth / 2;
    const spots: [number, number, boolean][] = [
      [half, p.a, true], [-half, p.a, true], [half, -p.b, false], [-half, -p.b, false],
    ];
    for (const [x, z, front] of spots) {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      const spin = new THREE.Group();
      spin.add(vectorSolid(wheelGeom, 10));
      pivot.add(spin);
      this.root.add(pivot);
      this.spinners.push(spin);
      if (front) this.frontPivots.push(pivot);
    }
  }

  update(car: Car): void {
    this.root.position.set(car.x, 0, car.z);
    this.root.rotation.y = car.heading;
    // visual pitch (nose dives under braking) and roll (leans out of the corner)
    this.body.rotation.x = THREE.MathUtils.clamp(-car.ax * 0.005, -0.08, 0.08);
    this.body.rotation.z = THREE.MathUtils.clamp(car.ay * 0.005, -0.08, 0.08);
    for (const p of this.frontPivots) p.rotation.y = car.steerAngle;
    for (const s of this.spinners) s.rotation.x = car.wheelAngle;
  }
}
