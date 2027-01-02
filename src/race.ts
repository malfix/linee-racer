import { isMissingCustomTrack } from './customTracks';
import { MISSING_TRACK } from './boot';
import { ChaseCamera } from './render/chaseCamera';
import { AutoQuality, FIXED_LEVEL, parseAutoQuality, QUALITY_LEVELS } from './render/quality';
import { KEYS } from './storage/keys';
import { loadItem } from './storage/store';
import { sessionCar } from './menu/lastChoice';
import { Input } from './input';
import { Hud } from './hud';
import { Gauges } from './gauges';
import { Autopilot } from './ai/autopilot';
import { raceScreen } from './fullScreen';
import { TouchControls } from './touch';
import { keepAwake } from './race/awake';
import { FlashQueue } from './race/flashQueue';
import { createAids } from './race/aids';
import { createAnalysisScreen } from './race/analysisScreen';
import { championshipRace, type ChampionshipRace } from './race/championship';
import { dailyRace, type DailyRace } from './race/daily';
import { loadGrid, planGrid, type GridPlan } from './race/grid';
import { createQualifying } from './race/qualifying';
import { installAutoPause } from './race/autoPause';
import { installDebugHook, installPerfMeter } from './race/debugHooks';
import { createFrameLoop } from './race/frameLoop';
import { createGhostViews } from './race/ghostViews';
import { createHotkeys } from './race/hotkeys';
import { awaitDrawing } from './race/lateDrawing';
import type { createLessonFlow } from './race/lessonFlow';
import { lessonSession, type Lesson } from './lessons';
import { createLapSession } from './race/lapSession';
import { createOverlay } from './race/overlay';
import { createPauseMenu } from './race/pauseMenu';
import { createPlacer } from './race/placement';
import { loadCar } from './carFiles';
import { lineModelWithin } from './render/lineModels';
import { dressForNight } from './render/atmosphere';
import { createEntrance, type Entrance } from './race/entrance';
import { DESCENT_FREE, DESCENT_RACE } from './race/entranceView';
import { buildFieldSteps, createRaceFlow } from './race/raceFlow';
import { createRecapScreen } from './race/recapScreen';
import { createReplay } from './race/replayController';
import { createResultsScreen } from './race/resultsScreen';
import { createSessionControl } from './race/sessionControl';
import { createSound } from './race/sound';
import { createStage } from './race/stage';
import { newRaceState, type Say } from './race/state';
import { createView } from './race/view';
import { buildWorldSteps, openCourse, type Course } from './race/world';
import { browserPause, runNow, runPaced, type Steps } from './util/steps';
import { ARCADE } from './arcade';
import { styled } from './style';

/**
 * A race session on one track with one car. URL parameters:
 *   pista, auto, pilota — chosen in the menu
 *   gara=laps — a race against the AI; campionato=N — it is round N of the championship in progress;
 *   giorno=date — it is the race of the day; its other rules are in src/raceRules.ts
 *   lezione=id — a driving lesson (src/lessons.ts)
 *   demo, tele, cam=N, s=metres, mappa, ghostprova, qualita, subito — debug
 *
 * This is the composition root: it builds the parts of a session (src/race/)
 * in order, hands each the parts it needs, and starts the loop. What the parts
 * share and change is the RaceState (src/race/state.ts).
 *
 * The session is built a few milliseconds at a time (sessionSteps, run by
 * src/util/steps.ts), so the page is never frozen: meanwhile the player
 * watches the circuit being drawn (src/race/entrance.ts). Nothing moves until
 * everything is built: the loop, the physics and the countdown start together,
 * when the promise resolves. ?subito builds it in one go, without an entrance
 * (to compare the two ways: the result is the same).
 *
 * A failure while the session is built (no WebGL, a damaged save, a bug)
 * rejects the promise and is left to src/main.ts, which shows the start-up
 * panel of src/boot.ts; showFatal (src/race/fatal.ts) covers a failure once
 * the race is running.
 */
