import * as THREE from 'three';
import type { Car } from '../physics/car';
import { vectorSolid } from './vector';
import { SHAPE_GT, bodyOffset, type CarShape } from './carShape';

/**
 * Vector car: a side profile extruded across the width + 4 octagonal wheels.
 * Model faces +z, origin = centre of mass on the ground.
 */
export class CarModel {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private pivots: THREE.Object3D[] = [];
  private spinners: THREE.Object3D[] = [];

  constructor(car: Car, body: CarShape = SHAPE_GT) {
    const p = car.p;
    const width = body.width;

    // side profile (u = forward z, v = up y)
    const shape = new THREE.Shape(body.profile.map(([u, v]) => new THREE.Vector2(u, v)));
    const bodyGeom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    // shape x → car z, extrusion z → car -x, then centre across width
    bodyGeom.rotateY(-Math.PI / 2);
    const dz = bodyOffset(p.a, p.b);
    bodyGeom.translate(width / 2, 0, dz);
    this.body.add(vectorSolid(bodyGeom, 20));

    // rear wing
    if (body.wing) {
      const wingGeom = new THREE.BoxGeometry(body.wing.width, 0.04, body.wing.chord);
      wingGeom.translate(0, body.wing.y, body.wing.z + dz);
      this.body.add(vectorSolid(wingGeom, 20));
    }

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

  /**
   * Turn this model into a ghost: no black fill (you see through it) and
   * dashed lines, so it reads as "not a real car" in the 1-bit style.
   */
  makeGhost(dashSize = 0.18, gapSize = 0.14): this {
    const dashed = new THREE.LineDashedMaterial({ color: 0xffffff, dashSize, gapSize });
    const toRemove: THREE.Object3D[] = [];
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) toRemove.push(o);
      if (o instanceof THREE.LineSegments) {
        o.material = dashed;
        o.computeLineDistances();
      }
    });
    for (const o of toRemove) o.parent?.remove(o);
    return this;
  }

  /** place the model from a recorded pose (ghost playback) */
  updatePose(
    pose: { x: number; y: number; z: number; h: number; p: number; r: number; steer?: number; wheel?: number },
    wheelRadius: number,
  ): void {
    this.root.position.set(pose.x, 0, pose.z);
    this.root.rotation.y = pose.h;
    this.body.position.y = pose.y;
    this.body.rotation.x = -pose.p;
    this.body.rotation.z = pose.r;
    this.pivots.forEach((pv, i) => {
      pv.position.y = pose.y + wheelRadius;
      if (pose.steer !== undefined && i < 2) pv.rotation.y = pose.steer;
    });
    if (pose.wheel !== undefined) for (const s of this.spinners) s.rotation.x = pose.wheel;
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
