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
  private pivots: THREE.Object3D[] = [];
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
    // same order as car.wheels (FL, FR, RL, RR); model x = left = wheel.y, z = forward = wheel.x
    for (const w of car.wheels) {
      const pivot = new THREE.Group();
      pivot.position.set(w.y, r, w.x);
      const spin = new THREE.Group();
      spin.add(vectorSolid(wheelGeom, 10));
      pivot.add(spin);
      this.root.add(pivot);
      this.spinners.push(spin);
      this.pivots.push(pivot);
    }
  }

  update(car: Car): void {
    this.root.position.set(car.x, 0, car.z);
    this.root.rotation.y = car.heading;
    // body: real heave/pitch/roll from the suspension; the dynamic part
    // (relative to the ground) is exaggerated ×1.5 so it reads on screen
    const VIS = 1.5;
    this.body.position.y = car.bodyY;
    this.body.rotation.x = -(car.pitch + (VIS - 1) * car.bodyPitch); // + pitch = nose up
    this.body.rotation.z = car.roll + (VIS - 1) * car.bodyRoll; // + roll = left side up
    car.wheels.forEach((w, i) => {
      this.pivots[i].position.y = w.ground + car.p.wheelRadius;
      this.pivots[i].rotation.y = w.steer;
      this.spinners[i].rotation.x = w.angle;
    });
  }
}
