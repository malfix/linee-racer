import { Autopilot } from '../ai/autopilot';
import { trackEvent, trackPage } from '../analytics';
import { carRecord } from '../carData';
import { raceBonusPoints, raceMultiplier } from '../garage';
import { RaceField, RIVAL_COLORS, rivalPace } from '../opponents';
import { seeded } from '../championship/standings';
import { reapplyDriverTyres } from '../drivers';
import { makeArcade } from '../arcade';
import { newSeed } from './fieldReset';
import { classPlace } from '../lineup';
import { buildPitLane } from '../render/pitLane';
import { entriesOf, type GridPlan } from './grid';
import type { QualifyingSession } from './qualifying';
import type { CarInput } from '../physics/car';
import { CarModel } from '../render/carModel';
import { lineModelOf } from '../render/lineModels';
import type { ChaseCamera } from '../render/chaseCamera';
import { recordRace } from '../stats';
import { arrivalOrder } from './championship';
import { Engineer } from './engineer';
import { RaceLog } from './raceLog';
import type { FlashQueue } from './flashQueue';
import type { LapSession } from './lapSession';
import { callRace, classify, placeSettled } from './results';
import type { ResultsScreen } from './resultsScreen';
import type { Sound } from './sound';
import type { Stage } from './stage';
import type { RaceState, Say } from './state';
import type { World } from './world';
import type { Steps } from '../util/steps';

/** waiting for the start: handbrake (holding the brake at a standstill would engage reverse) */
const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
/** seconds the race runs on after the player's flag before the results open */
const RUN_OUT = 3;
/**
 * With a time penalty the place is known when the rivals within it are in: they are waited
 * for this long at most (s). A longer penalty is not sat through: the race is called on
 * where the cars still racing are heading (callRace), and that call is final.
 */
export const SETTLE_WAIT = 30;
/** the results wait for the messages of the flag to be read, this long at most after RUN_OUT (s) */
const READ_WAIT = 8;
/** the cars still racing are given this long after the player's flag (s) */
const FINISH_WINDOW = 60;

/** the race against the AI (?gara=laps): the field and its cars, built once, a car at a time (src/util/steps.ts) */
export function* buildFieldSteps(deps: {
  world: World;
  stage: Stage;
  state: RaceState;
  autopilot: Autopilot | null;
  chase: ChaseCamera;
  /** who the opponents are; null outside a race */
  grid?: GridPlan | null;
  lesson?: boolean;
}): Steps<void> {
  const { state, autopilot, chase } = deps;
  const { scene } = deps.stage;
  const { track, trackEntry, statsTrack, cfg, carEntry, car, sim, driver, setup, rules, rain, changeable, night, ownColor: own, models, atmosphere } = deps.world;

  const raceLaps = cfg.raceLaps;
  {
    const mode = autopilot ? 'demo' : raceLaps > 0 ? 'gara' : deps.lesson ? 'lezione' : 'prova';
    const modeName = { demo: 'Demo', gara: 'Gara', lezione: 'Lezione di guida', prova: 'Prova libera' }[mode];
    trackPage(`/${mode}/${statsTrack}`, `${modeName} · ${trackEntry.custom ? 'pista personale' : trackEntry.name}`);
    if (!autopilot) trackEvent(`auto-${carEntry.id}`, `Auto: ${carEntry.name}`);
  }
  // the opponents ease off where the autopilot's own reference lap with this car here was not clean
  const paceIn = (entry: typeof carEntry) => rivalPace(trackEntry.custom ? undefined : carRecord(entry).laps[trackEntry.key]);
  const rivalsPace = paceIn(carEntry);
  // (a championship round brings its own rivals, each at the pace of its form of the day; in a one-make series they
  // keep to it, without the ups and downs of the others)
  const plan = deps.grid ?? null;
  const entries = plan ? entriesOf(plan, carEntry) : undefined;
  const field = raceLaps > 0 && !autopilot
    ? new RaceField(track, { car, sim, entry: carEntry, driver }, entries?.length ?? rules.opponents, raceLaps, plan?.drivers, cfg.difficulty, rivalsPace, plan?.skills, {
      entries, paces: entries?.map(paceIn), classes: plan?.entrants.map((e) => e.cls), order: plan ? classGrid(plan) : undefined,
      rolling: rules.rolling, characters: !state.championship || rules.lineup !== 'monomarca',
      ...(changeable ? { weather: { seed: weatherSeed(state) ?? newSeed(), fixed: weatherSeed(state) !== null } } : {}),
      ...(rules.wear || rules.damage ? { service: { wear: rules.wear, fuel: rules.fuel, damage: rules.damage } } : {}),
      // in the arcade style the opponents have the pace of the player's car, not its handling (src/arcade.ts)
      ...(deps.world.arcade ? { prepare: (c, s) => makeArcade(c, s, false) } : {}),
    })
    : null;
  state.field = field;
  // built for the rain, and shown as it is at the start
  if (field?.weather) atmosphere.setWeather(field.weather.rain, field.weather.wet, field.weather.clouds);
  if (field) {
    field.player.refit = () => reapplyDriverTyres(car, driver);
    const lane = field.service?.lane;
    if (lane) scene.add(buildPitLane(track, lane, field.racers.length, rain));
  }
  const rivalCars: RaceState['rivalCars'] = [];
  if (field) {
    const rivals = field.racers.slice(1);
    for (let k = 0; k < rivals.length; k++) {
      yield;
      const r = rivals[k];
      // same model as yours, each in its own colour (none close to yours)
      const near = (a: number, b: number) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255)) < 90;
      const palette = RIVAL_COLORS.filter((c) => own === undefined || !near(c, own));
      r.color = setup.carColor === 'bianco' ? undefined : palette[k % palette.length];
      const m = new CarModel(r.car, r.entry.size, { color: r.color, night, lines: lineModelOf(r.entry.id) });
      scene.add(m.root);
      models.push(m);
      if (!changeable) r.car.rain = rain;
      atmosphere.addCar(m, r.car.p.b, r.car.p.trackWidth / 2);
      rivalCars.push({ r, m });
    }
  }
  state.rivalCars = rivalCars;
  if (field && rules.qualifying) {
    // the grid is still to be decided: the race waits, its cars out of sight, and the player has the track
    // (src/race.ts puts the car where the lap begins)
    state.qualifying = { field, cars: rivalCars, since: null };
    state.field = null;
  } else if (field) {
    chase.snap(car);
    state.trackHint = field.player.hint;
    state.ghostVisible = false; // racing: no ghost on track
  }
}

