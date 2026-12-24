import { isMissingCustomTrack } from './customTracks';
import { MISSING_TRACK } from './boot';
import { ChaseCamera } from './render/chaseCamera';
import { AutoQuality, FIXED_LEVEL, parseAutoQuality, QUALITY_LEVELS } from './render/quality';
import { KEYS } from './storage/keys';
import { loadItem } from './storage/store';
import { Input } from './input';
import { Hud } from './hud';
import { Gauges } from './gauges';
import { Autopilot } from './ai/autopilot';
import { TouchControls } from './touch';
import { FlashQueue } from './race/flashQueue';
import { createAids } from './race/aids';
import { championshipRace } from './race/championship';
import { installAutoPause } from './race/autoPause';
import { installDebugHook, installPerfMeter } from './race/debugHooks';
import { createFrameLoop } from './race/frameLoop';
import { createGhostViews } from './race/ghostViews';
import { createHotkeys } from './race/hotkeys';
import { createLapSession } from './race/lapSession';
import { createOverlay } from './race/overlay';
import { createPauseMenu } from './race/pauseMenu';
import { createPlacer } from './race/placement';
import { buildField, createRaceFlow } from './race/raceFlow';
import { createReplay } from './race/replayController';
import { createResultsScreen } from './race/resultsScreen';
import { createSessionControl } from './race/sessionControl';
import { createSound } from './race/sound';
import { createStage } from './race/stage';
import { newRaceState, type Say } from './race/state';
import { createView } from './race/view';
import { buildWorld } from './race/world';

/**
 * A race session on one track with one car. URL parameters:
 *   pista, auto, pilota — chosen in the menu
 *   gara=laps — a race against the AI; campionato=N — it is round N of the championship in progress
 *   demo, tele, cam=N, s=metres, mappa, ghostprova, qualita — debug
 *
 * This is the composition root: it builds the parts of a session (src/race/)
 * in order, hands each the parts it needs, and starts the loop. What the parts
 * share and change is the RaceState (src/race/state.ts).
 *
 * A failure while the session is built (no WebGL, a damaged save, a bug) is
 * left to src/main.ts, which shows the start-up panel of src/boot.ts;
 * showFatal (src/race/fatal.ts) covers a failure once the race is running.
 */
export function startRace(params: URLSearchParams): void {
  // a custom track that is no longer stored: say so, instead of starting on another circuit
  if (isMissingCustomTrack(params.get('pista'))) {
    // the start-up panel has a line of its own for this (src/boot.ts)
    const gone = new Error('pista personale non trovata: forse è stata eliminata');
    gone.name = MISSING_TRACK;
    throw gone;
  }

  // a round of the championship in progress (?campionato=N): the save says which car, driver, laps and
  // difficulty; a round that is not the next one to drive (a reload after its flag) goes back to the menu
  const championship = championshipRace(params);
  if (championship === 'gone') {
    location.replace(`${location.pathname}?schermata=campionato`);
    return;
  }

  // ---------- three.js setup, world ----------
  const stage = createStage();
  const world = buildWorld(params, stage);
  const { track, cfg } = world;
  const state = newRaceState();
  state.championship = championship;

  const chase = new ChaseCamera(stage.camera);
  chase.preset = cfg.camera;
  const input = new Input();
  const touch = new TouchControls((code) => input.press(code));
  input.touch = touch.state;
  const sound = createSound({ world, state, touch });
  const { audio } = sound;
  const autopilot = params.has('demo') ? new Autopilot(track) : null;
  /** a demo is a showcase: what the autopilot drives is never saved as the player's */
  const demo = autopilot !== null;
  const hud = new Hud(demo);
  // centre messages, one at a time (the HUD's single slot would overwrite them)
  const flashQ = new FlashQueue((text) => hud.flash(text));
  const say: Say = (text, tag) => flashQ.push(text, tag);
  setTimeout(() => { if (!audio.started) say('audio: premi un tasto, clicca o tocca lo schermo'); }, 600);

  const aids = createAids({ world, say });
  if (params.has('tele')) hud.toggleTelemetry();

  const placeOnTrack = createPlacer({ world, state, chase });
  const startS = cfg.startS ?? track.length - 40;
  placeOnTrack(startS);

  // ---------- lap timing, records, ghosts ----------
  const laps = createLapSession({ world, state, demo, params, say, audio });
  const ghosts = createGhostViews({ world, stage, state });
  const gauges = new Gauges(track, laps.sectors.bounds);

  // ---------- pause menu, replay, results (they open one another) ----------
  const overlay = createOverlay({ onAction: (kind) => audio.cue(kind) });
  const control = createSessionControl({ world, state, params, laps, overlay, input, audio, chase, flashQ, hud, say, placeOnTrack, startS });
  const startReplay = (what: 'lap' | 'recent') => replay.start(what);
  const pause = createPauseMenu({ world, state, laps, overlay, control, sound, chase, touch, hud, startReplay });
  const results = createResultsScreen({ world, state, laps, overlay, control, audio, flashQ, startReplay });
  const replay = createReplay({ world, stage, state, laps, ghosts, overlay, audio, input, hud, chase, say, pause, showResults: results.show });

  // ---------- race against the AI (?gara=laps) ----------
  buildField({ world, stage, state, autopilot, chase });
  sound.attachRivals();
  // the ghosts and the opponents were added after the world was built: at night they answer the headlights too
  world.atmosphere.adopt();
  const raceFrame = createRaceFlow({ world, state, laps, results, sound, flashQ, say });

  installAutoPause({ state, audio, canvas: stage.renderer.domElement, demo, replayActive: () => replay.active, replayPlaying: () => replay.playing, pause });

  if (params.has('pausa')) pause(); // debug: open the pause menu at start

  // ---------- loop ----------
  // graphics quality: the fixed step asked for, or the automatic choice starting from the full picture
  // (from where it stood at the end of the last race: a slow device does not stutter at every start)
  const autoQuality = cfg.quality === 'auto' ? new AutoQuality(QUALITY_LEVELS.length, parseAutoQuality(loadItem(KEYS.autoQuality))) : null;
  stage.setQuality(QUALITY_LEVELS[autoQuality ? autoQuality.level : FIXED_LEVEL[cfg.quality as Exclude<typeof cfg.quality, 'auto'>]]);
  const perf = installPerfMeter(stage.renderer);
  const hotkeys = createHotkeys({ world, stage, state, aids, control, sound, input, hud, chase, say, pause });
  const draw = createView({ world, stage, state, params, laps, ghosts, aids, audio, chase, hud, gauges });
  const tick = createFrameLoop({ world, stage, state, laps, aids, sound, overlay, replay, input, flashQ, autopilot, perf, autoQuality, hotkeys, pause, raceFrame, draw });
  // debug hook for browser tests
  installDebugHook({ world, stage, state, input, timer: laps.timer, audio });
  requestAnimationFrame(tick);
}
