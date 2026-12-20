import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Car, DIFFS, TYRES, type CarInput } from './physics/car';
import { Track } from './track/track';
import { allTracks, trackByKey } from './tracks';
import { carById, recordKey } from './cars';
import { applyDriver, driverById, reapplyDriverTyres } from './drivers';
import { Sim } from './sim';
import { Ghost, GhostRecorder, loadGhost, saveGhost, type GhostFrame } from './ghost';
import { loadStats, saveStats } from './stats';
import { loadRival } from './ghostFile';
import { applySetup, loadSetup } from './setup';
import { buildTrackModel, SkidMarks } from './render/trackModel';
import { parseLook } from './render/elevation';
import { trackEvent, trackLabel, trackPage } from './analytics';
import { markCompleted } from './garage';
import { CAR_COLORS } from './realCars/colors';
import { Particles } from './render/particles';
import { ReplayBuffer, pickTvCamera, tvCameras, tvFov } from './replay';
import { ChaseCamera, CAMERA_PRESETS } from './render/chaseCamera';
import { Input, STICK_EXPONENT, setStickExponent } from './input';
import { Hud } from './hud';
import { Gauges } from './gauges';
import { CarAudio } from './audio';
import { engineDspConfig } from './engineDsp';
import { Music, seedOf } from './music';
import { engineSound } from './engineSound';
import { Rumble } from './rumble';
import { SectorTimer, type SectorEvent } from './sectors';
import { Autopilot } from './ai/autopilot';
import { RaceField, RIVAL_COLORS, SKILL_MAX, type Difficulty } from './opponents';
import { Nav, NavInput } from './menu/nav';
import { TouchControls } from './touch';
import { applyNight, buildSky, headlights, Rain } from './render/weather';
import { LoftCarModel } from './render/carLoft';
import { CarSprite } from './render/carSprite';

const PHYSICS_DT = 1 / 1000;

/**
 * A race session on one track with one car. URL parameters:
 *   pista, auto, pilota — chosen in the menu
 *   demo, tele, cam=N, s=metres, mappa, ghostprova — debug
 */
