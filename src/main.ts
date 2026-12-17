import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Car, DIFFS, TYRES, type CarInput } from './physics/car';
import { Track, TRACK_ANELLO } from './track/track';
import { buildTrackModel, SkidMarks } from './render/trackModel';
import { CarModel } from './render/carModel';
import { ChaseCamera, CAMERA_PRESETS } from './render/chaseCamera';
import { Input, STICK_EXPONENT, setStickExponent } from './input';
import { Hud } from './hud';
import { Autopilot } from './ai/autopilot';

const PHYSICS_DT = 1 / 1000;
const GRASS_MU = 0.6;
const GRASS_ROLL = 0.06;

// ---------- three.js setup ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000);
document.getElementById('app')!.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 8000);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.2, 0.1);
composer.addPass(bloom);
composer.addPass(new OutputPass());
let bloomOn = true;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// ---------- world ----------
const track = new Track(TRACK_ANELLO);
scene.add(buildTrackModel(track));
const skids = new SkidMarks();
scene.add(skids.object);

const car = new Car();
const carModel = new CarModel(car);
scene.add(carModel.root);

const chase = new ChaseCamera(camera);
const input = new Input();
const hud = new Hud();

let steerAssist = true;
let tyreIndex = 1; // sportiva
car.setTyres(TYRES[tyreIndex]);
let trackHint = -1;
const params = new URLSearchParams(location.search);
// ?demo → the car drives itself; ?tele → telemetry open; ?cam=N → camera preset
const autopilot = params.has('demo') ? new Autopilot(track) : null;
if (params.has('tele')) hud.toggleTelemetry();
if (params.has('cam')) chase.preset = Number(params.get('cam')) % CAMERA_PRESETS.length;

function placeOnTrack(s: number): void {
  const i = track.indexAtS(s);
  const smp = track.samples[i];
  car.reset(smp.x, smp.z, track.headingAt(i));
  trackHint = i;
  chase.snap(car);
}
placeOnTrack(track.length - 40);

// ---------- lap timing ----------
let simTime = 0;
let lapStart: number | null = null;
let lastS: number | null = null;
let halfway = false;
let lastLap: number | null = null;
let bestLap: number | null = null;

function updateLap(s: number): void {
  const L = track.length;
  if (lastS !== null) {
    if (lastS > 0.8 * L && s < 0.2 * L) {
      // crossed the line forwards
      if (lapStart !== null && halfway) {
        lastLap = simTime - lapStart;
        if (bestLap === null || lastLap < bestLap) bestLap = lastLap;
      }
      lapStart = simTime;
      halfway = false;
    } else if (lastS < 0.2 * L && s > 0.8 * L) {
      halfway = false; // went backwards over the line: invalidate
    }
    if (s > 0.4 * L && s < 0.6 * L) halfway = true;
  }
  lastS = s;
}

// ---------- loop ----------
let acc = 0;
let lastT: number | null = null;

function frame(now: number): void {
  // rAF timestamps can precede performance.now() at startup → clamp to [0, 0.1]
  const dt = lastT === null ? 0 : Math.max(0, Math.min((now - lastT) / 1000, 0.1));
  lastT = now;

  // toggles
  if (input.consume('KeyR')) { placeOnTrack(track.closest(car.x, car.z, trackHint).s); lastS = null; }
  if (input.consume('KeyC')) hud.flash(`camera: ${chase.cycle()}`);
  if (input.consume('KeyT')) hud.toggleTelemetry();
  if (input.consume('KeyB')) { bloomOn = !bloomOn; hud.flash(`glow ${bloomOn ? 'on' : 'off'}`); }
  if (input.consume('Digit1')) { car.assists.tc = !car.assists.tc; hud.flash(`TC ${car.assists.tc ? 'on' : 'off'}`); }
  if (input.consume('Digit2')) { car.assists.abs = !car.assists.abs; hud.flash(`ABS ${car.assists.abs ? 'on' : 'off'}`); }
  if (input.consume('KeyL')) {
    const next = DIFFS[(DIFFS.indexOf(car.p.diff) + 1) % DIFFS.length];
    car.setDiff(next);
    hud.flash(`differenziale ${next}`);
  }
  if (input.consume('KeyK')) {
    const curves = [1.0, 1.4, 1.8, 2.2];
    const next = curves[(curves.indexOf(STICK_EXPONENT) + 1) % curves.length];
    setStickExponent(next);
    hud.flash(`curva stick ${next.toFixed(1)}${next === 1 ? ' (lineare)' : ''}`);
  }
  if (input.consume('KeyG')) {
    tyreIndex = (tyreIndex + 1) % TYRES.length;
    car.setTyres(TYRES[tyreIndex]);
    hud.flash(`gomme ${TYRES[tyreIndex].name}`);
  }
  if (input.consume('Digit3')) { steerAssist = !steerAssist; hud.flash(`sterzo assistito ${steerAssist ? 'on' : 'off'}`); }

  const drv = input.read(dt);

  // surface under the car (whole car for now; per-wheel in tappa 3)
  const q = track.closest(car.x, car.z, trackHint);
  trackHint = q.index;

  // steering assist: keeps the front tyres at peak slip (keyboard/gamepad can't do fine corrections)
  const ctl: CarInput = autopilot
    ? autopilot.drive(car, trackHint, dt)
    : {
        throttle: drv.throttle,
        brake: drv.brake,
        steer: steerAssist ? car.assistSteer(drv.steer) : drv.steer,
        handbrake: drv.handbrake,
      };
  const onGrass = Math.abs(q.lateral) > track.width / 2 + 0.5;
  car.surfaceMu = onGrass ? GRASS_MU : 1;
  car.surfaceRoll = onGrass ? GRASS_ROLL : 0;

  // fixed-step physics
  acc += dt;
  while (acc >= PHYSICS_DT) {
    car.step(PHYSICS_DT, ctl);
    simTime += PHYSICS_DT;
    acc -= PHYSICS_DT;
  }

  updateLap(track.closest(car.x, car.z, trackHint).s);

  // skid marks: each wheel leaves a line when it slides (spin, lock or drift)
  {
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    car.wheels.forEach((w, i) => {
      // local (forward = w.x, left = w.y) → world
      const wx = car.x + s * w.x + c * w.y;
      const wz = car.z + c * w.x - s * w.y;
      const spinning = Math.abs(w.omega * car.p.wheelRadius) > 3;
      skids.update(i, wx, wz, w.sliding && !onGrass && (car.speed > 3 || spinning));
    });
  }

  carModel.update(car);
  chase.update(car, dt);

  hud.update({
    car,
    source: drv.source,
    lapTime: lapStart !== null ? simTime - lapStart : null,
    lastLap,
    bestLap,
    onGrass,
    steerAssist,
    tyres: TYRES[tyreIndex].name,
    diff: car.p.diff,
    stickExp: STICK_EXPONENT,
    camera: CAMERA_PRESETS[chase.preset].name,
  });

  if (bloomOn) composer.render();
  else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