export function startRace(params: URLSearchParams): Promise<void> {
  // a custom track that is no longer stored: say so, instead of starting on another circuit
  if (isMissingCustomTrack(params.get('pista'))) {
    // the start-up panel has a line of its own for this (src/boot.ts)
    const gone = new Error('pista personale non trovata: forse è stata eliminata');
    gone.name = MISSING_TRACK;
    throw gone;
  }

  // a driving lesson (?lezione=id) says where, in what and with which weather
  const lesson = lessonSession(params);

  // a round of the championship in progress (?campionato=N): the save says which car, driver, laps and
  // difficulty; a round that is not the next one to drive (a reload after its flag) goes back to the menu
  const championship = championshipRace(params);
  if (championship === 'gone') {
    location.replace(styled(`${location.pathname}?schermata=campionato`, params));
    return Promise.resolve();
  }

  // the race of the day (?giorno=YYYY-MM-DD): the date says everything but the driver and the difficulty
  const daily = championship ? null : dailyRace(params);
  if (daily === 'gone') {
    location.replace(styled(location.pathname, params));
    return Promise.resolve();
  }

  const course = openCourse(params);
  // the car and what it looks like, downloaded while the track is built (the opponents and the ghosts drive the same car);
  // without its data there is no race, and the start-up panel says so (src/boot.ts); without its drawing the race goes on
  // with a stand-in, and the drawing takes its place when it comes (src/race/lateDrawing.ts)
  const { id } = sessionCar(params.get('auto')).car;
  // (and the opponents' cars, where they are others)
  const grid = course.cfg.raceLaps > 0 && !params.has('demo')
    ? planGrid(id, course.rules, championship?.grid ?? (daily && { entrants: daily.daily.entrants, drivers: daily.drivers })) : null;
  const race: RaceKind = { championship, daily, grid, lesson, createLesson: null };
  const look = Promise.all([
    loadCar(id), lineModelWithin(id, DRAWING_PATIENCE), grid && loadGrid(grid, id, DRAWING_PATIENCE),
    // (what only a lesson needs comes with a lesson)
    lesson && import('./race/lessonFlow').then((m) => { race.createLesson = m.createLessonFlow; }),
  ]);
  look.catch(() => { /* reported where it is waited for */ });
  // in one go, as it was before the entrance: debug, and the views that have no use for it
  if (params.has('subito') || params.has('mappa')) {
    return look.then(() => runNow(sessionSteps(params, race, course, null))(false));
  }

  const entrance = createEntrance(course.track, course.trackEntry.name);
  // the window was left while the session was being built: it starts paused, as it would have been
  let away = false;
  const left = (): void => { away = true; };
  const back = (): void => { away = false; };
  addEventListener('blur', left);
  addEventListener('focus', back);
  const watched = (): void => { removeEventListener('blur', left); removeEventListener('focus', back); };
  return runPaced(sessionSteps(params, race, course, entrance), {
    budget: SLICE_MS,
    now: () => performance.now(),
    pause: browserPause(),
    onStep: (part, work) => {
      noteStep(part, work);
      entrance.step(part);
      // the last part before the cars: they are built with their look
      return part === BEFORE_CARS ? look.then(() => undefined) : undefined;
    },
  }).then(async (begin) => {
    await entrance.ready();
    watched();
    begin(away);
  }, (err: unknown) => {
    watched();
    entrance.abandon();
    throw err;
  });
}

/**
 * The build works this long (ms) before the browser gets its turn: well
 * inside a frame, so the outline keeps moving, and on a device four times
 * slower than the one it is tuned on a step that takes 10 ms here still
 * ends within the 50 ms after which a task counts as long.
 */
const SLICE_MS = 8;

/** the drawing of the car is waited for this long (ms), while the circuit is built and a little after: then the race begins without it */
const DRAWING_PATIENCE = 6000;

