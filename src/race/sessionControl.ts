import type { CarAudio } from '../audio';
import type { Hud } from '../hud';
import type { Input } from '../input';
import type { ChaseCamera } from '../render/chaseCamera';
import { allTracks } from '../tracks';
import { freshField } from './fieldReset';
import type { FlashQueue } from './flashQueue';
import type { LapSession } from './lapSession';
import type { Overlay } from './overlay';
import type { RaceState, Say } from './state';
import type { World } from './world';

/** the ways a session is steered from outside the driving: resume, restart, back on track, leave */
export function createSessionControl(deps: {
  world: World;
  state: RaceState;
  params: URLSearchParams;
  laps: LapSession;
  overlay: Overlay;
  input: Input;
  audio: CarAudio;
  chase: ChaseCamera;
  flashQ: FlashQueue;
  hud: Hud;
  say: Say;
  placeOnTrack: (s: number) => void;
  /** where the session starts (metres along the lap) */
  startS: number;
}) {
  const { state, params, laps, overlay, input, audio, chase, flashQ, hud, say, placeOnTrack, startS } = deps;
  const { track, trackKey, car, sim, traces, setup } = deps.world;

  /**
   * The session from the start: in a race the whole field goes back to the grid.
   * The track is the one that was driven on: the marks the tyres left stay
   * (they go with the session, when the page is left).
   */
  function restart(): void {
    traces.moved();
    laps.restart();
    flashQ.clear();
    hud.clearCountdown();
    audio.silenceRivals();
    if (state.field) {
      const fresh = freshField(state.field, { car, sim });
      state.field = fresh;
      state.rivalCars.forEach((rc, k) => { rc.r = fresh.racers[k + 1]; rc.m.update(rc.r.car); });
      state.lastCount = 99;
      state.trackHint = fresh.player.hint;
      // the physics looks for the car from the grid again, not from where the last race left it
      sim.trackIndex = fresh.player.hint;
      sim.seedGround(fresh.player.hint);
      // the gearbox is the player's again (after the flag the car shifts by itself)
      car.manual = setup.gearbox === 'manuale';
      state.resetLines();
      state.finish = null;
      state.coolPilot = null;
      document.body.classList.remove('results-mode');
      chase.snap(car);
    } else {
      placeOnTrack(startS);
    }
  }

  /** back to driving: the presses that drove the menu are not driving inputs */
  const backToDriving = () => {
    input.read(0); // re-sync the pad's button edges (a held Start is not a new press)
    input.drain();
    state.handbrakeMuted = true;
  };
  const resume = () => {
    state.paused = false;
    audio.suspend(false);
    overlay.closeMenu();
    backToDriving();
  };
  const toMenu = () => {
    laps.persistStats();
    location.href = location.pathname;
  };
  /** the same session on the next track of the list */
  const nextTrack = () => {
    laps.persistStats();
    const keys = allTracks().map((t) => t.key);
    params.set('pista', keys[(keys.indexOf(trackKey) + 1) % keys.length]);
    location.search = params.toString();
  };
  /** back on the track where the car left it (R / Back / pause menu); the lap is void */
  function resetToTrack(): void {
    if (state.field && !state.field.started) return; // on the grid there is nowhere to go back to
    // a recovery, not a pit stop: the tyres keep their temperatures
    const temps = car.wheels.map((w) => w.temp);
    traces.moved();
    placeOnTrack(track.closest(car.x, car.z, state.trackHint).s);
    car.wheels.forEach((w, i) => { w.temp = temps[i]; });
    if (laps.timer.lapStart !== null && laps.timer.clean) say('giro non valido', 'void');
    laps.timer.teleported();
    laps.sectors.invalidate();
  }

  return { restart, backToDriving, resume, toMenu, nextTrack, resetToTrack };
}

export type SessionControl = ReturnType<typeof createSessionControl>;
