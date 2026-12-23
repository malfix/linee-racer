import * as THREE from 'three';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Car, DIFFS, TYRES, type CarInput } from './physics/car';
import { Track } from './track/track';
import { allTracks, trackByKey } from './tracks';
import { carById } from './cars';
import { isMissingCustomTrack } from './customTracks';
import { MISSING_TRACK } from './boot';
import { applyDriver, driverById, reapplyDriverTyres } from './drivers';
import { Sim } from './sim';
import { Ghost, GhostRecorder, loadGhost, saveGhost, type GhostFrame, type Pose } from './ghost';
import { loadStats, recordRace, saveStats } from './stats';
import { loadRival } from './ghostFile';
import { aidOn, applySetup, loadSetup } from './setup';
import { buildTrackModel, CoverProbe, SkidMarks } from './render/trackModel';
import { antialiasedComposer, renderPixelRatio } from './render/postfx';
import { parseLook } from './render/elevation';
import { trackEvent, trackLabel, trackPage } from './analytics';
import { awardPoints, markCompleted, lapPoints, nextCarLine, raceBonusPoints, raceMultiplier } from './garage';
import { CAR_COLORS } from './realCars/colors';
import { Particles } from './render/particles';
import { ReplayBuffer, pickTvCamera, tvCameras, tvFov } from './replay';
import { ChaseCamera, CAMERA_PRESETS, fovForAspect } from './render/chaseCamera';
import { Input, STICK_EXPONENT, setStickExponent } from './input';
import { Hud } from './hud';
import { Gauges } from './gauges';
import { CarAudio } from './audio';
import type { RivalSource } from './rivalAudio';
import type { Listener } from './rivalSound';
import { engineDspConfig } from './engineDsp';
import { Music, seedOf } from './music';
import { engineSound } from './engineSound';
import { Rumble } from './rumble';
import { SectorTimer, type SectorEvent } from './sectors';
import { Autopilot } from './ai/autopilot';
import { RaceField, RIVAL_COLORS, rivalPace, SKILL_MAX } from './opponents';
import { carRecord } from './carData';
import { Nav, NavInput } from './menu/nav';
import { oldSessionRecordKey, sessionRecordKey } from './menu/sessionKey';
import { sanitizeSetup } from './menu/safe';
import { TouchControls } from './touch';
import { applyNight, buildSky, headlights, Rain } from './render/weather';
import { LoftCarModel } from './render/carLoft';
import { CarSprite } from './render/carSprite';
import { t as tr } from './i18n';
import { LapTimer, MAX_STEP, type CompletedLap } from './race/lapTimer';
import { TimingLine } from './track/timing';
import { bestLapOf, formatLap, isNewBest } from './race/records';
import { parseRaceConfig } from './race/config';
import { classify, placeSettled } from './race/results';
import { CutWatch, Held, OFF_TRACK_HOLD, againstTrack, cutPenalty, ghostOpacity, wheelsOff } from './race/trackLimits';
import { FlashQueue } from './race/flashQueue';
import { freshField } from './race/fieldReset';

const PHYSICS_DT = 1 / 1000;
/** waiting for the start: handbrake (holding the brake at a standstill would engage reverse) */
const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
/** seconds the race runs on after the player's flag before the results open */
const RUN_OUT = 3;
/** with a time penalty the place is known when the rivals within it are in: waited for this long at most (s) */
const SETTLE_WAIT = 30;
/** the cars still racing are given this long after the player's flag (s) */
const FINISH_WINDOW = 60;

/**
 * A race session on one track with one car. URL parameters:
 *   pista, auto, pilota — chosen in the menu
 *   demo, tele, cam=N, s=metres, mappa, ghostprova — debug
 */
export function startRace(params: URLSearchParams): void {
  // a failure while the session is built (no WebGL, a damaged save, a bug) is
  // left to src/main.ts, which shows the start-up panel of src/boot.ts;
  // showFatal below covers a failure once the race is running
  runRace(params);
}

