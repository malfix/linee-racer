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

const PHYSICS_DT = 1 / 1000;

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
  perf: { record: (tStart: number, tRender: number, dt: number) => void };
  hotkeys: () => void;
  raceFrame: (dt: number, driven: CarInput, over: boolean) => { ctl: CarInput; launchCtl: CarInput | null };
  draw: (dt: number, now: { drv: DriverInput; piloted: boolean; over: boolean; onGrass: boolean; hitNow: boolean; timing: GhostTiming }) => void;
}): (now: number) => void {
  const { state, laps, aids, sound, overlay, replay, input, flashQ, autopilot, perf, hotkeys, raceFrame, draw } = deps;
  const { renderer, composer } = deps.stage;
  const { track, car, sim, refreshModels } = deps.world;
  const { audio, rumble } = sound;
  const { startLine, sectorLines, replayBuf } = laps;

  let acc = 0;
  let lastT: number | null = null;
  const render = () => {
    refreshModels();
    composer.render();
  };
  /** read again after the hot keys: Escape may have paused the session in this very frame */
  const isPaused = () => state.paused;

  function frame(now: number): void {
    const dt = lastT === null ? 0 : Math.max(0, Math.min((now - lastT) / 1000, 0.1));
    lastT = now;
    const tStart = performance.now();
    renderer.info.reset();
    flashQ.tick();

    if (replay.active) {
      input.read(0); // poll the gamepad (Start → Escape)
      replay.frame(dt);
      render();
      return;
    }

    if (state.paused) {
      render();
      return;
    }

    /** the player's race was already over when this frame began: the car is no longer theirs */
    const over = state.finish !== null;
    if (over) input.drain(); // no hot keys after the flag
    hotkeys();
    if (isPaused()) return;

    const drv = input.read(dt);
    state.lastSource = drv.source;
    if (state.handbrakeMuted) {
      if (drv.handbrake > 0) drv.handbrake = 0;
      else state.handbrakeMuted = false;
    }

    sim.updateSurface();
    state.trackHint = sim.trackIndex;
    const onGrass = sim.onGrass;

    const pilot = autopilot ?? (over ? state.coolPilot : null);
    if (!pilot && (drv.throttle > 0.05 || drv.brake > 0.05)) {
      const kind = drv.analogPedals ? 'analog' : 'digital';
      if (kind !== aids.pedals) aids.pedalsInUse(kind);
    }
    const steerOut = aids.steerAssist ? car.assistSteer(drv.steer) : drv.steer;
    if (aids.steerAssist && !pilot) input.limitSteer(steerOut);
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
      });
    }

    const sLap = track.closest(car.x, car.z, state.trackHint).s;
    if (!over) laps.frame(dt, sLap);

    // live delta to the ghosts (they are drawn below, once the camera is placed)
    const timing = laps.ghostTiming(over, sLap);

    draw(dt, { drv, piloted: pilot !== null, over, onGrass, hitNow, timing });
    const tRender = performance.now();
    render();
    perf.record(tStart, tRender, dt);
  }
  /** the only place that asks for the next frame: an error stops the loop and says so */
  return function tick(now: number): void {
    try {
      frame(now);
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
