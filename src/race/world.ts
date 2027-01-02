import { Car } from '../physics/car';
import { Track } from '../track/track';
import { trackByKey } from '../tracks';
import { sessionCar } from '../menu/lastChoice';
import { applyDriver, driverById } from '../drivers';
import { Sim } from '../sim';
import { applySetup, loadSetup } from '../setup';
import * as THREE from 'three';
import { AboveView } from '../render/aboveView';
import { IdealLine } from '../render/idealLine';
import { buildTrackModelSteps, TwinView } from '../render/trackModel';
import type { StepsResult } from '../util/steps';
import { TyreMarks } from '../render/tyreMarks';
import { TyreTraces } from '../render/tyreTraces';
import { parseLook } from '../render/elevation';
import { trackLabel } from '../analytics';
import { loadedCar } from '../carFiles';
import { Particles } from '../render/particles';
import { CAMERA_PRESETS } from '../render/chaseCamera';
import { sessionRecordKey } from '../menu/sessionKey';
import { sanitizeSetup } from '../menu/safe';
import { buildSky } from '../render/weather';
import { Atmosphere } from '../render/atmosphere';
import { CarModel } from '../render/carModel';
import { CarShadows } from '../render/carShadow';
import { lineModelOf } from '../render/lineModels';
import { parseRules, WEAR_MIN_LAPS } from '../raceRules';
import { ARCADE, makeArcade } from '../arcade';
import { arcadeSession } from '../style';
import { parseRaceConfig } from './config';
import type { Stage } from './stage';

/**
 * Where a session takes place and in which conditions, read from the URL and
 * the saved setup: the track (sampled, nothing drawn yet), the checked
 * parameters, the weather. Known at once, before anything is built.
 */
export function openCourse(params: URLSearchParams) {
  const trackEntry = trackByKey(params.get('pista'));
  const trackKey = trackEntry.key;
  const statsTrack = trackLabel(trackEntry);
  const track = new Track(trackEntry.data);
  // a damaged or hand-edited save must not reach the car's parameters
  const setup = sanitizeSetup(loadSetup());
  /** the session is driven in the arcade style, a trial (src/arcade.ts) */
  const arcade = arcadeSession(params);
  // the URL parameters as checked values (a link can carry anything); the arcade style has a view of its own to start in
  const cfg = parseRaceConfig(params, arcade ? { ...setup, camera: ARCADE.camera } : setup, { trackLength: track.length, cameras: CAMERA_PRESETS.length });
  /** the rules of the race beyond its laps (src/raceRules.ts); nothing wears out or breaks in the arcade style */
  const asked = parseRules(params, cfg.raceLaps);
  const rules = arcade ? { ...asked, wear: false, fuel: 'tutta' as const, damage: false } : asked;
  // weather and time of day: from the setup, ?meteo=pioggia / ?ora=notte override
  const weather = params.get('meteo') ?? setup.weather;
  const rain = weather === 'pioggia';
  /** the weather turns during the race (src/raceWeather.ts): one long enough for a stop, or it is dry */
  const changeable = weather === 'variabile' && cfg.raceLaps >= WEAR_MIN_LAPS && !params.has('demo') && !arcade;
  const night = (params.get('ora') ?? setup.time) === 'notte';
  /** daytime sky (ASSETTO → CIELO); at night the sky stays black */
  const skyOn = !night && (params.get('cielo') ?? setup.sky) === 'azzurro';
  return { trackEntry, trackKey, statsTrack, track, setup, cfg, rules, rain, changeable, night, skyOn, arcade };
}

export type Course = ReturnType<typeof openCourse>;

/**
 * What a session is made of, built once on its course: the model of the
 * track, the player's car with setup and driver applied, the weather, the
 * physics, the car's model.
 *
 * A piece at a time (src/util/steps.ts): the model of the track is in the
 * scene from the start and fills up as it is built (its parts are named in
 * src/render/trackModel.ts); "car" is the last part, with the car on it and
 * the weather over it.
 */
