import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Car, DIFFS, TYRES, type CarInput } from './physics/car';
import { Track, TRACK_ANELLO, type TrackData } from './track/track';
import { TRACK_MONACO } from './track/monaco';
import { Sim } from './sim';
import { Ghost, GhostRecorder, loadGhost, saveGhost, type GhostFrame } from './ghost';
import { buildTrackModel, SkidMarks } from './render/trackModel';
import { CarModel } from './render/carModel';
import { ChaseCamera, CAMERA_PRESETS } from './render/chaseCamera';
import { Input, STICK_EXPONENT, setStickExponent } from './input';
import { Hud } from './hud';
import { Autopilot } from './ai/autopilot';

const PHYSICS_DT = 1 / 1000;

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
const params = new URLSearchParams(location.search);
const TRACKS: Record<string, TrackData> = { anello: TRACK_ANELLO, monaco: TRACK_MONACO };
const trackKey = params.get('pista') ?? 'anello';
const track = new Track(TRACKS[trackKey] ?? TRACK_ANELLO);
scene.add(buildTrackModel(track));
const skids = new SkidMarks();
scene.add(skids.object);

const car = new Car();
const sim = new Sim(car, track);
const carModel = new CarModel(car);
scene.add(carModel.root);

const chase = new ChaseCamera(camera);
const input = new Input();
const hud = new Hud();

let steerAssist = true;
let tyreIndex = 1; // sportiva
car.setTyres(TYRES[tyreIndex]);
let trackHint = -1;
// ?pista=monaco → track; ?demo → the car drives itself; ?tele → telemetry open; ?cam=N → camera preset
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
// ?mappa → top-down debug view of the whole track
const aerial = params.has('mappa')
  ? (() => {
      const xs = track.samples.map((s) => s.x), zs = track.samples.map((s) => s.z);
      return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
    })()
  : null;
// ?s=metres → start anywhere on the lap (debug/screenshots)
placeOnTrack(params.has('s') ? Number(params.get('s')) : track.length - 40);

// ---------- lap timing ----------
let simTime = 0;
let lapStart: number | null = null;
let lastS: number | null = null;
let halfway = false;
let lastLap: number | null = null;
/** a reset (R) during the lap invalidates it — no teleport shortcuts in the ghost */
let lapClean = false;

// ---------- ghost of the best lap (saved per track in the browser) ----------
let ghost: Ghost | null = loadGhost(trackKey);
let bestLap: number | null = ghost?.lapTime ?? null;
let ghostVisible = true;
const recorder = new GhostRecorder();
const ghostModel = new CarModel(car).makeGhost();
ghostModel.root.visible = false;
scene.add(ghostModel.root);

// ?ghostprova → synthetic ghost 12 m ahead at 15 m/s (debug: check the look and the delta)
if (params.has('ghostprova')) {
  const s0 = track.samples[trackHint].s + 12;
  const frames: GhostFrame[] = [];
  for (let t = 0; t < 120; t += 0.05) {
    const s = (s0 + t * 15) % track.length;
    const i = track.indexAtS(s);
    const smp = track.samples[i];
    frames.push({ t, s: s0 + t * 15, x: smp.x, y: smp.y, z: smp.z, h: track.headingAt(i), p: 0, r: 0 });
  }
  ghost = new Ghost(frames, 120);
  lapStart = 0; // lap "running" from now
  lapClean = true;
}

function updateLap(s: number): void {
  const L = track.length;
  if (lastS !== null) {
    if (lastS > 0.8 * L && s < 0.2 * L) {
      // crossed the line forwards
      if (lapStart !== null && halfway && lapClean) {
        lastLap = simTime - lapStart;
        if (bestLap === null || lastLap < bestLap) {
          bestLap = lastLap;
          ghost = new Ghost(recorder.frames, lastLap);
          saveGhost(trackKey, ghost);
          hud.flash(`giro migliore ${lastLap.toFixed(3)} s`);
        }
      }
      lapStart = simTime;
      halfway = false;
      lapClean = true;
      recorder.reset();
    } else if (lastS < 0.2 * L && s > 0.8 * L) {
      halfway = false; // went backwards over the line: invalidate
    }
    if (s > 0.4 * L && s < 0.6 * L) halfway = true;
  }
  lastS = s;
  if (lapStart !== null) {
    recorder.record(simTime - lapStart, s, {
      x: car.x, y: car.bodyY, z: car.z, h: car.heading, p: car.pitch, r: car.roll,
    });
  }
}

