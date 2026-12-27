import * as THREE from 'three';
import type { CarAudio } from '../audio';
import type { Hud } from '../hud';
import { t as tr } from '../i18n';
import type { Input } from '../input';
import { fovForAspect, type ChaseCamera } from '../render/chaseCamera';
import { ReplayBuffer, pickTvCamera, tvCameras, tvFov } from '../replay';
import type { GhostViews } from './ghostViews';
import type { LapSession } from './lapSession';
import type { Overlay } from './overlay';
import type { Stage } from './stage';
import type { RaceState, Say } from './state';
import type { World } from './world';
import { lampsPlayerBrake, lampsReverse, lampsRivalBrake } from '../render/lightRules';

/** the cameras of a replay: from beside the track, behind the car, and from high above for who drives from there */
type ReplayView = 'tv' | 'chase' | 'above';
/** the way of the car in a clip is read over this long before and after (s): one frame kept is a thirtieth */
const WAY_SPAN = 0.05;
const VIEW_NAME: Record<ReplayView, string> = { tv: 'TV', chase: 'INSEGUIMENTO', above: "DALL'ALTO" };

/** the replay of the last lap or of the last minute: TV cameras, pause, fast forward and rewind */
export function createReplay(deps: {
  world: World;
  stage: Stage;
  state: RaceState;
  laps: LapSession;
  ghosts: GhostViews;
  overlay: Overlay;
  audio: CarAudio;
  input: Input;
  hud: Hud;
  chase: ChaseCamera;
  say: Say;
  /** the two places a replay is opened from, and goes back to */
  pause: () => void;
  showResults: () => void;
}) {
  const { state, laps, overlay, audio, input, hud, chase, say, pause, showResults } = deps;
  const { camera } = deps.stage;
  const { track, car, carModel, particles, atmosphere, aboveView } = deps.world;
  const { ghostView, rivalView } = deps.ghosts;

  const tvCams = tvCameras(track);
  let replay: { src: ReplayBuffer; t: number; t0: number; t1: number; playing: boolean; view: ReplayView; hint: number } | null = null;
  const replayCamPos = new THREE.Vector3();
  /** where the car was in the last frame of the chase camera, which is carried along with it */
  const carWas = new THREE.Vector3();
  /** the chase camera has nowhere to come from (it was not on screen, or the car jumped): it goes straight to its place */
  let chaseCut = true;
  /** which ghosts were on track when the replay was opened */
  let ghostsShown = [false, false];
  /** how fast the replay ran in its last frame: 1, ±4 when wound, 0 frozen */
  let rate = 0;
  /** the scene as the view from high above needs it, or as every other does (src/render/aboveView.ts); the ring only among other cars */
  function dressFor(above: boolean, x = 0, y = 0, z = 0, index = 0): void {
    atmosphere.above = above;
    if (above) aboveView.px = innerHeight;
    aboveView.frame(above, x, y, z, index, state.rivalCars.length > 0);
  }
  /** the last valid lap (kept whole), or the last minute of driving */
  function start(what: 'lap' | 'recent'): void {
    const src = what === 'lap' ? laps.lastLapClip : laps.replayBuf;
    if (!src || src.length < 30) { say('niente da rivedere'); return; }
    const t1 = src.end;
    const t0 = what === 'lap' ? src.start : Math.max(src.start, t1 - 60);
    replay = { src, t: t0, t0, t1, playing: true, view: 'tv', hint: -1 };
    overlay.closeMenu();
    document.body.classList.remove('results-mode');
    document.body.classList.add('replay-mode');
    chaseCut = true;
    // the driving frame, which decides what is on show, does not run now: no ghosts, and the car itself, hidden from the bonnet
    ghostsShown = [ghostView, rivalView].map((g) => g.model.root.visible);
    ghostView.model.root.visible = false;
    rivalView.model.root.visible = false;
    carModel.setShellVisible(true);
    dressFor(false);
    particles.clear(); // smoke hanging where the cars were when the replay was asked for is not part of it
    atmosphere.cut(); // nor is their spray
    audio.silenceRivals(); // a replay stores where the others were, not their engines
    audio.suspend(false);
    input.drain();
  }
  /**
   * Back to the live picture, whole: under the pause menu, or the results once
   * the world has stopped, no driving frame comes to put right what the replay changed.
   */
  function stop(): void {
    replay = null;
    document.body.classList.remove('replay-mode');
    hud.setReplayInfo(null);
    carModel.update(car); // back to the live cars
    carModel.lamps.set(lampsPlayerBrake(state.lampBits), lampsReverse(state.lampBits));
    state.rivalCars.forEach(({ r, m }, k) => {
      m.update(r.car);
      m.lamps.set(lampsRivalBrake(state.lampBits, k), r.car.gear < 0);
    });
    chase.snap(car);
    state.intro?.(0); // paused while the camera was still coming down from above the circuit: where it had got to
    dressFor(false);
    if (chase.above) { // with the ring
      atmosphere.above = true;
      aboveView.frame(true, car.x, car.bodyY, car.z, state.trackHint);
    }
    carModel.setShellVisible(!chase.inside);
    [ghostView, rivalView].forEach((g, k) => { g.model.root.visible = ghostsShown[k]; });
    atmosphere.cut();
    if (state.finish) {
      // opened from the results: back to them (the race is over, there is no pause to return to)
      showResults();
      // the cars may still be racing under the results, and the replay may have been left frozen
      audio.suspend(state.paused);
    } else {
      state.paused = false;
      pause();
    }
  }
  /** one replay frame: advance time, pose the cars, TV / chase camera, sound */
  function frame(dt: number): void {
    const r = replay!;
    if (input.consume('Escape')) { stop(); return; }
    if (input.consume('KeyC')) { r.view = r.view === 'tv' ? 'chase' : r.view === 'chase' && chase.above ? 'above' : 'tv'; chaseCut = true; }
    if (input.consume('Space')) {
      r.playing = !r.playing;
      audio.suspend(!r.playing); // a frozen picture has no engine note
    }
    const ff = input.isDown('ArrowRight') ? 4 : input.isDown('ArrowLeft') ? -4 : r.playing ? 1 : 0;
    rate = ff;
    r.t = Math.min(r.t1, Math.max(r.t0, r.t + dt * ff));
    if (r.t >= r.t1 && ff > 0) { r.t = r.t0; chaseCut = true; } // loop
    const f = r.src.at(r.t)!;
    carModel.updatePose({ ...f, ground: f.ground?.slice(0, 4) }, car.p.wheelRadius);
    // the lamps as they were (a clip recorded before they were kept shows them off)
    const lamps = f.lamps ?? 0;
    carModel.lamps.set(lampsPlayerBrake(lamps), lampsReverse(lamps));
    // the other cars of the race, where they were at that moment
    const o = f.others, w = f.othersWheels;
    if (o) {
      state.rivalCars.forEach(({ m }, k) => {
        const i = 6 * k;
        if (o.length >= i + 6) {
          m.updatePose({
            x: o[i], y: o[i + 1], z: o[i + 2], h: o[i + 3], p: o[i + 4], r: o[i + 5],
            steer: w?.[2 * k], wheel: w?.[2 * k + 1], ground: f.ground?.slice(4 * k + 4, 4 * k + 8),
          });
        }
        m.lamps.set(lampsRivalBrake(lamps, k));
      });
    }
    if (r.view !== 'above') dressFor(false);
    if (r.view === 'tv') {
      const q = track.closest(f.x, f.z, r.hint);
      r.hint = q.index;
      const cam = tvCams[pickTvCamera(tvCams, q.s, track.length)];
      camera.position.set(cam.x, cam.y, cam.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(f.x, f.y + 0.8, f.z);
      camera.fov = tvFov(Math.hypot(cam.x - f.x, cam.z - f.z));
    } else if (r.view === 'above') {
      const up = chase.overhead;
      up.north = chase.north;
      // the way the car went, from where it was just before and just after: the clip keeps the nose and the speed, and in
      // a slide they are not enough. A jump (the car put back on the track) is not a way: the picture goes there in a cut
      const a = r.src.at(r.t - WAY_SPAN)!, b = r.src.at(r.t + WAY_SPAN)!, span = Math.max(1e-3, b.t - a.t);
      let vx = (b.x - a.x) / span, vz = (b.z - a.z) / span;
      const jump = Math.hypot(vx, vz) > 1.5 * Math.abs(f.speed) + 10;
      if (jump) vx = vz = 0;
      const cut = chaseCut || jump;
      r.hint = track.closest(f.x, f.z, cut ? -1 : r.hint).index;
      up.place(camera, { x: f.x, y: f.y, z: f.z, vx, vz, heading: f.h, reversing: f.gear < 0 }, dt * Math.abs(ff), cut, innerHeight);
      chaseCut = false;
      dressFor(true, f.x, track.samples[r.hint].y, f.z, r.hint);
    } else {
      const fx = Math.sin(f.h), fz = Math.cos(f.h);
      // carried with the car, then eased towards its place behind it, like the live one (src/render/chaseCamera.ts):
      // trailing the place itself, the clip wound back would leave the camera ahead of the car, with nothing in the picture
      const back = 8 + Math.abs(f.speed) / 6;
      replayCamPos.x += f.x - carWas.x;
      replayCamPos.y += f.y - carWas.y;
      replayCamPos.z += f.z - carWas.z;
      carWas.set(f.x, f.y, f.z);
      replayCamPos.lerp(new THREE.Vector3(f.x - fx * back, f.y + 3.5, f.z - fz * back), chaseCut ? 1 : Math.min(1, dt * 6 * Math.abs(ff)));
      chaseCut = false;
      camera.position.copy(replayCamPos);
      camera.lookAt(f.x + fx * 6, f.y + 0.8, f.z + fz * 6);
      camera.fov = fovForAspect(62, camera.aspect);
    }
    camera.updateProjectionMatrix();
    audio.update({
      rpm: f.rpm, throttle: f.throttle, gear: f.gear, shifting: f.shifting ?? false, speed: f.speed,
      slip: f.slip, impact: 0, kerb: 0,
    });
    const lapT = r.t - r.t0, m = Math.floor(lapT / 60);
    // the caption sits in the HUD, which the page translator skips: translate here
    hud.setReplayInfo(
      `REPLAY  ${m}:${(lapT - m * 60).toFixed(1).padStart(4, '0')}  ${Math.round(f.speed * 3.6)} KM/H  ${tr(VIEW_NAME[r.view])}${r.playing ? '' : '  ❚❚'}\n` +
        tr('C CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI'),
    );
  }

  return {
    /** a replay is on screen */
    get active() { return replay !== null; },
    /** a replay is on screen and running (not frozen with Space) */
    get playing() { return replay !== null && replay.playing; },
    /** how fast the replay on screen runs: 1 playing, ±4 wound forwards or back, 0 frozen */
    get rate() { return replay ? rate : 0; },
    start, stop, frame,
  };
}

export type ReplayController = ReturnType<typeof createReplay>;