export function* buildWorldSteps(params: URLSearchParams, stage: Stage, course: Course) {
  const { scene, camera, bloomPass } = stage;
  const { trackEntry, trackKey, statsTrack, track, setup, cfg, rules, rain, changeable, night, skyOn, arcade } = course;
  /** the scene has what a wet road needs, from the start or for when it rains */
  const wetScene = rain || changeable;

  // what the picture needs before anything is drawn (the track shows up while it is built)
  // the instruments are dimmed at night, like a dashboard's (index.html)
  if (night) document.body.classList.add('night');
  if (skyOn) {
    // only the brightest (white) lines glow: a low threshold would light up the whole sky
    bloomPass.threshold = 0.7;
    document.body.classList.add('sky-day');
  }
  // the reflections on a wet road are cut out with the stencil
  if (wetScene) stage.useStencil();

  // ?quota=<style or pieces, e.g. sagoma,griglia,xray> overrides the setup (for comparisons)
  const model = new THREE.Group();
  scene.add(model);
  yield* buildTrackModelSteps(track, parseLook(params.get('quota')) ?? setup.elevation, { wet: wetScene, night, sky: skyOn }, model);
  // what the tyres leave: marks that stay on the track for the session, smoke and grass that pass
  const marks = new TyreMarks({ night, wet: wetScene });
  const particles = new Particles();
  const traces = new TyreTraces(marks, particles, rain);
  scene.add(particles.object);
  scene.add(marks.object);
  // the racing line on the road (off unless asked for)
  const idealLine = new IdealLine(track);
  idealLine.mode = setup.idealLine;
  scene.add(idealLine.object);

  // a link without a car drives what a quick race would; a locked one is driven as a guest
  const { car: chosen, guest: guestCar } = sessionCar(params.get('auto'));
  const carEntry = loadedCar(chosen.id); // src/race.ts waits for its file before this part
  if (!carEntry) throw new Error(`the data of ${chosen.id} is not loaded`);
  /** records (ghost, sectors, stats) are per track and per car */
  const car = new Car(carEntry.params);
  // the aids start as for a keyboard; a demo is the real car (the autopilot has a foot)
  applySetup(car, setup, carEntry.aids, !params.has('demo'));
  car.manual = setup.gearbox === 'manuale' && !params.has('demo');
  car.startTemp = setup.warmers ? null : car.p.ambientTemp; // no tyre warmers: start cold
  // the driver's bonus goes on top of the setup (tyres included)
  const driver = driverById(params.get('pilota'));
  applyDriver(car, driver);
  car.rain = rain;
  const sky = skyOn ? buildSky(rain) : null;
  if (sky) scene.add(sky);
  // records (ghost, sectors, stats, rival) are per track, car AND driver; wet laps apart.
  // The arcade trial saves none (src/race/lapSession.ts): under its own name it finds none of the simulation's to race against
  const recKey = sessionRecordKey(trackKey, carEntry.id, driver.id, rain) + (arcade ? '@arcade' : '');
  const sim = new Sim(car, track);
  // the arcade car is the one the setup and the driver made, with other numbers (in a demo it is the autopilot's)
  if (arcade) makeArcade(car, sim, !params.has('demo'));
  // line colour of a car: its own paint, or white (ASSETTO → COLORE AUTO)
  const ownColor = setup.carColor === 'bianco' ? undefined : carEntry.color;
  const carModel = new CarModel(car, carEntry.size, { color: ownColor, night, lines: lineModelOf(carEntry.id) });
  scene.add(carModel.root);
  /** what the cars drop on the road when their wheels are off it */
  const shadows = new CarShadows();
  scene.add(shadows.object);
  // headlights, rain, wet road, spray: after the track and the car are in the scene
  const atmosphere = new Atmosphere(scene, camera, track, night, wetScene, sky);
  atmosphere.addCar(carModel, car.p.b, car.p.trackWidth / 2);
  /** what the view from high above changes in the scene */
  const aboveView = new AboveView(scene, camera, track, bloomPass);
  stage.watchQuality((q) => { aboveView.under(() => atmosphere.setQuality(q)); marks.setShare(q.marks); });
  /** every car model drawn this frame: their silhouettes follow the camera */
  const models: CarModel[] = [carModel];
  const twins = new TwinView(track, model);
  const refreshModels = () => {
    twins.at(carModel.root.position.x, carModel.root.position.z);
    shadows.begin();
    for (const m of models) {
      if (!m.root.visible) continue;
      m.refresh(camera.position, aboveView.detail);
      m.castShadow(shadows);
    }
    shadows.end();
    sky?.position.copy(camera.position);
  };

  yield 'car';

  return {
    trackEntry, trackKey, statsTrack, track, setup, cfg, rules, marks, traces, particles,
    carEntry, guestCar, arcade, car, driver, rain, changeable, night, atmosphere, recKey, sim,
    ownColor, carModel, models, refreshModels, aboveView, idealLine,
  };
}

export type World = StepsResult<ReturnType<typeof buildWorldSteps>>;
