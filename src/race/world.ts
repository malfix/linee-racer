import { Car } from '../physics/car';
import { Track } from '../track/track';
import { trackByKey } from '../tracks';
import { sessionCar } from '../menu/lastChoice';
import { applyDriver, driverById } from '../drivers';
import { Sim } from '../sim';
import { applySetup, loadSetup } from '../setup';
import { buildTrackModel } from '../render/trackModel';
import { TyreMarks } from '../render/tyreMarks';
import { TyreTraces } from '../render/tyreTraces';
import { parseLook } from '../render/elevation';
import { trackLabel } from '../analytics';
import { CAR_COLORS } from '../realCars/colors';
import { Particles } from '../render/particles';
import { CAMERA_PRESETS } from '../render/chaseCamera';
import { sessionRecordKey } from '../menu/sessionKey';
import { sanitizeSetup } from '../menu/safe';
import { buildSky } from '../render/weather';
import { Atmosphere } from '../render/atmosphere';
import { LoftCarModel } from '../render/carLoft';
import { CarSprite } from '../render/carSprite';
import { parseRaceConfig } from './config';
import type { Stage } from './stage';

/**
 * What a session is made of, built once from the URL and the saved setup:
 * the track and its model, the player's car with setup and driver applied,
 * the weather, the physics, the car's model.
 */
export function buildWorld(params: URLSearchParams, stage: Stage) {
  const { renderer, scene, camera, bloomPass } = stage;

  const trackEntry = trackByKey(params.get('pista'));
  const trackKey = trackEntry.key;
  const statsTrack = trackLabel(trackEntry);
  const track = new Track(trackEntry.data);
  // a damaged or hand-edited save must not reach the car's parameters
  const setup = sanitizeSetup(loadSetup());
  // the URL parameters as checked values (a link can carry anything)
  const cfg = parseRaceConfig(params, setup, { trackLength: track.length, cameras: CAMERA_PRESETS.length });
  // ?quota=<style or pieces, e.g. sagoma,griglia,xray> overrides the setup (for comparisons)
  // weather and time of day: from the setup, ?meteo=pioggia / ?ora=notte override
  const rain = (params.get('meteo') ?? setup.weather) === 'pioggia';
  const night = (params.get('ora') ?? setup.time) === 'notte';
  scene.add(buildTrackModel(track, parseLook(params.get('quota')) ?? setup.elevation, { wet: rain, night }));
  // what the tyres leave: marks that stay on the track for the session, smoke and grass that pass
  const marks = new TyreMarks({ night, wet: rain });
  const particles = new Particles();
  const traces = new TyreTraces(marks, particles, rain);
  scene.add(particles.object);
  scene.add(marks.object);

  // a link without a car drives what a quick race would; a locked one is driven as a guest
  const { car: carEntry, guest: guestCar } = sessionCar(params.get('auto'));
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
  // the instruments are dimmed at night, like a dashboard's (index.html)
  if (night) document.body.classList.add('night');
  // daytime sky (ASSETTO → CIELO); at night the sky stays black
  const sky = !night && (params.get('cielo') ?? setup.sky) === 'azzurro' ? buildSky(rain) : null;
  if (sky) {
    scene.add(sky);
    // only the brightest (white) lines glow: a low threshold would light up the whole sky
    bloomPass.threshold = 0.7;
    document.body.classList.add('sky-day');
  }
  // the reflections on a wet road are cut out with the stencil
  if (rain) stage.useStencil();
  // records (ghost, sectors, stats, rival) are per track, car AND driver; wet laps apart
  const recKey = sessionRecordKey(trackKey, carEntry.id, driver.id, rain);
  const sim = new Sim(car, track);
  // line colour of a car: its own paint, or white (ASSETTO → COLORE AUTO)
  const colorOf = (id: string) => (setup.carColor === 'bianco' ? undefined : CAR_COLORS[id]);
  const carModel = new LoftCarModel(car, carEntry.shape, { color: colorOf(carEntry.id), night });
  scene.add(carModel.root);
  // headlights, rain, wet road, spray: after the track and the car are in the scene
  const atmosphere = new Atmosphere(scene, camera, track, night, rain, !!sky);
  atmosphere.addCar(carModel, car.p.b, car.p.trackWidth / 2);
  stage.watchQuality((q) => { atmosphere.setQuality(q); marks.setShare(q.marks); });
  /** every car model drawn this frame: their silhouettes follow the camera */
  const models: LoftCarModel[] = [carModel];
  const refreshModels = () => {
    for (const m of models) if (m.root.visible) m.refresh(camera.position);
    sky?.position.copy(camera.position);
  };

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

  return {
    trackEntry, trackKey, statsTrack, track, setup, cfg, marks, traces, particles,
    carEntry, guestCar, car, driver, rain, night, atmosphere, recKey, sim,
    colorOf, carModel, models, refreshModels, looks,
  };
}

export type World = ReturnType<typeof buildWorld>;
