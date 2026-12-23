import { Autopilot } from '../ai/autopilot';
import { trackEvent, trackPage } from '../analytics';
import { carRecord } from '../carData';
import { raceBonusPoints, raceMultiplier } from '../garage';
import { RaceField, RIVAL_COLORS, rivalPace } from '../opponents';
import type { CarInput } from '../physics/car';
import { LoftCarModel } from '../render/carLoft';
import type { ChaseCamera } from '../render/chaseCamera';
import { recordRace } from '../stats';
import type { FlashQueue } from './flashQueue';
import type { LapSession } from './lapSession';
import { classify, placeSettled } from './results';
import type { ResultsScreen } from './resultsScreen';
import type { Sound } from './sound';
import type { Stage } from './stage';
import type { RaceState, Say } from './state';
import type { World } from './world';

/** waiting for the start: handbrake (holding the brake at a standstill would engage reverse) */
const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
/** seconds the race runs on after the player's flag before the results open */
const RUN_OUT = 3;
/** with a time penalty the place is known when the rivals within it are in: waited for this long at most (s) */
const SETTLE_WAIT = 30;
/** the cars still racing are given this long after the player's flag (s) */
const FINISH_WINDOW = 60;

/** the race against the AI (?gara=laps): the field and its cars, built once */
export function buildField(deps: {
  world: World;
  stage: Stage;
  state: RaceState;
  autopilot: Autopilot | null;
  chase: ChaseCamera;
}): void {
  const { state, autopilot, chase } = deps;
  const { scene } = deps.stage;
  const { track, trackEntry, statsTrack, cfg, carEntry, car, sim, driver, setup, rain, night, colorOf, models, beams } = deps.world;

  const raceLaps = cfg.raceLaps;
  {
    const mode = autopilot ? 'demo' : raceLaps > 0 ? 'gara' : 'prova';
    const modeName = { demo: 'Demo', gara: 'Gara', prova: 'Prova libera' }[mode];
    trackPage(`/${mode}/${statsTrack}`, `${modeName} · ${trackEntry.custom ? 'pista personale' : trackEntry.name}`);
    if (!autopilot) trackEvent(`auto-${carEntry.id}`, `Auto: ${carEntry.name}`);
  }
  // the opponents ease off where the autopilot's own reference lap with this car here was not clean
  const rivalsPace = rivalPace(trackEntry.custom ? undefined : carRecord(carEntry).laps[trackEntry.key]);
  const field = raceLaps > 0 && !autopilot ? new RaceField(track, { car, sim, entry: carEntry, driver }, 3, raceLaps, undefined, cfg.difficulty, rivalsPace) : null;
  state.field = field;
  state.rivalCars = field
    ? field.racers.slice(1).map((r, k) => {
        // same model as yours, each in its own colour (none close to yours)
        const own = colorOf(carEntry.id);
        const near = (a: number, b: number) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255)) < 90;
        const palette = RIVAL_COLORS.filter((c) => own === undefined || !near(c, own));
        r.color = setup.carColor === 'bianco' ? undefined : palette[k % palette.length];
        const m = new LoftCarModel(r.car, r.entry.shape, { color: r.color });
        scene.add(m.root);
        models.push(m);
        r.car.rain = rain;
        if (night) m.attach(beams(r.car));
        return { r, m };
      })
    : [];
  if (field) {
    chase.snap(car);
    state.trackHint = field.player.hint;
    state.ghostVisible = false; // racing: no ghost on track
  }
}

/** one frame of a race: the countdown, who crossed the line, the flag, the results */
export function createRaceFlow(deps: {
  world: World;
  state: RaceState;
  laps: LapSession;
  results: ResultsScreen;
  sound: Sound;
  flashQ: FlashQueue;
  say: Say;
}) {
  const { state, laps, results, flashQ, say } = deps;
  const { audio, rumble } = deps.sound;
  const { track, statsTrack } = deps.world;

  /**
   * Race against the AI: countdown on the grid, then the field runs with us.
   * `ctl` is what drives the car this frame; `launchCtl` the pedals pressed on
   * the grid, which take effect at the very physics step the countdown ends.
   */
  return function raceFrame(dt: number, driven: CarInput, over: boolean): { ctl: CarInput; launchCtl: CarInput | null } {
    let ctl = driven;
    const field = state.field;
    let launchCtl: CarInput | null = null;
    if (field) {
      // the countdown runs on the field's clock (physics steps); the pedals pressed on the grid
      // take effect at the very step it ends (see the physics loop), like the opponents'
      if (!field.started) { launchCtl = ctl; ctl = ON_GRID; }
      const n = field.started ? 0 : Math.ceil(-field.t);
      if (n !== state.lastCount) {
        state.lastCount = n;
        const text = n > 0 && n <= 3 ? String(n) : n <= 0 ? 'via!' : '';
        if (text) flashQ.now(text); // the countdown does not wait its turn
        if (text) audio.cue(n > 0 ? 'light' : 'go');
      }
      let arrivals = false;
      for (const ev of field.frame()) {
        // the lap counter is in the HUD: only the last lap is announced
        if (ev === `lap:${field.totalLaps}` && field.totalLaps > 1) say('ultimo giro');
        if (ev.startsWith('finish:')) {
          arrivals = true;
          if (!state.finish && field.racers.filter((r) => r.finished !== null).length === 1) say(`${ev.slice(7)} ha vinto`);
        }
        if (ev === 'player-finish') {
          state.finish = { t: 0, pos: 0, shown: false, refreshAt: 0, settled: false };
          // the car is driven round at an easy pace while the others come in
          state.coolPilot = new Autopilot(track);
          state.coolPilot.aggression = 0.4;
          // it has no hand for the lever: with the manual gearbox the car would stay in the gear of the flag
          deps.world.car.manual = false;
          trackEvent(`gara-finita-${statsTrack}`, 'Gara finita');
          // with a penalty the place is not known yet: the cars within it are waited for
          if (!placeSettled(field.racers, field.player, field.t)) {
            flashQ.now(`bandiera · penalità +${field.player.penalty} s`);
            audio.cue('flag');
          }
        }
      }
      const finish = state.finish;
      if (finish && !finish.settled && (placeSettled(field.racers, field.player, field.t) || finish.t >= SETTLE_WAIT)) {
        const me = field.player;
        const pos = classify(field.racers, { totalLaps: field.totalLaps, length: track.length, t: field.t }).findIndex((row) => row.racer === me) + 1;
        finish.pos = pos;
        finish.settled = true;
        recordRace(laps.stats, pos);
        // garage: the race's kilometres count again for each step of the result (place and difficulty)
        laps.session.multiplier = raceMultiplier(pos, field.difficulty);
        laps.earn(raceBonusPoints(pos, field.difficulty, field.totalLaps, track.length));
        laps.persistStats();
        flashQ.now(pos === 1 ? 'vittoria!' : `arrivo · P${pos} / ${field.racers.length}`);
        audio.cue(pos === 1 ? 'win' : 'flag');
      }
      if (finish && over) {
        finish.t += dt;
        if (!finish.shown) {
          if (finish.t >= RUN_OUT && finish.settled) results.show();
        } else if (arrivals || finish.t >= finish.refreshAt) {
          finish.refreshAt = finish.t + 1; // the estimates of the cars still racing move
          results.fill();
        }
        if (finish.shown && (field.racers.every((r) => r.finished !== null) || finish.t >= FINISH_WINDOW)) {
          // everybody is classified: the world can stop
          results.fill();
          state.paused = true;
          audio.suspend(true);
          rumble.stop();
        }
      }
    }
    return { ctl, launchCtl };
  };
}
