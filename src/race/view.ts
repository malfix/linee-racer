import type { CarAudio } from '../audio';
import type { Gauges } from '../gauges';
import type { Hud } from '../hud';
import { STICK_EXPONENT, type DriverInput } from '../input';
import { CAMERA_PRESETS, type ChaseCamera } from '../render/chaseCamera';
import type { Aids } from './aids';
import type { GhostViews } from './ghostViews';
import type { GhostTiming, LapSession } from './lapSession';
import type { Stage } from './stage';
import type { RaceState } from './state';
import type { World } from './world';
import type { CarInput } from '../physics/car';
import { brakeLamp, brakePedal, packLamps } from '../render/lightRules';

/** smoke and grass thrown up by an opponent further from the player than this are not drawn (m) */
const AIRBORNE_RANGE = 350;

/** what one driving frame shows: marks and smoke, the cars, the camera, the ghosts, the weather, the HUD */
export function createView(deps: {
  world: World;
  stage: Stage;
  state: RaceState;
  params: URLSearchParams;
  laps: LapSession;
  ghosts: GhostViews;
  aids: Aids;
  audio: CarAudio;
  chase: ChaseCamera;
  hud: Hud;
  gauges: Gauges;
}) {
  const { state, params, laps, aids, audio, chase, hud, gauges } = deps;
  const { camera } = deps.stage;
  const { track, car, sim, traces, particles, carModel, aboveView, atmosphere, idealLine } = deps.world;
  /** the opponents' brake lights this frame (reused: no allocation while driving) */
  const rivalBrakes: boolean[] = [];
  const { ghostView, rivalView, showGhost } = deps.ghosts;
  const { timer, sectors, wrongWay, rival } = laps;

  const aerial = params.has('mappa')
    ? (() => {
        const xs = track.samples.map((s) => s.x), zs = track.samples.map((s) => s.z);
        return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
      })()
    : null;

  return function draw(dt: number, now: {
    drv: DriverInput;
    /** what drives the car this frame, after the autopilot and the grid */
    ctl: CarInput;
    /** the car is driven by an autopilot (demo, or after the flag) */
    piloted: boolean;
    over: boolean;
    onGrass: boolean;
    hitNow: boolean;
    timing: GhostTiming;
  }): void {
    const { drv, over, onGrass, hitNow } = now;
    const { lapT, pose, rivalPose, delta, rivalDelta } = now.timing;
    const field = state.field;
    const rivalCars = state.rivalCars;
    const trackHint = state.trackHint;
    const debugView = state.debugView;

    // what the tyres leave on the track and in the air: the player's, and the opponents' (far away, only what stays)
    traces.car(0, car, dt);
    for (let k = 0; k < rivalCars.length; k++) {
      const rc = rivalCars[k].r.car;
      traces.car(k + 1, rc, dt, (rc.x - car.x) ** 2 + (rc.z - car.z) ** 2 < AIRBORNE_RANGE * AIRBORNE_RANGE);
    }

    idealLine.frame(car, trackHint, !over);
    carModel.update(car);
    for (const { r, m } of rivalCars) m.update(r.car);
    // brake and reverse lamps, from the pedals (the replay records them)
    {
      const held = state.brakeHeld;
      held[0] = brakeLamp(held[0], brakePedal(now.ctl, car.gear, car.manual), dt);
      carModel.lamps.set(held[0] > 0, car.gear < 0);
      rivalBrakes.length = rivalCars.length;
      for (let k = 0; k < rivalCars.length; k++) {
        const { r, m } = rivalCars[k];
        held[k + 1] = brakeLamp(held[k + 1] ?? 0, brakePedal(r.ctl, r.car.gear, r.car.manual), dt);
        rivalBrakes[k] = held[k + 1] > 0;
        m.lamps.set(rivalBrakes[k], r.car.gear < 0);
      }
      state.lampBits = packLamps(held[0] > 0, car.gear < 0, rivalBrakes);
    }
    const sNow = track.samples[trackHint].s;
    chase.ceiling = track.inTunnel(sNow) || track.inTunnel(sNow - 10) ? 3.6 : Infinity;
    if (aerial) {
      camera.position.set(aerial.x, 1600, aerial.z);
      camera.up.set(0, 0, 1);
      camera.lookAt(aerial.x, 0, aerial.z);
    } else {
      chase.viewHeight = aboveView.px = innerHeight;
      chase.update(car, dt);
      // the entrance: the camera on its way down from above the circuit
      if (state.intro && !state.intro(dt)) state.intro = null;
      if (debugView) {
        camera.position.set(debugView[0], debugView[1], debugView[2]);
        camera.lookAt(debugView[3], debugView[4], debugView[5]);
      }
    }
    // from high above the scene is dressed for it: nothing hides the road, the player's car wears a ring
    atmosphere.above = chase.above && !aerial;
    aboveView.frame(chase.above && !aerial, car.x, track.samples[trackHint].y, car.z, trackHint);
    // ghosts: faded where they would cover the car or cross the screen
    showGhost(ghostView, pose);
    showGhost(rivalView, rivalPose);
    // bonnet view: the camera sits inside the body, which would black out the road: only the front of the car is drawn
    carModel.setShellVisible(!chase.inside || !!aerial);

    // sparks: a burst on each wall hit, a trickle while grinding along the barrier (rubber makes none)
    if (sim.softHit) { /* tyres or sand */ }
    else if (hitNow) { const ip = sim.impactPoint; particles.sparksAt(ip.x, ip.y, ip.z, ip.nx, ip.nz, sim.lastImpact); }
    else if (sim.scraping && car.speed > 4 && Math.random() < 0.6) { const ip = sim.impactPoint; particles.sparksAt(ip.x, ip.y, ip.z, ip.nx, ip.nz, 1.2); }
    particles.update(dt, camera);
    // the minimap keeps the ghost's dot even while its model is faded out
    gauges.draw(car, state.ghostVisible && pose ? pose : null, rivalCars.map(({ r }) => ({ x: r.car.x, z: r.car.z, color: r.color })));
    const raceNow = field;
    hud.update({
      car,
      source: drv.source,
      drive: now.piloted || (field && !field.started) ? null : { throttle: drv.throttle, brake: drv.brake, steer: drv.steer },
      draft: car.draft,
      lapTime: state.lesson ? state.lesson.time : lapT,
      lastLap: laps.lastLap,
      bestLap: state.lesson ? state.lesson.best : laps.bestLap,
      lesson: state.lesson,
      delta,
      rival: rival ? { lap: rival.lapTime, delta: rivalDelta, old: laps.rivalOld } : null,
      sectors: sectors.current,
      ideal: sectors.ideal,
      race: raceNow
        ? (() => {
            const st = raceNow.standings();
            const pos = st.indexOf(raceNow.player);
            return { pos: pos + 1, total: st.length, lap: Math.min(raceNow.totalLaps, raceNow.player.laps + 1), laps: raceNow.totalLaps };
          })()
        : null,
      service: raceNow?.service ? (() => {
        const me = raceNow.player, st = me.service!, { wear, damage } = raceNow.service.rules;
        const done = me.crossedStart ? me.laps + me.s / track.length : 0;
        return {
          wear: wear ? raceNow.service.wear(me) : null, fuel: wear ? st.fuel : null, left: Math.max(0, raceNow.totalLaps - done),
          damage: damage ? st.damage : null, pit: st.wanted, can: st.phase === 'pista' && raceNow.service.canStop(me),
          tyres: state.advice?.tyres ?? null, rejoin: state.advice?.rejoin ?? null, reason: state.advice?.stop ?? null,
        };
      })() : null,
      weather: raceNow?.weather ? { rain: raceNow.weather.rain > 0.5, closing: raceNow.weather.closing, wet: raceNow.weather.wet, wrong: raceNow.service!.wrongTyres(raceNow.player) !== null } : null,
      gaps: raceNow && state.advice ? [state.advice.ahead, state.advice.behind] : null,
      onGrass,
      warnings: [
        ...(field && field.started && !over && field.yellowFor(field.player) ? ['BANDIERA GIALLA'] : []),
        ...(field && !over && field.options.characters && field.blueFor(field.player) ? ['BANDIERA BLU'] : []),
        ...(state.qualifying ? ['QUALIFICA'] : []),
        ...(!field && timer.voided ? ['GIRO NON VALIDO'] : []),
        ...(field && field.player.penalty > 0 ? [`PENALITÀ +${field.player.penalty} S`] : []),
        ...(wrongWay.on && !over ? ['CONTROMANO'] : []),
        // silent for a reason the player may not know: muted with M, or the browser waiting for a key or a tap
        ...(audio.silent && !state.paused ? ['AUDIO SPENTO'] : []),
      ],
      steerAssist: aids.steerAssist,
      tyres: car.p.rainTyre ? 'pioggia' : aids.tyreAt(aids.tyreIndex).name,
      diff: car.p.diff,
      stickExp: STICK_EXPONENT,
      camera: CAMERA_PRESETS[chase.preset].name,
    });
  };
}
