import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Car } from './physics/car';
import { CARS, carById } from './cars';
import { CarModel } from './render/carModel';
import { LoftCarModel } from './render/carLoft';
import { CarSprite } from './render/carSprite';
import { loadLineModel } from './render/lineModels';
import { CAR_COLORS } from './realCars/colors';
import { segments } from './render/vector';

/**
 * Showroom for the car-shape prototype (?vetrina[=car id]): the current
 * model, the lofted one and its sprite side by side on a turntable.
 * With `solo=nuovo` or `solo=attuale` one car alone, drawn as the race draws
 * it or as it was before it had a line model (for comparisons).
 * ← → car · ↑ ↓ camera height · SPACE stop/start turning · P pixelated sprite
 */
export function startShowroom(params: URLSearchParams): void {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  document.getElementById('app')!.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 500);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.2, 0.1));
  composer.addPass(new OutputPass());

  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;left:0;right:0;top:18px;text-align:center;color:#fff;font:14px ui-monospace,monospace;letter-spacing:.2em;text-shadow:0 0 6px #fff';
  document.body.appendChild(label);
  document.getElementById('help')?.remove();
  const cols = document.createElement('div');
  cols.style.cssText = 'position:fixed;left:0;right:0;bottom:22px;display:flex;justify-content:space-around;color:#fff;font:12px ui-monospace,monospace;letter-spacing:.2em;opacity:.8';
  cols.innerHTML = '<span>ATTUALE 3D</span><span>NUOVO 3D</span><span>SPRITE 2D</span>';
  document.body.appendChild(cols);

  // floor grid
  const grid: number[] = [];
  for (let i = -24; i <= 24; i += 2) grid.push(i, 0, -8, i, 0, 8);
  for (let j = -8; j <= 8; j += 2) grid.push(-24, 0, j, 24, 0, j);
  const floor = segments(grid);
  floor.material = new THREE.LineBasicMaterial({ color: 0x2a2a2a });
  scene.add(floor);

  const ids = CARS.map((c) => c.id);
  let idx = Math.max(0, ids.indexOf(params.get('vetrina') || 'ferrari-f40'));
  let heading = 0.6, turning = true, elev = 14, pixel = params.has('pixel');
  const SPACING = 6.2;
  let cur: { cars: Car[]; old: CarModel; loft: LoftCarModel; sprite: CarSprite; group: THREE.Group } | null = null;

  const solo = params.get('solo');
  const load = async (): Promise<void> => {
    const lines = solo === 'attuale' ? null : await loadLineModel(ids[idx]);
    if (cur) { scene.remove(cur.group, cur.sprite.object); cur.sprite.texture.dispose(); }
    const entry = carById(ids[idx]);
    const mk = (x: number) => {
      const c = new Car(entry.params);
      c.reset(x, 0, heading);
      for (let i = 0; i < 400; i++) c.step(1 / 1000, { throttle: 0, brake: 0, steer: 0, handbrake: 1 });
      return c;
    };
    const cars = [mk(-SPACING), mk(0), mk(SPACING)];
    const old = new CarModel(cars[0], entry.shape);
    const color = params.has('bianco') ? undefined : CAR_COLORS[entry.id];
    const loft = new LoftCarModel(cars[1], entry.shape, { color, lines });
    const sprite = new CarSprite(renderer, entry.params, entry.shape, Number(params.get('cella') ?? 256), pixel, color, lines);
    const group = new THREE.Group();
    group.add(old.root, loft.root);
    scene.add(group, sprite.object);
    if (solo) old.root.visible = sprite.object.visible = false;
    cur = { cars, old, loft, sprite, group };
    label.textContent = `${entry.name.toUpperCase()} · ${idx + 1} / ${ids.length} · ← → AUTO · ↑ ↓ CAMERA · SPAZIO GIRA · P PIXEL`;
  };
  if (solo) label.style.display = cols.style.display = 'none';
  void load();

  addEventListener('keydown', (e) => {
    if (e.code === 'ArrowRight') { idx = (idx + 1) % ids.length; void load(); }
    if (e.code === 'ArrowLeft') { idx = (idx - 1 + ids.length) % ids.length; void load(); }
    if (e.code === 'ArrowUp') elev = Math.min(60, elev + 4);
    if (e.code === 'ArrowDown') elev = Math.max(2, elev - 4);
    if (e.code === 'Space') turning = !turning;
    if (e.code === 'KeyP') { pixel = !pixel; void load(); }
  });
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
  });
  if (params.has('angolo')) { heading = Number(params.get('angolo')); turning = false; }
  if (params.has('alto')) elev = Number(params.get('alto'));
  (window as unknown as Record<string, unknown>).__vetrina = { setHeading: (h: number, up = elev) => { heading = h; elev = up; turning = false; }, setCar: (id: string) => { idx = ids.indexOf(id); return load(); } };

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (turning) heading += dt * 0.35;
    const e = (elev * Math.PI) / 180;
    const D = Number(params.get('dist') ?? 22);
    camera.position.set(0, 2 + Math.sin(e) * D, D * Math.cos(e));
    camera.lookAt(0, 0.7, 0);
    if (cur) {
      for (const c of cur.cars) c.heading = heading;
      cur.old.update(cur.cars[0]);
      cur.loft.update(cur.cars[1]);
      cur.loft.refresh(camera.position);
      cur.sprite.update(cur.cars[2], camera);
    }
    composer.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
