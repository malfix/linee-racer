import type { Autopilot } from '../ai/autopilot';
import type { DriverInput, Input } from '../input';
import type { CarInput } from '../physics/car';
import type { Aids } from './aids';
import { showFatal } from './fatal';
import type { FlashQueue } from './flashQueue';
import type { GhostTiming, LapSession } from './lapSession';
import type { Overlay } from './overlay';
import type { ReplayController } from './replayController';
import type { Sound } from './sound';
import type { Stage } from './stage';
import type { RaceState } from './state';
import type { World } from './world';
import { QUALITY_LEVELS, type AutoQuality } from '../render/quality';
import { KEYS } from '../storage/keys';
import { putItem } from '../storage/store';

const PHYSICS_DT = 1 / 1000;
/** seconds on screen without a WebGL context before the session stops waiting for the browser to give it back */
const CONTEXT_WAIT = 5;

/**
 * The loop of a session: each animation frame is a replay frame, a paused
 * frame or a driving frame. A driving frame reads the keys and the controls,
 * steps the physics at 1000 Hz, times the lap and draws.
 */
export function createFrameLoop(deps: {
  world: World;
  stage: Stage;
  state: RaceState;
  laps: LapSession;
  aids: Aids;
  sound: Sound;
  overlay: Overlay;
  replay: ReplayController;
  input: Input;
  flashQ: FlashQueue;
  /** drives the car in a demo */
  autopilot: Autopilot | null;
  perf: { record: (tStart: number, tRender: number, dt: number, entering?: boolean) => void };
  /** the automatic graphics quality; null when the player fixed it */
  autoQuality: AutoQuality | null;
  hotkeys: () => void;
  pause: () => void;
  raceFrame: (dt: number, driven: CarInput, over: boolean) => { ctl: CarInput; launchCtl: CarInput | null };
  draw: (dt: number, now: { drv: DriverInput; ctl: CarInput; piloted: boolean; over: boolean; onGrass: boolean; hitNow: boolean; timing: GhostTiming }) => void;
}): (now: number) => void {
  const { state, laps, aids, sound, overlay, replay, input, flashQ, autopilot, perf, autoQuality, hotkeys, pause, raceFrame, draw } = deps;
  const { stage } = deps;
  const { renderer, composer } = stage;
  const { track, car, sim, refreshModels, atmosphere } = deps.world;
  const { audio, rumble } = sound;
  const { startLine, sectorLines, replayBuf } = laps;

  let acc = 0;
  let lastT: number | null = null;
  /** seconds of frames spent without a WebGL context */
  let lostFor = 0;
  /** `dt` = the time that passed in the scene (0 = it stands still), `forward` = it runs forwards */
  const render = (dt: number, forward = true) => {
    stage.sync();
    refreshModels();
    atmosphere.frame(dt, forward);
    composer.render();
  };
  /** read again after the hot keys: Escape may have paused the session in this very frame */
  const isPaused = () => state.paused;

  /** `quiet`: an extra frame of an accelerated clock (debug), simulated and not drawn */
  function frame(now: number, quiet = false): void {
    /** time since the previous frame as the display delivered it (ms), before the clamp */
    const sinceMs = lastT === null ? 0 : now - lastT;
    const dt = Math.max(0, Math.min(sinceMs / 1000, 0.1));
    lastT = now;
    // The browser took the WebGL context away (the GPU process restarted, the device ran
    // out of graphics memory, too many tabs drawing): nothing can be drawn until it gives
    // it back, and three then builds everything again. Until then the session waits,
    // paused where it can be: a resume does not let the race run on unseen. A context
    // that does not come back ends in the error panel, with its way out.
    if (renderer.getContext().isContextLost()) {
      lostFor += dt;
      if (lostFor > CONTEXT_WAIT) throw new Error('WebGL: contesto grafico perso e non ripristinato dal browser');
      autoQuality?.settle();
      if (!replay.active) pause();
      return;
    }
    lostFor = 0;
    const tStart = performance.now();
    renderer.info.reset();
    flashQ.tick();

    if (replay.active) {
      input.read(0); // poll the gamepad (Start → Escape)
      replay.frame(dt);
      if (!quiet) render(dt * Math.abs(replay.rate), replay.rate > 0);
      return;
    }

    if (state.paused) {
      autoQuality?.settle(); // a menu on a still picture says nothing about a frame of driving
      if (!quiet) render(0);
      return;
    }

    /** the player's race was already over when this frame began: the car is no longer theirs */
    const over = state.finish !== null;
    if (over) input.drain(); // no hot keys after the flag
    hotkeys();
    if (isPaused()) return;

    // graphics quality by the frame time really obtained (src/render/quality.ts)
    // (not while the camera comes down from above the circuit: that picture is not the one of a frame of driving)
    // the camera is coming down from above the circuit: frames that say nothing of what a lap costs
    const entering = state.intro !== null;
    if (entering) autoQuality?.settle();
    const level = entering ? null : autoQuality?.frame(sinceMs);
    if (level !== null && level !== undefined && autoQuality) {
      stage.setQuality(QUALITY_LEVELS[level]);
      putItem(KEYS.autoQuality, JSON.stringify(autoQuality.state));
    }

    const drv = input.read(dt);
    state.lastSource = drv.source;
    if (state.handbrakeMuted) {
      if (drv.handbrake > 0) drv.handbrake = 0;
      else state.handbrakeMuted = false;
    }

    sim.updateSurface();
    state.trackHint = sim.trackIndex;
    const onGrass = sim.onGrass;

    const pilot = autopilot ?? (over ? state.coolPilot : state.testPilot);
    if (!pilot && (drv.throttle > 0.05 || drv.brake > 0.05)) {
      const kind = drv.analogPedals ? 'analog' : 'digital';
      if (kind !== aids.pedals) aids.pedalsInUse(kind);
    }
    // the hand itself, before the assist: what the aid to the slides of the arcade style follows
    car.steerWish = pilot ? 0 : drv.hand;
    // (the assist of the arcade style spreads the whole travel of the hand over the grip there is: it starts from the
    // hand, and the keys' ramp is not to be pulled back to what comes out of it)
    const steerOut = aids.steerAssist ? car.assistSteer(car.drift ? drv.hand : drv.steer) : drv.steer;
    if (aids.steerAssist && !pilot && !car.drift) input.limitSteer(steerOut);
    const driven: CarInput = pilot
      ? pilot.drive(car, state.trackHint, dt)
      : {
          throttle: drv.throttle,
          brake: drv.brake,
          steer: steerOut,
          handbrake: drv.handbrake,
        };

    // race against the AI: countdown on the grid, then the field runs with us
    const { ctl, launchCtl } = raceFrame(dt, driven, over);

    acc += dt;
    while (acc >= PHYSICS_DT) {
      sim.step(PHYSICS_DT, launchCtl && state.field?.started ? launchCtl : ctl);
      state.field?.step(PHYSICS_DT);
      state.lesson?.step(PHYSICS_DT);
      state.simTime += PHYSICS_DT;
      acc -= PHYSICS_DT;
      startLine.step(car.x, car.z, state.simTime);
      for (const l of sectorLines) l.step(car.x, car.z, state.simTime);
    }

    laps.checkRecovery();

    if (!over) laps.countDriving(dt);

    // sound + gamepad vibration
    const { hitNow, worstSlip } = sound.frame(dt, ctl, onGrass);

    if (replayBuf.due(state.simTime)) {
      const rivalCars = state.rivalCars;
      replayBuf.push({
        t: state.simTime, x: car.x, y: car.bodyY, z: car.z, h: car.heading, p: car.pitch, r: car.roll,
        steer: car.steerAngle, wheel: car.wheels[2].angle, rpm: car.rpm, throttle: car.engineLoad,
        gear: car.gear, shifting: car.shifting, speed: car.speed, slip: worstSlip,
        // in a race the others are recorded too, or the replay shows a lone car among parked ones
        others: rivalCars.length ? rivalCars.flatMap(({ r }) => [r.car.x, r.car.bodyY, r.car.z, r.car.heading, r.car.pitch, r.car.roll]) : undefined,
        // their wheels too: they turn and steer, and every wheel stands on its own bit of road, not level under a car on a slope
        othersWheels: rivalCars.length ? rivalCars.flatMap(({ r }) => [r.car.steerAngle, r.car.wheels[2].angle]) : undefined,
        ground: [car, ...rivalCars.map(({ r }) => r.car)].flatMap((c) => c.wheels.map((w) => w.ground)),
        off: [car, ...rivalCars.map(({ r }) => r.car)].flatMap((c) => c.wheels.map((w) => w.gap)),
        lamps: state.lampBits, put: state.placed || undefined,
      });
      state.placed = false;
    }

    const sLap = track.closest(car.x, car.z, state.trackHint).s;
    if (!over) laps.frame(dt, sLap, ctl);

    // live delta to the ghosts (they are drawn below, once the camera is placed)
    const timing = laps.ghostTiming(over, sLap);

    draw(dt, { drv, ctl, piloted: pilot !== null, over, onGrass, hitNow, timing });
    if (quiet) return;
    const tRender = performance.now();
    render(dt);
    perf.record(tStart, tRender, dt, entering);
  }
  /** the clock of an accelerated session (debug): it runs by itself, a tenth of a second a frame */
  let warped = 0;
  /** the only place that asks for the next frame: an error stops the loop and says so */
  return function tick(now: number): void {
    try {
      const warp = state.debugWarp;
      if (warp > 0) {
        warped = Math.max(warped, lastT ?? now);
        for (let k = 1; k <= warp; k++) frame((warped += 100), k < warp);
      } else {
        frame(now);
      }
    } catch (err) {
      state.stopped = true;
      overlay.closeMenu();
      try { audio.suspend(true); rumble.stop(); } catch { /* already failing */ }
      showFatal(err);
      return;
    }
    requestAnimationFrame(tick);
  };
}