/** the part of the build after which the cars come (src/render/trackModel.ts, src/race/world.ts) */
const BEFORE_CARS = 'horizon';

/** the time each part of the build took, for the tools that measure the start of a race (performance.getEntriesByType('measure'), "build:<part>") */
function noteStep(part: string, work: number): void {
  try {
    const end = performance.now();
    performance.measure(`build:${part}`, { start: Math.max(0, end - work), end });
  } catch { /* no User Timing: nothing to note */ }
}

/** what kind of race a session is, known from its address */
interface RaceKind {
  championship: ChampionshipRace | null;
  daily: DailyRace | null;
  grid: GridPlan | null;
  lesson: Lesson | null;
  createLesson: typeof createLessonFlow | null;
}

/**
 * Every part of a session, in the order they are built. It ends with what
 * starts the session: the loop and, where there is an entrance, the camera
 * coming down to the car (`paused`: begin in the pause menu).
 */
function* sessionSteps(params: URLSearchParams, race: RaceKind, course: Course, entrance: Entrance | null): Steps<(paused: boolean) => void> {
  // ---------- three.js setup, world ----------
  const stage = createStage();
  // the keys are listened to from the start: a throttle held while the session is built is a throttle held on the grid
  const input = new Input();
  // graphics quality: the fixed step asked for, or the automatic choice starting from the full picture
  // (from where it stood at the end of the last race: a slow device does not stutter at every start).
  // Set before anything is drawn: the buffers are made once, at their size
  const autoQuality = course.cfg.quality === 'auto' ? new AutoQuality(QUALITY_LEVELS.length, parseAutoQuality(loadItem(KEYS.autoQuality))) : null;
  stage.setQuality(QUALITY_LEVELS[autoQuality ? autoQuality.level : FIXED_LEVEL[course.cfg.quality as Exclude<typeof course.cfg.quality, 'auto'>]]);
  entrance?.attach(stage, course.night ? () => dressForNight(stage.scene) : undefined);
  yield 'stage';
  const world = yield* buildWorldSteps(params, stage, course);
  const { track, cfg } = world;
  // the arcade style has quicker hands on the keys
  if (world.arcade) input.keySteer = ARCADE.keys;
  const state = newRaceState();
  state.championship = race.championship;
  state.daily = race.daily;

  const chase = new ChaseCamera(stage.camera);
  chase.preset = cfg.camera;
  chase.seat = world.carModel.bonnet;
  world.aboveView.picture = chase.overhead;
  const touch = new TouchControls((code) => input.press(code));
  touch.car = world.car;
  input.touch = touch.state;
  yield;
  const sound = createSound({ world, state, touch });
  const { audio } = sound;
  const autopilot = params.has('demo') ? new Autopilot(track) : null;
  /** a demo is a showcase: what the autopilot drives is never saved as the player's */
  const demo = autopilot !== null;
  const hud = new Hud(demo);
  // centre messages, one at a time (the HUD's single slot would overwrite them)
  const flashQ = new FlashQueue((text) => hud.flash(text));
  const say: Say = (text, tag) => flashQ.push(text, tag);

  const aids = createAids({ world, say });
  if (params.has('tele')) hud.toggleTelemetry();

  const placeOnTrack = createPlacer({ world, state, chase });
  const startS = cfg.startS ?? track.length - 40;
  placeOnTrack(startS);
  yield 'sound';

  // ---------- lap timing, records, ghosts ----------
  // (nor what is driven in a lesson: it has medals of its own)
  const laps = createLapSession({ world, state, demo: demo || race.lesson !== null, params, say, audio });
  yield;
  const ghosts = createGhostViews({ world, stage, state });
  yield;
  const gauges = new Gauges(track, laps.sectors.bounds);
  yield;

  // ---------- pause menu, replay, results (they open one another) ----------
  const overlay = createOverlay({ onAction: (kind) => audio.cue(kind) });
  const control = createSessionControl({ world, state, params, laps, overlay, input, audio, chase, flashQ, hud, say, placeOnTrack, startS });
  const startReplay = (what: 'lap' | 'recent') => replay.start(what);
  const analysis = createAnalysisScreen({ world, laps, overlay });
  const qualifying = createQualifying({ state, laps, start: control.raceFrom, say });
  const pause = createPauseMenu({ world, state, laps, overlay, control, sound, chase, touch, hud, screen: raceScreen(), startReplay, analysis, qualifying });
  const recap = createRecapScreen({ world, state, overlay });
  const results = createResultsScreen({ world, state, laps, overlay, control, audio, flashQ, screen: raceScreen(), startReplay, analysis, recap });
  const replay = createReplay({ world, stage, state, laps, ghosts, overlay, audio, input, hud, chase, say, pause, showResults: results.show });
  yield 'session';

  // ---------- race against the AI (?gara=laps) ----------
  yield* buildFieldSteps({ world, stage, state, autopilot, chase, grid: race.grid, lesson: race.lesson !== null });
  const lessonFrame = race.lesson && race.createLesson!({ world, stage, state, overlay, control, audio, flashQ, say }, race.lesson);
  sound.attachRivals();
  const waiting = state.qualifying;
  const idOf = new Map((waiting?.cars ?? state.rivalCars).map(({ r, m }) => [m, r.entry.id]));
  if (waiting) {
    // (their engines are known and their lights are on: only now are they put away)
    for (const { m } of waiting.cars) m.root.visible = false;
    state.rivalCars = [];
    control.toQualifying();
  }
  // the ghosts and the opponents were added after the world was built: at night they answer the headlights too
  world.atmosphere.adopt();
  const raceFlow = createRaceFlow({ world, state, laps, results, sound, flashQ, say, qualifying });
  const raceFrame: typeof raceFlow = lessonFrame ? (dt, driven) => ({ ctl: lessonFrame(dt, driven), launchCtl: null }) : raceFlow;
  // the race starts from high above: the scene is dressed for it now, and its shaders are compiled with the others, not on the grid
  if (chase.above) world.aboveView.frame(true, world.car.x, world.car.bodyY, world.car.z, Math.max(0, state.trackHint));
  yield 'rivals';

  // ---------- loop ----------
  // the quality step again, now that everything it sheds is in the scene (the trackside detail)
  stage.setQuality(stage.quality);
  const perf = installPerfMeter(stage.renderer);
  const hotkeys = createHotkeys({ world, stage, state, aids, control, sound, input, hud, chase, say, pause });
  const draw = createView({ world, stage, state, params, laps, ghosts, aids, audio, chase, hud, gauges });
  const tick = createFrameLoop({ world, stage, state, laps, aids, sound, overlay, replay, input, flashQ, autopilot, perf, autoQuality, hotkeys, pause, raceFrame, draw });

  return function begin(paused: boolean): void {
    installAutoPause({ state, audio, canvas: stage.renderer.domElement, demo, replayActive: () => replay.active, replayPlaying: () => replay.playing, pause });
    keepAwake(() => !state.stopped && (replay.active ? replay.playing : !state.paused));
    setTimeout(() => { if (!audio.started) say('audio: premi un tasto, clicca o tocca lo schermo'); }, 600);
    // the camera comes down from above the circuit while the countdown runs
    state.intro = entrance?.open(state.field ? DESCENT_RACE : DESCENT_FREE) ?? null;
    if (params.has('pausa') || (paused && !demo)) pause(); // (?pausa: debug, open the pause menu at start)
    awaitDrawing({ world, chase, idOf: (m) => idOf.get(m) ?? world.carEntry.id });
    if (state.qualifying) say('qualifica: un giro lanciato per la griglia');
    // debug hook for browser tests: there from the moment the session runs
    installDebugHook({ world, stage, state, input, timer: laps.timer, audio });
    requestAnimationFrame(tick);
  };
}