function el(tag: string, cls = '', text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** the session cannot go on: explain and offer the ways out */
function showFatal(err: unknown): void {
  console.error(err);
  const box = document.getElementById('pause');
  if (!box) return;
  const msg = err instanceof Error ? err.message : String(err);
  const toMenu = () => { location.href = location.pathname; };
  const menu = el('div', 'item focus', 'MENU PRINCIPALE');
  const reload = el('div', 'item', 'RICARICA');
  menu.addEventListener('click', toMenu);
  reload.addEventListener('click', () => location.reload());
  const list = el('div', 'list');
  list.append(menu, reload);
  box.replaceChildren(
    el('div', 'heading', 'ERRORE'),
    el('div', 'desc', /webgl/i.test(msg)
      ? 'WebGL non disponibile: il browser non riesce a disegnare la pista. Prova ad aggiornarlo o ad attivare l’accelerazione grafica.'
      : 'Qualcosa è andato storto e la sessione si è fermata.'),
    el('div', 'note', msg.slice(0, 200)),
    list,
    el('div', 'hint', 'INVIO: MENU PRINCIPALE'),
  );
  box.style.display = 'flex';
  addEventListener('keydown', (e) => { if (e.code === 'Enter') toMenu(); });
}

function runRace(params: URLSearchParams): void {
  // ---------- three.js setup ----------
  // a custom track that is no longer stored: say so, instead of starting on another circuit
  if (isMissingCustomTrack(params.get('pista'))) {
    // the start-up panel has a line of its own for this (src/boot.ts)
    const gone = new Error('pista personale non trovata: forse è stata eliminata');
    gone.name = MISSING_TRACK;
    throw gone;
  }

  // the scene is always drawn through the composer, whose target is multisampled
  // (src/render/postfx.ts): the canvas itself only receives a full-screen quad
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(renderPixelRatio(devicePixelRatio, matchMedia('(pointer: coarse)').matches));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000);
  document.getElementById('app')!.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 8000);

  const composer = antialiasedComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.2, 0.1);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  let bloomOn = true;

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
  });

  // ---------- world ----------
  const trackEntry = trackByKey(params.get('pista'));
  const trackKey = trackEntry.key;
  const statsTrack = trackLabel(trackEntry);
  let lapCounted = false; // the first valid lap is counted once per session
  const track = new Track(trackEntry.data);
  // a damaged or hand-edited save must not reach the car's parameters
  const setup = sanitizeSetup(loadSetup());
  // the URL parameters as checked values (a link can carry anything)
  const cfg = parseRaceConfig(params, setup, { trackLength: track.length, cameras: CAMERA_PRESETS.length });
  // ?quota=<style or pieces, e.g. sagoma,griglia,xray> overrides the setup (for comparisons)
  scene.add(buildTrackModel(track, parseLook(params.get('quota')) ?? setup.elevation));
  const skids = new SkidMarks();
  const particles = new Particles();
  scene.add(particles.object);
  scene.add(skids.object);

  const carEntry = carById(params.get('auto'));
  /** records (ghost, sectors, stats) are per track and per car */
  const car = new Car(carEntry.params);
  // the aids start as for a keyboard; a demo is the real car (the autopilot has a foot)
  applySetup(car, setup, carEntry.aids, !params.has('demo'));
  car.manual = setup.gearbox === 'manuale' && !params.has('demo');
  car.startTemp = setup.warmers ? null : car.p.ambientTemp; // no tyre warmers: start cold
  // the driver's bonus goes on top of the setup (tyres included)
  const driver = driverById(params.get('pilota'));
  applyDriver(car, driver);
  // weather and time of day: from the setup, ?meteo=pioggia / ?ora=notte override
  const rain = (params.get('meteo') ?? setup.weather) === 'pioggia';
  const night = (params.get('ora') ?? setup.time) === 'notte';
  car.rain = rain;
  if (night) applyNight(scene);
  // daytime sky (ASSETTO → CIELO); at night the sky stays black
  const sky = !night && (params.get('cielo') ?? setup.sky) === 'azzurro' ? buildSky(rain) : null;
  if (sky) {
    scene.add(sky);
    // only the brightest (white) lines glow: a low threshold would light up the whole sky
    bloomPass.threshold = 0.7;
    document.body.classList.add('sky-day');
  }
  const rainFx = rain ? new Rain() : null;
  if (rainFx) scene.add(rainFx.object);
  /** is the camera under a tunnel roof: no rain falls there */
  const cover = new CoverProbe(track);
  // records (ghost, sectors, stats, rival) are per track, car AND driver; wet laps apart
  const recKey = sessionRecordKey(trackKey, carEntry.id, driver.id, rain);
  const sim = new Sim(car, track);
  // line colour of a car: its own paint, or white (ASSETTO → COLORE AUTO)
  const colorOf = (id: string) => (setup.carColor === 'bianco' ? undefined : CAR_COLORS[id]);
  const carModel = new LoftCarModel(car, carEntry.shape, { color: colorOf(carEntry.id) });
  scene.add(carModel.root);
  /** every car model drawn this frame: their silhouettes follow the camera */
  const models: LoftCarModel[] = [carModel];
  const refreshModels = () => {
    for (const m of models) if (m.root.visible) m.refresh(camera.position);
    sky?.position.copy(camera.position);
  };
  const beams = (c: Car) => headlights(c.p.a + 0.9, c.p.trackWidth / 2 + 0.15, 0.65);
  if (night) carModel.attach(beams(car));

  // the car as a 2D sprite (prototype, ?modello=sprite): V switches 3D / sprite
  const looks = params.has('modello')
    ? (() => {
        const sprite = new CarSprite(renderer, carEntry.params, carEntry.shape, Number(params.get('cella') ?? 256), params.has('pixel'), colorOf(carEntry.id));
        scene.add(sprite.object);
        let useSprite = params.get('modello') === 'sprite';
        const apply = () => {
          carModel.root.visible = !useSprite;
          sprite.object.visible = useSprite;
        };
        apply();
        return {
          next: () => { useSprite = !useSprite; apply(); return useSprite ? 'sprite 2D' : '3D'; },
          frame: () => { if (useSprite) sprite.update(car, camera); },
        };
      })()
    : null;

  const chase = new ChaseCamera(camera);
  chase.preset = cfg.camera;
  const input = new Input();
  const touch = new TouchControls((code) => input.press(code));
  input.touch = touch.state;
  const audio = new CarAudio(setup.volume, engineSound(carEntry.engine, carEntry.params),
    engineDspConfig(carEntry.engine, carEntry.params.idleRpm, carEntry.params.redlineRpm));
  // music: a song of its own for each track, a little under the engine
  const music = audio.context ? new Music(audio.context, audio.musicInput ?? audio.context.destination, 0.7) : null;
  if (music) {
    music.setVolume(setup.music);
    music.play(seedOf(trackEntry.key), 'gara');
    audio.cueKey = () => music.key; // the event cues are in the key of the song
  }
  let soundHits = 0;
  /** times the physics had to put the car back after a broken state (src/sim.ts) */
  let recoveries = 0;
  const rumble = new Rumble(setup.rumble);
  const prevFz = car.wheels.map((w) => w.Fz);
  let lastGear = car.gear;
  const hud = new Hud();
  // centre messages, one at a time (the HUD's single slot would overwrite them)
  const flashQ = new FlashQueue((text) => hud.flash(text));
  const say = (text: string, tag?: string) => flashQ.push(text, tag);
  setTimeout(() => { if (!audio.started) say('audio: premi un tasto, clicca o tocca lo schermo'); }, 600);

  let steerAssist = setup.steerAssist;
  /**
   * Aids left on 'auto' follow the pedals in use: on with keys and on-screen
   * pedals, as the real car with the triggers of a gamepad. Keys 1 and 2 take
   * an aid over for the rest of the session.
   */
  const aidAuto = { tc: setup.tcMode === 'auto', abs: setup.absMode === 'auto' };
  let pedals: 'digital' | 'analog' | null = null;
  function pedalsInUse(kind: 'digital' | 'analog'): void {
    pedals = kind;
    if (aidAuto.tc) car.assists.tc = aidOn('auto', carEntry.aids.tc, kind === 'digital');
    if (aidAuto.abs) car.assists.abs = aidOn('auto', carEntry.aids.abs, kind === 'digital');
    // say what is on that the real car does not have (first pedal, and when the pedals change)
    const added = [aidAuto.tc && !carEntry.aids.tc ? 'TC' : '', aidAuto.abs && !carEntry.aids.abs ? 'ABS' : ''].filter(Boolean).join(' + ');
    if (added) say(kind === 'digital' ? `${added} on · tasti 1 / 2` : `joypad: ${added} di serie (off)`, 'aids');
  }
  let tyreIndex = setup.tyreChoice;
  /** the car's own tyres, to go back to "di serie" */
  const ownTyres = { name: 'di serie', mu: carEntry.params.mu, B: carEntry.params.tyreB, C: carEntry.params.tyreC, kappaPeak: carEntry.params.kappaPeak, tempLo: carEntry.params.tyreTempLo, tempHi: carEntry.params.tyreTempHi };
  const tyreAt = (i: number) => (i < 0 ? ownTyres : TYRES[i]);
  let trackHint = -1;
  /** debug: a fixed camera set from the browser tests (window.__lineeDebug.view) */
  let debugView: number[] | null = null;
  const autopilot = params.has('demo') ? new Autopilot(track) : null;
  /** a demo is a showcase: what the autopilot drives is never saved as the player's */
  const demo = autopilot !== null;
  if (params.has('tele')) hud.toggleTelemetry();

  /** timing lines forget where the car was (after any teleport) */
  let resetLines = (): void => {};
  function placeOnTrack(s: number): void {
    const i = track.indexAtS(s);
    const smp = track.samples[i];
    // the car stands on this part of the lap (where the lap passes over itself, the nearest one is a guess)
    sim.seedGround(i);
    car.reset(smp.x, smp.z, track.headingAt(i));
    trackHint = i;
    chase.snap(car);
    resetLines();
  }
  const aerial = params.has('mappa')
    ? (() => {
        const xs = track.samples.map((s) => s.x), zs = track.samples.map((s) => s.z);
        return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
      })()
    : null;
  const startS = cfg.startS ?? track.length - 40;
  placeOnTrack(startS);

  // ---------- lap timing ----------
  let simTime = 0;
  /** when a lap starts, ends and counts (src/race/lapTimer.ts) */
  const timer = new LapTimer(track.length);
  /** the start line, watched at every physics step: the exact instant it is crossed */
  const startLine = new TimingLine(track, 0);
  /** a crossing seen by a timing line belongs to this frame's (or the last frame's) event */
  const exact = (line: TimingLine | undefined) =>
    line && line.crossedAt !== null && simTime - line.crossedAt < 0.25 ? line.crossedAt : undefined;
  let lastLap: number | null = null;
  /** all four wheels beyond the white line (open circuits): the lap is void */
  const offTrack = new Held(OFF_TRACK_HOLD, 0);
  /** in a race: off the track on the inside is a shortcut, paid with a time penalty */
  const cuts = new CutWatch();
  /** where the car was at the last frame (for the cut watch); null after a teleport */
  let cutFrom: { s: number; x: number; z: number } | null = null;
  /** driving against the track's direction for a second */
  const wrongWay = new Held(1, 0.5);
  /** what the results screen reports about this session */
  let session = { record: null as number | null, unlocked: [] as string[], points: 0, multiplier: 1 };
  /** garage points earned by driving: saved at once, and any car they open is announced */
  const earn = (points: number): void => {
    const opened = demo ? null : awardPoints(points);
    if (!opened) return; // a demo, or the storage refused: nothing is promised
    session.points += points;
    for (const c of opened) {
      session.unlocked.push(c.name);
      say(`nuova auto sbloccata su tutte le piste: ${c.name}`);
    }
    if (opened.length) audio.cue('unlock');
  };
  /** what the session earned and how far the next car is, for the pause and results screens */
  const progressNotes = (): HTMLElement[] => {
    if (demo) return [];
    const notes: HTMLElement[] = [];
    if (session.unlocked.length) notes.push(el('div', 'note news', `NUOVA AUTO SBLOCCATA: ${session.unlocked.join(', ').toUpperCase()}`));
    const gained = session.points > 0
      ? `+${Math.round(session.points)} PUNTI${session.multiplier > 1 ? ` · KM DI GARA ×${session.multiplier}` : ''} · `
      : '';
    notes.push(el('div', 'note', gained + nextCarLine()));
    return notes;
  };

  // ---------- ghost + driving stats (saved per track in the browser) ----------
  let ghost: Ghost | null = loadGhost(recKey);
  const stats = loadStats(recKey);
  // the record is the faster of the ghost's lap and the statistics': the ghost alone can be missing
  let bestLap: number | null = bestLapOf(ghost?.lapTime, stats.bestLap);
  // a record made with the driver's previous bonus is no longer the target: said until there is a new one
  {
    const oldKey = oldSessionRecordKey(trackKey, carEntry.id, driver.id, rain);
    const oldBest = oldKey === null ? null : bestLapOf(loadGhost(oldKey)?.lapTime, loadStats(oldKey).bestLap);
    if (bestLap === null && oldBest !== null && !demo) say(`record azzerato: il bonus del pilota è cambiato (prima ${formatLap(oldBest)})`);
  }
  let ghostVisible = true;
  const recorder = new GhostRecorder();
  /** a ghost model and its line materials (to fade it near the car and the camera) */
  const ghostCar = (dash?: number, gap?: number) => {
    const model = new LoftCarModel(car, carEntry.shape).makeGhost(dash, gap);
    const mats = new Set<THREE.Material>();
    model.root.traverse((o) => { if (o instanceof THREE.LineSegments) mats.add(o.material as THREE.Material); });
    for (const m of mats) m.transparent = true;
    model.root.visible = false;
    scene.add(model.root);
    models.push(model);
    return { model, mats: [...mats] };
  };
  const ghostView = ghostCar();
  // rival ghost imported from a file: dotted instead of dashed
  const rival = loadRival(recKey);
  const rivalView = ghostCar(0.05, 0.12);
  /** draw a ghost at a pose, faded where it would cover the car or the screen; hidden without a pose */
  const showGhost = (g: { model: LoftCarModel; mats: THREE.Material[] }, pose: Pose | null) => {
    if (!pose || !ghostVisible) { g.model.root.visible = false; return; }
    const dx = pose.x - car.x, dz = pose.z - car.z;
    const ahead = dx * Math.sin(car.heading) + dz * Math.cos(car.heading);
    const toCamera = Math.hypot(pose.x - camera.position.x, pose.y - camera.position.y, pose.z - camera.position.z);
    const o = ghostOpacity(toCamera, Math.hypot(dx, dz), ahead);
    g.model.root.visible = o > 0.02;
    for (const m of g.mats) m.opacity = o;
    if (g.model.root.visible) g.model.updatePose(pose, car.p.wheelRadius);
  };

  let statsSavedAt = 0;
  let hitsCounted = 0;
  const persistStats = () => {
    if (demo) return;
    stats.wallHits += sim.hits - hitsCounted;
    hitsCounted = sim.hits;
    if (bestLap !== null && (stats.bestLap === null || bestLap < stats.bestLap)) stats.bestLap = bestLap;
    saveStats(recKey, stats);
  };
  addEventListener('pagehide', persistStats);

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
    timer.begin(0);
  }

  // ---------- sectors ----------
  const sectors = new SectorTimer(track.length, recKey, 3, !demo);
  const gauges = new Gauges(track, sectors.bounds);
  const sectorLines = sectors.bounds.map((b) => new TimingLine(track, b));
  resetLines = () => { startLine.reset(); for (const l of sectorLines) l.reset(); cuts.reset(); cutFrom = null; };
  const fmtDelta = (d: number) => `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`;
  function showSplit(ev: SectorEvent): void {
    const vs = ev.vsBestLap === null ? '' : `   ${fmtDelta(ev.vsBestLap)}`;
    say(`S${ev.sector + 1}  ${ev.time.toFixed(2)}${vs}${ev.personalBest ? '  ★' : ''}`);
  }

  // ---------- replay buffers (the lap clip is cut from the rolling one) ----------
  const replayBuf = new ReplayBuffer(120);
  /** the last valid lap, whole, however long ago it was driven */
  let lastLapClip: ReplayBuffer | null = null;

  /** a valid lap just ended: records, ghost, unlock, messages */
  function completeLap(lap: CompletedLap): void {
    lastLap = lap.time;
    lastLapClip = replayBuf.slice(lap.t0, lap.t1) ?? lastLapClip;
    stats.laps++;
    if (!lapCounted && !demo) {
      lapCounted = true;
      trackEvent(`giro-${statsTrack}`, 'Primo giro valido');
      markCompleted(trackEntry.key, carEntry.id);
    }
    const isBest = isNewBest(lap.time, bestLap);
    const ev = sectors.finishLap(lap.time, isBest);
    if (isBest) {
      bestLap = lap.time;
      session.record = lap.time;
      say(`giro migliore ${formatLap(lap.time)}`);
      audio.cue('best');
      // the ghost is replaced only by a faster lap, recorded whole
      if (!recorder.truncated && recorder.frames.length >= 2) {
        ghost = new Ghost(recorder.frames, lap.time);
        if (!demo && !saveGhost(recKey, ghost)) say('memoria piena: ghost non salvato');
      }
    } else if (ev) {
      showSplit(ev);
    }
    // garage: every valid lap is worth its kilometres, on any track
    earn(lapPoints(track.length));
    persistStats();
  }

  function updateLap(s: number): void {
    const ev = timer.update(s, simTime, exact(startLine));
    if (ev?.kind === 'jump') {
      // progress jumped: the car cut across to another part of the lap
      sectors.invalidate();
      say('giro annullato: fuori pista', 'void');
      audio.cue('void');
    } else if (ev?.kind === 'line') {
      if (ev.lap) completeLap(ev.lap);
      else sectors.invalidate();
      recorder.reset();
      sectors.startLap();
      replayBuf.keepFrom = timer.lapStart; // the lap in progress stays replayable whole
    }
    const lapT = timer.lapTime(simTime);
    if (lapT === null) return;
    // a sector closes at the instant its line was crossed, not at the end of the frame
    const cross = exact(sectorLines[sectors.current.length]);
    const split = sectors.update(s, cross !== undefined && cross > timer.lapStart! ? cross - timer.lapStart! : lapT);
    if (split) showSplit(split);
    // a void lap can never become the ghost: no point recording it
    if (timer.clean) recorder.record(lapT, s, { x: car.x, y: car.bodyY, z: car.z, h: car.heading, p: car.pitch, r: car.roll });
  }

  /** the session from the start: in a race the whole field goes back to the grid */
  function restart(): void {
    replayBuf.clear();
    lastLapClip = null;
    skids.clear();
    timer.reset();
    recorder.reset();
    sectors.invalidate();
    offTrack.reset();
    wrongWay.reset();
    flashQ.clear();
    session = { record: null, unlocked: [], points: 0, multiplier: 1 };
    audio.silenceRivals();
    if (field) {
      const fresh = freshField(field, { car, sim });
      field = fresh;
      rivalCars.forEach((rc, k) => { rc.r = fresh.racers[k + 1]; rc.m.update(rc.r.car); });
      lastCount = 99;
      trackHint = fresh.player.hint;
      resetLines();
      finish = null;
      coolPilot = null;
      document.body.classList.remove('results-mode');
      chase.snap(car);
    } else {
      placeOnTrack(startS);
    }
  }

  // ---------- pause menu ----------
  const pauseEl = document.getElementById('pause')!;
  const pauseNav = new Nav();
  new NavInput(pauseNav);
  pauseNav.active = false;
  pauseNav.onAction = (kind) => audio.cue(kind);
  let paused = false;
  /** the loop stopped on an error */
  let stopped = false;

  // A menu that opens while keys are held (the throttle at the flag, the Space
  // of the handbrake, a key repeating) must not read them as choices: it
  // listens only once every key that was down when it opened has been released.
  const heldKeys = new Set<string>();
  const staleKeys = new Set<string>();
  let menuOpen = false;
  const menuReady = () => { if (menuOpen && staleKeys.size === 0) pauseNav.active = true; };
  addEventListener('keydown', (e) => {
    if (!e.repeat) { staleKeys.delete(e.code); menuReady(); } // a fresh press: it was released in between
    heldKeys.add(e.code);
  });
  addEventListener('keyup', (e) => { heldKeys.delete(e.code); staleKeys.delete(e.code); menuReady(); });
  addEventListener('blur', () => { heldKeys.clear(); staleKeys.clear(); menuReady(); });
  const openMenu = () => {
    staleKeys.clear();
    for (const k of heldKeys) staleKeys.add(k);
    menuOpen = true;
    pauseNav.active = staleKeys.size === 0;
  };
  const closeMenu = () => {
    menuOpen = false;
    pauseNav.active = false;
    pauseEl.style.display = 'none';
  };
  /** the handbrake is ignored after a resume until it is released: the A or Space that confirmed must not pull it */
  let handbrakeMuted = false;
  /** back to driving: the presses that drove the menu are not driving inputs */
  const backToDriving = () => {
    input.read(0); // re-sync the pad's button edges (a held Start is not a new press)
    input.drain();
    handbrakeMuted = true;
  };
  const resume = () => {
    paused = false;
    audio.suspend(false);
    closeMenu();
    backToDriving();
  };
  const toMenu = () => {
    persistStats();
    location.href = location.pathname;
  };
  /** back on the track where the car left it (R / Back / pause menu); the lap is void */
  function resetToTrack(): void {
    if (field && !field.started) return; // on the grid there is nowhere to go back to
    // a recovery, not a pit stop: the tyres keep their temperatures
    const temps = car.wheels.map((w) => w.temp);
    placeOnTrack(track.closest(car.x, car.z, trackHint).s);
    car.wheels.forEach((w, i) => { w.temp = temps[i]; });
    if (timer.lapStart !== null && timer.clean) say('giro non valido', 'void');
    timer.teleported();
    sectors.invalidate();
  }
  /** a menu in the overlay: heading, optional extra nodes, entries */
  function showMenu(
    heading: string, sub: string, extra: HTMLElement[],
    entries: { label: () => string; select: () => void; stay?: boolean }[],
    hint: string, back?: () => void,
  ): void {
    // every text goes in as text: track and driver names never become markup
    const head = el('div', 'heading');
    head.append(`${heading} `, el('span', 'count', sub));
    const list = el('div', 'list');
    const els = entries.map((e) => {
      const item = el('div', 'item', e.label());
      item.dataset.item = '';
      list.append(item);
      return item;
    });
    pauseEl.replaceChildren(head, ...extra, list, el('div', 'hint', hint));
    pauseEl.style.display = 'flex';
    pauseNav.set(
      entries.map((e, i) => ({
        el: els[i],
        // toggles stay in the menu and show their new value
        select: () => { e.select(); if (e.stay) setTimeout(() => (els[i].textContent = e.label()), 50); },
      })),
      { back },
    );
    openMenu();
  }
  const pause = () => {
    if (paused || finish || stopped) return;
    paused = true;
    audio.suspend(true);
    rumble.stop();
    // the race's quick actions live here too: on a phone they have no key
    showMenu('PAUSA', trackEntry.name.toUpperCase(), progressNotes(), [
      { label: () => 'RIPRENDI', select: resume },
      { label: () => 'RIMETTI IN PISTA', select: () => { resetToTrack(); resume(); } },
      { label: () => `CAMERA: ${CAMERA_PRESETS[chase.preset].name.toUpperCase()}`, select: () => { chase.cycle(); }, stay: true },
      ...(touch.visible ? [{ label: () => `STERZO: ${touch.tiltOn ? 'INCLINA' : 'TRASCINA'}`, select: () => { void touch.toggleTilt(); }, stay: true }] : []),
      ...(touch.visible ? [{ label: () => `PEDALI: ${touch.pedals === 'sinistra' ? 'A SINISTRA' : 'A DESTRA'}`, select: () => { touch.togglePedals(); }, stay: true }] : []),
      // each replay is offered only when there is something to show
      ...(lastLapClip ? [{ label: () => 'REPLAY ULTIMO GIRO', select: () => startReplay('lap') }] : []),
      ...(replayBuf.length >= 30 ? [{ label: () => 'REPLAY ULTIMI 60 S', select: () => startReplay('recent') }] : []),
      ...(music ? [{ label: () => `MUSICA: ${music.current} ▶`, select: () => { music.next(); }, stay: true }] : []),
      { label: () => 'COMANDI', select: () => { resume(); hud.showControls(); } },
      { label: () => 'RICOMINCIA', select: () => { restart(); resume(); } },
      {
        label: () => 'CAMBIA PISTA',
        select: () => {
          persistStats();
          const keys = allTracks().map((t) => t.key);
          params.set('pista', keys[(keys.indexOf(trackKey) + 1) % keys.length]);
          location.search = params.toString();
        },
      },
      { label: () => 'MENU PRINCIPALE', select: toMenu },
    ], '↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B RIPRENDI', resume);
  };

  // ---------- replay ----------
  const tvCams = tvCameras(track);
  let replay: { src: ReplayBuffer; t: number; t0: number; t1: number; playing: boolean; tv: boolean; hint: number } | null = null;
  const replayCamPos = new THREE.Vector3();
  /** the last valid lap (kept whole), or the last minute of driving */
  function startReplay(what: 'lap' | 'recent'): void {
    const src = what === 'lap' ? lastLapClip : replayBuf;
    if (!src || src.length < 30) { say('niente da rivedere'); return; }
    const t1 = src.end;
    const t0 = what === 'lap' ? src.start : Math.max(src.start, t1 - 60);
    replay = { src, t: t0, t0, t1, playing: true, tv: true, hint: -1 };
    closeMenu();
    document.body.classList.remove('results-mode');
    document.body.classList.add('replay-mode');
    ghostView.model.root.visible = false;
    rivalView.model.root.visible = false;
    audio.silenceRivals(); // a replay stores where the others were, not their engines
    audio.suspend(false);
    input.drain();
  }
  function stopReplay(): void {
    replay = null;
    document.body.classList.remove('replay-mode');
    hud.setReplayInfo(null);
    carModel.update(car); // back to the live cars
    for (const { r, m } of rivalCars) m.update(r.car);
    chase.snap(car);
    if (finish) {
      // opened from the results: back to them (the race is over, there is no pause to return to)
      showResults();
      if (paused) audio.suspend(true);
    } else {
      paused = false;
      pause();
    }
  }
  /** one replay frame: advance time, pose the cars, TV / chase camera, sound */
  function replayFrame(dt: number): void {
    const r = replay!;
    if (input.consume('Escape')) { stopReplay(); return; }
    if (input.consume('KeyC')) r.tv = !r.tv;
    if (input.consume('Space')) {
      r.playing = !r.playing;
      audio.suspend(!r.playing); // a frozen picture has no engine note
    }
    const ff = input.isDown('ArrowRight') ? 4 : input.isDown('ArrowLeft') ? -4 : r.playing ? 1 : 0;
    r.t = Math.min(r.t1, Math.max(r.t0, r.t + dt * ff));
    if (r.t >= r.t1 && ff > 0) r.t = r.t0; // loop
    const f = r.src.at(r.t)!;
    carModel.updatePose(f, car.p.wheelRadius);
    // the other cars of the race, where they were at that moment
    const o = f.others;
    if (o) {
      rivalCars.forEach(({ m }, k) => {
        const i = 6 * k;
        if (o.length >= i + 6) m.updatePose({ x: o[i], y: o[i + 1], z: o[i + 2], h: o[i + 3], p: o[i + 4], r: o[i + 5] });
      });
    }
    if (r.tv) {
      const q = track.closest(f.x, f.z, r.hint);
      r.hint = q.index;
      const cam = tvCams[pickTvCamera(tvCams, q.s, track.length)];
      camera.position.set(cam.x, cam.y, cam.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(f.x, f.y + 0.8, f.z);
      camera.fov = tvFov(Math.hypot(cam.x - f.x, cam.z - f.z));
    } else {
      const fx = Math.sin(f.h), fz = Math.cos(f.h);
      replayCamPos.lerp(new THREE.Vector3(f.x - fx * 8, f.y + 3.5, f.z - fz * 8), Math.min(1, dt * 6));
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
      `REPLAY  ${m}:${(lapT - m * 60).toFixed(1).padStart(4, '0')}  ${Math.round(f.speed * 3.6)} KM/H  ${tr(r.tv ? 'TV' : 'INSEGUIMENTO')}${r.playing ? '' : '  ❚❚'}\n` +
        tr('C CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI'),
    );
  }

  // ---------- race against the AI (?gara=laps) ----------
  const raceLaps = cfg.raceLaps;
  {
    const mode = autopilot ? 'demo' : raceLaps > 0 ? 'gara' : 'prova';
    const modeName = { demo: 'Demo', gara: 'Gara', prova: 'Prova libera' }[mode];
    trackPage(`/${mode}/${statsTrack}`, `${modeName} · ${trackEntry.custom ? 'pista personale' : trackEntry.name}`);
    if (!autopilot) trackEvent(`auto-${carEntry.id}`, `Auto: ${carEntry.name}`);
  }
  // the opponents ease off where the autopilot's own reference lap with this car here was not clean
  const rivalsPace = rivalPace(trackEntry.custom ? undefined : carRecord(carEntry).laps[trackEntry.key]);
  let field = raceLaps > 0 && !autopilot ? new RaceField(track, { car, sim, entry: carEntry, driver }, 3, raceLaps, undefined, cfg.difficulty, rivalsPace) : null;
  let lastCount = 99;
  /**
   * After the player's flag the race runs on: the car is driven round at an
   * easy pace while the others come in, then the results open and fill in.
   */
  /** `settled`: the place is final (at once, unless a time penalty lets the cars behind still pass) */
  let finish: { t: number; pos: number; shown: boolean; refreshAt: number; settled: boolean } | null = null;
  let coolPilot: Autopilot | null = null;
  const rivalCars = field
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
  // what the audio needs to play the others' engines: filled in every frame, never reallocated
  const earAt: Listener = { x: 0, z: 0, vx: 0, vz: 0, heading: 0 };
  const rivalSounds: RivalSource[] = rivalCars.map(({ r }) => ({
    key: r.entry.id,
    sound: engineSound(r.entry.engine, r.entry.params),
    cfg: engineDspConfig(r.entry.engine, r.entry.params.idleRpm, r.entry.params.redlineRpm),
    x: 0, z: 0, vx: 0, vz: 0, rpm: r.entry.params.idleRpm, load: 0, shifting: false,
  }));
  if (field) {
    chase.snap(car);
    trackHint = field.player.hint;
    ghostVisible = false; // racing: no ghost on track
  }
  let resultsTable: HTMLElement | null = null;
  /** the classification as it stands: times and gaps at the flag, estimates for the cars still racing */
  function fillResults(): void {
    if (!field || !resultsTable) return;
    const me = field.player;
    const head = el('tr');
    for (const text of ['POS', 'PILOTA', 'AUTO', 'TEMPO', 'GIRO MIGLIORE']) head.append(el('th', '', text));
    const rows = classify(field.racers, { totalLaps: field.totalLaps, length: track.length, t: field.t }).map((row) => {
      const r = row.racer;
      const line = el('tr', r === me ? 'me' : '');
      const who = r === me ? `TU · ${r.driver.short}` : `${r.name} · BRAVURA ${Math.round(((r.skill ?? 0) * 100) / SKILL_MAX)}%`;
      for (const text of [String(row.pos), who, r.entry.name.toUpperCase(), row.time, row.best + (row.fastest ? ' ★' : '')]) line.append(el('td', '', text));
      // the time already holds the penalty: say so beside it
      if (r.penalty > 0) line.children[3].append(el('span', 'pen', ` (+${r.penalty} S)`));
      return line;
    });
    resultsTable.replaceChildren(head, ...rows);
  }
  function showResults(): void {
    if (!field || !finish) return;
    finish.shown = true;
    flashQ.clear();
    document.body.classList.add('results-mode');
    const total = field.racers.length, laps = field.totalLaps;
    const notes: HTMLElement[] = [];
    if (session.record !== null) notes.push(el('div', 'note', `NUOVO RECORD SUL GIRO: ${formatLap(session.record)}`));
    if (field.player.penalty > 0) notes.push(el('div', 'note', `PENALITÀ PER TAGLI DI PISTA: +${field.player.penalty} S`));
    notes.push(...progressNotes());
    resultsTable = el('table', 'specs results');
    const again = () => {
      restart();
      paused = false;
      audio.suspend(false);
      closeMenu();
      backToDriving();
    };
    showMenu(
      finish.pos === 1 ? 'VITTORIA' : `ARRIVO · P${finish.pos} / ${total}`,
      `${trackEntry.name.toUpperCase()} · ${laps} ${laps === 1 ? 'GIRO' : 'GIRI'} · ${field.difficulty.toUpperCase()}`,
      [...notes, resultsTable],
      [
        { label: () => 'RIGIOCA', select: again },
        ...(replayBuf.length >= 30 ? [{ label: () => 'REPLAY ULTIMI 60 S', select: () => startReplay('recent') }] : []),
        { label: () => 'MENU PRINCIPALE', select: toMenu },
      ],
      '↑↓ SCEGLI · INVIO / A CONFERMA',
    );
    fillResults();
  }

  // ---------- leaving the game pauses it ----------
  // Another tab or app, the window losing focus, the controller unplugged:
  // the game pauses. Where there is nothing to pause (replay, results, demo)
  // a hidden page at least goes silent.
  let lastSource = 'tastiera';
  const driving = () => !paused && !replay && !finish && !demo && !stopped;
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
    if (stopped) return;
    if (document.hidden) {
      if (driving()) pause();
      else audio.suspend(true);
    } else if (replay || !paused) {
      audio.suspend(false);
    }
  });
  addEventListener('blur', () => { if (driving()) pause(); });
  addEventListener('gamepaddisconnected', () => { if (driving() && lastSource === 'gamepad') pause(); });
  // a lost WebGL context draws nothing: do not let the car drive on blind
  renderer.domElement.addEventListener('webglcontextlost', () => { if (driving()) pause(); });

  if (params.has('pausa')) pause(); // debug: open the pause menu at start

  // ---------- loop ----------
  let acc = 0;
  let lastT: number | null = null;
  // per-frame cost, read by the performance budget check (tools/perf.mjs):
  // draw counts of all render passes (bloom included) and CPU time of the
  // game logic and of the render call, last 600 driving frames
  renderer.info.autoReset = false;
  const perf = { logicMs: [] as number[], renderMs: [] as number[], dtMs: [] as number[], calls: 0, triangles: 0, lines: 0 };
  (window as unknown as { __lineePerf?: typeof perf }).__lineePerf = perf;
  const keep = (a: number[], v: number) => { a.push(v); if (a.length > 600) a.shift(); };
  const render = () => {
    refreshModels();
    composer.render();
  };

  function frame(now: number): void {
    const dt = lastT === null ? 0 : Math.max(0, Math.min((now - lastT) / 1000, 0.1));
    lastT = now;
    const tStart = performance.now();
    renderer.info.reset();
    flashQ.tick();

    if (replay) {
      input.read(0); // poll the gamepad (Start → Escape)
      replayFrame(dt);
      render();
      return;
    }

    if (paused) {
      render();
      return;
    }

    /** the player's race was already over when this frame began: the car is no longer theirs */
    const over = finish !== null;
    if (over) input.drain(); // no hot keys after the flag
    if (input.consume('Escape')) pause();
    if (input.consume('KeyR')) resetToTrack();
    if (input.consume('KeyF')) { ghostVisible = !ghostVisible; say(`ghost ${ghostVisible ? 'on' : 'off'}`, 'key'); }
    if (input.consume('KeyN')) {
      persistStats();
      const keys = allTracks().map((t) => t.key);
      params.set('pista', keys[(keys.indexOf(trackKey) + 1) % keys.length]);
      location.search = params.toString();
    }
    if (input.consume('KeyC')) say(`camera: ${chase.cycle()}`, 'key');
    if (looks && input.consume('KeyV')) say(`modello: ${looks.next()}`, 'key');
    if (input.consume('KeyT')) hud.toggleTelemetry();
    if (input.consume('KeyB')) { bloomOn = !bloomOn; bloomPass.enabled = bloomOn; say(`glow ${bloomOn ? 'on' : 'off'}`, 'key'); }
    if (music && input.consume('KeyJ')) say(`musica: ${music.next()}`, 'key');
    if (input.consume('KeyM')) { const m = audio.toggleMute(); music?.setMuted(m); say(m ? 'audio muto' : 'audio on', 'key'); }
    if (input.consume('KeyE') && car.manual && !car.shiftUp()) say('marcia massima', 'key');
    if (input.consume('KeyQ') && car.manual && !car.shiftDown()) say(car.gear === 1 ? 'retro solo da fermo' : 'fuori giri: scalata rifiutata', 'key');
    if (input.consume('Digit1')) { aidAuto.tc = false; car.assists.tc = !car.assists.tc; say(`TC ${car.assists.tc ? 'on' : 'off'}`, 'key'); }
    if (input.consume('Digit2')) { aidAuto.abs = false; car.assists.abs = !car.assists.abs; say(`ABS ${car.assists.abs ? 'on' : 'off'}`, 'key'); }
    if (input.consume('KeyL')) {
      const next = DIFFS[(DIFFS.indexOf(car.p.diff) + 1) % DIFFS.length];
      car.setDiff(next);
      say(`differenziale ${next}`, 'key');
    }
    if (input.consume('KeyK')) {
      const curves = [1.0, 1.4, 1.8, 2.2];
      const next = curves[(curves.indexOf(STICK_EXPONENT) + 1) % curves.length];
      setStickExponent(next);
      say(`curva stick ${next.toFixed(1)}${next === 1 ? ' (lineare)' : ''}`, 'key');
    }
    if (input.consume('KeyG')) {
      tyreIndex = tyreIndex + 1 >= TYRES.length ? -1 : tyreIndex + 1;
      car.setTyres(tyreAt(tyreIndex));
      reapplyDriverTyres(car, driver);
      say(`gomme ${tyreAt(tyreIndex).name}`, 'key');
    }
    if (input.consume('Digit3')) { steerAssist = !steerAssist; say(`sterzo assistito ${steerAssist ? 'on' : 'off'}`, 'key'); }
    if (paused) return;

    const drv = input.read(dt);
    lastSource = drv.source;
    if (handbrakeMuted) {
      if (drv.handbrake > 0) drv.handbrake = 0;
      else handbrakeMuted = false;
    }

    sim.updateSurface();
    trackHint = sim.trackIndex;
    const onGrass = sim.onGrass;

    const pilot = autopilot ?? (over ? coolPilot : null);
    if (!pilot && (drv.throttle > 0.05 || drv.brake > 0.05)) {
      const kind = drv.analogPedals ? 'analog' : 'digital';
      if (kind !== pedals) pedalsInUse(kind);
    }
    const steerOut = steerAssist ? car.assistSteer(drv.steer) : drv.steer;
    if (steerAssist && !pilot) input.limitSteer(steerOut);
    let ctl: CarInput = pilot
      ? pilot.drive(car, trackHint, dt)
      : {
          throttle: drv.throttle,
          brake: drv.brake,
          steer: steerOut,
          handbrake: drv.handbrake,
        };

    // race against the AI: countdown on the grid, then the field runs with us
    let launchCtl: CarInput | null = null;
    if (field) {
      // the countdown runs on the field's clock (physics steps); the pedals pressed on the grid
      // take effect at the very step it ends (see the physics loop), like the opponents'
      if (!field.started) { launchCtl = ctl; ctl = ON_GRID; }
      const n = field.started ? 0 : Math.ceil(-field.t);
      if (n !== lastCount) {
        lastCount = n;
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
          if (!finish && field.racers.filter((r) => r.finished !== null).length === 1) say(`${ev.slice(7)} ha vinto`);
        }
        if (ev === 'player-finish') {
          finish = { t: 0, pos: 0, shown: false, refreshAt: 0, settled: false };
          // the car is driven round at an easy pace while the others come in
          coolPilot = new Autopilot(track);
          coolPilot.aggression = 0.4;
          trackEvent(`gara-finita-${statsTrack}`, 'Gara finita');
          // with a penalty the place is not known yet: the cars within it are waited for
          if (!placeSettled(field.racers, field.player, field.t)) {
            flashQ.now(`bandiera · penalità +${field.player.penalty} s`);
            audio.cue('flag');
          }
        }
      }
      if (finish && !finish.settled && (placeSettled(field.racers, field.player, field.t) || finish.t >= SETTLE_WAIT)) {
        const me = field.player;
        const pos = classify(field.racers, { totalLaps: field.totalLaps, length: track.length, t: field.t }).findIndex((row) => row.racer === me) + 1;
        finish.pos = pos;
        finish.settled = true;
        recordRace(stats, pos);
        // garage: the race's kilometres count again for each step of the result (place and difficulty)
        session.multiplier = raceMultiplier(pos, field.difficulty);
        earn(raceBonusPoints(pos, field.difficulty, field.totalLaps, track.length));
        persistStats();
        flashQ.now(pos === 1 ? 'vittoria!' : `arrivo · P${pos} / ${field.racers.length}`);
        audio.cue(pos === 1 ? 'win' : 'flag');
      }
      if (finish && over) {
        finish.t += dt;
        if (!finish.shown) {
          if (finish.t >= RUN_OUT && finish.settled) showResults();
        } else if (arrivals || finish.t >= finish.refreshAt) {
          finish.refreshAt = finish.t + 1; // the estimates of the cars still racing move
          fillResults();
        }
        if (finish.shown && (field.racers.every((r) => r.finished !== null) || finish.t >= FINISH_WINDOW)) {
          // everybody is classified: the world can stop
          fillResults();
          paused = true;
          audio.suspend(true);
          rumble.stop();
        }
      }
    }

    acc += dt;
    while (acc >= PHYSICS_DT) {
      sim.step(PHYSICS_DT, launchCtl && field?.started ? launchCtl : ctl);
      field?.step(PHYSICS_DT);
      simTime += PHYSICS_DT;
      acc -= PHYSICS_DT;
      startLine.step(car.x, car.z, simTime);
      for (const l of sectorLines) l.step(car.x, car.z, simTime);
    }

    // the physics lost the car's state and put it back where it was last sound
    if (sim.recoveries !== recoveries) {
      recoveries = sim.recoveries;
      resetLines();
      if (!timer.voided && timer.lapStart !== null) timer.voidLap();
      sectors.invalidate();
      say('errore di calcolo: auto rimessa in pista', 'recover');
    }

    if (!over) {
      stats.distanceKm += (car.speed * dt) / 1000;
      stats.minutes += dt / 60;
      stats.topSpeed = Math.max(stats.topSpeed, Math.abs(car.vx) * 3.6);
      if (simTime - statsSavedAt > 5) { statsSavedAt = simTime; persistStats(); }
    }

    // sound + gamepad vibration
    const hitNow = sim.hits !== soundHits;
    soundHits = sim.hits;
    const worstSlip = Math.max(...car.wheels.map((w) => (w.Fz > 0 ? w.slip : 0)));
    // the engine sounds as loaded as it is (traction control, limiter, reverse), not as the pedal is
    audio.update({
      rpm: car.rpm, throttle: car.engineLoad, gear: car.gear, shifting: car.shifting, speed: car.speed,
      slip: worstSlip, impact: hitNow ? sim.lastImpact : 0, kerb: Math.min(1, sim.onKerb * 2),
    });
    if (rivalSounds.length) {
      [earAt.vx, earAt.vz] = car.velocityWorld();
      earAt.x = car.x; earAt.z = car.z; earAt.heading = car.heading;
      rivalCars.forEach(({ r }, k) => {
        const s = rivalSounds[k];
        s.x = r.car.x; s.z = r.car.z;
        [s.vx, s.vz] = r.car.velocityWorld();
        s.rpm = r.car.rpm; s.load = r.car.engineLoad; s.shifting = r.car.shifting;
      });
      audio.updateRivals(earAt, rivalSounds);
    }
    if (hitNow) rumble.hit(sim.lastImpact);
    if (field && field.playerHit > 0.3) { rumble.hit(field.playerHit * 2); audio.knock(field.playerHit); }
    if (field) field.playerHit = 0;
    // the knock of a gear change under load
    if (car.gear !== lastGear && car.gear > 0 && lastGear > 0) rumble.kick(ctl.throttle > 0.5 ? 0.45 : 0.2);
    lastGear = car.gear;
    rumble.phone = touch.visible;
    let dFz = 0;
    car.wheels.forEach((w, i) => { dFz += Math.abs(w.Fz - prevFz[i]); prevFz[i] = w.Fz; });
    const dir = car.gear > 0 ? 1 : -1;
    rumble.update(dt, {
      slip: worstSlip,
      abs: ctl.brake > 0.1 && car.wheels.some((w) => w.abs < 0.95),
      spin: car.wheels.some((w) => w.driven && w.kappa * dir > car.p.kappaPeak * 1.5 && car.speed > 1),
      bump: dt > 0 ? Math.max(0, (dFz / (car.p.mass * 9.81) / dt) * 0.1 - 0.06) : 0,
      kerb: Math.min(1, sim.onKerb * 2),
      speed: car.speed,
      grass: onGrass,
      limiter: car.rpm > car.p.redlineRpm - 60 && ctl.throttle > 0.5,
    }, simTime);

    if (replayBuf.due(simTime)) {
      replayBuf.push({
        t: simTime, x: car.x, y: car.bodyY, z: car.z, h: car.heading, p: car.pitch, r: car.roll,
        steer: car.steerAngle, wheel: car.wheels[2].angle, rpm: car.rpm, throttle: car.engineLoad,
        gear: car.gear, shifting: car.shifting, speed: car.speed, slip: worstSlip,
        // in a race the others are recorded too, or the replay shows a lone car among parked ones
        others: rivalCars.length ? rivalCars.flatMap(({ r }) => [r.car.x, r.car.bodyY, r.car.z, r.car.heading, r.car.pitch, r.car.roll]) : undefined,
      });
    }

    const sLap = track.closest(car.x, car.z, trackHint).s;
    if (!over) {
      updateLap(sLap);
      // track limits: all four wheels beyond the white line void the lap
      const allOff = wheelsOff(track, car, trackHint) === 4;
      offTrack.update(dt, allOff);
      // in a race the laps count anyway: a shortcut costs race time instead
      if (field?.started && cutFrom) {
        let ds = sLap - cutFrom.s;
        if (ds > track.length / 2) ds -= track.length;
        if (ds < -track.length / 2) ds += track.length;
        const cut = cuts.update(allOff, offTrack.on, ds, Math.hypot(car.x - cutFrom.x, car.z - cutFrom.z), MAX_STEP);
        if (cut) {
          const me = field.player;
          const done = me.crossedStart ? me.laps * track.length + me.s : 0;
          const seconds = cutPenalty(cut, field.t > 1 ? done / field.t : 0);
          field.penalise(seconds);
          say(`taglio di pista: +${seconds} s`, 'cut');
          audio.cue('void');
        }
      }
      cutFrom = { s: sLap, x: car.x, z: car.z };
      if (offTrack.on && timer.lapStart !== null && timer.clean) {
        timer.voidLap();
        sectors.invalidate();
        say('giro annullato: fuori pista', 'void');
        audio.cue('void');
      }
      if (wrongWay.update(dt, againstTrack(car.heading, track.headingAt(trackHint), car.vx))) say('contromano', 'way');
    }

    // live delta to the ghosts (they are drawn below, once the camera is placed)
    let delta: number | null = null;
    const lapT = over ? null : timer.lapTime(simTime);
    const pose = ghost && lapT !== null ? ghost.poseAt(lapT) : null;
    const rivalPose = rival && lapT !== null ? rival.poseAt(lapT) : null;
    let rivalDelta: number | null = null;
    if (rival && lapT !== null && timer.clean && lapT > 1) {
      const tRival = rival.timeAtS(sLap);
      if (tRival !== null) rivalDelta = lapT - tRival;
    }
    if (ghost && lapT !== null && timer.clean && lapT > 1) {
      const tg = ghost.timeAtS(sLap);
      if (tg !== null) delta = lapT - tg;
    }

    // skid marks
    {
      const s = Math.sin(car.heading), c = Math.cos(car.heading);
      car.wheels.forEach((w, i) => {
        const wx = car.x + s * w.x + c * w.y;
        const wz = car.z + c * w.x - s * w.y;
        const spinning = Math.abs(w.omega * car.p.wheelRadius) > 3;
        skids.update(i, wx, w.ground, wz, w.sliding && !onGrass && w.Fz > 0 && (car.speed > 3 || spinning));
        // tyre smoke (dust on grass) from wheels sliding hard
        if (w.Fz > 0 && w.slip > 1.3 && (car.speed > 3 || spinning)) particles.smoke(i, wx, w.ground, wz, Math.min(1, (w.slip - 1.3) * 1.5), dt);
      });
    }

    carModel.update(car);
    for (const { r, m } of rivalCars) m.update(r.car);
    const sNow = track.samples[trackHint].s;
    chase.ceiling = track.inTunnel(sNow) || track.inTunnel(sNow - 10) ? 3.6 : Infinity;
    if (aerial) {
      camera.position.set(aerial.x, 1600, aerial.z);
      camera.up.set(0, 0, 1);
      camera.lookAt(aerial.x, 0, aerial.z);
    } else {
      chase.update(car, dt);
      if (debugView) {
        camera.position.set(debugView[0], debugView[1], debugView[2]);
        camera.lookAt(debugView[3], debugView[4], debugView[5]);
      }
    }
    // ghosts: faded where they would cover the car or cross the screen
    showGhost(ghostView, pose);
    showGhost(rivalView, rivalPose);
    if (rainFx) {
      const [vx, vz] = car.velocityWorld();
      rainFx.update(dt, camera.position, vx, vz);
      rainFx.object.visible = !cover.at(camera.position.x, camera.position.y, camera.position.z);
    }
    // bonnet view: the camera sits inside the body, which would black out the road
    carModel.setShellVisible(!chase.inside || !!aerial);
    looks?.frame();

    // sparks: a burst on each wall hit, a trickle while grinding along the barrier
    if (hitNow) { const ip = sim.impactPoint; particles.sparksAt(ip.x, ip.y, ip.z, ip.nx, ip.nz, sim.lastImpact); }
    else if (sim.scraping && car.speed > 4 && Math.random() < 0.6) { const ip = sim.impactPoint; particles.sparksAt(ip.x, ip.y, ip.z, ip.nx, ip.nz, 1.2); }
    particles.update(dt, camera);
    // the minimap keeps the ghost's dot even while its model is faded out
    gauges.draw(car, ghostVisible && pose ? pose : null, rivalCars.map(({ r }) => ({ x: r.car.x, z: r.car.z, color: r.color })));
    const raceNow = field;
    hud.update({
      car,
      source: drv.source,
      drive: pilot || (field && !field.started) ? null : { throttle: drv.throttle, brake: drv.brake, steer: drv.steer },
      draft: car.draft,
      lapTime: lapT,
      lastLap,
      bestLap,
      delta,
      rival: rival ? { lap: rival.lapTime, delta: rivalDelta } : null,
      sectors: sectors.current,
      ideal: sectors.ideal,
      race: raceNow
        ? (() => {
            const st = raceNow.standings();
            const pos = st.indexOf(raceNow.player);
            return { pos: pos + 1, total: st.length, lap: Math.min(raceNow.totalLaps, raceNow.player.laps + 1), laps: raceNow.totalLaps };
          })()
        : null,
      onGrass,
      warnings: [
        ...(!field && timer.voided ? ['GIRO NON VALIDO'] : []),
        ...(field && field.player.penalty > 0 ? [`PENALITÀ +${field.player.penalty} S`] : []),
        ...(wrongWay.on && !over ? ['CONTROMANO'] : []),
        // silent for a reason the player may not know: muted with M, or the browser waiting for a key or a tap
        ...(audio.silent && !paused ? ['AUDIO SPENTO'] : []),
      ],
      steerAssist,
      tyres: tyreAt(tyreIndex).name,
      diff: car.p.diff,
      stickExp: STICK_EXPONENT,
      camera: CAMERA_PRESETS[chase.preset].name,
    });
    const tRender = performance.now();
    render();
    keep(perf.logicMs, tRender - tStart);
    keep(perf.renderMs, performance.now() - tRender);
    keep(perf.dtMs, dt * 1000);
    // peaks over the run: steadier than one frame (what is in view changes)
    perf.calls = Math.max(perf.calls, renderer.info.render.calls);
    perf.triangles = Math.max(perf.triangles, renderer.info.render.triangles);
    perf.lines = Math.max(perf.lines, renderer.info.render.lines);
  }

  /** the only place that asks for the next frame: an error stops the loop and says so */
  function tick(now: number): void {
    try {
      frame(now);
    } catch (err) {
      stopped = true;
      closeMenu();
      try { audio.suspend(true); rumble.stop(); } catch { /* already failing */ }
      showFatal(err);
      return;
    }
    requestAnimationFrame(tick);
  }
  // debug hook for browser tests
  (window as unknown as Record<string, unknown>).__lineeDebug = {
    car, track, sim, input, timer,
    get field() { return field; },
    get paused() { return paused; },
    get audio() { return audio.debug(); },
    /** look at the scene from a fixed point: [eye x, y, z, target x, y, z], or null for the game camera */
    set view(v: number[] | null) { debugView = v; },
  };
  requestAnimationFrame(tick);
}
