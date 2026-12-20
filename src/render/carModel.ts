import * as THREE from 'three';
import type { Car } from '../physics/car';
import { vectorSolid } from './vector';
import { SHAPE_GT, allWings, bodyOffset, type CarShape } from './carShape';

/**
 * Vector car: a side profile extruded across the width (plus narrower parts:
 * cabin, sidepods…) + octagonal wheels at their real size.
 * Model faces +z, origin = centre of mass on the ground.
 */
export class CarModel {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private pivots: THREE.Object3D[] = [];
  private spinners: THREE.Object3D[] = [];
  /** wheel radius of each pivot (front/rear can differ) */
  private radii: number[] = [];
  /** visual-only axles (6x6): pivots that follow the rear wheels */
  private extra: { pivot: THREE.Object3D; spin: THREE.Object3D; r: number }[] = [];

  constructor(car: Car, body: CarShape = SHAPE_GT) {
    const p = car.p;
    const dz = bodyOffset(p.a, p.b);
    const extrude = (profile: [number, number][], width: number) => {
      // side profile (u = forward z, v = up y): shape x → car z, extrusion z → car -x, centred across width
      const shape = new THREE.Shape(profile.map(([u, v]) => new THREE.Vector2(u, v)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
      g.rotateY(-Math.PI / 2);
      g.translate(width / 2, 0, dz);
      this.body.add(vectorSolid(g, 20));
    };
    extrude(body.profile, body.width);
    for (const part of body.parts ?? []) extrude(part.profile, part.width);

    for (const w of allWings(body)) {
      const wingGeom = new THREE.BoxGeometry(w.width, 0.04, w.chord);
      wingGeom.translate(0, w.y, w.z + dz);
      this.body.add(vectorSolid(wingGeom, 20));
    }
    this.root.add(this.body);

    const wheel = (r: number, width: number) => {
      const g = new THREE.CylinderGeometry(r, r, width, 8);
      g.rotateZ(Math.PI / 2);
      return vectorSolid(g, 10);
    };
    const ws = body.wheels ?? { rF: p.wheelRadius, rR: p.wheelRadius, wF: 0.24, wR: 0.24 };
    // same order as car.wheels (FL, FR, RL, RR); model x = left = wheel.y, z = forward = wheel.x
    for (const w of car.wheels) {
      const r = w.front ? ws.rF : ws.rR;
      const pivot = new THREE.Group();
      pivot.position.set(w.y, r, w.x);
      const spin = new THREE.Group();
      spin.add(wheel(r, w.front ? ws.wF : ws.wR));
      pivot.add(spin);
      pivot.visible = w.front || !body.hideRearAxle;
      this.root.add(pivot);
      this.spinners.push(spin);
      this.pivots.push(pivot);
      this.radii.push(r);
    }
    for (const u of body.extraAxles ?? []) {
      for (const side of [1, -1]) {
        const pivot = new THREE.Group();
        pivot.position.set((side * p.trackWidth) / 2, ws.rR, u + dz);
        const spin = new THREE.Group();
        spin.add(wheel(ws.rR, ws.wR));
        pivot.add(spin);
        this.root.add(pivot);
        this.extra.push({ pivot, spin, r: ws.rR });
      }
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

  /** attach something that moves with the body (pitch, roll, height): headlights */
  attach(o: THREE.Object3D): void {
    this.body.add(o);
  }

  /** place the model from a recorded pose (ghost playback) */
  updatePose(
    pose: { x: number; y: number; z: number; h: number; p: number; r: number; steer?: number; wheel?: number },
    _wheelRadius?: number,
  ): void {
    this.root.position.set(pose.x, 0, pose.z);
    this.root.rotation.y = pose.h;
    this.body.position.y = pose.y;
    this.body.rotation.x = -pose.p;
    this.body.rotation.z = pose.r;
    this.pivots.forEach((pv, i) => {
      pv.position.y = pose.y + this.radii[i];
      if (pose.steer !== undefined && i < 2) pv.rotation.y = pose.steer;
    });
    for (const e of this.extra) e.pivot.position.y = pose.y + e.r;
    if (pose.wheel !== undefined) {
      for (const s of this.spinners) s.rotation.x = pose.wheel;
      for (const e of this.extra) e.spin.rotation.x = pose.wheel;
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
      this.pivots[i].position.y = w.ground + this.radii[i];
      this.pivots[i].rotation.y = w.steer;
      this.spinners[i].rotation.x = w.angle;
    });
    if (this.extra.length) {
      const [, , RL, RR] = car.wheels;
      this.extra.forEach((e, k) => {
        const w = k % 2 === 0 ? RL : RR;
        e.pivot.position.y = w.ground + e.r;
        e.spin.rotation.x = w.angle;
      });
    }
  }
}