// ---------- loop ----------
let acc = 0;
let lastT: number | null = null;

function frame(now: number): void {
  // rAF timestamps can precede performance.now() at startup → clamp to [0, 0.1]
  const dt = lastT === null ? 0 : Math.max(0, Math.min((now - lastT) / 1000, 0.1));
  lastT = now;

  // toggles
  if (input.consume('KeyR')) { placeOnTrack(track.closest(car.x, car.z, trackHint).s); lastS = null; lapClean = false; }
  if (input.consume('KeyF')) { ghostVisible = !ghostVisible; hud.flash(`ghost ${ghostVisible ? 'on' : 'off'}`); }
  if (input.consume('KeyN')) {
    // next track: reload with the other ?pista
    const keys = Object.keys(TRACKS);
    params.set('pista', keys[(keys.indexOf(trackKey) + 1) % keys.length]);
    location.search = params.toString();
  }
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

  // surface under the car (grass on open tracks)
  sim.updateSurface();
  trackHint = sim.trackIndex;
  const onGrass = sim.onGrass;

  // steering assist: keeps the front tyres at peak slip (keyboard/gamepad can't do fine corrections)
  const ctl: CarInput = autopilot
    ? autopilot.drive(car, trackHint, dt)
    : {
        throttle: drv.throttle,
        brake: drv.brake,
        steer: steerAssist ? car.assistSteer(drv.steer) : drv.steer,
        handbrake: drv.handbrake,
      };

  // fixed-step physics (car + ground + walls)
  acc += dt;
  while (acc >= PHYSICS_DT) {
    sim.step(PHYSICS_DT, ctl);
    simTime += PHYSICS_DT;
    acc -= PHYSICS_DT;
  }

  const sLap = track.closest(car.x, car.z, trackHint).s;
  updateLap(sLap);

  // ghost playback + live delta (time now − ghost's time at the same point of the lap)
  let delta: number | null = null;
  const lapT = lapStart !== null ? simTime - lapStart : null;
  const pose = ghost && lapT !== null ? ghost.poseAt(lapT) : null;
  ghostModel.root.visible = ghostVisible && pose !== null;
  if (pose) ghostModel.updatePose(pose, car.p.wheelRadius);
  if (ghost && lapT !== null && lapClean && lapT > 1) {
    const tg = ghost.timeAtS(sLap);
    if (tg !== null) delta = lapT - tg;
  }

  // skid marks: each wheel leaves a line when it slides (spin, lock or drift)
  {
    const s = Math.sin(car.heading), c = Math.cos(car.heading);
    car.wheels.forEach((w, i) => {
      // local (forward = w.x, left = w.y) → world
      const wx = car.x + s * w.x + c * w.y;
      const wz = car.z + c * w.x - s * w.y;
      const spinning = Math.abs(w.omega * car.p.wheelRadius) > 3;
      skids.update(i, wx, w.ground, wz, w.sliding && !onGrass && w.Fz > 0 && (car.speed > 3 || spinning));
    });
  }

  carModel.update(car);
  // in tunnels the camera drops below the ceiling (6.2 m) — checked a bit behind the car too
  const sNow = track.samples[trackHint].s;
  chase.ceiling = track.inTunnel(sNow) || track.inTunnel(sNow - 10) ? 3.6 : Infinity;
  if (aerial) {
    camera.position.set(aerial.x, 1600, aerial.z);
    camera.up.set(0, 0, 1);
    camera.lookAt(aerial.x, 0, aerial.z);
  } else {
    chase.update(car, dt);
  }

  hud.update({
    car,
    source: drv.source,
    lapTime: lapStart !== null ? simTime - lapStart : null,
    lastLap,
    bestLap,
    delta,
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