export function startRace(params: URLSearchParams): void {
  // ---------- three.js setup ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000);
  document.getElementById('app')!.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 8000);

  const composer = new EffectComposer(renderer);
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
  // ?quota=<style or pieces, e.g. sagoma,griglia,xray> overrides the setup (for comparisons)
  scene.add(buildTrackModel(track, parseLook(params.get('quota')) ?? loadSetup().elevation));
  const skids = new SkidMarks();
  const particles = new Particles();
  scene.add(particles.object);
  scene.add(skids.object);

  const carEntry = carById(params.get('auto'));
  /** records (ghost, sectors, stats) are per track and per car */
  const car = new Car(carEntry.params);
  const setup = loadSetup();
  applySetup(car, setup, carEntry.aids);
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
  // records (ghost, sectors, stats, rival) are per track, car AND driver; wet laps apart
  const recKey = recordKey(trackKey, carEntry.id, driver.id) + (rain ? '@pioggia' : '');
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
  chase.preset = setup.camera % CAMERA_PRESETS.length;
  const input = new Input();
  const touch = new TouchControls((code) => input.press(code));
  input.touch = touch.state;
  const audio = new CarAudio(setup.volume, engineSound(carEntry.engine, carEntry.params),
    engineDspConfig(carEntry.engine, carEntry.params.idleRpm, carEntry.params.redlineRpm));
  // music: a song of its own for each track, a little under the engine
  const music = audio.context ? new Music(audio.context, audio.context.destination, 0.7) : null;
  if (music) {
    music.setVolume(setup.music);
    music.play(seedOf(trackEntry.key), 'gara');
  }
  let soundHits = 0;
  const rumble = new Rumble(setup.rumble);
  const prevFz = car.wheels.map((w) => w.Fz);
  let lastGear = car.gear;
  setTimeout(() => { if (!audio.started) hud.flash('audio: premi un tasto, clicca o tocca lo schermo'); }, 600);
  const hud = new Hud();

  let steerAssist = setup.steerAssist;
  let tyreIndex = setup.tyreChoice;
  /** the car's own tyres, to go back to "di serie" */
  const ownTyres = { name: 'di serie', mu: carEntry.params.mu, B: carEntry.params.tyreB, C: carEntry.params.tyreC, kappaPeak: carEntry.params.kappaPeak, tempLo: carEntry.params.tyreTempLo, tempHi: carEntry.params.tyreTempHi };
  const tyreAt = (i: number) => (i < 0 ? ownTyres : TYRES[i]);
  let trackHint = -1;
  const autopilot = params.has('demo') ? new Autopilot(track) : null;
  // debug hook for browser tests
  (window as unknown as Record<string, unknown>).__lineeDebug = { car, track, sim, input };
  if (params.has('tele')) hud.toggleTelemetry();
  if (params.has('cam')) chase.preset = Number(params.get('cam')) % CAMERA_PRESETS.length;

  function placeOnTrack(s: number): void {
    const i = track.indexAtS(s);
    const smp = track.samples[i];
    car.reset(smp.x, smp.z, track.headingAt(i));
    trackHint = i;
    chase.snap(car);
  }
  const aerial = params.has('mappa')
    ? (() => {
        const xs = track.samples.map((s) => s.x), zs = track.samples.map((s) => s.z);
        return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
      })()
    : null;
  const startS = params.has('s') ? Number(params.get('s')) : track.length - 40;
  placeOnTrack(startS);

  // ---------- lap timing ----------
  let simTime = 0;
  let lapStart: number | null = null;
  let lastS: number | null = null;
  let halfway = false;
  let lastLap: number | null = null;
  /** time span of the last valid lap (for the replay) */
  let lastLapRange: { t0: number; t1: number } | null = null;
  /** a reset (R) during the lap invalidates it — no teleport shortcuts in the ghost */
  let lapClean = false;

  // ---------- ghost + driving stats (saved per track in the browser) ----------
  let ghost: Ghost | null = loadGhost(recKey);
  let bestLap: number | null = ghost?.lapTime ?? null;
  let ghostVisible = true;
  const recorder = new GhostRecorder();
  const ghostModel = new LoftCarModel(car, carEntry.shape).makeGhost();
  // rival ghost imported from a file: dotted instead of dashed
  const rival = loadRival(recKey);
  const rivalModel = new LoftCarModel(car, carEntry.shape).makeGhost(0.05, 0.12);
  models.push(ghostModel, rivalModel);
  rivalModel.root.visible = false;
  scene.add(rivalModel.root);
  ghostModel.root.visible = false;
  scene.add(ghostModel.root);

  const stats = loadStats(recKey);
  let statsSavedAt = 0;
  let hitsCounted = 0;
  const persistStats = () => {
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
    lapStart = 0;
    lapClean = true;
  }

  // ---------- sectors ----------
  const sectors = new SectorTimer(track.length, recKey);
  const gauges = new Gauges(track, sectors.bounds);
  // the controls hint fades after a few seconds
  setTimeout(() => document.getElementById('help')?.classList.add('faded'), 8000);
  const fmtDelta = (d: number) => `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`;
  function showSplit(ev: SectorEvent): void {
    const vs = ev.vsBestLap === null ? '' : `   ${fmtDelta(ev.vsBestLap)}`;
    hud.flash(`S${ev.sector + 1}  ${ev.time.toFixed(2)}${vs}${ev.personalBest ? '  ★' : ''}`);
  }

  function updateLap(s: number): void {
    const L = track.length;
    if (lastS !== null) {
      if (lastS > 0.8 * L && s < 0.2 * L) {
        if (lapStart !== null && halfway && lapClean) {
          lastLap = simTime - lapStart;
          lastLapRange = { t0: lapStart, t1: simTime };
          stats.laps++;
          if (!lapCounted && !autopilot) {
            lapCounted = true;
            trackEvent(`giro-${statsTrack}`, 'Primo giro valido');
            // garage: a valid lap with this car opens the next one, on this track only
            const unlocked = markCompleted(trackEntry.key, carEntry.id);
            if (unlocked) window.setTimeout(() => hud.flash(`nuova auto sbloccata su questa pista: ${unlocked.name}`), 2500);
          }
          const isBest = bestLap === null || lastLap < bestLap;
          const ev = sectors.finishLap(lastLap, isBest);
          if (isBest) {
            bestLap = lastLap;
            ghost = new Ghost(recorder.frames, lastLap);
            saveGhost(recKey, ghost);
            hud.flash(`giro migliore ${lastLap.toFixed(3)} s`);
          } else if (ev) {
            showSplit(ev);
          }
          persistStats();
        } else {
          sectors.invalidate();
        }
        lapStart = simTime;
        halfway = false;
        lapClean = true;
        recorder.reset();
        sectors.startLap();
      } else if (lastS < 0.2 * L && s > 0.8 * L) {
        halfway = false;
      }
      if (s > 0.4 * L && s < 0.6 * L) halfway = true;
    }
    lastS = s;
    if (lapStart !== null) {
      const ev = sectors.update(s, simTime - lapStart);
      if (ev) showSplit(ev);
      recorder.record(simTime - lapStart, s, {
        x: car.x, y: car.bodyY, z: car.z, h: car.heading, p: car.pitch, r: car.roll,
      });
    }
  }

  function restart(): void {
    replayBuf.clear();
    lastLapRange = null;
    placeOnTrack(startS);
    skids.clear();
    lapStart = null;
    lastS = null;
    halfway = false;
    lapClean = false;
    recorder.reset();
    sectors.invalidate();
  }

  // ---------- pause menu ----------
  const pauseEl = document.getElementById('pause')!;
  const pauseNav = new Nav();
  new NavInput(pauseNav);
  pauseNav.active = false;
  let paused = false;
  const resume = () => {
    paused = false;
    audio.suspend(false);
    pauseNav.active = false;
    pauseEl.style.display = 'none';
    input.drain();
  };
  const toMenu = () => {
    persistStats();
    location.href = location.pathname;
  };
  /** back on the track where the car left it (R / Back / pause menu); the lap is void */
  function resetToTrack(): void {
    placeOnTrack(track.closest(car.x, car.z, trackHint).s);
    lastS = null;
    lapClean = false;
    sectors.invalidate();
  }
  const pause = () => {
    paused = true;
    audio.suspend(true);
    rumble.stop();
    pauseEl.style.display = 'flex';
    // the race's quick actions live here too: on a phone they have no key
    const entries: { label: () => string; select: () => void; stay?: boolean }[] = [
      { label: () => 'RIPRENDI', select: resume },
      { label: () => 'RIMETTI IN PISTA', select: () => { resetToTrack(); resume(); } },
      { label: () => `CAMERA: ${CAMERA_PRESETS[chase.preset].name.toUpperCase()}`, select: () => { chase.cycle(); }, stay: true },
      ...(touch.visible ? [{ label: () => `STERZO: ${touch.tiltOn ? 'INCLINA' : 'TRASCINA'}`, select: () => { void touch.toggleTilt(); }, stay: true }] : []),
      { label: () => `REPLAY ${lastLapRange ? 'ULTIMO GIRO' : 'ULTIMI 60 S'}`, select: startReplay },
      ...(music ? [{ label: () => `MUSICA: ${music.current} ▶`, select: () => { music.next(); }, stay: true }] : []),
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
    ];
    pauseEl.innerHTML = `
      <div class="heading">PAUSA <span class="count">${trackEntry.name.toUpperCase()}</span></div>
      <div class="list">${entries.map((e) => `<div class="item" data-item>${e.label()}</div>`).join('')}</div>
      <div class="hint">↑↓ SCEGLI · INVIO / A CONFERMA · ESC / B RIPRENDI</div>`;
    const els = [...pauseEl.querySelectorAll<HTMLElement>('[data-item]')];
    pauseNav.set(
      entries.map((e, i) => ({
        el: els[i],
        // toggles stay in the menu and show their new value
        select: () => { e.select(); if (e.stay) setTimeout(() => (els[i].textContent = e.label()), 50); },
      })),
      { back: resume },
    );
    pauseNav.active = true;
  };

  // ---------- replay ----------
  const replayBuf = new ReplayBuffer(120);
  const tvCams = tvCameras(track);
  let replay: { t: number; t0: number; t1: number; playing: boolean; tv: boolean; hint: number } | null = null;
  const replayCamPos = new THREE.Vector3();
  function startReplay(): void {
    if (replayBuf.length < 30) { hud.flash('niente da rivedere'); return; }
    const t1 = lastLapRange?.t1 ?? replayBuf.end;
    const t0 = lastLapRange ? Math.max(lastLapRange.t0, replayBuf.start) : Math.max(replayBuf.start, t1 - 60);
    replay = { t: t0, t0, t1, playing: true, tv: true, hint: -1 };
    pauseNav.active = false;
    pauseEl.style.display = 'none';
    document.body.classList.add('replay-mode');
    ghostModel.root.visible = false;
    rivalModel.root.visible = false;
    audio.suspend(false);
    input.drain();
  }
  function stopReplay(): void {
    replay = null;
    document.body.classList.remove('replay-mode');
    hud.setReplayInfo(null);
    carModel.update(car); // back to the live car
    chase.snap(car);
    pause();
  }
  /** one replay frame: advance time, pose the car, TV / chase camera, sound */
  function replayFrame(dt: number): void {
    const r = replay!;
    if (input.consume('Escape')) { stopReplay(); return; }
    if (input.consume('KeyC')) r.tv = !r.tv;
    if (input.consume('Space')) r.playing = !r.playing;
    const ff = input.isDown('ArrowRight') ? 4 : input.isDown('ArrowLeft') ? -4 : r.playing ? 1 : 0;
    r.t = Math.min(r.t1, Math.max(r.t0, r.t + dt * ff));
    if (r.t >= r.t1 && ff > 0) r.t = r.t0; // loop
    const f = replayBuf.at(r.t)!;
    carModel.updatePose(f, car.p.wheelRadius);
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
      camera.fov = 62;
    }
    camera.updateProjectionMatrix();
    audio.update({
      rpm: f.rpm, throttle: f.throttle, gear: f.gear, shifting: false, speed: f.speed,
      slip: f.slip, impact: 0, kerb: 0,
    });
    const lapT = r.t - r.t0, m = Math.floor(lapT / 60);
    hud.setReplayInfo(
      `REPLAY  ${m}:${(lapT - m * 60).toFixed(1).padStart(4, '0')}  ${Math.round(f.speed * 3.6)} KM/H  ${r.tv ? 'TV' : 'INSEGUIMENTO'}${r.playing ? '' : '  ❚❚'}\n` +
        `C CAMERA · SPAZIO PAUSA · ◀ ▶ VELOCE · ESC ESCI`,
    );
  }

  // ---------- race against the AI (?gara=laps) ----------
  const raceLaps = Number(params.get('gara') ?? 0);
  {
    const mode = autopilot ? 'demo' : raceLaps > 0 ? 'gara' : 'prova';
    const modeName = { demo: 'Demo', gara: 'Gara', prova: 'Prova libera' }[mode];
    trackPage(`/${mode}/${statsTrack}`, `${modeName} · ${trackEntry.custom ? 'pista personale' : trackEntry.name}`);
    if (!autopilot) trackEvent(`auto-${carEntry.id}`, `Auto: ${carEntry.name}`);
  }
  const field = raceLaps > 0 && !autopilot ? new RaceField(track, { car, sim, entry: carEntry, driver }, 3, raceLaps, undefined, (params.get('difficolta') ?? setup.difficulty) as Difficulty) : null;
  let lastCount = 99;
  const rivalCars = field
    ? field.racers.slice(1).map((r) => {
        // same model as yours, each in its own colour (none close to yours)
        const own = colorOf(carEntry.id);
        const near = (a: number, b: number) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255)) < 90;
        const palette = RIVAL_COLORS.filter((c) => own === undefined || !near(c, own));
        const k = field.racers.indexOf(r) - 1;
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
    trackHint = field.player.hint;
    ghostVisible = false; // racing: no ghost on track
  }
  function showResults(): void {
    if (!field) return;
    const fmt = (t: number | null) => (t === null ? '—' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`);
    const rows = field.standings().map((r, i) =>
      `<tr${r === field.player ? ' class="me"' : ''}><td>${i + 1}</td><td>${r === field.player ? `TU · ${r.driver.short}` : `${r.name} · BRAVURA ${Math.round((r.skill ?? 0) * 100 / SKILL_MAX)}%`}</td><td>${r.entry.name.toUpperCase()}</td><td>${r.finished !== null ? fmt(r.finished) : `${r.laps}/${field.totalLaps} GIRI`}</td><td>${fmt(r.best)}</td></tr>`,
    ).join('');
    paused = true;
    audio.suspend(true);
    rumble.stop();
    pauseEl.style.display = 'flex';
    pauseEl.innerHTML = `
      <div class="heading">ARRIVO <span class="count">${trackEntry.name.toUpperCase()} · ${field.totalLaps} GIRI · ${field.difficulty.toUpperCase()}</span></div>
      <table class="specs results"><tr><th>POS</th><th>PILOTA</th><th>AUTO</th><th>TEMPO</th><th>GIRO MIGLIORE</th></tr>${rows}</table>
      <div class="list">
        <div class="item" data-item>RIGIOCA</div>
        <div class="item" data-item>MENU PRINCIPALE</div>
      </div>`;
    const els = [...pauseEl.querySelectorAll<HTMLElement>('[data-item]')];
    pauseNav.set([{ el: els[0], select: () => location.reload() }, { el: els[1], select: toMenu }], {});
    pauseNav.active = true;
  }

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

  function frame(now: number): void {
    const dt = lastT === null ? 0 : Math.max(0, Math.min((now - lastT) / 1000, 0.1));
    lastT = now;
    const tStart = performance.now();
    renderer.info.reset();

    if (replay) {
      input.read(0); // poll the gamepad (Start → Escape)
      replayFrame(dt);
      refreshModels();
    if (bloomOn) composer.render();
      else renderer.render(scene, camera);
      requestAnimationFrame(frame);
      return;
    }

    if (paused) {
      refreshModels();
    if (bloomOn) composer.render();
      else renderer.render(scene, camera);
      requestAnimationFrame(frame);
      return;
    }

    if (input.consume('Escape')) pause();
    if (input.consume('KeyR')) resetToTrack();
    if (input.consume('KeyF')) { ghostVisible = !ghostVisible; hud.flash(`ghost ${ghostVisible ? 'on' : 'off'}`); }
    if (input.consume('KeyN')) {
      persistStats();
      const keys = allTracks().map((t) => t.key);
      params.set('pista', keys[(keys.indexOf(trackKey) + 1) % keys.length]);
      location.search = params.toString();
    }
    if (input.consume('KeyC')) hud.flash(`camera: ${chase.cycle()}`);
    if (looks && input.consume('KeyV')) hud.flash(`modello: ${looks.next()}`);
    if (input.consume('KeyT')) hud.toggleTelemetry();
    if (input.consume('KeyB')) { bloomOn = !bloomOn; hud.flash(`glow ${bloomOn ? 'on' : 'off'}`); }
    if (music && input.consume('KeyJ')) hud.flash(`musica: ${music.next()}`);
    if (input.consume('KeyM')) { const m = audio.toggleMute(); music?.setMuted(m); hud.flash(m ? 'audio muto' : 'audio on'); }
    if (input.consume('KeyE') && car.manual && !car.shiftUp()) hud.flash('marcia massima');
    if (input.consume('KeyQ') && car.manual && !car.shiftDown()) hud.flash(car.gear === 1 ? 'retro solo da fermo' : 'fuori giri: scalata rifiutata');
    if (input.consume('Digit1')) { car.assists.tc = !car.assists.tc; hud.flash(`TC ${car.assists.tc ? 'on' : 'off'}`); }
    if (input.consume('Digit2')) { car.assists.abs = !car.assists.abs; hud.flash(`ABS ${car.assists.abs ? 'on' : 'off'}`); }
    if (input.consume('KeyL')) {
      const next = DIFFS[(DIFFS.indexOf(car.p.diff) + 1) % DIFFS.length];
      car.setDiff(next);
      hud.flash(`differenziale ${next}`);
    }
    if (input.consume('KeyK')) {
      const curves = [1.0, 1.4, 1.8, 2.2];
      const next = curves[(curves.indexOf(STICK_EXPONENT) + 1) % curves.length];
      setStickExponent(next);
      hud.flash(`curva stick ${next.toFixed(1)}${next === 1 ? ' (lineare)' : ''}`);
    }
    if (input.consume('KeyG')) {
      tyreIndex = tyreIndex + 1 >= TYRES.length ? -1 : tyreIndex + 1;
      car.setTyres(tyreAt(tyreIndex));
      reapplyDriverTyres(car, driver);
      hud.flash(`gomme ${tyreAt(tyreIndex).name}`);
    }
    if (input.consume('Digit3')) { steerAssist = !steerAssist; hud.flash(`sterzo assistito ${steerAssist ? 'on' : 'off'}`); }
    if (paused) {
      requestAnimationFrame(frame);
      return;
    }

    const drv = input.read(dt);

    sim.updateSurface();
    trackHint = sim.trackIndex;
    const onGrass = sim.onGrass;

    let ctl: CarInput = autopilot
      ? autopilot.drive(car, trackHint, dt)
      : {
          throttle: drv.throttle,
          brake: drv.brake,
          steer: steerAssist ? car.assistSteer(drv.steer) : drv.steer,
          handbrake: drv.handbrake,
        };

    // race against the AI: countdown on the grid, then the field runs with us
    if (field) {
      if (!field.started) {
        field.tickCountdown(dt);
        const n = Math.ceil(-field.t);
        if (n !== lastCount) {
          lastCount = n;
          hud.flash(n > 0 && n <= 3 ? String(n) : n <= 0 ? 'via!' : '');
        }
        ctl = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
      }
      for (const ev of field.frame(dt)) {
        if (ev.startsWith('lap:')) hud.flash(`giro ${ev.slice(4)} / ${field.totalLaps}`);
        if (ev === 'player-finish') { showResults(); trackEvent(`gara-finita-${statsTrack}`, 'Gara finita'); }
      }
    }

    acc += dt;
    while (acc >= PHYSICS_DT) {
      sim.step(PHYSICS_DT, ctl);
      field?.step(PHYSICS_DT);
      simTime += PHYSICS_DT;
      acc -= PHYSICS_DT;
    }

    // driving stats
    stats.distanceKm += (car.speed * dt) / 1000;
    stats.minutes += dt / 60;
    stats.topSpeed = Math.max(stats.topSpeed, Math.abs(car.vx) * 3.6);
    if (simTime - statsSavedAt > 5) { statsSavedAt = simTime; persistStats(); }

    // sound + gamepad vibration
    const hitNow = sim.hits !== soundHits;
    soundHits = sim.hits;
    const worstSlip = Math.max(...car.wheels.map((w) => (w.Fz > 0 ? w.slip : 0)));
    audio.update({
      rpm: car.rpm, throttle: ctl.throttle, gear: car.gear, shifting: car.shifting, speed: car.speed,
      slip: worstSlip, impact: hitNow ? sim.lastImpact : 0, kerb: Math.min(1, sim.onKerb * 2),
    });
    if (hitNow) rumble.hit(sim.lastImpact);
    if (field && field.playerHit > 0.3) rumble.hit(field.playerHit * 2);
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

    replayBuf.push({
      t: simTime, x: car.x, y: car.bodyY, z: car.z, h: car.heading, p: car.pitch, r: car.roll,
      steer: car.steerAngle, wheel: car.wheels[2].angle, rpm: car.rpm, throttle: ctl.throttle,
      gear: car.gear, speed: car.speed, slip: worstSlip,
    });

    const sLap = track.closest(car.x, car.z, trackHint).s;
    updateLap(sLap);

    // ghost playback + live delta
    let delta: number | null = null;
    const lapT = lapStart !== null ? simTime - lapStart : null;
    const pose = ghost && lapT !== null ? ghost.poseAt(lapT) : null;
    ghostModel.root.visible = ghostVisible && pose !== null;
    const rivalPose = rival && lapT !== null ? rival.poseAt(lapT) : null;
    rivalModel.root.visible = ghostVisible && rivalPose !== null;
    if (rivalPose) rivalModel.updatePose(rivalPose, car.p.wheelRadius);
    let rivalDelta: number | null = null;
    if (rival && lapT !== null && lapClean && lapT > 1) {
      const tr = rival.timeAtS(sLap);
      if (tr !== null) rivalDelta = lapT - tr;
    }
    if (pose) ghostModel.updatePose(pose, car.p.wheelRadius);
    if (ghost && lapT !== null && lapClean && lapT > 1) {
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
    }
    if (rainFx) { const [vx, vz] = car.velocityWorld(); rainFx.update(dt, camera.position, vx, vz); }
    // bonnet view: the camera sits inside the body, which would black out the road
    carModel.setShellVisible(!chase.inside || !!aerial);
    looks?.frame();

    // sparks: a burst on each wall hit, a trickle while grinding along the barrier
    if (hitNow) { const ip = sim.impactPoint; particles.sparksAt(ip.x, ip.y, ip.z, ip.nx, ip.nz, sim.lastImpact); }
    else if (sim.scraping && car.speed > 4 && Math.random() < 0.6) { const ip = sim.impactPoint; particles.sparksAt(ip.x, ip.y, ip.z, ip.nx, ip.nz, 1.2); }
    particles.update(dt, camera);
    gauges.draw(car, ghostModel.root.visible && pose ? pose : null, rivalCars.map(({ r }) => ({ x: r.car.x, z: r.car.z, color: r.color })));
    hud.update({
      car,
      source: drv.source,
      draft: car.draft,
      lapTime: lapT,
      lastLap,
      bestLap,
      delta,
      rival: rival ? { lap: rival.lapTime, delta: rivalDelta } : null,
      sectors: sectors.current,
      ideal: sectors.ideal,
      race: field
        ? (() => {
            const st = field.standings();
            const pos = st.indexOf(field.player);
            return { pos: pos + 1, total: st.length, lap: Math.min(field.totalLaps, field.player.laps + 1), laps: field.totalLaps };
          })()
        : null,
      onGrass,
      steerAssist,
      tyres: tyreAt(tyreIndex).name,
      diff: car.p.diff,
      stickExp: STICK_EXPONENT,
      camera: CAMERA_PRESETS[chase.preset].name,
    });

    const tRender = performance.now();
    refreshModels();
    if (bloomOn) composer.render();
    else renderer.render(scene, camera);
    keep(perf.logicMs, tRender - tStart);
    keep(perf.renderMs, performance.now() - tRender);
    keep(perf.dtMs, dt * 1000);
    // peaks over the run: steadier than one frame (what is in view changes)
    perf.calls = Math.max(perf.calls, renderer.info.render.calls);
    perf.triangles = Math.max(perf.triangles, renderer.info.render.triangles);
    perf.lines = Math.max(perf.lines, renderer.info.render.lines);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
