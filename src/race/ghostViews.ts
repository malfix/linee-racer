import * as THREE from 'three';
import type { Pose } from '../ghost';
import { LoftCarModel } from '../render/carLoft';
import { lineModelOf } from '../render/lineModels';
import { ghostOpacity } from './trackLimits';
import type { Stage } from './stage';
import type { RaceState } from './state';
import type { World } from './world';

/** a ghost model and its line materials (to fade it near the car and the camera) */
export interface GhostView { model: LoftCarModel; mats: THREE.Material[] }

/** the two ghost cars on track: the player's best lap (dashed) and the imported rival (dotted) */
export function createGhostViews(deps: { world: World; stage: Stage; state: RaceState }) {
  const { state } = deps;
  const { scene, camera } = deps.stage;
  const { car, carEntry, models } = deps.world;

  const ghostCar = (dash?: number, gap?: number): GhostView => {
    const model = new LoftCarModel(car, carEntry.shape, { lines: lineModelOf(carEntry.id) }).makeGhost(dash, gap);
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
  /** draw a ghost at a pose, faded where it would cover the car or the screen; hidden without a pose */
  const showGhost = (g: GhostView, pose: Pose | null) => {
    if (!pose || !state.ghostVisible) { g.model.root.visible = false; return; }
    const dx = pose.x - car.x, dz = pose.z - car.z;
    const ahead = dx * Math.sin(car.heading) + dz * Math.cos(car.heading);
    const toCamera = Math.hypot(pose.x - camera.position.x, pose.y - camera.position.y, pose.z - camera.position.z);
    const o = ghostOpacity(toCamera, Math.hypot(dx, dz), ahead);
    g.model.root.visible = o > 0.02;
    for (const m of g.mats) m.opacity = o;
    if (g.model.root.visible) g.model.updatePose(pose, car.p.wheelRadius);
  };

  return { ghostView, rivalView, showGhost };
}

export type GhostViews = ReturnType<typeof createGhostViews>;