/** what the weather of an event is drawn from: the same for the race of the day and for a round, however many times it is started */
function weatherSeed({ daily, championship }: RaceState): number | null {
  if (daily) return daily.daily.seed;
  return championship ? Math.floor(seeded(championship.save.seed, 17, championship.round) * 0x100000000) : null;
}

/** the grid of a race with more than one class: the faster cars ahead, the player behind those of their own class */
function classGrid(plan: GridPlan): number[] {
  const cls = [0, ...plan.entrants.map((e) => e.cls)];
  return cls.map((_, k) => k).sort((a, b) => cls[a] - cls[b] || (a === 0 ? 1 : b === 0 ? -1 : a - b));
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
  qualifying?: QualifyingSession;
}) {
  const { state, laps, results, flashQ, say, qualifying } = deps;
  /** the race had the player's car at the last frame (the pits, a rolling start), and the stop it was making */
  let held = false, phase = 'pista', racing: RaceField | null = null, engineer: Engineer | null = null;
  /** the race takes the car, and gives it back: the gearbox is its own meanwhile */
  const take = (now: boolean): void => {
    if (now === held) return;
    held = now;
    const { car, setup } = deps.world;
    if (!state.finish) car.manual = !now && setup.gearbox === 'manuale';
    state.handbrakeMuted = true;
    if (now && state.field?.started) say('ai box: guida il gioco', 'pit');
  };
  /** the damage the car came in with */
  let broken = 0;
  /** what the pits have to say */
  const pits = (field: RaceField): void => {
    const st = field.player.service;
    if (!st || st.phase === phase) return;
    phase = st.phase;
    if (phase === 'box') { broken = st.damage; say(`sosta: ${st.left.toFixed(1)} s`, 'pit'); }
    else if (phase === 'pista') say(['uscita dai box', ...(field.weather ? [field.player.car.p.rainTyre ? 'gomme da pioggia' : 'gomme da asciutto'] : []), ...(field.service!.rules.wear ? ['gomme nuove e benzina'] : []), ...(broken >= 0.01 ? ['danni riparati'] : [])].join(' · '), 'pit');
  };
  /** the weather at the last frame, for what there is to say when it changes */
  let sky = { closing: false, raining: false, advised: false }, shown = '';
  /** weather that turns: the picture follows it, and what matters is said */
  const weather = (field: RaceField): void => {
    const w = field.weather;
    if (!w) return;
    const { atmosphere, aboveView, traces } = deps.world, now = `${w.rain} ${w.wet} ${w.clouds}`;
    if (now !== shown) {
      shown = now;
      aboveView.under(() => atmosphere.setWeather(w.rain, w.wet, w.clouds));
      traces.wet = w.wet > 0.4;
    }
    const raining = w.rain > 0.5, me = field.player, wrong = field.service!.wrongTyres(me);
    if (field.started && !state.finish) {
      if (w.closing && !sky.closing) say('nuvole: sta per piovere', 'weather');
      if (raining !== sky.raining) say(raining ? 'inizia a piovere' : 'non piove più: la pista si asciuga', 'weather');
      // (said once for each change, and only while there is a stop to make)
      if (wrong && !sky.advised && field.service!.canStop(me) && !me.service!.wanted) {
        say(wrong === 'pioggia' ? 'pista bagnata: gomme da pioggia ai box' : 'pista quasi asciutta: gomme da asciutto ai box', 'weather');
      }
    }
    sky = { closing: w.closing, raining, advised: wrong !== null };
  };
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
    qualifying?.frame();
    const sight = field ?? state.qualifying?.field;
    if (sight) weather(sight);
    if (field) {
      if (field !== racing) { // a new race
        racing = field;
        held = false;
        phase = 'pista';
        state.log = new RaceLog(field, track.length);
        engineer = new Engineer(field, state.log, say);
      }
      state.log!.update();
      engineer!.frame();
      state.advice = engineer!.advice;
      pits(field);
      take(field.playerHeld);
      // the countdown runs on the field's clock (physics steps); the pedals pressed on the grid
      // take effect at the very step it ends (see the physics loop), like the opponents'
      if (!field.started) { launchCtl = ctl; ctl = field.playerCtl ?? ON_GRID; }
      else if (field.playerCtl) ctl = field.playerCtl;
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
          state.finish = { t: 0, pos: 0, shown: false, refreshAt: 0, settled: false, called: null };
          // the car is driven round at an easy pace while the others come in
          state.coolPilot = new Autopilot(track);
          state.coolPilot.aggression = 0.4;
          // it has no hand for the lever: with the manual gearbox the car would stay in the gear of the flag
          deps.world.car.manual = false;
          trackEvent(`gara-finita-${statsTrack}`, 'Gara finita');
          // with a penalty the place is not known yet: the cars within it are waited for
          if (!placeSettled(field.racers, field.player, field.t)) {
            flashQ.first(`bandiera · penalità +${field.player.penalty} s`);
            audio.cue('flag');
          }
        }
      }
      const finish = state.finish;
      /**
       * A championship round: the order of arrival is entered as soon as the player's place is final
       * (closing the page after the flag does not lose the round), and again as the cars behind come in.
       */
      const enterRound = (): void => {
        const round = state.championship;
        if (!round || !finish?.settled) return;
        const order = classify(field.racers, { totalLaps: field.totalLaps, length: track.length, t: field.t }, finish.called).map((row) => row.racer);
        round.record(arrivalOrder(order, field.player));
      };
      if (finish && !finish.settled && (placeSettled(field.racers, field.player, field.t) || finish.t >= SETTLE_WAIT)) {
        const me = field.player;
        const race = { totalLaps: field.totalLaps, length: track.length, t: field.t };
        // the player's time is measured, penalty included; the cars still racing inside it are
        // classified on where they are heading, once: the results screen reads the same call
        finish.called = callRace(field.racers, me, race);
        // (with more than one class the place is the one in the player's)
        const pos = classPlace(classify(field.racers, race, finish.called).map((row) => row.racer), me);
        const total = field.racers.filter((r) => r.cls === me.cls).length;
        finish.pos = pos;
        finish.settled = true;
        // the result first, and nothing waiting is dropped for it: the best lap and the car
        // opened on the line, then the car the result itself opens, each have their turn
        flashQ.first(pos === 1 ? 'vittoria!' : `arrivo · P${pos} / ${total}`);
        audio.cue(pos === 1 ? 'win' : 'flag');
        recordRace(laps.stats, pos);
        // garage: the race's kilometres count again for each step of the result (place and difficulty)
        laps.session.multiplier = raceMultiplier(pos, field.difficulty);
        laps.earn(raceBonusPoints(pos, field.difficulty, field.totalLaps, track.length));
        laps.persistStats();
        enterRound();
        if (me.finished !== null) state.daily?.finish(field.difficulty, pos, me.finished);
      }
      if (finish && over) {
        finish.t += dt;
        if (!finish.shown) {
          // the results cover the messages: they open once those of the flag have been read
          if (finish.settled && finish.t >= RUN_OUT && (!flashQ.busy || finish.t >= RUN_OUT + READ_WAIT)) results.show();
        } else if (arrivals || finish.t >= finish.refreshAt) {
          finish.refreshAt = finish.t + 1; // the estimates of the cars still racing move
          enterRound();
          results.fill();
        }
        if (finish.shown && (field.racers.every((r) => r.finished !== null) || finish.t >= FINISH_WINDOW)) {
          // everybody is classified: the world can stop
          enterRound();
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
