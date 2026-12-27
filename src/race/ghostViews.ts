import * as THREE from 'three';
import type { Pose } from '../ghost';
import { CarModel } from '../render/carModel';
import { lineModelOf } from '../render/lineModels';
import { ghostOpacity } from './trackLimits';
import type { Stage } from './stage';
import type { RaceState } from './state';
import type { World } from './world';

/** a ghost model and its line materials (to fade it near the car and the camera) */
export interface GhostView { model: CarModel; mats: THREE.Material[] }

/** the two ghost cars on track: the player's best lap (dashed) and the imported rival (dotted) */
export function createGhostViews(deps: { world: World; stage: Stage; state: RaceState }) {
  const { state } = deps;
  const { scene, camera } = deps.stage;
  const { car, carEntry, models, track } = deps.world;

  const ghostCar = (dash?: number, gap?: number): GhostView => {
    const model = new CarModel(car, carEntry.size, { lines: lineModelOf(carEntry.id) }).makeGhost(dash, gap);
    const mats = new Set<THREE.Material>();
    model.root.traverse((o) => { if (o instanceof THREE.LineSegments) mats.add(o.material as THREE.Material); });
    for (const m of mats) m.transparent = true;
    model.root.visible = false;
    scene.add(model.root);
    models.push(model);
    return { model, mats: [...mats] };
  };
  const ghostView = ghostCar();
  // rival ghost imported from a file: dotted instead of dashed
  const rivalView = ghostCar(0.05, 0.12);
  /** the road under the wheels of a ghost, which records only its body; and the part of the lap it is on */
  const ground = [0, 0, 0, 0], hints = new Map<GhostView, number[]>();
  const roadUnder = (g: GhostView, pose: Pose): number[] => {
    let hint = hints.get(g);
    if (!hint) hints.set(g, (hint = [-1]));
    const sh = Math.sin(pose.h), ch = Math.cos(pose.h);
    car.wheels.forEach((w, i) => { ground[i] = track.terrainAt(pose.x + sh * w.x + ch * w.y, pose.z + ch * w.x - sh * w.y, hint, pose.y).y; });
    return ground;
  };
  /** draw a ghost at a pose, faded where it would cover the car or the screen; hidden without a pose */
  const showGhost = (g: GhostView, pose: Pose | null) => {
    if (!pose || !state.ghostVisible) { g.model.root.visible = false; return; }
    const dx = pose.x - car.x, dz = pose.z - car.z;
    const ahead = dx * Math.sin(car.heading) + dz * Math.cos(car.heading);
    const toCamera = Math.hypot(pose.x - camera.position.x, pose.y - camera.position.y, pose.z - camera.position.z);
    const o = ghostOpacity(toCamera, Math.hypot(dx, dz), ahead);
    g.model.root.visible = o > 0.02;
    for (const m of g.mats) m.opacity = o;
    if (g.model.root.visible) g.model.updatePose({ ...pose, ground: roadUnder(g, pose) }, car.p.wheelRadius);
  };

  return { ghostView, rivalView, showGhost };
}

export type GhostViews = ReturnType<typeof createGhostViews>;
